'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { TodoDetailView } from '@/components/todos/todo-detail-view';
import { todoRoutes } from '@/lib/routes';
import { useGetTodoQuery } from '@/store/api/todosApi';

export default function TodoDetailPage() {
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

  return <TodoDetailView todo={todo} />;
}
