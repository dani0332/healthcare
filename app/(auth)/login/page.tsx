import Link from "next/link";
import { DM_Sans, Lora } from "next/font/google";
import { signIn } from "@/app/actions/auth";
import { LoginForm } from "@/components/auth/login-form";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-lora",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-dm-sans",
  display: "swap",
});

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const error = readParam(params.error);
  const timedOut = readParam(params.timeout) === "1";
  const nextPath = readParam(params.next) ?? undefined;

  return (
    <main
      className={`${lora.variable} ${dmSans.variable} min-h-screen bg-[#F3EEE8] font-[family-name:var(--font-dm-sans),ui-sans-serif,system-ui,sans-serif] text-[#1A2E22]`}
    >
      <div className="mx-auto grid min-h-screen max-w-none lg:grid-cols-[55fr_45fr]">
        <section className="relative hidden overflow-hidden bg-[#F3EEE8] px-10 py-12 lg:block xl:px-14">
          <div
            className="pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-[50%] bg-[#ece4db]"
            aria-hidden
          />
          <div className="relative z-[1] flex h-full flex-col">
            <Link href="/" className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.02em]">
              <span className="font-semibold text-[#7BAE8A]">Kin</span>
              <span className="font-normal text-[#1A2E22]">Care</span>
            </Link>

            <div className="mt-20 max-w-xl">
              <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-5xl font-medium leading-[1.08] tracking-[-0.02em] text-[#1A2E22]">
                Welcome back.
                <br />
                Your circle is waiting.
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-[#5C6D5F]">
                Everything about their care, right where you left it.
              </p>

              <ul className="mt-10 space-y-4 text-[17px] text-[#1A2E22]">
                {[
                  "Medications & refill reminders",
                  "Appointments for the whole circle",
                  "Secure, HIPAA-compliant vault",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#7BAE8A]" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-auto inline-flex w-fit items-center gap-2 rounded-full border border-[#7BAE8A]/30 bg-[#EBF4EE] px-3 py-1.5 text-xs font-medium text-[#4A7A5C]">
              <span className="h-2 w-2 rounded-full bg-[#7BAE8A]" aria-hidden />
              HIPAA Secure · Encrypted
            </p>
          </div>
        </section>

        <section className="flex min-h-screen items-center justify-center bg-white px-6 py-10 sm:px-8">
          <div className="w-full max-w-md">
            <Link
              href="/"
              className="mb-8 inline-block font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.02em] lg:hidden"
            >
              <span className="font-semibold text-[#7BAE8A]">Kin</span>
              <span className="font-normal text-[#1A2E22]">Care</span>
            </Link>

            <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
              Sign in to KinCare
            </h2>
            <p className="mt-2 text-sm text-[#5C6D5F]">
              Don&apos;t have an account?{" "}
              <Link href="/signup" className="font-medium text-[#4A7A5C] underline underline-offset-2">
                Create one free
              </Link>
            </p>

            <div className="mt-6">
              <LoginForm
                action={signIn}
                error={error}
                timedOut={timedOut}
                nextPath={nextPath}
              />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
