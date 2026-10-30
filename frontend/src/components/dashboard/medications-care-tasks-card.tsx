"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type {
  DashboardTask,
  MedicationStatus,
  TaskStatus,
} from "./dashboard-card-types";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RecordDoseDialog } from "@/components/medications/record-dose-dialog";
import { medicationRoutes, todoRoutes } from "@/lib/routes";
import { getApiErrorMessage } from "@/lib/api-client";
import {
  useGetMedicationsQuery,
  useGetUpcomingDosesQuery,
  useRecordDoseMutation,
} from "@/store/api/medicationsApi";
import {
  useDeleteTodoMutation,
  useGetTodosQuery,
  useUpdateTodoMutation,
} from "@/store/api/todosApi";
import type { TodoStatus } from "@/types/todos";
import type { MedicationDoseInput } from "@/types/medications";
import { formatMedicationTime } from "@/lib/medication-time";

/**
 * The statuses a care task can actually be saved as.
 *
 * This list used to be the four display labels, "Missed" among them — but a todo has no
 * missed state on the server, so picking it changed the pill and nothing else. Every option
 * here maps to a real `TodoStatus`, so what the menu offers is what gets written.
 */
const todoStatusOptions: { label: string; value: TodoStatus }[] = [
  { label: "Pending", value: "pending" },
  { label: "In progress", value: "in_progress" },
  { label: "Completed", value: "completed" },
  { label: "Skipped", value: "cancelled" },
];
const tone: Record<TaskStatus, string> = {
  Pending: "border border-[#F2A97E]/60 bg-[#FFF5EE] text-[#8B4A24]",
  Missed: "border border-[#E4B4AD] bg-[#FDF4F2] text-[#9B4336]",
  Completed: "border border-[#B8D9C2] bg-[#EBF4EE] text-[#2D6A4F]",
  Skipped: "border border-[#DCE4DE] bg-[#F5F8F6] text-[#5C6D5F]",
};
const todoOptionTone: Record<TodoStatus, string> = {
  pending: tone.Pending,
  in_progress: "border border-[#F2A97E]/60 bg-[#FFF5EE] text-[#8B4A24]",
  completed: tone.Completed,
  cancelled: tone.Skipped,
};
const medicationTone: Record<MedicationStatus, string> = {
  Due: "border border-[#B8D9C2] bg-[#EBF4EE] text-[#2D6A4F]",
  Missed: "border border-[#E4B4AD] bg-[#FDF4F2] text-[#9B4336]",
};
const markTakenButtonClass =
  "border border-[#16803B] bg-[#16803B] text-white shadow-[0_2px_5px_rgba(22,128,59,0.2)] hover:bg-white hover:text-[#16803B] hover:shadow-[0_4px_8px_rgba(22,128,59,0.24)]";

/** What an open confirmation is waiting on. Null when nothing is pending. */
type PendingAction =
  | { kind: "dose"; task: DashboardTask }
  | { kind: "todo"; task: DashboardTask; status: TodoStatus }
  | { kind: "delete"; task: DashboardTask };

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
export function MedicationsCareTasksCard({ profileId }: { profileId: string }) {
  const cardRef = useRef<HTMLElement>(null);
  const router = useRouter();
  const [openStatusId, setOpenStatusId] = useState<string | null>(null);
  const [openActionsId, setOpenActionsId] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [actionsMenuPosition, setActionsMenuPosition] = useState({
    top: 0,
    left: 0,
  });
  const { data: upcomingData, isLoading: dosesLoading } =
    useGetUpcomingDosesQuery(
      { profileId, count: 20, includeMissed: true },
      { skip: !profileId },
    );
  const { data: medications = [], isLoading: medicationsLoading } =
    useGetMedicationsQuery({ profileId, isActive: true }, { skip: !profileId });
  const { data: todos = [], isLoading: todosLoading } = useGetTodosQuery(
    { profileId },
    { skip: !profileId },
  );

  // These write through the same endpoints the Medications and Care Tasks pages use, and
  // their `invalidatesTags` already cover both lists — which is what keeps the three views
  // in step without this card having to know the other two exist.
  const [recordDose, recordDoseState] = useRecordDoseMutation();
  const [updateTodo, updateTodoState] = useUpdateTodoMutation();
  const [deleteTodo, deleteTodoState] = useDeleteTodoMutation();
  const isSaving =
    recordDoseState.isLoading ||
    updateTodoState.isLoading ||
    deleteTodoState.isLoading;

  const displayTasks = useMemo<DashboardTask[]>(() => {
    const today = getTodayDate();
    const medicationById = new Map(medications.map((medication) => [medication.id, medication]));
    const doses = (upcomingData?.doses ?? []).filter((dose) => dose.scheduledAt?.slice(0, 10) === today).map((dose) => {
      const medication = medicationById.get(dose.medicationId);
      const status: TaskStatus = dose.takenAt ? 'Completed' : dose.skipped ? 'Skipped' : dose.isMissed ? 'Missed' : 'Pending';
      return {
        id: dose.id,
        medicationId: dose.medicationId,
        time: formatMedicationTime(dose.scheduledAt),
        title: dose.medicationName ?? medication?.name ?? 'Medication',
        detail: medication?.notes ?? dose.notes ?? 'Dose details unavailable',
        icon: 'pills.svg',
        status,
        medicationStatus: (status === 'Missed' ? 'Missed' : 'Due') as MedicationStatus
      };
    });
    const careTasks = todos
      .filter((todo) => todo.dueDate === today && (todo.status === 'pending' || todo.status === 'in_progress'))
      .map((todo) => ({
        id: todo.id,
        time: todo.dueDate ? new Date(`${todo.dueDate}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Time unavailable',
        title: todo.title,
        detail: todo.description ?? 'Task details unavailable',
        icon: 'careTaskIcon.svg',
        status: 'Pending',
      } as DashboardTask));
    return [...doses, ...careTasks];
  }, [medications, todos, upcomingData]);
  const tasksToRender = displayTasks;

  useEffect(() => {
    if (openStatusId === null && openActionsId === null) return;
    const closeMenus = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest('button,[role="listbox"]')) {
        setOpenStatusId(null);
        setOpenActionsId(null);
      }
    };
    document.addEventListener("mousedown", closeMenus);
    return () => document.removeEventListener("mousedown", closeMenus);
  }, [openStatusId, openActionsId]);

  /**
   * Save a care task's status.
   *
   * Completing one is confirmed first; the rest apply straight away. A task marked done is
   * what another family member reads as "this is handled" and stops checking, so it is the
   * one worth a second press. Moving something back to pending costs nobody anything.
   */
  function chooseTodoStatus(task: DashboardTask, status: TodoStatus) {
    setOpenStatusId(null);
    if (status === "completed") {
      setPending({ kind: "todo", task, status });
      return;
    }
    void saveTodoStatus(task, status);
  }

  async function saveTodoStatus(task: DashboardTask, status: TodoStatus) {
    try {
      await updateTodo({ todoId: task.id, data: { status } }).unwrap();
      toast.success(
        status === "completed"
          ? `Marked "${task.title}" as completed.`
          : "Care task updated.",
      );
      setPending(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not update this care task."));
    }
  }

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
      setPending(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not record this dose."));
    }
  }

  async function confirmDelete(task: DashboardTask) {
    try {
      await deleteTodo(task.id).unwrap();
      toast.success("Care task deleted.");
      setPending(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not delete this care task."));
    }
  }

  function toggleActions(id: string, button: HTMLButtonElement) {
    if (openActionsId === id) {
      setOpenActionsId(null);
      return;
    }

    const rect = button.getBoundingClientRect();
    const menuWidth = 112;
    const menuHeight = 76;
    const gap = 4;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth),
    );
    const top =
      rect.bottom + menuHeight + gap <= window.innerHeight - 8
        ? rect.bottom + gap
        : Math.max(8, rect.top - menuHeight - gap);
    setActionsMenuPosition({ top, left });
    setOpenStatusId(null);
    setOpenActionsId(id);
  }

  function isMedication(task: DashboardTask) {
    return task.medicationStatus !== undefined;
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
          Today&apos;s Medications &amp; Care Tasks
        </h2>
        {tasksToRender.length > 0 ? (
          <span className="text-sm font-semibold text-[#16803B]">
            {tasksToRender.filter((task) => task.status === "Completed").length}{" "}
            of {tasksToRender.length} Completed
          </span>
        ) : null}
      </div>
      <div
        className={`mt-5 min-h-0 flex-1 pr-1 ${tasksToRender.length > 0 ? "welluna-card-scrollbar max-h-[352px] space-y-2 overflow-y-auto" : "flex items-center justify-center"}`}
      >
        {(dosesLoading || medicationsLoading || todosLoading) &&
        !displayTasks.length ? (
          <p className="py-4 text-sm text-[#5C6D5F]">
            Loading today&apos;s medications and care tasks...
          </p>
        ) : !tasksToRender.length ? (
          <div className="rounded-xl border border-dashed border-[#D7E3DA] bg-[#FBFDFC] px-4 py-8 text-center">
            <p className="text-sm font-semibold text-[#24352D]">No medications or care tasks scheduled for today</p>
            <p className="mt-1 text-sm text-[#789087]">Today&apos;s medications and care tasks will appear here when they are scheduled.</p>
          </div>
        ) : null}
        {tasksToRender.map((task) => (
          <div
            key={task.id}
            className="flex min-h-[64px] flex-wrap items-center gap-3 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2"
          >
            <span className="w-14 shrink-0 text-center text-sm font-semibold leading-[1.3] text-[#16803B]">
              {task.time}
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
            {isMedication(task) ? (
              <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">
                <span
                  className={`inline-flex h-8 items-center rounded-md px-2.5 text-[11px] font-semibold ${medicationTone[task.medicationStatus!]}`}
                >
                  {task.medicationStatus}
                </span>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setPending({ kind: "dose", task })}
                  className={`h-8 rounded-md px-2.5 text-[11px] font-semibold transition hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-60 ${markTakenButtonClass}`}
                >
                  Mark as taken
                </button>
              </div>
            ) : (
              <div className="relative shrink-0">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={openStatusId === task.id}
                  disabled={isSaving}
                  onClick={() => {
                    setOpenActionsId(null);
                    setOpenStatusId(openStatusId === task.id ? null : task.id);
                  }}
                  className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-60 ${tone[task.status]}`}
                >
                  <span>{task.status}</span>
                  <img
                    src="/images/dashboard/arrow-icon.svg"
                    alt=""
                    aria-hidden
                    className={`h-2 w-2 transition-transform ${openStatusId === task.id ? "rotate-180" : ""}`}
                  />
                </button>
                {openStatusId === task.id ? (
                  <div
                    role="listbox"
                    className="absolute right-0 top-full z-20 mt-1 w-32 overflow-hidden rounded-lg border border-[#E5E7EB] bg-white p-2 shadow-[0_8px_20px_rgba(0,0,0,0.12)]"
                  >
                    {todoStatusOptions.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={task.status === option.label}
                        onClick={() => chooseTodoStatus(task, option.value)}
                        className={`mb-1 block w-full rounded px-2 py-1.5 text-left text-xs last:mb-0 ${todoOptionTone[option.value]}`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
            {!isMedication(task) ? (
              <div className="relative shrink-0">
                <button
                  type="button"
                  aria-label={`More actions for ${task.title}`}
                  aria-expanded={openActionsId === task.id}
                  onClick={(event) =>
                    toggleActions(task.id, event.currentTarget)
                  }
                  className="px-1 text-lg leading-none"
                >
                  •••
                </button>
                {openActionsId === task.id && typeof document !== "undefined"
                  ? createPortal(
                      <div
                        className="fixed z-50 w-28 rounded border border-[#E5E7EB] bg-white p-1 shadow-[0_8px_20px_rgba(0,0,0,0.12)]"
                        style={actionsMenuPosition}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionsId(null);
                            router.push(todoRoutes.edit(task.id));
                          }}
                          className="block w-full rounded px-3 py-2 text-left text-xs hover:bg-[#F8FAFC]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionsId(null);
                            setPending({ kind: "delete", task });
                          }}
                          className="block w-full rounded px-3 py-2 text-left text-xs text-[#D91C1C] hover:bg-[#FDECEC]"
                        >
                          Delete
                        </button>
                      </div>,
                      document.body,
                    )
                  : null}
              </div>
            ) : null}
          </div>
        ))}
      </div>
      {tasksToRender.length > 0 ? (
        <Link
          href={medicationRoutes.list}
          className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-sm font-semibold text-[#16803B] transition hover:border-[#B8CDBD] hover:bg-[#F8FAFC]"
        >
          View All Medication &amp; Tasks
        </Link>
      ) : null}

      {pending?.kind === "dose" ? (
        <RecordDoseDialog
          open
          medicationId={pending.task.medicationId!}
          doseId={pending.task.id}
          isPending={recordDoseState.isLoading}
          onCancel={() => setPending(null)}
          onConfirm={(data) => void confirmDose(pending.task, data)}
        />
      ) : null}
      {pending?.kind === "todo" ? (
        <ConfirmDialog
          title="Mark this task as completed?"
          body={`"${pending.task.title}" will show as completed for everyone in this care circle.`}
          confirmLabel="Yes, mark completed"
          isPending={updateTodoState.isLoading}
          onConfirm={() => void saveTodoStatus(pending.task, pending.status)}
          onCancel={() => setPending(null)}
        />
      ) : null}
      {pending?.kind === "delete" ? (
        <ConfirmDialog
          title="Delete this care task?"
          body={`"${pending.task.title}" will be removed for everyone in this care circle. This cannot be undone.`}
          confirmLabel="Delete task"
          isPending={deleteTodoState.isLoading}
          onConfirm={() => void confirmDelete(pending.task)}
          onCancel={() => setPending(null)}
        />
      ) : null}
    </article>
  );
}
