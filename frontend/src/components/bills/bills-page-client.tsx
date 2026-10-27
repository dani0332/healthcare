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
import { useProfilePermissions } from '@/lib/use-profile-permissions';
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

  const { can } = useProfilePermissions(activeProfile?.id);
  const canAddBill = can('bills.add');
  const canEditBill = can('bills.edit');
  const canDeleteBill = can('bills.delete');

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
        <Link href={profileRoutes.create} className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25">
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
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        isCreating={isCreating}
        addBillHref={addBillHref}
        onCreateBill={handleCreateBill}
        onSelectProfile={handleSelectProfile}
        onEditBill={setEditingBill}
        canAdd={canAddBill}
        canEdit={canEditBill}
        canDelete={canDeleteBill}
      />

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
