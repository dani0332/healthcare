'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { authRoutes, profileRoutes } from '@/lib/routes';
import { BILL_CATEGORY_LABELS, getBillBucket, isInCalendarMonth, formatBillCurrency } from '@/lib/bills';
import { useCreateBillMutation, useGetBillsQuery, useUpdateBillMutation } from '@/store/api/billsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import { EmptyBills } from '@/components/empty-states/empty-bills';
import { BillsTable } from './bills-table';
import { BillForm } from './bill-form';
import { BillsLockedLayout } from './bills-locked-layout';
import type { BillCreateInput, BillRecord } from '@/types/bills';

export function BillsPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const formRef = useRef<HTMLDivElement | null>(null);
  const [editingBill, setEditingBill] = useState<BillRecord | null>(null);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles = [], isLoading: isProfilesLoading } = useGetProfilesQuery();
  const [createBill, { isLoading: isCreating }] = useCreateBillMutation();
  const [updateBill, { isLoading: isUpdating }] = useUpdateBillMutation();
  const queryProfileId = searchParams.get('profileId');

  useEffect(() => {
    if (!profiles.length) {
      return;
    }

    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId) && queryProfileId !== activeProfileId) {
      dispatch(setActiveProfileId(queryProfileId));
      return;
    }

    if (!activeProfileId && profiles[0]) {
      dispatch(setActiveProfileId(profiles[0].id));
    }
  }, [activeProfileId, dispatch, profiles, queryProfileId]);

  const activeProfile = useMemo(
    () =>
      profiles.find((profile) => profile.id === activeProfileId) ??
      profiles.find((profile) => profile.id === queryProfileId) ??
      profiles[0] ??
      null,
    [activeProfileId, profiles, queryProfileId],
  );

  const { data: bills = [], isLoading, isFetching, isError } = useGetBillsQuery(
    activeProfile?.id
      ? {
          profileId: activeProfile.id,
        }
      : undefined,
    {
      skip: !activeProfile?.id,
    },
  );

  const now = new Date();
  const overdue = bills.filter((bill) => getBillBucket(bill, now) === 'overdue');
  const paid = bills.filter((bill) => getBillBucket(bill, now) === 'paid');
  const categoryTotals = Object.entries(BILL_CATEGORY_LABELS)
    .map(([category, label]) => {
      const categoryBills = bills.filter((bill) => bill.category === category);
      return {
        category,
        label,
        count: categoryBills.length,
        total: categoryBills.reduce((sum, bill) => sum + (bill.amount ?? 0), 0),
        outstanding: categoryBills.reduce(
          (sum, bill) => sum + (getBillBucket(bill, now) === 'paid' ? 0 : (bill.amount ?? 0)),
          0,
        ),
      };
    })
    .filter((entry) => entry.count > 0);
  const totalDueThisMonth = bills.reduce((sum, bill) => {
    if (bill.status !== 'paid' && bill.amount != null && isInCalendarMonth(bill.due_date, now)) {
      return sum + bill.amount;
    }

    return sum;
  }, 0);
  const paidThisMonthCount = paid.filter((bill) => bill.paid_date && isInCalendarMonth(bill.paid_date, now)).length;
  const paidThisMonthTotal = paid
    .filter((bill) => bill.paid_date && isInCalendarMonth(bill.paid_date, now))
    .reduce((sum, bill) => sum + (bill.amount ?? 0), 0);
  const totalOutstanding = bills.reduce((sum, bill) => sum + (getBillBucket(bill, now) === 'paid' ? 0 : (bill.amount ?? 0)), 0);

  async function handleCreateBill(data: BillCreateInput) {
    try {
      await createBill(data).unwrap();
      toast.success('Bill added.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not save this bill.'));
      throw error;
    }
  }

  async function handleUpdateBill(data: BillCreateInput) {
    if (!editingBill) {
      return;
    }

    try {
      await updateBill({
        billId: editingBill.id,
        data,
      }).unwrap();
      toast.success('Bill updated.');
      setEditingBill(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not update this bill.'));
      throw error;
    }
  }

  function handleSelectProfile(profileId: string) {
    dispatch(setActiveProfileId(profileId));
    router.replace(`/bills?profileId=${encodeURIComponent(profileId)}`, { scroll: false });
  }

  const addBillHref = activeProfile ? `/bills?profileId=${encodeURIComponent(activeProfile.id)}#add-bill` : '#add-bill';

  if (isProfilesLoading) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        Loading profiles...
      </section>
    );
  }

  if (!profiles.length) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1a2e22]">Create a care profile first</h2>
        <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">Bills are attached to care profiles. Create a profile first, then return here to track premiums and healthcare costs.</p>
        <Link href={profileRoutes.create} className="mt-5 inline-flex rounded-full bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42]">
          Create profile
        </Link>
      </section>
    );
  }

  const elderName = activeProfile?.fullName?.trim() || 'This profile';

  return (
    <div className="space-y-12">
      <BillsLockedLayout
        activeProfile={activeProfile}
        profiles={profiles}
        bills={bills}
        categoryTotals={categoryTotals}
        totalDueThisMonth={totalDueThisMonth}
        paidThisMonthTotal={paidThisMonthTotal}
        overdueCount={overdue.length}
        totalOutstanding={totalOutstanding}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        isCreating={isCreating}
        addBillHref={addBillHref}
        onCreateBill={handleCreateBill}
        onSelectProfile={handleSelectProfile}
        onEditBill={setEditingBill}
      />

      <section id="old-bills" className="border-t border-[#DCE8E0] pt-10">
        <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Old Layout</p>
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Welluna</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">{elderName}&apos;s Bills</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">Stay ahead of premiums, utilities, and care-related expenses in one calm place.</p>

        {profiles.length > 1 ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {profiles.map((profile) => {
              const isActive = profile.id === activeProfile?.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => handleSelectProfile(profile.id)}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                    isActive ? 'border-[#3B6B4E] bg-[#3B6B4E] text-white shadow-sm' : 'border-[#3B6B4E]/40 bg-white text-[#315C42] hover:bg-[#EBF4EE]'
                  }`}
                >
                  {profile.fullName}
                </button>
              );
            })}
          </div>
        ) : null}
      </section>

      <section className="rounded-[1.75rem] border border-[#3B6B4E]/25 bg-linear-to-br from-white to-[#3B6B4E]/[0.06] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
          <a
            href={addBillHref}
            className="inline-flex items-center justify-center rounded-lg bg-[#3B6B4E] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#315C42]"
          >
            Add bill
          </a>
        </div>

        {isError ? (
          <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">We could not load bills. Please refresh and try again.</p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[#3B6B4E]/30 bg-white px-4 py-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#315C42]">Due this month</p>
                <p className="mt-1 text-2xl font-bold text-[#1a2e22]">{formatBillCurrency(totalDueThisMonth)}</p>
                <p className="mt-1 text-xs text-[#5c6d5f]">Unpaid bills with a due date this month</p>
              </div>
              <div className="rounded-xl border border-[#c45c4a]/35 bg-[#fdf4f2] px-4 py-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#9b4336]">Overdue</p>
                <p className="mt-1 text-2xl font-bold text-[#7a3d32]">{overdue.length}</p>
                <p className="mt-1 text-xs text-[#7a3d32]">Needs attention</p>
              </div>
              <div className="rounded-xl border border-[#F2A97E]/40 bg-[#F2A97E]/12 px-4 py-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8b4a24]">Paid this month</p>
                <p className="mt-1 text-2xl font-bold text-[#1a2e22]">{paidThisMonthCount}</p>
                <p className="mt-1 text-xs text-[#5c6d5f]">Bills marked paid (by paid date)</p>
              </div>
            </div>

            {categoryTotals.length > 0 ? (
              <div className="mt-6 overflow-hidden rounded-xl border border-[#E8E0D8] bg-white shadow-sm">
                <div className="border-b border-[#E8E0D8] px-5 py-4">
                  <h2 className="font-semibold text-[#1A2E22]">Totals by category</h2>
                  <p className="mt-1 text-xs text-[#5C6D5F]">A summary of tracked and outstanding care expenses.</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead className="bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]">
                      <tr><th className="px-5 py-3">Category</th><th className="px-4 py-3">Bills</th><th className="px-4 py-3">Total</th><th className="px-5 py-3">Outstanding</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E0D8]">
                      {categoryTotals.map((entry) => (
                        <tr key={entry.category}>
                          <td className="px-5 py-3 font-semibold text-[#1A2E22]">{entry.label}</td>
                          <td className="px-4 py-3 text-[#5C6D5F]">{entry.count}</td>
                          <td className="px-4 py-3 text-[#1A2E22]">{formatBillCurrency(entry.total)}</td>
                          <td className="px-5 py-3 font-semibold text-[#8B4A24]">{formatBillCurrency(entry.outstanding)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            <div id="add-bill" ref={formRef} className="scroll-mt-8 mt-10 rounded-xl border border-[#3B6B4E]/20 bg-white/90 p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-[#1a2e22]">Add a bill</h2>
              <p className="mt-1 text-sm text-[#5c6d5f]">Amount is optional; you can still track due dates.</p>
              <div className="mt-4">
                {activeProfile ? <BillForm profileId={activeProfile.id} idPrefix="legacy-bill" isSaving={isCreating} onSubmit={handleCreateBill} /> : null}
              </div>
            </div>

            <div className="mt-10 space-y-10">
              {isLoading || isFetching ? (
                <div className="rounded-xl border border-[#E8E0D8] bg-white px-6 py-10 text-center text-[#5C6D5F]">Loading bills...</div>
              ) : bills.length === 0 ? (
                <EmptyBills scrollToForm={addBillHref} />
              ) : (
                <BillsTable bills={bills} onEditBill={setEditingBill} />
              )}
            </div>
          </>
        )}

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href={authRoutes.dashboard} className="font-medium text-[#315C42] underline-offset-2 hover:underline">
            Back to dashboard
          </Link>
        </p>
      </section>
      </section>

      {editingBill ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-bill-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close edit bill dialog"
            onClick={() => setEditingBill(null)}
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
          />
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
            <h2 id="edit-bill-title" className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1A2E22]">
              Edit bill
            </h2>
            <p className="mt-1 text-sm text-[#5C6D5F]">Update the bill details and save your changes.</p>
            <div className="mt-5">
              <BillForm
                profileId={editingBill.profile_id}
                bill={editingBill}
                isSaving={isUpdating}
                submitLabel="Update bill"
                onSubmit={handleUpdateBill}
                onCancel={() => setEditingBill(null)}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
