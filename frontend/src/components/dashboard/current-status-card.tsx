import type { DashboardAppointment } from './dashboard-card-types';
import { useTodayCareLoad } from './use-today-care-load';

type Props = {
  profileId: string;
  appointments: DashboardAppointment[];
};

export function CurrentStatusCard({ profileId, appointments }: Props) {
  /*
    Shared with the Today's Medications card so the two numbers on the same screen cannot
    disagree. This one used to subtract the missed doses, which is why it read "1 medication
    due today" beside a list of four.

    `doses` is now exactly the list that card renders — outstanding only — so the count is
    the number of rows underneath it, with no filtering repeated here. The filter that used
    to live on this line was a second copy of the rule, and a second copy is how the two
    numbers disagreed in the first place.
  */
  const { doses } = useTodayCareLoad(profileId);
  const dueMedicationCount = doses.length;
  const appointment = appointments[0] ?? null;
  const appointmentCountLabel = `${appointments.length} appointment${appointments.length === 1 ? '' : 's'}`;
  const medicationCountLabel = `${dueMedicationCount} medication${dueMedicationCount === 1 ? '' : 's'}`;

  return (
    <article className="rounded-2xl border border-[#DDEBE2] bg-[#F7FCF9] p-4 sm:p-6 2xl:col-span-5">
      <h2 className="flex items-center gap-2 text-[22px] font-semibold leading-none tracking-[-0.01em] text-[#24352D]">
        <img
          src="/images/dashboard/status-check.svg"
          alt=""
          className="h-7 w-7"
        />
        Today’s Summary
      </h2>
      <div className="mt-6 grid gap-6 pt-5 md:grid-cols-2">
        <div>
          <p className="text-base font-bold text-[#16803B]">
            Let&apos;s stay on top of your medications today.
          </p>
          <p className="mt-4 text-base font-medium leading-[1.8] tracking-[-0.01em] whitespace-pre-line">
            {appointmentCountLabel} and{`\n`}
            {medicationCountLabel} due today.
          </p>
        </div>
        <div className="border-l-0 pl-0 md:border-l md:pl-6">
          <p className="font-semibold">Upcoming Today</p>
          {appointment ? (
            <p className="mt-5 flex gap-3 text-sm">
              <img
                src="/images/dashboard/appointment-calendar.svg"
                alt=""
                className="h-7 w-7"
              />
              <span>
                {appointment.time}
                <br />
                {appointment.detail}
              </span>
            </p>
          ) : (
            <p className="mt-5 flex gap-3 text-sm text-[#789087]">
              <img
                src="/images/dashboard/appointment-calendar.svg"
                alt=""
                className="h-7 w-7 opacity-60"
              />
              <span>No appointments today</span>
            </p>
          )}
          <p className="mt-5 flex gap-3 text-sm">
            <img
              src="/images/dashboard/medication-green.svg"
              alt=""
              className="h-7 w-7"
            />
            <span>
              {dueMedicationCount} Medication{dueMedicationCount === 1 ? '' : 's'}
              <br />
              Due today
            </span>
          </p>
        </div>
      </div>
    </article>
  );
}
