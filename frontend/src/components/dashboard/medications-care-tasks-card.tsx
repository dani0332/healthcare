'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { DashboardTask, MedicationStatus, TaskStatus } from './dashboard-card-types';
import { useGetUpcomingDosesQuery } from '@/store/api/medicationsApi';
import { useGetTodosQuery } from '@/store/api/todosApi';

const statuses: TaskStatus[] = ['Pending', 'Missed', 'Completed', 'Skipped'];
const tone: Record<TaskStatus, string> = {
  Pending: 'bg-[#FDECEF] text-[#E34B63]',
  Missed: 'bg-[#FEF0E3] text-[#F07825]',
  Completed: 'bg-[#EAF6EE] text-[#21844A]',
  Skipped: 'bg-[#EFEFEF] text-[#777777]',
};
const medicationTone: Record<MedicationStatus, string> = {
  Due: 'bg-[#EAF6EE] text-[#21844A]',
  Missed: 'bg-[#FDECEF] text-[#D91C1C]',
};
const markTakenButtonClass = 'border border-[#16803B] bg-[#16803B] text-white shadow-[0_2px_5px_rgba(22,128,59,0.2)] hover:bg-white hover:text-[#16803B] hover:shadow-[0_4px_8px_rgba(22,128,59,0.24)]';

export function MedicationsCareTasksCard({ initialTasks, profileId }: { initialTasks: DashboardTask[]; profileId: string }) {
  const cardRef = useRef<HTMLElement>(null);
  const router = useRouter();
  const [tasks, setTasks] = useState(initialTasks);
  const [openStatusId, setOpenStatusId] = useState<string | null>(null);
  const [openActionsId, setOpenActionsId] = useState<string | null>(null);
  const { data: upcomingData, isLoading: dosesLoading } = useGetUpcomingDosesQuery({ profileId, count: 20, includeMissed: true }, { skip: !profileId });
  const { data: todos = [], isLoading: todosLoading } = useGetTodosQuery({ profileId }, { skip: !profileId });

  const displayTasks = useMemo<DashboardTask[]>(() => {
    const localByName = new Map(initialTasks.map((task) => [task.title.toLowerCase(), task]));
    const doses = (upcomingData?.doses ?? []).map((dose) => {
      const local = localByName.get((dose.medicationName ?? '').toLowerCase());
      const status: TaskStatus = dose.takenAt ? 'Completed' : dose.skipped ? 'Skipped' : dose.isMissed ? 'Missed' : 'Pending';
      return { id: dose.id, medicationId: dose.medicationId, time: dose.scheduledAt ? new Date(dose.scheduledAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'Time unavailable (local)', title: dose.medicationName ?? 'Medication (API)', detail: local?.detail ? `${local.detail} (local)` : 'Dose details unavailable (API)', icon: local?.icon ?? 'medication-green.svg', status, medicationStatus: (status === 'Missed' ? 'Missed' : 'Due') as MedicationStatus };
    });
    const careTasks = todos.map((todo) => ({ id: todo.id, time: todo.dueDate ? new Date(`${todo.dueDate}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Time unavailable (local)', title: `${todo.title} (API)`, detail: todo.description ?? 'Task details unavailable (API)', icon: 'status-check.svg', status: todo.status === 'completed' ? 'Completed' : todo.status === 'cancelled' ? 'Skipped' : 'Pending' } as DashboardTask));
    return [...doses, ...careTasks];
  }, [initialTasks, todos, upcomingData]);
  const tasksToRender = displayTasks.length ? displayTasks : initialTasks.map((task) => ({ ...task, title: `${task.title} (local)`, detail: `${task.detail || 'Details unavailable'} (local)` }));

  useEffect(() => {
    if (openStatusId === null && openActionsId === null) return;
    const closeMenus = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest('button,[role="listbox"]')) {
        setOpenStatusId(null);
        setOpenActionsId(null);
      }
    };
    document.addEventListener('mousedown', closeMenus);
    return () => document.removeEventListener('mousedown', closeMenus);
  }, [openStatusId, openActionsId]);

  function updateStatus(id: string, status: TaskStatus) {
    setTasks((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
    setOpenStatusId(null);
  }

  function openMedication(task: DashboardTask) {
    if (!task.medicationId) return;
    const query = profileId ? `?profileId=${encodeURIComponent(profileId)}` : '';
    router.push(`/medications/${encodeURIComponent(task.medicationId)}${query}`);
  }

  function isMedication(task: DashboardTask) {
    return task.medicationStatus !== undefined;
  }

  return (
    <article ref={cardRef} className="rounded-2xl border border-[#E5E7EB] bg-white p-6 lg:col-span-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-2 text-base font-semibold"><img src="/images/dashboard/status-check.svg" alt="" className="h-6 w-6" />Today&apos;s Medications &amp; Care Tasks</h2>
        <span className="text-sm font-semibold text-[#16803B]">{tasksToRender.filter((task) => task.status === 'Completed').length} of {tasksToRender.length} Completed</span>
      </div>
      <div className="mt-5 space-y-2">
        {(dosesLoading || todosLoading) && !displayTasks.length ? <p className="py-4 text-sm text-[#5C6D5F]">Loading today&apos;s medications and care tasks...</p> : null}
        {tasksToRender.map((task) => (
          <div key={task.id} className="flex min-h-[64px] items-center gap-3 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2">
            <span className="w-14 shrink-0 text-center text-sm font-semibold leading-[1.3] text-[#16803B]">{task.time}</span>
            <span className="h-9 border-l border-[#E5E7EB]" />
            <img src={`/images/dashboard/${task.icon}`} alt="" className="h-7 w-7 shrink-0" />
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold tracking-[-0.01em]">{task.title}</span><span className="block text-xs tracking-[-0.02em] text-[#5C6D5F]">{task.detail}</span></span>
            {isMedication(task) ? (
              <div className="flex shrink-0 items-center gap-2">
                <span className={`inline-flex h-8 items-center rounded-md px-2.5 text-[11px] font-semibold ${medicationTone[task.medicationStatus!]}`}>{task.medicationStatus}</span>
                <button type="button" onClick={() => openMedication(task)} className={`h-8 rounded-md px-2.5 text-[11px] font-semibold transition hover:-translate-y-px ${markTakenButtonClass}`}>Mark as taken</button>
              </div>
            ) : (
              <div className="relative shrink-0">
                <button type="button" aria-haspopup="listbox" aria-expanded={openStatusId === task.id} onClick={() => { setOpenActionsId(null); setOpenStatusId(openStatusId === task.id ? null : task.id); }} className={`inline-flex w-fit items-center gap-2 rounded px-3 py-1.5 text-xs ${tone[task.status]}`}>
                  <span>{task.status}</span><img src="/images/dashboard/arrow-icon.svg" alt="" aria-hidden className={`h-2 w-2 transition-transform ${openStatusId === task.id ? 'rotate-180' : ''}`} />
                </button>
                {openStatusId === task.id ? <div role="listbox" className="absolute right-0 top-full z-20 mt-1 w-32 overflow-hidden rounded-lg border border-[#E5E7EB] bg-white p-2 shadow-[0_8px_20px_rgba(0,0,0,0.12)]">{statuses.map((status) => <button key={status} type="button" role="option" aria-selected={task.status === status} onClick={() => updateStatus(task.id, status)} className={`mb-1 block w-full rounded px-2 py-1.5 text-left text-xs last:mb-0 ${tone[status]}`}>{status}</button>)}</div> : null}
              </div>
            )}
            {!isMedication(task) ? (
              <div className="relative shrink-0">
                <button type="button" aria-label={`More actions for ${task.title}`} aria-expanded={openActionsId === task.id} onClick={() => { setOpenStatusId(null); setOpenActionsId(openActionsId === task.id ? null : task.id); }} className="px-1 text-lg leading-none">•••</button>
                {openActionsId === task.id ? <div className="absolute right-0 top-full z-20 mt-1 w-28 rounded border border-[#E5E7EB] bg-white p-1 shadow-lg"><button type="button" className="block w-full rounded px-3 py-2 text-left text-xs hover:bg-[#F8FAFC]">Edit</button><button type="button" className="block w-full rounded px-3 py-2 text-left text-xs text-[#D91C1C] hover:bg-[#FDECEC]">Delete</button></div> : null}
              </div>
            ) : null}
          </div>
        ))}
      </div>
      <button type="button" className="mt-6 h-12 w-full rounded-xl border border-[#E5E7EB] bg-white text-sm font-semibold text-[#16803B] transition hover:border-[#B8CDBD] hover:bg-[#F8FAFC]">View All Medication &amp; Tasks</button>
    </article>
  );
}
