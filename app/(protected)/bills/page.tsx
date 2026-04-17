import Link from "next/link";
import { BillCard, type BillCardRow } from "@/components/bills/bill-card";
import { BillForm } from "@/components/bills/bill-form";
import { getBillBucket } from "@/lib/bill-buckets";
import { createClient } from "@/lib/supabase/server";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

type BillRow = BillCardRow & {
  profile_id: string;
  paid_date: string | null;
};

function parseLocalDate(isoDate: string) {
  return new Date(`${isoDate}T12:00:00`);
}

function isInCalendarMonth(isoDate: string, ref: Date) {
  const d = parseLocalDate(isoDate);
  if (Number.isNaN(d.getTime())) return false;
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth();
}

export default async function BillsPage({ searchParams }: Props) {
  const params = await searchParams;
  const profileId = readParam(params.profileId)?.trim() ?? "";

  const supabase = await createClient();
  const ref = new Date();

  let bills: BillRow[] = [];
  let billsError = false;

  if (profileId) {
    const { data, error } = await supabase
      .from("bills")
      .select(
        "id, profile_id, name, category, amount, due_date, is_recurring, recurrence, status, notes, paid_date",
      )
      .eq("profile_id", profileId)
      .order("due_date", { ascending: true });

    if (error) {
      billsError = true;
    } else {
      bills = (data ?? []) as BillRow[];
    }
  }

  const overdue: BillRow[] = [];
  const dueSoon: BillRow[] = [];
  const upcoming: BillRow[] = [];
  const paid: BillRow[] = [];

  let totalDueThisMonth = 0;
  let paidThisMonthCount = 0;

  for (const bill of bills) {
    const bucket = getBillBucket(bill, ref);
    const st = (bill.status ?? "due").toLowerCase();

    if (bucket === "paid") {
      paid.push(bill);
      const pd = bill.paid_date?.trim();
      if (pd && isInCalendarMonth(pd, ref)) {
        paidThisMonthCount += 1;
      }
      continue;
    }

    if (st !== "paid" && isInCalendarMonth(bill.due_date, ref) && bill.amount != null) {
      totalDueThisMonth += bill.amount;
    }

    if (bucket === "overdue") overdue.push(bill);
    else if (bucket === "dueSoon") dueSoon.push(bill);
    else upcoming.push(bill);
  }

  const overdueCount = overdue.length;

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);

  const hasAnyBills = bills.length > 0;

  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <div className="mx-auto w-full max-w-3xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1a2e22]">Bill tracker</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Stay ahead of premiums, utilities, and care-related expenses in one calm place.
        </p>

        <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
            {profileId && (
              <Link
                href={`/bills?profileId=${encodeURIComponent(profileId)}#add-bill`}
                className="inline-flex items-center justify-center rounded-lg bg-[#F2A97E] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
              >
                Add bill
              </Link>
            )}
          </div>

          {!profileId ? (
            <div className="rounded-xl border border-[#F2A97E]/35 bg-[#F2A97E]/10 px-4 py-5 text-sm text-[#5c3d28]">
              <p className="font-medium text-[#2d4a38]">Choose a care profile first</p>
              <p className="mt-2 leading-relaxed">
                Open the dashboard and tap <span className="font-semibold">Bills</span> on a profile,
                or add{" "}
                <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs text-[#1a2e22]">
                  ?profileId=
                </code>{" "}
                to the URL.
              </p>
              <Link
                href="/dashboard"
                className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6a9e7a]"
              >
                Go to dashboard
              </Link>
            </div>
          ) : billsError ? (
            <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
              We could not load bills. Please refresh and try again.
            </p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#7BAE8A]/30 bg-white px-4 py-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#45785A]">
                    Due this month
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[#1a2e22]">
                    {formatCurrency(totalDueThisMonth)}
                  </p>
                  <p className="mt-1 text-xs text-[#5c6d5f]">Unpaid bills with a due date this month</p>
                </div>
                <div className="rounded-xl border border-[#c45c4a]/35 bg-[#fdf4f2] px-4 py-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#9b4336]">
                    Overdue
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[#7a3d32]">{overdueCount}</p>
                  <p className="mt-1 text-xs text-[#7a3d32]">Needs attention</p>
                </div>
                <div className="rounded-xl border border-[#F2A97E]/40 bg-[#F2A97E]/12 px-4 py-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#8b4a24]">
                    Paid this month
                  </p>
                  <p className="mt-1 text-2xl font-bold text-[#1a2e22]">{paidThisMonthCount}</p>
                  <p className="mt-1 text-xs text-[#5c6d5f]">Bills marked paid (by paid date)</p>
                </div>
              </div>

              <div id="add-bill" className="scroll-mt-8 mt-10 rounded-xl border border-[#7BAE8A]/20 bg-white/90 p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-[#1a2e22]">Add a bill</h2>
                <p className="mt-1 text-sm text-[#5c6d5f]">Amount is optional; you can still track due dates.</p>
                <div className="mt-4">
                  <BillForm profileId={profileId} />
                </div>
              </div>

              <div className="mt-10 space-y-10">
                {!hasAnyBills ? (
                  <p className="rounded-xl border border-[#7BAE8A]/25 bg-white px-5 py-10 text-center text-sm text-[#5c6d5f]">
                    No bills yet. Add your first bill using the form above.
                  </p>
                ) : (
                  <>
                    {overdue.length > 0 && (
                      <section>
                        <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-[#c45c4a]">
                          Overdue
                        </h2>
                        <ul className="mt-3 space-y-3">
                          {overdue.map((bill) => (
                            <BillCard key={bill.id} bill={bill} variant="overdue" />
                          ))}
                        </ul>
                      </section>
                    )}
                    {dueSoon.length > 0 && (
                      <section>
                        <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-[#F2A97E]">
                          Due soon (next 7 days)
                        </h2>
                        <ul className="mt-3 space-y-3">
                          {dueSoon.map((bill) => (
                            <BillCard key={bill.id} bill={bill} variant="dueSoon" />
                          ))}
                        </ul>
                      </section>
                    )}
                    {upcoming.length > 0 && (
                      <section>
                        <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-[#45785A]">
                          Upcoming
                        </h2>
                        <ul className="mt-3 space-y-3">
                          {upcoming.map((bill) => (
                            <BillCard key={bill.id} bill={bill} variant="upcoming" />
                          ))}
                        </ul>
                      </section>
                    )}
                    {paid.length > 0 && (
                      <section>
                        <h2 className="text-sm font-semibold uppercase tracking-[0.15em] text-[#5c6d5f]">
                          Paid
                        </h2>
                        <ul className="mt-3 space-y-3">
                          {paid.map((bill) => (
                            <BillCard key={bill.id} bill={bill} variant="paid" />
                          ))}
                        </ul>
                      </section>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link
            href="/dashboard"
            className="font-medium text-[#45785A] underline-offset-2 hover:underline"
          >
            Back to dashboard
          </Link>
        </p>
      </div>
    </main>
  );
}
