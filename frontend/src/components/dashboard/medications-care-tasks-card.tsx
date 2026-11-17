"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type {
  DashboardTask,
  MedicationStatus,
  TaskStatus,
} from "./dashboard-card-types";
import { medicationRoutes } from "@/lib/routes";
import { getApiErrorMessage, isApiStatus } from "@/lib/api-client";
import { toast } from "sonner";
import {
  useGetMedicationsQuery,
  useRecordDoseMutation,
} from "@/store/api/medicationsApi";
import { useTodayCareLoad } from "./use-today-care-load";
import { formatMedicationDay, formatMedicationTime } from "@/lib/medication-time";

const medicationTone: Record<MedicationStatus, string> = {
  Due: "border border-[#B8D9C2] bg-[#EBF4EE] text-[#2D6A4F]",
  Missed: "border border-[#E4B4AD] bg-[#FDF4F2] text-[#9B4336]",
};
const markTakenButtonClass =
  "border border-[#16803B] bg-[#16803B] text-white shadow-[0_2px_5px_rgba(22,128,59,0.2)] hover:bg-white hover:text-[#16803B] hover:shadow-[0_4px_8px_rgba(22,128,59,0.24)]";

/**
 * What still needs doing today, earliest first.
 *
 * Care tasks used to be listed here too, under one heading, and the mix was the problem.
 * A dose row's left column is a clock time and a care task's is a date, so a 9:00 AM dose,
 * a task reading "Nov 6" and a 9:00 PM dose sat in a column that no longer read as a
 * schedule at all. Care tasks have their own tab on the Appointments page; this one is
 * medications.
 *
 * ## It is a to-do list, not a record
 *
 * Only outstanding doses appear — today's, and anything missed in the last 24 hours. The
 * moment a dose is marked taken it leaves, because it is no longer something to do; the
 * Medications page keeps it, with who marked it and when.
 *
 * It used to render every dose the day's query returned, actioned or not, and derive the
 * badge as `missed ? 'Missed' : 'Due'`. A dose that had just been taken was not missed, so
 * it was labelled **Due** — the same row, still sitting there, now claiming the opposite of
 * what had just happened — and its "Mark as taken" button was still live, so pressing it
 * again produced "That dose has already been recorded."
 */
export function MedicationsCareTasksCard({ profileId }: { profileId: string }) {
  const cardRef = useRef<HTMLElement>(null);
  /**
   * The dose currently being written, if any.
   *
   * Per row rather than a single global flag: disabling every button while one is in flight
   * made the whole list feel stuck, and leaving them all enabled let a second click land
   * before the first had come back.
   */
  const [savingDoseId, setSavingDoseId] = useState<string | null>(null);

  const { doses: dueDoses, todayDoses, completed, isLoading: careLoadLoading } = useTodayCareLoad(profileId);
  const { data: medications = [], isLoading: medicationsLoading } =
    useGetMedicationsQuery({ profileId, isActive: true }, { skip: !profileId });

  // Writes through the same endpoint the Medications page uses, and its `invalidatesTags`
  // already cover both lists — which is what keeps the two views in step without this card
  // having to know the other exists.
  const [recordDose] = useRecordDoseMutation();

  const doseRows = useMemo<DashboardTask[]>(() => {
    const medicationById = new Map(medications.map((medication) => [medication.id, medication]));
    return dueDoses.map((dose) => {
      const medication = medicationById.get(dose.medicationId);
      // Every row here is outstanding — the hook has already dropped the rest — so the only
      // question left is whether its time has gone.
      const status: TaskStatus = dose.isMissed ? 'Missed' : 'Pending';
      return {
        id: dose.id,
        medicationId: dose.medicationId,
        // Date as well as time, and written exactly as the Appointments card beside it
        // writes them. A row carrying only "9:00 PM" looked out of order whenever the dose
        // belonged to another day, because nothing on it said which day that was.
        date: formatMedicationDay(dose.scheduledAt),
        time: formatMedicationTime(dose.scheduledAt),
        title: dose.medicationName ?? medication?.name ?? 'Medication',
        detail: medication?.dosage ?? dose.notes ?? 'Dose details unavailable',
        icon: 'pills.svg',
        status,
        medicationStatus: (status === 'Missed' ? 'Missed' : 'Due') as MedicationStatus,
      };
    });
  }, [medications, dueDoses]);

  // Counted over the whole day rather than over the list below it, which now holds only
  // what is outstanding. "4 of 6 Completed" has to keep counting the four that have gone.
  const total = todayDoses.length;

  /**
   * One click, one dose.
   *
   * No confirmation dialog on this screen. Marking a dose taken from a dashboard is a
   * statement of fact about something that has already happened, and the dialog that used
   * to open here asked for a time and a note before it would accept it — four interactions
   * for the commonest action in the product. The Medications page still offers the dialog
   * for the cases that need one: a dose taken at an unusual hour, or one worth a note.
   */
  async function markTaken(task: DashboardTask) {
    if (!task.medicationId || savingDoseId) return;

    setSavingDoseId(task.id);
    try {
      await recordDose({
        medicationId: task.medicationId,
        data: { medicationDoseId: task.id, takenAt: new Date().toISOString() },
      }).unwrap();
      toast.success(`Recorded ${task.title} as taken.`);
    } catch (error) {
      /*
        409 means somebody else got there first — the other caregiver on this profile tapped
        the same dose a moment earlier, or the same person double-tapped. The dose is taken
        either way, which is what was wanted, so saying so is more honest than reporting a
        failure. The list refreshes on the invalidation the mutation already fired and the
        row leaves.
      */
      if (isApiStatus(error, 409)) {
        toast.success(`${task.title} was already recorded as taken.`);
      } else {
        toast.error(getApiErrorMessage(error, "Could not record this dose."));
      }
    } finally {
      setSavingDoseId(null);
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
        {total > 0 ? (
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
          /* Two different empty states. "Nothing scheduled" and "all of it done" are not
             the same news, and showing the first to somebody who has just finished the
             day's doses reads as though the list had lost them. */
          <div className="rounded-xl border border-dashed border-[#D7E3DA] bg-[#FBFDFC] px-4 py-8 text-center">
            {total > 0 ? (
              <>
                <p className="text-sm font-semibold text-[#24352D]">All of today&apos;s doses are recorded</p>
                <p className="mt-1 text-sm text-[#789087]">
                  {completed} of {total} taken. The full record is on the Medications page.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-[#24352D]">No medications scheduled for today</p>
                <p className="mt-1 text-sm text-[#789087]">Today&apos;s doses will appear here when they are scheduled.</p>
              </>
            )}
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
                disabled={savingDoseId !== null}
                onClick={() => void markTaken(task)}
                className={`h-8 rounded-md px-2.5 text-[11px] font-semibold transition hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-60 ${markTakenButtonClass}`}
              >
                {savingDoseId === task.id ? "Recording..." : "Mark as taken"}
              </button>
            </div>
          </div>
        ))}
      </div>
      {total > 0 ? (
        <Link
          href={medicationRoutes.list}
          className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-sm font-semibold text-[#16803B] transition hover:border-[#B8CDBD] hover:bg-[#F8FAFC]"
        >
          View All Medications
        </Link>
      ) : null}
    </article>
  );
}
