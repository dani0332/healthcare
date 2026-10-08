import { AppointmentsCard } from "./appointments-card";
import { CurrentStatusCard } from "./current-status-card";
import { LastVitalsCard } from "./last-vitals-card";
import { MedicationsCareTasksCard } from "./medications-care-tasks-card";
import type { DashboardAppointment } from "./dashboard-card-types";
import type { Vital } from "@/types/vitals";

export function DashboardPhase3({
  name,
  profileId,
  appointments,
  latestVital,
}: {
  name: string;
  profileId: string;
  appointments: DashboardAppointment[];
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
        <CurrentStatusCard profileId={profileId} appointments={appointments} />
        <LastVitalsCard profileId={profileId} vital={latestVital} />
        <AppointmentsCard appointments={appointments} />
        <MedicationsCareTasksCard profileId={profileId} />
      </section>
    </div>
  );
}
