"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type {
  DashboardTask,
  MedicationStatus,
  TaskStatus,
} from "./dashboard-card-types";
import { RecordDoseDialog } from "@/components/medications/record-dose-dialog";
import { medicationRoutes } from "@/lib/routes";
import { getApiErrorMessage } from "@/lib/api-client";
import { toast } from "sonner";
import {
  useGetMedicationsQuery,
  useRecordDoseMutation,
} from "@/store/api/medicationsApi";
import { useTodayCareLoad } from "./use-today-care-load";
import type { MedicationDoseInput } from "@/types/medications";
import { formatMedicationDay, formatMedicationTime } from "@/lib/medication-time";

const medicationTone: Record<MedicationStatus, string> = {
  Due: "border border-[#B8D9C2] bg-[#EBF4EE] text-[#2D6A4F]",
  Missed: "border border-[#E4B4AD] bg-[#FDF4F2] text-[#9B4336]",
};
const markTakenButtonClass =
  "border border-[#16803B] bg-[#16803B] text-white shadow-[0_2px_5px_rgba(22,128,59,0.2)] hover:bg-white hover:text-[#16803B] hover:shadow-[0_4px_8px_rgba(22,128,59,0.24)]";

/**
 * Today's doses, earliest first.
 *
 * Care tasks used to be listed here too, under one heading, and the mix was the problem.
 * A dose row's left column is a clock time and a care task's is a date, so a 9:00 AM dose,
 * a task reading "Nov 6" and a 9:00 PM dose sat in a column that no longer read as a
 * schedule at all — which is why the order looked wrong. Care tasks have their own tab on
 * the Appointments page and their own card; this one is medications.
 *
 * The order comes from `useTodayCareLoad`, which sorts by `scheduledAt` ascending, so the
 * morning dose is above the evening one.
 */
export function MedicationsCareTasksCard({ profileId }: { profileId: string }) {
  const cardRef = useRef<HTMLElement>(null);
  /** The dose awaiting confirmation in the record dialog. Null when nothing is pending. */
  const [pendingDose, setPendingDose] = useState<DashboardTask | null>(null);

  const { doses: todayDoses, isLoading: careLoadLoading } = useTodayCareLoad(profileId);
  const { data: medications = [], isLoading: medicationsLoading } =
    useGetMedicationsQuery({ profileId, isActive: true }, { skip: !profileId });

  // Writes through the same endpoint the Medications page uses, and its `invalidatesTags`
  // already cover both lists — which is what keeps the two views in step without this card
  // having to know the other exists.
  const [recordDose, recordDoseState] = useRecordDoseMutation();

  const doseRows = useMemo<DashboardTask[]>(() => {
    const medicationById = new Map(medications.map((medication) => [medication.id, medication]));
    return todayDoses.map((dose) => {
      const medication = medicationById.get(dose.medicationId);
      const status: TaskStatus = dose.takenAt ? 'Completed' : dose.skipped ? 'Skipped' : dose.isMissed ? 'Missed' : 'Pending';
      return {
        id: dose.id,
        medicationId: dose.medicationId,
        // Date as well as time, and written exactly as the Appointments card beside it
        // writes them. A row carrying only "9:00 PM" looked out of order whenever the dose
        // belonged to another day, because nothing on it said which day that was.
        date: formatMedicationDay(dose.scheduledAt),
        time: formatMedicationTime(dose.scheduledAt),
        title: dose.medicationName ?? medication?.name ?? 'Medication',
        detail: medication?.notes ?? dose.notes ?? 'Dose details unavailable',
        icon: 'pills.svg',
        status,
        medicationStatus: (status === 'Missed' ? 'Missed' : 'Due') as MedicationStatus
      };
    });
  }, [medications, todayDoses]);

  // Counted over doses only, so the ratio describes the list underneath it. Skipped counts
  // as actioned but not completed: somebody decided about it, and it was not taken.
  const completed = todayDoses.filter((dose) => Boolean(dose.takenAt)).length;
  const total = todayDoses.length;

  async function confirmDose(task: DashboardTask, data: MedicationDoseInput) {
    if (!task.medicationId) return;
    try {
      const doseData: MedicationDoseInput = { ...data };
      delete doseData.isAdhoc;
      await recordDose({
        medicationId: task.medicationId,
        data: {
          ...doseData,
          medicationDoseId: task.id,
        },
      }).unwrap();
      toast.success(`Recorded ${task.title} as taken.`);
      setPendingDose(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not record this dose."));
    }
  }

  return (
    <article
      ref={cardRef}
      className="flex h-full min-h-0 flex-col rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-6 2xl:col-span-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <img
            src="/images/dashboard/status-check.svg"
            alt=""
            className="h-6 w-6"
          />
          Today&apos;s Medications
        </h2>
        {doseRows.length > 0 ? (
          <span className="text-sm font-semibold text-[#16803B]">
            {completed} of {total} Completed
          </span>
        ) : null}
      </div>
      <div
        className={`mt-5 min-h-0 flex-1 pr-1 ${doseRows.length > 0 ? "welluna-card-scrollbar max-h-[352px] space-y-2 overflow-y-auto" : "flex items-center justify-center"}`}
      >
        {(careLoadLoading || medicationsLoading) && !doseRows.length ? (
          <p className="py-4 text-sm text-[#5C6D5F]">
            Loading today&apos;s medications...
          </p>
        ) : !doseRows.length ? (
          <div className="rounded-xl border border-dashed border-[#D7E3DA] bg-[#FBFDFC] px-4 py-8 text-center">
            <p className="text-sm font-semibold text-[#24352D]">No medications scheduled for today</p>
            <p className="mt-1 text-sm text-[#789087]">Today&apos;s doses will appear here when they are scheduled.</p>
          </div>
        ) : null}
        {doseRows.map((task) => (
          <div
            key={task.id}
            className="flex min-h-[64px] flex-wrap items-center gap-3 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2"
          >
            <span className="w-[5.5rem] shrink-0 whitespace-nowrap text-center text-sm font-semibold leading-5 text-[#16803B]">
              {task.date ? (
                <>
                  <span className="block text-[#1a2e22]">{task.date}</span>
                  <span className="block">{task.time}</span>
                </>
              ) : (
                task.time
              )}
            </span>
            <span className="h-9 border-l border-[#E5E7EB]" />
            <img
              src={`/images/dashboard/${task.icon}`}
              alt=""
              className="h-7 w-7 shrink-0"
            />
            <span className="min-w-0 flex-1">
              {/* The title is now the way through to the full record. The action button
                  stopped navigating when it started saving, and dropping that route
                  altogether would leave the detail page unreachable from the dashboard. */}
              {task.medicationId ? (
                <Link
                  href={`${medicationRoutes.detail(task.medicationId)}${profileId ? `?profileId=${encodeURIComponent(profileId)}` : ""}`}
                  className="block text-sm font-semibold tracking-[-0.01em] hover:text-[#16803B] hover:underline"
                >
                  {task.title}
                </Link>
              ) : (
                <span className="block text-sm font-semibold tracking-[-0.01em]">
                  {task.title}
                </span>
              )}
              <span className="block text-xs tracking-[-0.02em] text-[#5C6D5F]">
                {task.detail}
              </span>
            </span>
            <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">
              <span
                className={`inline-flex h-8 items-center rounded-md px-2.5 text-[11px] font-semibold ${medicationTone[task.medicationStatus!]}`}
              >
                {task.medicationStatus}
              </span>
              <button
                type="button"
                disabled={recordDoseState.isLoading}
                onClick={() => setPendingDose(task)}
                className={`h-8 rounded-md px-2.5 text-[11px] font-semibold transition hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-60 ${markTakenButtonClass}`}
              >
                Mark as taken
              </button>
            </div>
          </div>
        ))}
      </div>
      {doseRows.length > 0 ? (
        <Link
          href={medicationRoutes.list}
          className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-sm font-semibold text-[#16803B] transition hover:border-[#B8CDBD] hover:bg-[#F8FAFC]"
        >
          View All Medications
        </Link>
      ) : null}

      {pendingDose ? (
        <RecordDoseDialog
          open
          medicationId={pendingDose.medicationId!}
          doseId={pendingDose.id}
          isPending={recordDoseState.isLoading}
          onCancel={() => setPendingDose(null)}
          onConfirm={(data) => void confirmDose(pendingDose, data)}
        />
      ) : null}
    </article>
  );
}
