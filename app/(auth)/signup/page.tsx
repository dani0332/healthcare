import { signUp } from "@/app/actions/auth";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SignupPage({ searchParams }: Props) {
  const params = await searchParams;
  const error = readParam(params.error);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6">
      <h1 className="text-3xl font-semibold text-slate-900">Create your account</h1>
      <p className="mt-2 text-sm text-slate-600">
        KinCare protects health data using secure authentication and MFA.
      </p>

      {error && (
        <p className="mt-4 rounded-md bg-rose-50 p-3 text-sm text-rose-700">{error}</p>
      )}

      <form action={signUp} className="mt-6 space-y-4">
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
            minLength={12}
            className="w-full rounded-md border border-slate-300 px-3 py-2"
            autoComplete="new-password"
          />
          <p className="mt-1 text-xs text-slate-500">
            Use at least 12 characters. Longer passwords reduce account risk.
          </p>
        </div>

        <button
          type="submit"
          className="w-full rounded-md bg-[#7BAE8A] px-4 py-2 font-medium text-white hover:opacity-90"
        >
          Sign Up
        </button>
      </form>

      <p className="mt-4 text-sm text-slate-600">
        Already have an account?{" "}
        <a href="/login" className="font-medium text-[#45785A] underline">
          Log in
        </a>
      </p>
    </main>
  );
}
