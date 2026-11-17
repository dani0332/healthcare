import Link from "next/link";
import { appointmentRoutes, todoRoutes } from "@/lib/routes";
import type { DashboardAppointment } from "./dashboard-card-types";
type Props = {
  appointments: DashboardAppointment[];
  days: number;
  /**
   * Scheduled appointments that fall outside the window, usually because they have passed.
   *
   * Without this the card says "none in the next 7 days" to an account with a full history
   * and to one with nothing at all, which is indistinguishable from the feature being
   * broken — and was reported as exactly that.
   */
  outsideWindowCount?: number;
};
function AppointmentRow({ item }: { item: DashboardAppointment }) {
  return (
    <div className="rounded-xl border border-[#E5E7EB] p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:grid sm:grid-cols-[7.5rem_minmax(0,1fr)_auto] sm:items-start sm:gap-4">
        <p className="w-auto whitespace-nowrap text-sm font-semibold leading-5 text-[#16803B]">
          {item.date ? (
            <>
              <span className="text-[#1a2e22]">{item.date}</span>
              <br />
            </>
          ) : null}
          {item.time}
        </p>
        <div className="min-w-0 border-l-0 pl-0 sm:border-l sm:pl-5">
          <p className="text-sm font-semibold tracking-[-0.01em]">
            {item.title}
          </p>
          <p className="mt-1 text-sm tracking-[-0.02em] text-[#5C6D5F]">
            {item.detail}
          </p>
          {item.location ? <p className="mt-2 text-sm">⌖ &nbsp;{item.location}</p> : null}
        </div>
        {item.id ? (
          <Link
            href={item.kind === "task" ? todoRoutes.detail(item.id) : appointmentRoutes.detail(item.id)}
            className={`h-fit w-fit rounded-md px-3 py-1 text-xs font-semibold transition focus:outline-none focus:ring-4 focus:ring-[#16803B]/15 hover:brightness-95 ${item.status === "Confirmed" ? "bg-[#EBF4EE] text-[#16803B]" : item.status === "Care task" ? "bg-[#FFF7E8] text-[#8A5A13]" : "bg-[#F3F4F3] text-[#24352D]"}`}
            aria-label={`View details for ${item.detail}`}
          >
            {item.status}
          </Link>
        ) : (
          <span className="h-fit w-fit rounded-md bg-[#F3F4F3] px-3 py-1 text-xs font-semibold text-[#24352D]">
            {item.status}
          </span>
        )}
      </div>
    </div>
  );
}
export function AppointmentsCard({ appointments, days, outsideWindowCount = 0 }: Props) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-6 2xl:col-span-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <img
            src="/images/dashboard/appointment-calendar.svg"
            alt=""
            className="h-6 w-6"
          />
          Upcoming Appointments &amp; Tasks
        </h2>
        {/* The window is stated rather than implied: an empty card means nothing is booked
            for the next week, not that nothing is booked at all. */}
        <span className="text-sm font-medium text-[#789087]">Next {days} days</span>
      </div>
      {/* A week holds more rows than a day did, so the list scrolls inside the card instead
          of stretching the grid row it shares with the other three. */}
      <div className={`mt-6 min-h-0 flex-1 space-y-4 ${appointments.length > 0 ? "welluna-card-scrollbar max-h-[352px] overflow-y-auto pr-1" : ""}`}>
        {appointments.length > 0 ? (
          appointments.map((appointment) => <AppointmentRow key={appointment.id ?? `${appointment.date ?? ""}-${appointment.time}-${appointment.title}`} item={appointment} />)
        ) : (
          <div className="rounded-xl border border-dashed border-[#D7E3DA] bg-[#FBFDFC] px-4 py-8 text-center">
            <p className="text-sm font-semibold text-[#24352D]">Nothing scheduled in the next {days} days</p>
            <p className="mt-1 text-sm text-[#789087]">
              {outsideWindowCount > 0
                ? `This profile has ${outsideWindowCount} appointment${outsideWindowCount === 1 ? '' : 's'} outside this window.`
                : 'Visits and care tasks for the week ahead will appear here.'}
            </p>
          </div>
        )}
      </div>
      {appointments.length > 0 || outsideWindowCount > 0 ? (
        <Link
          href={appointmentRoutes.list}
          className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-sm font-semibold text-[#16803B] transition hover:border-[#B8CDBD] hover:bg-[#F8FAFC]"
        >
          {appointments.length > 0 ? 'View All Appointments' : 'View all appointments'}
        </Link>
      ) : null}
    </article>
  );
}
