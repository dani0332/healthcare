'use client';

import { FormEvent, useRef, useState } from 'react';
import { useSendPublicSupportRequestMutation, useSendSupportRequestMutation } from '@/store/api/supportApi';
import { getApiErrorMessage } from '@/lib/api-client';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';

const topicOptions = [
  'General question',
  'My account or billing',
  'Technical support',
  'LunaTag emergency card',
  'Privacy or data request',
  'Media Inquiries',
  'Senior living or partnership inquiry',
];

type ContactFormProps = {
  initialName?: string;
  initialEmail?: string;
  idPrefix?: string;
  /**
   * How the message actually leaves the browser.
   *
   * `api` posts to Welluna and reports success only once the server confirms the mail went
   * out. `mailto` hands off to the visitor's own mail client, which is all the signed-out
   * marketing page can do: the endpoint requires a session, because an open one would be a
   * relay pointed at Welluna's own inbox.
   */
  /** `public` posts to the Turnstile-guarded route; `api` to the signed-in one. */
  delivery?: 'api' | 'mailto' | 'public';
};

export function ContactForm({
  initialName = '',
  initialEmail = '',
  idPrefix = 'contact',
  delivery = 'mailto',
}: ContactFormProps) {
  const [status, setStatus] = useState<'idle' | 'success' | 'handoff' | 'error'>('idle');
  const [submittedName, setSubmittedName] = useState('there');
  const [errorMessage, setErrorMessage] = useState('Something went wrong and your message was not sent.');
  const [sendSupportRequest, sendState] = useSendSupportRequestMutation();
  const [sendPublicSupportRequest, publicSendState] = useSendPublicSupportRequestMutation();

  // The public form has no session to prove a person is behind it, so it carries a
  // Turnstile challenge instead. The widget is only the visible half: the server verifies
  // the token before it sends anything, because a direct POST never renders a widget.
  const captchaSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? '';
  const needsCaptcha = delivery === 'public' && Boolean(captchaSiteKey);
  const captchaRef = useRef<TurnstileInstance | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | undefined>(undefined);
  const isSending = sendState.isLoading || publicSendState.isLoading;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get('name') ?? '').trim();
    const email = String(formData.get('email') ?? '').trim();
    const topic = String(formData.get('topic') ?? '').trim();
    const message = String(formData.get('message') ?? '').trim();
    const firstName = name.split(/\s+/)[0] || 'there';

    if (delivery === 'api' || delivery === 'public') {
      const isPublic = delivery === 'public';
      try {
        const payload = { name, email, topic: topic || undefined, message };
        if (isPublic) {
          await sendPublicSupportRequest({ ...payload, turnstileToken: captchaToken }).unwrap();
        } else {
          await sendSupportRequest(payload).unwrap();
        }
        setSubmittedName(firstName);
        setStatus('success');
        form.reset();
      } catch (error) {
        // The token is single-use at Cloudflare, so a failed attempt needs a fresh one
        // before the next press can succeed.
        captchaRef.current?.reset();
        setCaptchaToken(undefined);
        setErrorMessage(getApiErrorMessage(error, 'Something went wrong and your message was not sent.'));
        setStatus('error');
      }
      return;
    }

    // Handing off to a mail client tells us nothing about whether anything was sent, so this
    // says what actually happened rather than claiming the message is on its way.
    const subject = encodeURIComponent(`Welluna contact: ${topic}`);
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}`);
    window.location.href = `mailto:support@getwelluna.com?subject=${subject}&body=${body}`;
    setSubmittedName(firstName);
    setStatus('handoff');
  }

  /**
   * Once a message has gone, the form is replaced by the confirmation rather than sitting
   * underneath it. Leaving a filled-in form on screen beside "your message is with our care
   * support team" invites somebody to send it a second time.
   */
  if (status === 'success') {
    return (
      <div role="status" className="mt-7 rounded-2xl border border-[#B8D9C2] bg-[#EBF4EE] px-5 py-6 text-center">
        <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#0B8738] text-white" aria-hidden>
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <p className="mt-3 text-sm leading-6 text-[#315C42]">
          Thank you, {submittedName}. Your message is with our care support team and we&apos;ll reply by email as soon
          as we can.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-7 space-y-5">
      {status === 'handoff' ? (
        <div role="status" className="rounded-2xl border border-[#B8D9C2] bg-[#EBF4EE] px-4 py-3 text-sm leading-6 text-[#315C42]">
          We&apos;ve opened your email app with the message ready, {submittedName}. Press send there and it will reach
          us. If nothing opened, email us at{' '}
          <a className="font-semibold underline" href="mailto:support@getwelluna.com">support@getwelluna.com</a>.
        </div>
      ) : null}
      {status === 'error' ? (
        <div role="alert" className="rounded-2xl border border-[#E4B4AD] bg-[#FDF4F2] px-4 py-3 text-sm leading-6 text-[#7A3D32]">
          {errorMessage} Please try again, or email us at <a className="font-semibold underline" href="mailto:support@getwelluna.com">support@getwelluna.com</a>.
        </div>
      ) : null}

      <div>
        <label htmlFor={`${idPrefix}-name`} className="text-sm font-semibold text-[#1A2E22]">Your name <span className="text-[#B04A43]">*</span></label>
        <input id={`${idPrefix}-name`} name="name" required defaultValue={initialName} placeholder="Jane Smith" className="mt-2 h-11 w-full rounded-lg border border-[#D7E0DB] bg-[#FBFCFC] px-3 text-sm text-[#1A2E22] outline-none transition placeholder:text-[#9AA9A2] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/10" />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-email`} className="text-sm font-semibold text-[#1A2E22]">Email address <span className="text-[#B04A43]">*</span></label>
        <input id={`${idPrefix}-email`} name="email" type="email" required defaultValue={initialEmail} placeholder="you@example.com" className="mt-2 h-11 w-full rounded-lg border border-[#D7E0DB] bg-[#FBFCFC] px-3 text-sm text-[#1A2E22] outline-none transition placeholder:text-[#9AA9A2] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/10" />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-topic`} className="text-sm font-semibold text-[#1A2E22]">What can we help with? <span className="text-[#B04A43]">*</span></label>
        <div className="relative mt-2">
          <select id={`${idPrefix}-topic`} name="topic" defaultValue="" required className="h-11 w-full appearance-none rounded-lg border border-[#D7E0DB] bg-[#FBFCFC] px-3 pr-11 text-sm text-[#1A2E22] outline-none transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/10">
            <option value="" disabled>Select a topic</option>
            {topicOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
          <svg className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6D5F]" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-message`} className="text-sm font-semibold text-[#1A2E22]">How can we help? <span className="text-[#B04A43]">*</span></label>
        <textarea id={`${idPrefix}-message`} name="message" required rows={6} placeholder="Tell us a little about what you need." className="mt-2 w-full resize-y rounded-lg border border-[#D7E0DB] bg-[#FBFCFC] px-3 py-3 text-sm leading-6 text-[#1A2E22] outline-none transition placeholder:text-[#9AA9A2] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/10" />
      </div>

      <p className="rounded-2xl border border-[#DCE8E0] bg-[#F7FBF8] px-4 py-3 text-xs leading-5 text-[#5C6D5F]">
        To protect your privacy, please don&apos;t include sensitive health details, passwords, or payment information in your message.
      </p>

      {needsCaptcha ? (
        <Turnstile
          ref={captchaRef}
          siteKey={captchaSiteKey}
          options={{ theme: 'light' }}
          onSuccess={setCaptchaToken}
          onExpire={() => setCaptchaToken(undefined)}
          onError={() => setCaptchaToken(undefined)}
        />
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="submit"
          disabled={isSending || (needsCaptcha && !captchaToken)}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-[#108135] px-5 text-sm font-semibold text-white transition hover:bg-[#0D6D2D] focus:outline-none focus:ring-2 focus:ring-[#108135]/20 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSending ? 'Sending...' : 'Send message'}
        </button>
        <p className="text-xs leading-5 text-[#6C8175]">By sending this message, you agree to our <a href="/privacy" className="font-semibold text-[#315C42] underline underline-offset-2 hover:text-[#108135]">Privacy Policy</a>.</p>
      </div>
    </form>
  );
}
