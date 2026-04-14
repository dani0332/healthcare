import { BillRowActions } from "@/components/bills/bill-row-actions";

export type BillCardRow = {
  id: string;
  name: string;
  category: string | null;
  amount: number | null;
  due_date: string;
  is_recurring: boolean | null;
  recurrence: string | null;
  status: string | null;
  notes: string | null;
};

const CATEGORY_LABEL: Record<string, string> = {
  insurance: "Insurance",
  prescription: "Prescription",
  utility: "Utility",
  medical: "Medical",
  subscription: "Subscription",
  other: "Other",
};

function formatCurrency(amount: number | null) {
  if (amount == null || Number.isNaN(amount)) return "—";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDue(isoDate: string) {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function recurrenceLabel(r: string | null) {
  if (!r) return "";
  const map: Record<string, string> = {
    weekly: "Weekly",
    monthly: "Monthly",
    quarterly: "Quarterly",
    annually: "Annually",
  };
  return map[r] ?? r;
}

type Variant = "overdue" | "dueSoon" | "upcoming" | "paid";

export function BillCard({ bill, variant }: { bill: BillCardRow; variant: Variant }) {
  const border =
    variant === "overdue"
      ? "border-[#c45c4a]/40 bg-[#fdf4f2]/60"
      : variant === "dueSoon"
        ? "border-[#F2A97E]/45 bg-[#F2A97E]/10"
        : variant === "upcoming"
          ? "border-[#7BAE8A]/35 bg-[#7BAE8A]/[0.07]"
          : "border-[#7BAE8A]/20 bg-[#f6faf7]";

  const status = (bill.status ?? "due").toLowerCase();

  return (
    <li
      className={`rounded-xl border px-4 py-4 shadow-sm ${border} ${variant === "paid" ? "opacity-80" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {variant === "paid" && (
              <span className="text-lg text-[#45785A]" aria-hidden>
                ✓
              </span>
            )}
            <h3 className="font-semibold text-[#1a2e22]">{bill.name}</h3>
            {bill.category && (
              <span className="rounded-full border border-[#F2A97E]/45 bg-[#F2A97E]/15 px-2 py-0.5 text-xs font-semibold text-[#8b4a24]">
                {CATEGORY_LABEL[bill.category] ?? bill.category}
              </span>
            )}
            {bill.is_recurring && (
              <span className="rounded-full border border-[#7BAE8A]/40 bg-[#7BAE8A]/12 px-2 py-0.5 text-xs font-semibold text-[#45785A]">
                Recurring · {recurrenceLabel(bill.recurrence)}
              </span>
            )}
          </div>
          <p className="mt-2 text-lg font-bold text-[#2d4a38]">{formatCurrency(bill.amount)}</p>
          <p className="mt-1 text-sm text-[#5c6d5f]">Due {formatDue(bill.due_date)}</p>
          {bill.notes?.trim() && (
            <p className="mt-2 line-clamp-2 text-sm text-[#5c6d5f]">{bill.notes}</p>
          )}
        </div>
        <BillRowActions billId={bill.id} status={status} />
      </div>
    </li>
  );
}
