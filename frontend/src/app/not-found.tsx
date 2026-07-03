import Link from 'next/link';
import { authRoutes } from '@/lib/routes';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F3EEE8] px-4 py-12">
      <section className="w-full max-w-xl rounded-[1.75rem] border border-[#E8E0D8] bg-white p-8 text-center shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7BAE8A]">Welluna</p>
        <h1 className="mt-4 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-5xl font-medium text-[#1A2E22]">404</h1>
        <h2 className="mt-3 text-2xl font-semibold text-[#1A2E22]">Page not found</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[#5C6D5F]">
          The page you are looking for may have moved, or the address may have been typed incorrectly.
        </p>
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href={authRoutes.dashboard}
            className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-[#7BAE8A] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4A7A5C]"
          >
            Back to dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-[#E8E0D8] bg-[#FDF8F4] px-6 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]"
          >
            Go home
          </Link>
        </div>
      </section>
    </main>
  );
}
