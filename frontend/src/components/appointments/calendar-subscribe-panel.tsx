'use client';

import { trackEvent } from '@/lib/analytics';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { getApiErrorMessage } from '@/lib/api-client';
import { downloadAppointmentsCalendar } from '@/lib/calendar';
import {
  useGetCalendarSubscriptionQuery,
  useRotateCalendarSubscriptionMutation,
} from '@/store/api/appointmentsApi';
import type { Appointment } from '@/types/appointments';

/**
 * Subscribing an outside calendar to these appointments.
 *
 * Collapsed by default and loaded only when opened: the feed URL is a bearer credential, so
 * there is no reason to put it on screen for everyone who visits the page.
 *
 * Subscribing and downloading are different things and are presented as such. A download is
 * a snapshot that goes stale the moment an appointment moves; a subscription keeps itself
 * in step, though the calendar application decides how often to check — usually somewhere
 * between a few hours and a day. Saying so here avoids the support question about why a
 * change has not appeared yet.
 */
export function CalendarSubscribePanel({ appointments }: { appointments: Appointment[] }) {
  const [open, setOpen] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);

  const { data: subscription, isFetching } = useGetCalendarSubscriptionQuery(undefined, { skip: !open });
  const [rotate, rotateState] = useRotateCalendarSubscriptionMutation();

  const feedUrl = subscription?.url ?? '';

  const copyFeedUrl = async () => {
    if (!feedUrl) return;
    try {
      await navigator.clipboard.writeText(feedUrl);
      toast.success('Calendar link copied.');
    } catch {
      // Unavailable on an insecure origin or when the page has lost focus, so say so
      // rather than appearing to succeed.
      toast.error('Could not copy. Select the link and copy it manually.');
    }
  };

  const handleRotate = async () => {
    try {
      await rotate().unwrap();
      toast.success('A new calendar link was created. Re-subscribe using the new address.');
      setConfirmRotate(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not replace the calendar link.'));
    }
  };

  // Google takes the https address as a parameter; Outlook and Apple both understand
  // webcal://, which opens their own "add calendar" flow directly.
  const googleUrl = feedUrl
    ? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feedUrl)}`
    : '';
  const outlookUrl = feedUrl
    ? `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(feedUrl)}&name=${encodeURIComponent('Welluna Appointments')}`
    : '';

  return (
    <section className="rounded-xl border border-[#DCE8E0] bg-white">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left sm:px-6"
      >
        <span className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EEF8F1] text-[#078834]">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
              <rect x="4" y="5" width="16" height="15" rx="2" />
              <path d="M8 3v4M16 3v4M4 10h16" strokeLinecap="round" />
            </svg>
          </span>
          <span>
            <span className="block text-base font-bold text-[#1A2E22]">Calendar export and subscribe</span>
            <span className="mt-0.5 block text-sm text-[#789087]">
              Keep these appointments in Google Calendar, Outlook, or Apple Calendar
            </span>
          </span>
        </span>
        <svg
          className={`h-5 w-5 shrink-0 text-[#1A2E22] transition-transform ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <div className="border-t border-[#DCE8E0] px-4 py-5 sm:px-6">
          {isFetching && !subscription ? (
            <p className="text-sm text-[#789087]">Preparing your calendar link...</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <a
                  href={googleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('calendar_feed_subscribed')}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#28A65A] bg-white px-4 text-sm font-semibold text-[#078834] transition hover:bg-[#F6FAF7]"
                >
                  Subscribe in Google Calendar
                </a>
                <a
                  href={outlookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('calendar_feed_subscribed')}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#28A65A] bg-white px-4 text-sm font-semibold text-[#078834] transition hover:bg-[#F6FAF7]"
                >
                  Subscribe in Outlook
                </a>
                <button
                  type="button"
                  onClick={() => void copyFeedUrl()}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-4 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F6FAF7]"
                >
                  Copy calendar link
                </button>
                <button
                  type="button"
                  disabled={!appointments.length}
                  onClick={() => downloadAppointmentsCalendar(appointments, 'Welluna-appointments')}
                  className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-4 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F6FAF7] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Download .ics
                </button>
              </div>

              <label className="mt-5 block">
                <span className="mb-1.5 block text-sm font-medium text-[#1E2E28]">Calendar link</span>
                <input
                  readOnly
                  value={feedUrl}
                  onFocus={(event) => event.currentTarget.select()}
                  className="h-11 w-full rounded-lg border border-[#DCE8E0] bg-[#F6FAF7] px-3 font-mono text-xs text-[#1A2E22] outline-none"
                />
              </label>

              <p className="mt-3 text-xs leading-5 text-[#789087]">
                Anyone with this link can see these appointments, so treat it like a password. Apple Calendar and
                most other apps accept it under &ldquo;subscribe to calendar&rdquo;. New and changed appointments
                appear automatically, though each calendar app decides how often to check — usually every few hours.
              </p>

              <button
                type="button"
                onClick={() => setConfirmRotate(true)}
                className="mt-4 text-sm font-semibold text-[#9B4336] underline-offset-2 hover:underline"
              >
                Replace this link
              </button>
            </>
          )}
        </div>
      ) : null}

      {confirmRotate ? (
        <ConfirmDialog
          title="Replace the calendar link?"
          body="The current link stops working immediately, and any calendar already subscribed to it will stop updating until you subscribe again with the new address."
          confirmLabel="Replace link"
          isPending={rotateState.isLoading}
          onConfirm={() => void handleRotate()}
          onCancel={() => setConfirmRotate(false)}
        />
      ) : null}
    </section>
  );
}
