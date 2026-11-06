'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { getApiErrorMessage } from '@/lib/api-client';
import { trackEvent } from '@/lib/analytics';
import { useCreateCheckoutSessionMutation } from '@/store/api/subscriptionApi';
import { useAccountRole } from '@/lib/use-account-role';
import type { BillingPeriod, CreateCheckoutSessionInput, SubscriptionPlanKey } from '@/types/subscription';

declare global {
  interface Window {
    Stripe?: (key: string) => {
      initEmbeddedCheckout: (options: { clientSecret: string }) => Promise<{
        mount: (selector: string) => void;
        destroy: () => void;
      }>;
    };
  }
}

const STRIPE_JS_SRC = 'https://js.stripe.com/v3/';

function loadStripeScript() {
  return new Promise<void>((resolve, reject) => {
    if (window.Stripe) {
      resolve();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(`script[src="${STRIPE_JS_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Could not load Stripe.js.')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = STRIPE_JS_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load Stripe.js.'));
    document.head.appendChild(script);
  });
}

type Props = {
  plan: SubscriptionPlanKey;
  billingPeriod: BillingPeriod;
};

export function EmbeddedCheckout({ plan, billingPeriod }: Props) {
  const [createCheckoutSession] = useCreateCheckoutSessionMutation();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const checkoutRef = useRef<{ destroy: () => void } | null>(null);
  // A caregiver is on the account holder's plan and has nothing to buy. Reaching this page
  // by typing the URL should say so rather than opening a payment form for a subscription
  // they would be paying for twice.
  const { isCaregiver, isLoading: roleLoading } = useAccountRole();

  useEffect(() => {
    let cancelled = false;

    async function mountCheckout() {
      setError(null);
      setLoading(true);

      if (roleLoading) return;

      if (isCaregiver) {
        setError('Your access is included in the account holder’s plan. There is nothing to pay.');
        setLoading(false);
        return;
      }

      if (plan === 'essential') {
        setError('The Essential plan does not require checkout.');
        setLoading(false);
        return;
      }

      try {
        await loadStripeScript();
        const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
        if (!publishableKey || !window.Stripe) {
          throw new Error('Stripe publishable key is not configured.');
        }

        const { clientSecret } = await createCheckoutSession({ plan, billingPeriod } as CreateCheckoutSessionInput).unwrap();
        trackEvent('checkout_started', { plan, interval: billingPeriod });
        const stripe = window.Stripe(publishableKey);
        const checkout = await stripe.initEmbeddedCheckout({ clientSecret });

        if (cancelled) {
          checkout.destroy();
          return;
        }

        checkoutRef.current?.destroy();
        checkoutRef.current = checkout;
        checkout.mount('#embedded-checkout');
      } catch (caught) {
        if (!cancelled) {
          setError(getApiErrorMessage(caught, caught instanceof Error ? caught.message : 'Could not start Stripe checkout.'));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void mountCheckout();

    return () => {
      cancelled = true;
      checkoutRef.current?.destroy();
      checkoutRef.current = null;
    };
  }, [billingPeriod, createCheckoutSession, isCaregiver, plan, roleLoading]);

  return (
    <section className="rounded-[1.75rem] border border-[#DDE7E1] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Stripe checkout</p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Secure payment
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#5c6d5f]">Complete your {plan} plan checkout securely inside Stripe.</p>
        </div>
        <Link href="/settings" className="inline-flex h-10 items-center justify-center rounded-full border border-[#DDE7E1] px-4 text-sm font-bold text-[#1A2E22] hover:border-[#3B6B4E]">
          Back to settings
        </Link>
      </div>

      {loading ? <p className="rounded-xl border border-[#DDE7E1] bg-[#F9F6F2] px-4 py-3 text-sm text-[#5C6D5F]">Loading Stripe checkout...</p> : null}
      {error ? <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm font-semibold text-[#7a3d32]">{error}</p> : null}
      <div id="embedded-checkout" className="mt-4 min-h-[680px]" />
    </section>
  );
}
