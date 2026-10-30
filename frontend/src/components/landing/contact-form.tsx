'use client';

import { FormEvent, useState } from 'react';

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
};

export function ContactForm({ initialName = '', initialEmail = '', idPrefix = 'contact' }: ContactFormProps) {
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [submittedName, setSubmittedName] = useState('there');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get('name') ?? '').trim();
    const email = String(formData.get('email') ?? '').trim();
    const topic = String(formData.get('topic') ?? '').trim();
    const message = String(formData.get('message') ?? '').trim();

    try {
      const subject = encodeURIComponent(`Welluna contact: ${topic}`);
      const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}`);
      window.location.href = `mailto:support@getwelluna.com?subject=${subject}&body=${body}`;
      setSubmittedName(name.split(/\s+/)[0] || 'there');
      setStatus('success');
      form.reset();
    } catch {
      setStatus('error');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-7 space-y-5">
      {status === 'success' ? (
        <div role="status" className="rounded-2xl border border-[#B8D9C2] bg-[#EBF4EE] px-4 py-3 text-sm leading-6 text-[#315C42]">
          Thank you, {submittedName}. Your message is on its way to our team. We&apos;ll reply as soon as we can.
        </div>
      ) : null}
      {status === 'error' ? (
        <div role="alert" className="rounded-2xl border border-[#E4B4AD] bg-[#FDF4F2] px-4 py-3 text-sm leading-6 text-[#7A3D32]">
          Something went wrong and your message wasn&apos;t sent. Please try again, or email us at <a className="font-semibold underline" href="mailto:support@getwelluna.com">support@getwelluna.com</a>.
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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button type="submit" className="inline-flex h-11 items-center justify-center rounded-lg bg-[#108135] px-5 text-sm font-semibold text-white transition hover:bg-[#0D6D2D] focus:outline-none focus:ring-2 focus:ring-[#108135]/20 focus:ring-offset-2">
          Send message
        </button>
        <p className="text-xs leading-5 text-[#6C8175]">By sending this message, you agree to our <a href="/privacy" className="font-semibold text-[#315C42] underline underline-offset-2 hover:text-[#108135]">Privacy Policy</a>.</p>
      </div>
    </form>
  );
}
