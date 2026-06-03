'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { TodoForm } from '@/components/todos/todo-form';
import { todoRoutes } from '@/lib/routes';
import { useGetTodoQuery } from '@/store/api/todosApi';

export default function EditTodoPage() {
  const params = useParams<{ id: string }>();
  const todoId = params?.id?.trim() ?? '';
  const { data: todo, isLoading, isError } = useGetTodoQuery(todoId, {
    skip: !todoId,
  });

  if (!todoId) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#5c6d5f]">We could not find that task.</p>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#5c6d5f]">Loading task...</p>
      </section>
    );
  }

  if (isError || !todo) {
    return (
      <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#9b4336]">We could not load that task.</p>
        <Link
          href={todoRoutes.list}
          className="mt-4 inline-flex rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
        >
          Back to tasks
        </Link>
      </section>
    );
  }

  return (
    <div className="w-full">
      <div className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 3 coordination</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22]">
          Edit task
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
          Update the task details, assignment, and due date without leaving the secure workspace.
        </p>

        <div className="mt-6 rounded-[1.5rem] border border-[#efe7de] bg-[#fbf8f4] p-5">
          <TodoForm mode="edit" profileId={todo.profileId} profileName={todo.profileName} todo={todo} />
        </div>

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href={todoRoutes.detail(todo.id)} className="font-medium text-[#45785A] underline-offset-2 hover:underline">
            Back to task
          </Link>
        </p>
      </div>
    </div>
  );
}
