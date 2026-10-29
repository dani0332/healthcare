import { AppointmentsCard } from "./appointments-card";
import { CurrentStatusCard } from "./current-status-card";
import { LastVitalsCard } from "./last-vitals-card";
import { MedicationsCareTasksCard } from "./medications-care-tasks-card";
import type { DashboardAppointment } from "./dashboard-card-types";
import type { Vital } from "@/types/vitals";

export function DashboardPhase3({
  name,
  profileId,
  todayAppointments,
  upcomingAppointments,
  upcomingDays,
  outsideWindowAppointments = 0,
  latestVital,
}: {
  name: string;
  profileId: string;
  /** Today only — Today's Summary counts and describes this day, nothing further out. */
  todayAppointments: DashboardAppointment[];
  /** The next `upcomingDays` days, today included. */
  upcomingAppointments: DashboardAppointment[];
  upcomingDays: number;
  /** Scheduled appointments outside the window, so an empty week can explain itself. */
  outsideWindowAppointments?: number;
  latestVital: Vital | null;
}) {
  return (
    <div className="space-y-6 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <header>
        <h1 className="text-[32px] font-semibold leading-[1.15] tracking-tight text-[#1F3028]">
          Hi, {name}!
        </h1>
        <p className="mt-1 text-lg text-[#789087]">
          Here&apos;s your current status and what&apos;s upcoming
        </p>
      </header>
      <section className="grid gap-6 2xl:grid-cols-10">
        <CurrentStatusCard profileId={profileId} appointments={todayAppointments} />
        <LastVitalsCard profileId={profileId} vital={latestVital} />
        <AppointmentsCard appointments={upcomingAppointments} days={upcomingDays} outsideWindowCount={outsideWindowAppointments} />
        <MedicationsCareTasksCard profileId={profileId} />
      </section>
    </div>
  );
}
