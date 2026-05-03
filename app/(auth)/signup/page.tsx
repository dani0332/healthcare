import Link from "next/link";
import { DM_Sans, Lora } from "next/font/google";
import { signUp } from "@/app/actions/auth";
import { SignupForm } from "@/components/auth/signup-form";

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

export default async function SignupPage({ searchParams }: Props) {
  const params = await searchParams;
  const error = readParam(params.error);

  return (
    <main
      className={`${lora.variable} ${dmSans.variable} min-h-screen bg-[#F3EEE8] font-[family-name:var(--font-dm-sans),ui-sans-serif,system-ui,sans-serif] text-[#1A2E22]`}
    >
      <div className="mx-auto grid min-h-screen max-w-none lg:grid-cols-[55fr_45fr]">
        <section className="relative hidden overflow-hidden bg-[#F3EEE8] px-10 py-12 lg:block xl:px-14">
          <div
            className="pointer-events-none absolute -left-20 top-24 h-72 w-72 rounded-[50%] bg-[#ece4db]"
            aria-hidden
          />
          <div className="relative z-[1] flex h-full flex-col">
            <Link href="/" className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.02em]">
              <span className="font-semibold text-[#7BAE8A]">Kin</span>
              <span className="font-normal text-[#1A2E22]">Care</span>
            </Link>

            <div className="mt-20 max-w-xl">
              <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-5xl font-medium leading-[1.08] tracking-[-0.02em] text-[#1A2E22]">
                Nothing falls through
                <br />
                the cracks.
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-[#5C6D5F]">
                Medications, appointments, and emergency info — all in one place for the people you love.
              </p>

              <ul className="mt-10 space-y-4 text-[17px] text-[#1A2E22]">
                {[
                  "Free to get started — no credit card needed",
                  "Built with healthcare-grade security",
                  "Coordinate care across your whole family",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#7BAE8A]" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-10 max-w-sm rounded-2xl border border-[#E8E0D8] bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#4A7A5C]">
                    EP
                  </div>
                  <p className="font-medium text-[#1A2E22]">Eleanor Patterson</p>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-[#FDF0E8] px-2 py-0.5 text-[11px] text-[#8b4a24]">Diabetes</span>
                  <span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-[11px] text-[#2d5c3d]">Hypertension</span>
                  <span className="rounded-full bg-[#efe9f8] px-2 py-0.5 text-[11px] text-[#6e5f91]">Glaucoma</span>
                </div>
                <p className="mt-3 text-xs text-[#5C6D5F]">5 members in care circle</p>
              </div>
            </div>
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
              Save your care plan
            </h2>
            <p className="mt-2 text-sm text-[#5C6D5F]">
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-[#4A7A5C] underline underline-offset-2">
                Sign in
              </Link>
            </p>

            <div className="mt-6">
              <SignupForm action={signUp} error={error} />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
