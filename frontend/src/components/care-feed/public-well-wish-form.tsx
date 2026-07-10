'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { useSubmitWellWishMutation } from '@/store/api/careFeedApi';

type Props = {
  profileId: string;
};

type TurnstileApi = {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export function PublicWellWishForm({ profileId }: Props) {
  const [submitWellWish, { isLoading }] = useSubmitWellWishMutation();
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const [turnstileReady, setTurnstileReady] = useState(false);
  const captchaContainerRef = useRef<HTMLDivElement | null>(null);
  const captchaWidgetRef = useRef<string | null>(null);
  const captchaSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? '';
  const max = 500;
  const remaining = max - message.length;

  useEffect(() => {
    if (!captchaSiteKey || !turnstileReady || !window.turnstile || !captchaContainerRef.current || captchaWidgetRef.current) {
      return;
    }

    captchaWidgetRef.current = window.turnstile.render(captchaContainerRef.current, {
      sitekey: captchaSiteKey,
      theme: 'light',
      callback: (token: string) => setCaptchaToken(token),
      'expired-callback': () => setCaptchaToken(''),
      'error-callback': () => setCaptchaToken(''),
    });

    return () => {
      if (captchaWidgetRef.current && window.turnstile) {
        window.turnstile.remove(captchaWidgetRef.current);
      }
      captchaWidgetRef.current = null;
    };
  }, [captchaSiteKey, turnstileReady]);

  if (success) {
    return (
      <div className="rounded-2xl border border-[#3B6B4E]/30 bg-[#EBF4EE] px-5 py-4 text-sm text-[#2d5c3d]">
        Your message has been sent and is awaiting review.
      </div>
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!senderName.trim()) {
      setError('Your name is required.');
      return;
    }

    if (!message.trim()) {
      setError('Message is required.');
      return;
    }

    if (message.length > max) {
      setError('Message must be 500 characters or fewer.');
      return;
    }

    if (captchaSiteKey && !captchaToken) {
      setError('Please complete the security check.');
      return;
    }

    try {
      await submitWellWish({
        profileId,
        senderName: senderName.trim(),
        senderEmail: senderEmail.trim() || undefined,
        message: message.trim(),
        website: website.trim() || undefined,
        captchaToken: captchaToken || undefined,
      }).unwrap();

      setSuccess(true);
      toast.success('Your message has been sent and is awaiting review.');
    } catch (submissionError) {
      if (captchaWidgetRef.current && window.turnstile) {
        window.turnstile.reset(captchaWidgetRef.current);
        setCaptchaToken('');
      }
      const nextMessage = getApiErrorMessage(submissionError, 'We could not send your message.');
      setError(nextMessage);
      toast.error(nextMessage);
    }
  }

  return (
    <>
      {captchaSiteKey ? (
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onLoad={() => setTurnstileReady(true)} />
      ) : null}
      <form onSubmit={handleSubmit} className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
      <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">
        Send your well wishes
      </h2>

      <div className="mt-4 space-y-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-[#1A2E22]">Your Name</span>
          <input
            required
            type="text"
            value={senderName}
            onChange={(event) => setSenderName(event.target.value)}
            className="w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-[#1A2E22]">Email</span>
          <input
            type="email"
            placeholder="Never shown publicly"
            value={senderEmail}
            onChange={(event) => setSenderEmail(event.target.value)}
            className="w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium text-[#1A2E22]">Message</span>
          <textarea
            required
            maxLength={max}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            className="min-h-[120px] w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20"
          />
          <p className="mt-1 text-xs text-[#8A9A8D]">{remaining} characters remaining</p>
        </label>

        <input
          type="text"
          name="website"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
          className="hidden"
          tabIndex={-1}
          autoComplete="off"
        />

        {captchaSiteKey ? <div ref={captchaContainerRef} className="min-h-[65px]" aria-label="Security verification" /> : null}
      </div>

      <div className="mt-4">
        <button
          type="submit"
          disabled={isLoading || Boolean(captchaSiteKey && !captchaToken)}
          className="rounded-xl bg-[#3B6B4E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#315C42] disabled:opacity-60"
        >
          Send Well Wishes
        </button>
        {error ? <p className="mt-2 text-sm text-red-500">{error}</p> : null}
      </div>
      </form>
    </>
  );
}
