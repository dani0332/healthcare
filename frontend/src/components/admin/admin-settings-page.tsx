'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  useGetPlatformSettingsQuery,
  useResetPlatformSettingMutation,
  useUpdatePlatformSettingMutation,
} from '@/store/api/platformConfigApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import type { PlatformSetting } from '@/types/platform-config';
import { AdminShell } from './admin-shell';

const MB = 1024 * 1024;

/**
 * Renders the raw stored number in the unit an operator actually thinks in. Bytes and
 * milliseconds are stored as-is — converting on the way in and out keeps the API contract
 * honest while sparing anyone from typing 10485760.
 */
function displayValue(setting: PlatformSetting, raw: number) {
  if (setting.unit === 'bytes') return { value: raw / MB, suffix: 'MB' };
  if (setting.unit === 'ms' && raw >= 60_000) return { value: raw / 60_000, suffix: 'minutes' };
  if (setting.unit === 'ms') return { value: raw / 1000, suffix: 'seconds' };
  return { value: raw, suffix: setting.unit ?? '' };
}

function toStoredValue(setting: PlatformSetting, displayed: number) {
  if (setting.unit === 'bytes') return Math.round(displayed * MB);
  if (setting.unit === 'ms') {
    const stored = (setting.value as number) >= 60_000 ? displayed * 60_000 : displayed * 1000;
    return Math.round(stored);
  }
  return displayed;
}

function SettingRow({ setting, canEdit }: { setting: PlatformSetting; canEdit: boolean }) {
  const [updateSetting, updateState] = useUpdatePlatformSettingMutation();
  const [resetSetting, resetState] = useResetPlatformSettingMutation();

  const displayed = displayValue(setting, Number(setting.value));
  const [draft, setDraft] = useState(String(displayed.value));

  // Re-sync when the value changes underneath us — another admin's edit, or our own reset.
  useEffect(() => {
    setDraft(String(displayValue(setting, Number(setting.value)).value));
  }, [setting]);

  const isDirty = draft !== String(displayed.value);
  const busy = updateState.isLoading || resetState.isLoading;

  const save = async () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      toast.error('Enter a number.');
      return;
    }

    try {
      await updateSetting({ key: setting.key, value: toStoredValue(setting, parsed) }).unwrap();
      toast.success(`${setting.label} updated.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save that value.'));
    }
  };

  return (
    <div className="rounded-xl border border-[#E8E0D8] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-[#1A2E22]">{setting.label}</p>
            {setting.isOverridden ? (
              <span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-bold text-[#315C42]">Customised</span>
            ) : (
              <span className="rounded-full bg-[#F3EEE8] px-2 py-0.5 text-xs font-bold text-[#8A9A8D]">Default</span>
            )}
            {setting.clinical ? (
              <span className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-2 py-0.5 text-xs font-bold text-[#9b4336]">
                Clinical
              </span>
            ) : null}
            {setting.restartRequired ? (
              <span className="rounded-full border border-[#E8B86D]/40 bg-[#FEF7E8] px-2 py-0.5 text-xs font-bold text-[#9b6a18]">
                Needs restart
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-[#5C6D5F]">{setting.description}</p>
          <code className="mt-1 block font-mono text-[10px] text-[#8A9A8D]">{setting.key}</code>
          {setting.updatedByEmail ? (
            <p className="mt-1 text-xs text-[#8A9A8D]">
              Last changed by {setting.updatedByEmail}
              {setting.updatedAt ? ` on ${new Date(setting.updatedAt).toLocaleDateString()}` : ''}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <input
            type="number"
            value={draft}
            disabled={!canEdit || busy}
            onChange={(event) => setDraft(event.target.value)}
            aria-label={setting.label}
            className="w-28 rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20 disabled:opacity-60"
          />
          {displayed.suffix ? <span className="text-xs text-[#8A9A8D]">{displayed.suffix}</span> : null}

          {canEdit ? (
            <>
              <button
                type="button"
                disabled={!isDirty || busy}
                onClick={() => void save()}
                className="rounded-full bg-[#3B6B4E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#315C42] disabled:opacity-40"
              >
                Save
              </button>
              {setting.isOverridden ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void resetSetting(setting.key)
                      .unwrap()
                      .then(() => toast.success('Reset to default.'))
                      .catch((error) => toast.error(getApiErrorMessage(error)));
                  }}
                  className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-xs font-bold text-[#5C6D5F] transition hover:bg-[#F6FAF7] disabled:opacity-40"
                >
                  Reset
                </button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsPageClient() {
  const admin = useAppSelector(selectAdminSession);
  const { data, error, isLoading } = useGetPlatformSettingsQuery();

  const canEdit = Boolean(admin?.permissions.includes('settings.write'));
  const canEditClinical = Boolean(admin?.permissions.includes('settings.clinical'));

  return (
    <AdminShell requiredPermission="settings.read">
      <main className="pb-16 pt-8">
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6">
          <div className="mb-6">
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
              Platform settings
            </h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Limits and thresholds that used to require a code change. A setting left at its default has no stored value.
            </p>
            {!canEdit ? (
              <p className="mt-3 rounded-lg border border-[#E8E0D8] bg-white px-4 py-2.5 text-sm text-[#5C6D5F]">
                You have read-only access to settings.
              </p>
            ) : null}
          </div>

          {error ? (
            <div className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-5 py-3 text-sm text-[#7a3d32]">
              {getApiErrorMessage(error)}
            </div>
          ) : null}

          {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading settings...</p> : null}

          <div className="space-y-8">
            {(data?.groups ?? []).map((group) => (
              <section key={group.group}>
                <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">{group.group}</h2>
                <div className="space-y-2">
                  {group.settings.map((setting) => (
                    <SettingRow
                      key={setting.key}
                      setting={setting}
                      canEdit={canEdit && (!setting.clinical || canEditClinical)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>
    </AdminShell>
  );
}
