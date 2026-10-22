'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { SkeletonAnnounce, SkeletonForm } from '@/components/shared/skeleton';
import { TodoForm } from '@/components/todos/todo-form';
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

export default function EditTodoPage() {
  const params = useParams<{ id: string }>();
  const todoId = params?.id?.trim() ?? '';
  const { data: todo, isLoading, isError } = useGetTodoQuery(todoId, { skip: !todoId });

  if (!todoId) return <TaskLoadError message="We could not find that task." />;

  return (
    <main className="mx-auto w-full max-w-4xl pb-12 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <header>
        <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">Edit task</h1>
        <p className="mt-2 text-base leading-7 text-[#748A80] sm:text-[18px]">
          Update the details, assignment, and due date in one place
        </p>
      </header>

      <div className="mt-7">
        {isLoading ? (
          <>
            <SkeletonAnnounce label="Loading task" />
            <SkeletonForm fields={6} />
          </>
        ) : isError || !todo ? (
          <TaskLoadError message="We could not load that task." />
        ) : (
          <TodoForm mode="edit" profileId={todo.profileId} profileName={todo.profileName} todo={todo} />
        )}
      </div>

      {todo ? (
        <p className="mt-8 text-center text-sm text-[#5C6D5F]">
          <Link href={todoRoutes.detail(todo.id)} className="font-medium text-[#315C42] underline-offset-2 hover:underline">
            Back to task
          </Link>
        </p>
      ) : null}
    </main>
  );
}
