import { AppointmentsCard } from "./appointments-card";
import { CurrentStatusCard } from "./current-status-card";
import { dashboardMockData } from "./dashboard-mock-data";
import { LastVitalsCard } from "./last-vitals-card";
import { MedicationsCareTasksCard } from "./medications-care-tasks-card";

export function DashboardPhase3({ name, profileId }: { name: string; profileId: string }) {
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
        <CurrentStatusCard name={name} profileId={profileId} data={dashboardMockData.currentStatus} />
        <LastVitalsCard data={dashboardMockData.lastVitals} />
        <AppointmentsCard appointments={dashboardMockData.appointments} />
        <MedicationsCareTasksCard profileId={profileId} />
      </section>
    </div>
  );
}
