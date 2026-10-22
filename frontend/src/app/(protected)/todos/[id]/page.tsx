'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { SkeletonAnnounce, SkeletonCard, SkeletonPageHeader, SkeletonStatTiles } from '@/components/shared/skeleton';
import { TodoDetailView } from '@/components/todos/todo-detail-view';
import { todoRoutes } from '@/lib/routes';
import { useGetTodoQuery } from '@/store/api/todosApi';

function TaskLoadError({ message }: { message: string }) {
  return (
    <section className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-6">
      <p className="text-sm text-[#A9293D]">{message}</p>
      <Link
        href={todoRoutes.list}
        className="mt-4 inline-flex h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F]"
      >
        Back to tasks
      </Link>
    </section>
  );
}

export default function TodoDetailPage() {
  const params = useParams<{ id: string }>();
  const todoId = params?.id?.trim() ?? '';
  const { data: todo, isLoading, isError } = useGetTodoQuery(todoId, { skip: !todoId });

  if (!todoId) return <TaskLoadError message="We could not find that task." />;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <SkeletonAnnounce label="Loading task" />
        <SkeletonPageHeader />
        <SkeletonStatTiles count={4} />
        <SkeletonCard rows={4} />
      </div>
    );
  }

  if (isError || !todo) return <TaskLoadError message="We could not load that task." />;

  return <TodoDetailView todo={todo} />;
}
