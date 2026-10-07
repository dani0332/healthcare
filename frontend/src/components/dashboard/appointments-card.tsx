import Link from "next/link";
import { appointmentRoutes } from "@/lib/routes";
import type { DashboardAppointment } from "./dashboard-card-types";
type Props = { appointments: DashboardAppointment[] };
function AppointmentRow({ item }: { item: DashboardAppointment }) {
  return (
    <div className="rounded-xl border border-[#E5E7EB] p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:grid sm:grid-cols-[5rem_minmax(0,1fr)_auto] sm:items-start sm:gap-4">
        <p className="w-auto text-[16px] font-medium leading-[1.3] text-[#16803B] sm:w-20">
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
          <p className="mt-2 text-sm">⌖ &nbsp;{item.location}</p>
        </div>
        {item.id ? (
          <Link
            href={appointmentRoutes.detail(item.id)}
            className={`h-fit w-fit rounded-md px-3 py-1 text-xs font-semibold transition focus:outline-none focus:ring-4 focus:ring-[#16803B]/15 hover:brightness-95 ${item.status === "Confirmed" ? "bg-[#EBF4EE] text-[#16803B]" : "bg-[#F3F4F3] text-[#24352D]"}`}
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
export function AppointmentsCard({ appointments }: Props) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-6 2xl:col-span-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <img
            src="/images/dashboard/appointment-calendar.svg"
            alt=""
            className="h-6 w-6"
          />
          Today&apos;s Appointments
        </h2>
        <Link href={appointmentRoutes.list} className="text-sm font-semibold text-[#16803B] hover:underline">
          View All
        </Link>
      </div>
      <div className="mt-6 space-y-4">
        {appointments.length > 0 ? (
          appointments.map((appointment) => <AppointmentRow key={appointment.id ?? `${appointment.time}-${appointment.title}`} item={appointment} />)
        ) : (
          <div className="rounded-xl border border-dashed border-[#D7E3DA] bg-[#FBFDFC] px-4 py-8 text-center">
            <p className="text-sm font-semibold text-[#24352D]">No appointments scheduled for today</p>
            <p className="mt-1 text-sm text-[#789087]">Your next visit will appear here when it is scheduled for today.</p>
          </div>
        )}
      </div>
      <div className="mt-auto pt-6">
        <Link
          href={appointmentRoutes.list}
          className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-sm font-semibold text-[#16803B] transition hover:border-[#B8CDBD] hover:bg-[#F8FAFC]"
        >
          View All Appointment
        </Link>
      </div>
    </article>
  );
}
