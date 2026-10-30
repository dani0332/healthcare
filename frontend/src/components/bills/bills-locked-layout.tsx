'use client';

import { useState } from 'react';

import Link from 'next/link';
import { authRoutes } from '@/lib/routes';
import { BILL_BUCKET_CLASSES, BILL_BUCKET_LABELS, BILL_CATEGORY_LABELS, BILL_RECURRENCE_LABELS, formatBillCurrency, formatBillDate, getBillBucket } from '@/lib/bills';
import type { BillCreateInput, BillRecord } from '@/types/bills';
import type { CareProfile } from '@/types/profiles';
import { BillForm } from './bill-form';
import { BillRowActions } from './bill-row-actions';

type CategoryTotal = {
  category: string;
  label: string;
  count: number;
  total: number;
  outstanding: number;
};

type Props = {
  activeProfile: CareProfile | null;
  profiles: CareProfile[];
  bills: BillRecord[];
  categoryTotals: CategoryTotal[];
  totalDueThisMonth: number;
  paidThisMonthTotal: number;
  overdueCount: number;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  isCreating: boolean;
  addBillHref: string;
  onCreateBill: (data: BillCreateInput) => Promise<void>;
  onSelectProfile: (profileId: string) => void;
  onEditBill: (bill: BillRecord) => void;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

type BillTab = 'overview' | 'all' | 'recurring' | 'history';

function SummaryIcon({ kind }: { kind: 'paid' | 'overdue' | 'due' }) {
  const assets = {
    paid: '/images/dashboard/paid_icon.svg',
    overdue: '/images/dashboard/Overdue.svg',
    due: '/images/dashboard/Duethismonth.svg',
  };

  return <img src={assets[kind]} alt="" aria-hidden="true" className="h-[62px] w-[62px] shrink-0" />;
}

function SummaryCard({ kind, label, value, detail }: { kind: 'paid' | 'overdue' | 'due'; label: string; value: string; detail: string }) {
  return <article className="flex min-h-[118px] items-center justify-between gap-4 rounded-[12px] border border-[#DCE8E0] bg-white px-4 py-4 sm:px-5"><div className="min-w-0"><p className={`text-[11px] font-bold uppercase tracking-[0.08em] ${kind === 'overdue' ? 'text-[#D9344A]' : kind === 'due' ? 'text-[#4772C9]' : 'text-[#108135]'}`}>{label}</p><p className="mt-1 text-[26px] font-semibold leading-8 tracking-[-0.02em] text-[#20362C]">{value}</p><p className="mt-1 text-[11px] text-[#62776C]">{detail}</p></div><SummaryIcon kind={kind} /></article>;
}

export function BillsLockedLayout({
  activeProfile,
  profiles,
  bills,
  categoryTotals,
  totalDueThisMonth,
  paidThisMonthTotal,
  overdueCount,
  isLoading,
  isFetching,
  isError,
  isCreating,
  addBillHref,
  onCreateBill,
  onSelectProfile,
  onEditBill,
  canAdd,
  canEdit,
  canDelete,
}: Props) {
  const now = new Date();
  const [activeTab, setActiveTab] = useState<BillTab>('overview');
  const [showAllBills, setShowAllBills] = useState(false);
  const tabBills = activeTab === 'recurring'
    ? bills.filter((bill) => bill.is_recurring)
    : activeTab === 'history'
      ? bills.filter((bill) => bill.status === 'paid')
      : bills;
  const sortedBills = [...tabBills].sort((a, b) => new Date(b.due_date).getTime() - new Date(a.due_date).getTime());
  const recentBills = activeTab === 'all' || activeTab === 'recurring' || activeTab === 'history' || showAllBills ? sortedBills : sortedBills.slice(0, 5);
  const tabs: Array<{ id: BillTab; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'all', label: 'All Bills' },
    { id: 'recurring', label: 'Recurring Bills' },
    { id: 'history', label: 'Payment History' },
  ];

  return (
    <section className="space-y-6 rounded-[14px] bg-white p-4 sm:p-6 lg:p-7">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div><h1 className="text-[32px] font-semibold leading-tight tracking-[-0.03em] text-[#20362C] sm:text-[36px]">Bills</h1><p className="mt-1 text-[16px] text-[#789086]">Track and manage your medical and care-related bills in one place.</p></div>
        <div className="flex flex-wrap gap-3"><a href={addBillHref} className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-lg bg-[#0B8738] px-6 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"><svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>Add Bill</a></div>
      </div>

      <div className="flex gap-7 overflow-x-auto border-b border-[#DCE8E0] text-sm font-medium text-[#20362C]" role="tablist" aria-label="Bills sections">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => { setActiveTab(tab.id); setShowAllBills(false); }} className={`shrink-0 border-b-2 pb-3 transition ${activeTab === tab.id ? 'border-[#108135] font-semibold text-[#108135]' : 'border-transparent text-[#20362C] hover:border-[#B8D9C2] hover:text-[#108135]'}`}>
            {tab.label}
          </button>
        ))}
      </div>

      {profiles.length > 1 ? <div className="flex flex-wrap gap-2">{profiles.map((profile) => <button key={profile.id} type="button" onClick={() => onSelectProfile(profile.id)} className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${profile.id === activeProfile?.id ? 'border-[#108135] bg-[#108135] text-white' : 'border-[#DCE8E0] bg-white text-[#315C42] hover:bg-[#EAF5ED]'}`}>{profile.fullName}</button>)}</div> : null}

      {isError ? <p className="rounded-lg border border-[#F4B8C0] bg-[#FFF0F2] px-4 py-3 text-sm text-[#A9293D]">We could not load bills. Please refresh and try again.</p> : <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"><SummaryCard kind="paid" label="Paid this month" value={formatBillCurrency(paidThisMonthTotal)} detail="Paid bills this month" /><SummaryCard kind="overdue" label="Overdue" value={String(overdueCount)} detail="Bills need your attention" /><SummaryCard kind="due" label="Due this month" value={formatBillCurrency(totalDueThisMonth)} detail={`Across ${bills.filter((bill) => bill.status !== 'paid').length} outstanding bills`} /></div>

        <div className="grid items-stretch gap-5 [&>article:first-child]:order-2 [&>article:last-child]:order-1 xl:grid-cols-[minmax(0,1fr)_minmax(420px,1.15fr)]">
          <article className="flex flex-col rounded-[12px] border border-[#DCE8E0] bg-white p-4 sm:p-5"><h2 className="text-[17px] font-semibold text-[#20362C]">Totals by Category</h2><p className="mt-1 text-[13px] text-[#789086]">Summary of your outstanding bills by category.</p><div className="mt-5 overflow-x-auto rounded-lg border border-[#E4ECE7]"><table className="w-full min-w-[440px] text-left text-[12px]"><thead className="bg-[#F5F7F6] text-[10px] font-bold uppercase tracking-[0.08em] text-[#20362C]"><tr><th className="px-3 py-3">Category</th><th className="px-3 py-3 text-right">Bills</th><th className="px-3 py-3 text-right">Outstanding</th></tr></thead><tbody className="divide-y divide-[#E5EDE8]">{categoryTotals.length ? categoryTotals.map((entry) => <tr key={entry.category}><td className="px-3 py-3 font-medium text-[#20362C]">{entry.label}</td><td className="px-3 py-3 text-right text-[#52675C]">{entry.count}</td><td className={`px-3 py-3 text-right font-semibold ${entry.outstanding > 0 ? 'text-[#D9344A]' : 'text-[#20362C]'}`}>{formatBillCurrency(entry.outstanding)}</td></tr>) : <tr><td colSpan={3} className="px-3 py-8 text-center text-sm text-[#789086]">No bills by category yet. Add a bill and it will appear here.</td></tr>}</tbody></table></div><a href="#new-bill" className="mt-auto inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#108135] pt-0 text-sm font-semibold text-[#108135] transition hover:bg-[#EAF5ED]"><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>Add a Bill</a></article>

          {canAdd ? <article id="new-bill" className="flex flex-col rounded-[12px] border border-[#DCE8E0] bg-white p-4 sm:p-5"><h2 className="text-[17px] font-semibold text-[#20362C]">Add a Bill</h2><p className="mt-1 text-[13px] text-[#789086]">Add a bill record, due date and payment details.</p>{activeProfile ? <div className="mt-5"><BillForm profileId={activeProfile.id} idPrefix="locked-bill" variant="locked" isSaving={isCreating} onSubmit={onCreateBill} /></div> : null}</article> : null}
        </div>

        <article className="overflow-hidden rounded-[12px] border border-[#DCE8E0] bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EDE8] px-4 py-4 sm:px-5"><h2 className="text-[17px] font-semibold text-[#20362C]">{activeTab === 'overview' && !showAllBills ? 'Recent Bills' : tabs.find((tab) => tab.id === activeTab)?.label}</h2>{activeTab === 'overview' && sortedBills.length > 5 ? <button type="button" onClick={() => setShowAllBills((open) => !open)} className="text-sm font-semibold text-[#108135] hover:underline">{showAllBills ? 'Show recent only' : `View all ${sortedBills.length} bills`}</button> : null}</div>{isLoading || isFetching ? <div className="px-5 py-10 text-center text-sm text-[#789086]">Loading bills...</div> : recentBills.length === 0 ? <div className="px-5 py-10 text-center text-sm text-[#789086]">No bills tracked.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-[13px]"><thead className="bg-[#F5F7F6] text-[10px] font-bold uppercase tracking-[0.08em] text-[#52675C]"><tr><th className="px-4 py-3">Bill</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Amount</th><th className="px-3 py-3">Due date</th><th className="px-3 py-3">Recurrence</th><th className="px-3 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-[#E5EDE8]">{recentBills.map((bill) => { const bucket = getBillBucket(bill, now); return <tr key={bill.id} className="hover:bg-[#FAFCFB]"><td className="px-4 py-4"><p className="font-semibold text-[#20362C]">{bill.name}</p>{bill.notes ? <p className="mt-1 max-w-[220px] truncate text-xs text-[#789086]">{bill.notes}</p> : null}</td><td className="px-3 py-4 text-[#52675C]">{BILL_CATEGORY_LABELS[bill.category]}</td><td className="px-3 py-4 font-semibold text-[#20362C]">{formatBillCurrency(bill.amount)}</td><td className="px-3 py-4 text-[#52675C]">{formatBillDate(bill.due_date)}</td><td className="px-3 py-4 text-[#52675C]">{bill.is_recurring && bill.recurrence ? BILL_RECURRENCE_LABELS[bill.recurrence] : 'One-time'}</td><td className="px-3 py-4"><span className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${BILL_BUCKET_CLASSES[bucket]}`}>{BILL_BUCKET_LABELS[bucket]}</span></td><td className="px-4 py-4 text-right"><BillRowActions billId={bill.id} status={bill.status} onEdit={() => onEditBill(bill)} canEdit={canEdit} canDelete={canDelete} /></td></tr>; })}</tbody></table></div>}</article>
      </>}

      <div className="border-t border-[#DCE8E0] pt-5 text-center"><Link href={authRoutes.dashboard} className="text-sm font-medium text-[#108135] hover:underline">Back to dashboard</Link></div>
    </section>
  );
}
