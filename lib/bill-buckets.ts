export type BillBucketInput = {
  status: string | null;
  due_date: string;
};

function parseLocalDate(isoDate: string) {
  return new Date(`${isoDate}T12:00:00`);
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export type BillBucket = "paid" | "overdue" | "dueSoon" | "upcoming";

export function getBillBucket(bill: BillBucketInput, ref: Date): BillBucket {
  const startToday = startOfDay(ref);
  const due = parseLocalDate(bill.due_date);
  const status = (bill.status ?? "due").toLowerCase();

  if (status === "paid") {
    return "paid";
  }

  const overdueByStatus = status === "overdue";
  const overdueByDate = due < startToday;
  if (overdueByStatus || overdueByDate) {
    return "overdue";
  }

  const ms = due.getTime() - startToday.getTime();
  const daysFromToday = Math.floor(ms / 86400000);
  if (daysFromToday >= 0 && daysFromToday <= 7) {
    return "dueSoon";
  }
  return "upcoming";
}
