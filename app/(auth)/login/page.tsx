import { signIn } from "@/app/actions/auth";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const error = readParam(params.error);
  const timedOut = readParam(params.timeout) === "1";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6">
      <h1 className="text-3xl font-semibold text-slate-900">Welcome back</h1>
      <p className="mt-2 text-sm text-slate-600">
        Log in to continue coordinating care securely.
      </p>

      {(error || timedOut) && (
        <p className="mt-4 rounded-md bg-rose-50 p-3 text-sm text-rose-700">
          {timedOut ? "Session ended after 15 minutes of inactivity." : error}
        </p>
      )}

      <form action={signIn} className="mt-6 space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="email">
            Email
          </label>
          <input
            required
            id="email"
            name="email"
            type="email"
            className="w-full rounded-md border border-slate-300 px-3 py-2"
            autoComplete="email"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="password">
            Password
          </label>
          <input
            required
            id="password"
            name="password"
            type="password"
            className="w-full rounded-md border border-slate-300 px-3 py-2"
            autoComplete="current-password"
          />
        </div>

        <button
          type="submit"
          className="w-full rounded-md bg-[#7BAE8A] px-4 py-2 font-medium text-white hover:opacity-90"
        >
          Log In
        </button>
      </form>

      <p className="mt-4 text-sm text-slate-600">
        New to KinCare?{" "}
        <a href="/signup" className="font-medium text-[#45785A] underline">
          Create an account
        </a>
      </p>
    </main>
  );
}
