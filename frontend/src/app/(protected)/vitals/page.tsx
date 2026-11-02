'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { printRecords } from '@/lib/record-export';
import { VitalEntryModal } from '@/components/vitals/vital-entry-modal';
import { VitalReferenceRanges } from '@/components/vitals/vital-reference-ranges';
import { VitalsTrendChart } from '@/components/vitals/vitals-trend-chart';
import { VitalsReadingsTable } from '@/components/vitals/vitals-readings-table';
import { VitalsLockedLayout } from '@/components/vitals/vitals-locked-layout';
import { buildVitalStatCards, formatVitalDateTime, getVitalDisplayClassification, getVitalErrorMessage, getVitalTypeLabel, stripExpectedVitalNote, vitalTypeOptions } from '@/lib/vitals';
import { useDeleteVitalMutation, useGetVitalsQuery } from '@/store/api/vitalsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { Vital, VitalTrendDirection, VitalType } from '@/types/vitals';

/**
 * How far back the vitals history and its exports reach.
 *
 * A view and export bound, not a deletion policy. Older readings stay on file: the client's
 * own note asks for the retention policy to be checked against privacy and deletion
 * requirements first, and removing health records is not something to do ahead of that
 * answer.
 */
const VITALS_RETENTION_DAYS = 90;

type ExportRow = Record<string, string>;

function escapeXml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function columnName(index: number) {
  let name = '';
  let current = index + 1;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    current = Math.floor((current - 1) / 26);
  }
  return name;
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZip(files: Array<{ name: string; content: string }>) {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  const writeUint16 = (view: DataView, index: number, value: number) => view.setUint16(index, value, true);
  const writeUint32 = (view: DataView, index: number, value: number) => view.setUint32(index, value >>> 0, true);

  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = encoder.encode(file.content);
    const checksum = crc32(data);
    const localHeader = new Uint8Array(30 + name.length);
    const localView = new DataView(localHeader.buffer);
    writeUint32(localView, 0, 0x04034b50);
    writeUint16(localView, 4, 20);
    writeUint16(localView, 6, 0);
    writeUint16(localView, 8, 0);
    writeUint16(localView, 10, 0);
    writeUint16(localView, 12, 0);
    writeUint32(localView, 14, checksum);
    writeUint32(localView, 18, data.length);
    writeUint32(localView, 22, data.length);
    writeUint16(localView, 26, name.length);
    writeUint16(localView, 28, 0);
    localHeader.set(name, 30);
    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + name.length);
    const centralView = new DataView(centralHeader.buffer);
    writeUint32(centralView, 0, 0x02014b50);
    writeUint16(centralView, 4, 20);
    writeUint16(centralView, 6, 20);
    writeUint16(centralView, 8, 0);
    writeUint16(centralView, 10, 0);
    writeUint16(centralView, 12, 0);
    writeUint16(centralView, 14, 0);
    writeUint32(centralView, 16, checksum);
    writeUint32(centralView, 20, data.length);
    writeUint32(centralView, 24, data.length);
    writeUint16(centralView, 28, name.length);
    writeUint16(centralView, 30, 0);
    writeUint16(centralView, 32, 0);
    writeUint16(centralView, 34, 0);
    writeUint16(centralView, 36, 0);
    writeUint32(centralView, 38, 0);
    writeUint32(centralView, 42, offset);
    centralHeader.set(name, 46);
    centralParts.push(centralHeader);
    offset += localHeader.length + data.length;
  }

  const centralDirectory = new Uint8Array(centralParts.reduce((total, part) => total + part.length, 0));
  let centralOffset = 0;
  for (const part of centralParts) {
    centralDirectory.set(part, centralOffset);
    centralOffset += part.length;
  }

  const localDirectory = new Uint8Array(localParts.reduce((total, part) => total + part.length, 0));
  let localOffset = 0;
  for (const part of localParts) {
    localDirectory.set(part, localOffset);
    localOffset += part.length;
  }

  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  writeUint32(endView, 0, 0x06054b50);
  writeUint16(endView, 4, 0);
  writeUint16(endView, 6, 0);
  writeUint16(endView, 8, files.length);
  writeUint16(endView, 10, files.length);
  writeUint32(endView, 12, centralDirectory.length);
  writeUint32(endView, 16, localDirectory.length);
  writeUint16(endView, 20, 0);

  const archive = new Uint8Array(localDirectory.length + centralDirectory.length + end.length);
  archive.set(localDirectory, 0);
  archive.set(centralDirectory, localDirectory.length);
  archive.set(end, localDirectory.length + centralDirectory.length);
  return archive;
}

function createXlsxWorkbook(rows: ExportRow[]) {
  const headers = Object.keys(rows[0] ?? {});
  const lastRow = rows.length + 1;
  const lastColumn = columnName(Math.max(headers.length - 1, 0));
  const cell = (rowNumber: number, columnIndex: number, value: string, style = '') =>
    `<c r="${columnName(columnIndex)}${rowNumber}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
  const sheetRows = [
    `<row r="1" ht="22" customHeight="1">${headers.map((header, index) => cell(1, index, header, '1')).join('')}</row>`,
    ...rows.map((row, rowIndex) => `<row r="${rowIndex + 2}">${headers.map((header, columnIndex) => cell(rowIndex + 2, columnIndex, row[header] ?? '')).join('')}</row>`),
  ].join('');
  const widths = headers.map((_, index) => `<col min="${index + 1}" max="${index + 1}" width="${index === headers.length - 1 ? 40 : 20}" customWidth="1"/>`).join('');

  return createZip([
    {
      name: '[Content_Types].xml',
      content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    },
    {
      name: '_rels/.rels',
      content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Vitals" sheetId="1" r:id="rId1"/></sheets></workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    },
    {
      name: 'xl/styles.xml',
      content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Aptos"/></font><font><b/><sz val="11"/><name val="Aptos"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="solid"><fgColor rgb="EAF3EC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf numFmtId="0" fontId="1" fillId="1" borderId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${lastColumn}${lastRow}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${widths}</cols><sheetData>${sheetRows}</sheetData><autoFilter ref="A1:${lastColumn}${lastRow}"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`,
    },
  ]);
}

export default function VitalsPage() {
  const dispatch = useAppDispatch();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);

  const [selectedType, setSelectedType] = useState<VitalType>('blood_pressure');
  const [trendRange, setTrendRange] = useState<'30' | '90' | 'all'>('30');
  // 90 is the retention window the client asked for, and the ceiling on what an export
  // covers. Nothing older is deleted — see the note by `exportVitals`.
  const [printRange, setPrintRange] = useState<'7' | '30' | '90'>('30');
  const [page, setPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVital, setEditingVital] = useState<Vital | null>(null);
  const [deleteVital, deleteState] = useDeleteVitalMutation();

  const { data: profiles, isLoading: isProfilesLoading, isError: isProfilesError } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const { can } = useProfilePermissions(resolvedProfileId);
  const canLogVitals = can('vitals.add');
  const canEditVitals = can('vitals.edit');
  const canDeleteVitals = can('vitals.delete');
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;
  const trendFrom = useMemo(() => {
    if (trendRange === 'all') return undefined;
    return new Date(Date.now() - Number(trendRange) * 24 * 60 * 60 * 1000).toISOString();
  }, [trendRange]);
  const printFrom = useMemo(() => new Date(Date.now() - Number(printRange) * 24 * 60 * 60 * 1000).toISOString(), [printRange]);

  const { data: vitalsResponse, isLoading, isFetching, isError } = useGetVitalsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          type: selectedType,
          ...(trendFrom ? { from: trendFrom } : {}),
          page,
          limit: 30,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const { data: trendVitalsResponse } = useGetVitalsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          type: selectedType,
          page: 1,
          limit: 500,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const { data: printVitalsResponse, isFetching: isPrintVitalsFetching } = useGetVitalsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          from: printFrom,
          page: 1,
          limit: 500,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const vitals = vitalsResponse?.items ?? [];
  const trendVitals = trendVitalsResponse?.items ?? [];
  const printVitals = useMemo(
    () => [...(printVitalsResponse?.items ?? [])].sort((left, right) => new Date(right.measuredAt).getTime() - new Date(left.measuredAt).getTime()),
    [printVitalsResponse?.items],
  );
  /**
   * The readings a print or export covers.
   *
   * This used to filter to a hardcoded 30 days whatever the period buttons said, so choosing
   * "Last 60 days" still produced thirty — the query widened and the filter threw the rest
   * away. It now follows the selected period, capped at the 90-day window.
   *
   * Nothing older is deleted. The client's own note asks for the retention policy to be
   * checked against privacy and deletion requirements first, and removing health records is
   * not a thing to do ahead of that answer — so this bounds what is *shown and exported*,
   * and every reading stays on file.
   */
  const exportVitals = useMemo(() => {
    const now = Date.now();
    const windowDays = Math.min(Number(printRange), VITALS_RETENTION_DAYS);
    const windowStart = now - windowDays * 24 * 60 * 60 * 1000;
    return printVitals.filter((vital) => {
      const measuredAt = new Date(vital.measuredAt).getTime();
      return Number.isFinite(measuredAt) && measuredAt >= windowStart && measuredAt <= now;
    });
  }, [printRange, printVitals]);
  const trendForChart = useMemo(() => {
    if (trendVitals.length < 2) {
      return {
        type: selectedType,
        points: trendVitals,
        summary: {
          count: trendVitals.length,
          trendDirection: null,
          latestReading: trendVitals[0] ?? null,
        },
      };
    }

    const points = [...trendVitals].sort((left, right) => new Date(left.measuredAt).getTime() - new Date(right.measuredAt).getTime());
    const values = points
      .map((point) => {
        if (point.vitalType === 'blood_pressure') return point.systolic;
        if (point.vitalType === 'blood_sugar') return point.bloodSugarValue == null ? null : point.bloodSugarUnit === 'mmol/L' ? point.bloodSugarValue * 18 : point.bloodSugarValue;
        if (point.vitalType === 'weight') return point.weightValue;
        if (point.vitalType === 'temperature') return point.temperatureValue;
        if (point.vitalType === 'spo2' || point.vitalType === 'oxygen') return point.oxygenSaturation;
        if (point.vitalType === 'heart_rate') return point.heartRate;
        return null;
      })
      .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));

    const midpoint = Math.floor(values.length / 2);
    const previous = values.slice(0, midpoint);
    const recent = values.slice(midpoint);
    const previousAverage = previous.length ? previous.reduce((sum, value) => sum + value, 0) / previous.length : null;
    const recentAverage = recent.length ? recent.reduce((sum, value) => sum + value, 0) / recent.length : null;
    const difference = previousAverage == null || recentAverage == null ? 0 : recentAverage - previousAverage;
    const trendDirection: VitalTrendDirection = values.length < 4 || Math.abs(difference) < 2 ? 'steady' : difference > 0 ? 'rising' : 'falling';

    return {
      type: selectedType,
      points,
      summary: {
        count: points.length,
        trendDirection,
        latestReading: points[points.length - 1] ?? null,
      },
    };
  }, [selectedType, trendVitals]);
  const statCards = useMemo(
    () => buildVitalStatCards(
      vitalsResponse?.total ?? 0,
      vitalsResponse?.summary?.flaggedCount ?? null,
      trendForChart?.summary?.latestReading ?? vitals[0] ?? null,
    ),
    [trendForChart?.summary?.latestReading, vitals, vitalsResponse?.summary?.flaggedCount, vitalsResponse?.total],
  );

  useEffect(() => {
    setPage(1);
  }, [resolvedProfileId, selectedType]);

  async function handleDelete(vitalId: string) {
    const confirmed = window.confirm('Delete this vital reading? This action cannot be undone.');
    if (!confirmed) {
      return;
    }

    try {
      await deleteVital(vitalId).unwrap();
      toast.success('Vital deleted.');
    } catch (error) {
      toast.error(getVitalErrorMessage(error, 'Could not delete this vital.'));
    }
  }

  function openCreateModal() {
    setEditingVital(null);
    setIsModalOpen(true);
  }

  function openEditModal(vital: Vital) {
    setEditingVital(vital);
    setIsModalOpen(true);
  }

  function handlePrintVitals() {
    if (isPrintVitalsFetching) {
      toast.info('Preparing vitals report. Please try again in a moment.');
      return;
    }

    if (!exportVitals.length) {
      toast.info(`No vitals were logged in the last ${printRange} days.`);
      return;
    }

    // Was `window.print()`, which printed the navigation, the sidebar and whatever happened
    // to be scrolled into view. The same columns as the spreadsheet export, so a printout and
    // a download of the same list say the same thing.
    const printed = printRecords({
      title: 'Health vitals',
      profileName: activeProfileName ?? 'Care profile',
      rows: exportVitals,
      note: `Readings from the last ${printRange} days.`,
      columns: [
        { header: 'Date and time', value: (vital) => formatVitalDateTime(vital.measuredAt) },
        { header: 'Type', value: (vital) => getVitalTypeLabel(vital.vitalType) },
        { header: 'Reading', value: (vital) => vital.displayValue },
        { header: 'Status', value: (vital) => getVitalDisplayClassification(vital)?.label },
        { header: 'Logged by', value: (vital) => vital.loggedByName ?? 'Caregiver' },
        { header: 'Notes', value: (vital) => stripExpectedVitalNote(vital.notes) },
      ],
    });

    if (!printed) {
      toast.error('Your browser blocked the print window. Allow pop-ups for Welluna and try again.');
    }
  }

  function handleExportVitals() {
    if (isPrintVitalsFetching) {
      toast.info('Preparing vitals data. Please try again in a moment.');
      return;
    }

    if (!exportVitals.length) {
      toast.info(`No vitals were logged in the last ${printRange} days.`);
      return;
    }

    const rows = exportVitals.map((vital) => ({
      'Date and time': formatVitalDateTime(vital.measuredAt),
      Type: getVitalTypeLabel(vital.vitalType),
      Reading: vital.displayValue,
      Context:
        vital.vitalType === 'blood_pressure'
          ? vital.heartRate != null ? `${vital.heartRate} BPM` : '-'
          : vital.vitalType === 'blood_sugar'
            ? vital.bloodSugarContext?.replace('_', ' ') ?? '-'
            : '-',
      Status: getVitalDisplayClassification(vital)?.label ?? '-',
      'Logged by': vital.loggedByName ?? 'Caregiver',
      Notes: stripExpectedVitalNote(vital.notes) || '-',
    }));
    const workbookData = createXlsxWorkbook(rows);
    const blob = new Blob([workbookData], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `welluna-vitals-last-30-days-${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${exportVitals.length} vital ${exportVitals.length === 1 ? 'reading' : 'readings'}.`);
  }

  return (
    <main className="mx-auto w-full max-w-[1180px] space-y-6 pb-12 print:max-w-none print:space-y-0 print:p-0">
      <div className="print:hidden">
        <VitalsLockedLayout
          activeProfileId={resolvedProfileId}
          profiles={(profiles ?? []).map((profile) => ({ id: profile.id, label: profile.fullName }))}
          vitals={printVitals}
          selectedType={selectedType}
          trendRange={trendRange}
          onProfileChange={(profileId) => dispatch(setActiveProfileId(profileId))}
          onTypeChange={setSelectedType}
          onTrendRangeChange={setTrendRange}
          onLogVital={openCreateModal}
          onPrint={handlePrintVitals}
          onExport={handleExportVitals}
          onViewHistory={() => {
            // The history table is driven by the trend range, which defaults to 30 days. A
            // link labelled "90-day history" that lands on 30 would be a lie.
            setTrendRange('90');
            setPage(1);
            document.getElementById('vitals-history')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          onEdit={openEditModal}
          onDelete={handleDelete}
          canLog={canLogVitals}
          canEdit={canEditVitals}
          canDelete={canDeleteVitals}
          isDeleting={deleteState.isLoading}
          trend={trendForChart}
          isTrendLoading={isLoading || isFetching}
        />
      </div>
      <div className="hidden space-y-6 print:hidden">
      <header>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Health</p>
            <h1 className="mt-2 font-display text-3xl font-medium text-[#1A2E22]">Health Vitals</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5C6D5F]">
              Track health readings over time and keep the care circle informed.
            </p>
            {activeProfileName ? <p className="mt-3 text-sm font-medium text-[#315C42]">Active profile: {activeProfileName}</p> : null}
          </div>

          <div className="flex flex-wrap gap-3">
            {canLogVitals ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
            >
              Log reading
            </button>
            ) : null}
          </div>
        </div>
      </header>

      {isProfilesError ? (
        <section className="rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] p-6 text-sm text-[#7a3d32] shadow-sm">
          We could not load the active care profile. Please refresh and try again.
        </section>
      ) : isProfilesLoading || !resolvedProfileId ? (
        <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 text-sm text-[#5C6D5F] shadow-sm">Preparing your care profile...</section>
      ) : (
        <>
          <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <div className="flex flex-wrap gap-2">
              {vitalTypeOptions.map((option) => {
                const active = option.value === selectedType;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setSelectedType(option.value)}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                      active ? 'bg-[#0B8738] text-white' : 'border border-[#DCE8E0] bg-white text-[#5C6D5F] hover:bg-[#F7FBF8]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#efe7de] pt-4">
              <span className="mr-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#8b7d6d]">Trend range</span>
              {([['30', '30 days'], ['90', '90 days'], ['all', 'All time']] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTrendRange(value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      trendRange === value ? 'bg-[#0B8738] text-white shadow-sm' : 'border border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-3 border-t border-[#efe7de] pt-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#8b7d6d]">Print period</span>
                {([['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setPrintRange(value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      printRange === value ? 'bg-[#0B8738] text-white shadow-sm' : 'border border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handlePrintVitals}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isPrintVitalsFetching}
              >
                {isPrintVitalsFetching ? 'Preparing report...' : 'Print vitals'}
              </button>
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {statCards.map((card) => (
              <article key={card.label} className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">{card.label}</p>
                <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{card.value}</p>
              </article>
            ))}
          </section>

          <VitalReferenceRanges type={selectedType} />

          {isLoading || isFetching ? (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              Loading {getVitalTypeLabel(selectedType).toLowerCase()} readings...
            </section>
          ) : isError ? (
            <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              We could not load vital readings right now.
            </section>
          ) : vitals.length > 0 ? (
            <>
              <div id="vitals-history">
                <VitalsReadingsTable type={selectedType} vitals={vitals} onEdit={openEditModal} onDelete={handleDelete} isDeleting={deleteState.isLoading} />
              </div>

              {(vitalsResponse?.total ?? 0) > 25 ? (
                <nav className="flex flex-col gap-3 rounded-2xl border border-[#E8E0D8] bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between" aria-label="Reading history pages">
                  <p className="text-sm text-[#5C6D5F]">
                    Showing {(page - 1) * 25 + 1}-{Math.min(page * 25, vitalsResponse?.total ?? 0)} of {vitalsResponse?.total ?? 0} readings
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPage((current) => Math.max(1, current - 1))}
                      disabled={page === 1 || isFetching}
                      className="rounded-lg border border-[#DCE8E0] bg-white px-4 py-2 text-sm font-semibold text-[#0B8738] transition hover:bg-[#F7FBF8] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage((current) => current + 1)}
                      disabled={!vitalsResponse?.hasMore || isFetching}
                      className="rounded-lg bg-[#0B8738] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#08712F] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </nav>
              ) : null}
            </>
          ) : (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">No readings yet</p>
                <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
                  Start the {getVitalTypeLabel(selectedType).toLowerCase()} log
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
                  Capture the first reading for this profile so trend charts and recent history can start building.
                </p>
                {canLogVitals ? (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
                >
                  Log first reading
                </button>
                ) : null}
              </div>
            </section>
          )}
        </>
      )}

      </div>

      <VitalEntryModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        profileId={resolvedProfileId ?? ''}
        profileName={activeProfileName}
        selectedType={editingVital?.vitalType ?? selectedType}
        vital={editingVital}
      />

      <section className="hidden bg-white text-[#1A2E22] print:block">
        <header className="border-b border-[#d8d0c8] pb-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Welluna vitals report</p>
          <h1 className="mt-2 font-serif text-3xl">Vitals for {activeProfileName ?? 'active profile'}</h1>
          <div className="mt-3 grid gap-1 text-sm text-[#5C6D5F]">
            <p>Period: Last {printRange} days</p>
            <p>Generated: {formatVitalDateTime(new Date().toISOString())}</p>
            <p>Total readings: {printVitalsResponse?.total ?? printVitals.length}</p>
          </div>
        </header>

        {printVitals.length > 0 ? (
          <table className="mt-6 w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#d8d0c8] bg-[#F3EEE8]">
                <th className="p-2">Date and time</th>
                <th className="p-2">Type</th>
                <th className="p-2">Reading</th>
                <th className="p-2">Context</th>
                <th className="p-2">Status</th>
                <th className="p-2">Logged by</th>
                <th className="p-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {printVitals.map((vital) => (
                <tr key={vital.id} className="border-b border-[#ece4dc] align-top">
                  <td className="p-2">{formatVitalDateTime(vital.measuredAt)}</td>
                  <td className="p-2">{getVitalTypeLabel(vital.vitalType)}</td>
                  <td className="p-2 font-semibold">{vital.displayValue}</td>
                  <td className="p-2">
                    {vital.vitalType === 'blood_pressure'
                      ? vital.heartRate != null ? `${vital.heartRate} BPM` : '-'
                      : vital.vitalType === 'blood_sugar'
                        ? vital.bloodSugarContext?.replace('_', ' ') ?? '-'
                        : '-'}
                  </td>
                  <td className="p-2">{vital.classification?.label ?? '-'}</td>
                  <td className="p-2">{vital.loggedByName ?? 'Caregiver'}</td>
                  <td className="p-2">{vital.notes?.trim() || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-6 rounded-xl border border-[#d8d0c8] p-4 text-sm text-[#5C6D5F]">No vitals were logged in the selected period.</p>
        )}
      </section>
    </main>
  );
}
