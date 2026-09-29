'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  useGetFeatureFlagsQuery,
  useResetFeatureFlagMutation,
  useUpdateFeatureFlagMutation,
} from '@/store/api/platformConfigApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import type { FeatureFlag } from '@/types/platform-config';
import { AdminShell } from './admin-shell';
import {
  ADMIN_CARD_CLASS,
  ADMIN_CONTENT_CLASS,
  ADMIN_DANGER_SOLID_BUTTON_CLASS,
  ADMIN_PRIMARY_BUTTON_CLASS,
  ADMIN_SECONDARY_BUTTON_CLASS,
} from './admin-ui';

/**
 * Turning a feature off is visible to every user immediately, so the confirmation states the
 * concrete consequence from the flag's own `impact` text rather than asking "are you sure?".
 */
function DisableConfirm({ flag, onConfirm, onCancel }: { flag: FeatureFlag; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/40 px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl">
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">
          Turn off {flag.label}?
        </h2>
        <p className="mt-3 rounded-lg border border-[#E8B86D]/40 bg-[#FEF7E8] px-4 py-3 text-sm text-[#9b6a18]">{flag.impact}</p>
        <p className="mt-3 text-sm text-[#5C6D5F]">
          This applies to every user. It may take up to a minute to reach all servers.
        </p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className={`${ADMIN_DANGER_SOLID_BUTTON_CLASS} flex-1`}
          >
            Turn it off
          </button>
          <button
            type="button"
            onClick={onCancel}
            className={`${ADMIN_SECONDARY_BUTTON_CLASS} flex-1`}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function FlagRow({ flag, canEdit, onRequestDisable }: { flag: FeatureFlag; canEdit: boolean; onRequestDisable: (flag: FeatureFlag) => void }) {
  const [updateFlag, updateState] = useUpdateFeatureFlagMutation();
  const [resetFlag, resetState] = useResetFeatureFlagMutation();
  const busy = updateState.isLoading || resetState.isLoading;

  const enable = async () => {
    try {
      await updateFlag({ key: flag.key, enabled: true }).unwrap();
      toast.success(`${flag.label} turned on.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <div className={`${ADMIN_CARD_CLASS} p-4`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-[#1A2E22]">{flag.label}</p>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                flag.enabled ? 'bg-[#EBF4EE] text-[#315C42]' : 'border border-[#c45c4a]/30 bg-[#fdf4f2] text-[#9b4336]'
              }`}
            >
              {flag.enabled ? 'On' : 'Off'}
            </span>
            {flag.isOverridden ? (
              <span className="rounded-full bg-[#F3EEE8] px-2 py-0.5 text-xs font-bold text-[#8A9A8D]">
                Default is {flag.defaultEnabled ? 'on' : 'off'}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-[#5C6D5F]">{flag.description}</p>
          <code className="mt-1 block font-mono text-[10px] text-[#8A9A8D]">{flag.key}</code>
          {flag.updatedByEmail ? (
            <p className="mt-1 text-xs text-[#8A9A8D]">
              Last changed by {flag.updatedByEmail}
              {flag.updatedAt ? ` on ${new Date(flag.updatedAt).toLocaleDateString()}` : ''}
            </p>
          ) : null}
        </div>

        {canEdit ? (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={() => (flag.enabled ? onRequestDisable(flag) : void enable())}
              className={`inline-flex min-h-10 flex-1 items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none ${
                flag.enabled
                  ? 'border border-[#A32D2D]/30 bg-[#FDF0F0] text-[#A32D2D] hover:bg-[#FEE2E2]'
                  : `${ADMIN_PRIMARY_BUTTON_CLASS}`
              }`}
            >
              {flag.enabled ? 'Turn off' : 'Turn on'}
            </button>
            {flag.isOverridden ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  void resetFlag(flag.key)
                    .unwrap()
                    .then(() => toast.success('Reset to default.'))
                    .catch((error) => toast.error(getApiErrorMessage(error)));
                }}
                className={ADMIN_SECONDARY_BUTTON_CLASS}
              >
                Reset
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function AdminFeatureFlagsPageClient() {
  const admin = useAppSelector(selectAdminSession);
  const { data, error, isLoading } = useGetFeatureFlagsQuery();
  const [updateFlag] = useUpdateFeatureFlagMutation();
  const [pendingDisable, setPendingDisable] = useState<FeatureFlag | null>(null);

  const canEdit = Boolean(admin?.permissions.includes('feature_flags.write'));
  const flags = data?.flags ?? [];
  const groups = Array.from(new Set(flags.map((flag) => flag.group)));

  const confirmDisable = async () => {
    if (!pendingDisable) return;
    const flag = pendingDisable;
    setPendingDisable(null);

    try {
      await updateFlag({ key: flag.key, enabled: false }).unwrap();
      toast.success(`${flag.label} turned off.`);
    } catch (disableError) {
      toast.error(getApiErrorMessage(disableError));
    }
  };

  return (
    <AdminShell requiredPermission="feature_flags.read">
      <main className="pb-16 pt-8">
        <div className={ADMIN_CONTENT_CLASS}>
          <div className="mb-6">
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
              Feature flags
            </h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Platform-wide switches. Changes reach all servers within about a minute.
            </p>
          </div>

          {error ? (
            <div className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-5 py-3 text-sm text-[#7a3d32]">
              {getApiErrorMessage(error)}
            </div>
          ) : null}

          {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading feature flags...</p> : null}

          <div className="space-y-8">
            {groups.map((group) => (
              <section key={group}>
                <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">{group}</h2>
                <div className="space-y-2">
                  {flags
                    .filter((flag) => flag.group === group)
                    .map((flag) => (
                      <FlagRow key={flag.key} flag={flag} canEdit={canEdit} onRequestDisable={setPendingDisable} />
                    ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>

      {pendingDisable ? (
        <DisableConfirm flag={pendingDisable} onConfirm={() => void confirmDisable()} onCancel={() => setPendingDisable(null)} />
      ) : null}
    </AdminShell>
  );
}
