'use client';

import { useState } from 'react';

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getVitalDisplayClassification, getVitalToneHex, getVitalTypeLabel, vitalTypeOptions } from '@/lib/vitals';
import type { Vital, VitalClassificationTone, VitalTrendResponse, VitalType } from '@/types/vitals';

type Props = {
  type: VitalType;
  trend?: VitalTrendResponse;
  isLoading?: boolean;
  onTypeChange?: (type: VitalType) => void;
};

function formatLabel(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' });
}

function formatTooltipDate(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return `${parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${parsed.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}

function dateKey(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
}

function extractValue(vital: Vital) {
  switch (vital.vitalType) {
    case 'blood_pressure':
      return vital.systolic ?? null;
    case 'blood_sugar':
      if (vital.bloodSugarValue == null) return null;
      return vital.bloodSugarUnit === 'mmol/L' ? vital.bloodSugarValue * 18 : vital.bloodSugarValue;
    case 'weight':
      if (vital.weightValue == null) return null;
      return vital.weightUnit?.toLowerCase() === 'kg' ? vital.weightValue * 2.2046226218 : vital.weightValue;
    case 'spo2':
    case 'oxygen':
      return vital.oxygenSaturation ?? null;
    case 'temperature':
      if (vital.temperatureValue == null) return null;
      return vital.temperatureUnit?.toUpperCase() === 'C'
        ? vital.temperatureValue * (9 / 5) + 32
        : vital.temperatureValue;
    case 'heart_rate':
      return vital.heartRate ?? null;
    default:
      return null;
  }
}

type DotProps = {
  cx?: number;
  cy?: number;
  payload?: { tone?: VitalClassificationTone | null };
};

function ClassificationDot({ cx, cy, payload }: DotProps) {
  if (cx == null || cy == null) {
    return null;
  }

  return (
    <circle
      cx={cx}
      cy={cy}
      r={5}
      fill={getVitalToneHex(payload?.tone ?? undefined)}
      stroke="#ffffff"
      strokeWidth={2}
    />
  );
}

function renderClassificationDot(props: DotProps) {
  return <ClassificationDot {...props} />;
}

function getChartConfig(type: VitalType) {
  switch (type) {
    case 'blood_pressure':
      return { bandLow: 80, bandHigh: 120, defaultMin: 90, defaultMax: 160, pad: 8, minFloor: 60, maxCeil: 220 };
    case 'blood_sugar':
      return { bandLow: 70, bandHigh: 140, defaultMin: 60, defaultMax: 200, pad: 10, minFloor: 40, maxCeil: 400 };
    case 'weight':
      return { bandLow: null, bandHigh: null, defaultMin: 100, defaultMax: 250, pad: 5, minFloor: 0, maxCeil: null };
    case 'temperature':
      return { bandLow: 97, bandHigh: 99, defaultMin: 96, defaultMax: 104, pad: 0.5, minFloor: 94, maxCeil: 108 };
    case 'spo2':
    case 'oxygen':
      return { bandLow: 95, bandHigh: 100, defaultMin: 85, defaultMax: 100, pad: 1, minFloor: 70, maxCeil: 100 };
    case 'heart_rate':
      return { bandLow: null, bandHigh: null, defaultMin: 50, defaultMax: 120, pad: 5, minFloor: 30, maxCeil: 220 };
    default:
      return { bandLow: null, bandHigh: null, defaultMin: 0, defaultMax: 100, pad: 5, minFloor: 0, maxCeil: null };
  }
}

function getReadingLabel(type: VitalType, point: Vital, value: number | null) {
  if (type === 'blood_pressure' && point.systolic != null && point.diastolic != null) {
    return `${point.systolic}/${point.diastolic} mmHg`;
  }
  if (type === 'blood_sugar' && point.bloodSugarValue != null) {
    return `${point.bloodSugarValue} ${point.bloodSugarUnit ?? 'mg/dL'}`;
  }
  if (type === 'weight' && point.weightValue != null) {
    return `${point.weightValue} ${point.weightUnit ?? 'lbs'}`;
  }
  if (type === 'temperature' && point.temperatureValue != null) {
    return `${point.temperatureValue} ${point.temperatureUnit ?? 'F'}`;
  }
  if ((type === 'spo2' || type === 'oxygen') && point.oxygenSaturation != null) {
    return `${point.oxygenSaturation}% SpO2`;
  }
  if (type === 'heart_rate' && point.heartRate != null) {
    return `${point.heartRate} BPM`;
  }
  return value ?? '-';
}


/**
 * How far back the chart looks.
 *
 * `all` is kept as an option and as the default: a vital with a handful of readings spread
 * over a year would otherwise open empty on a 7-day window, which reads as a broken chart
 * rather than an empty range.
 */
const RANGE_OPTIONS = [
  { key: '7', label: '7 days', days: 7 },
  { key: '30', label: '30 days', days: 30 },
  { key: '90', label: '90 days', days: 90 },
  { key: 'all', label: 'All', days: null },
] as const;

type RangeKey = (typeof RANGE_OPTIONS)[number]['key'];

function VitalTypeDropdown({ type, onChange }: { type: VitalType; onChange?: (type: VitalType) => void }) {
  return (
    <select aria-label="Select vital type" value={type} onChange={(event) => onChange?.(event.target.value as VitalType)} className="rounded-xl border border-[#DDE7E1] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#1A2E22] outline-none focus:border-[#0B8738] focus:ring-2 focus:ring-[#0B8738]/15">
      {vitalTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  );
}

function EmptyTrendChartBody({ message }: { message: string }) {
  return (
    <div
      className="relative mt-6 h-[320px] overflow-hidden rounded-xl border border-[#E7EEE9] bg-[#FCFDFC]"
      aria-label="Empty trend chart"
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, #E7EEE9 1px, transparent 1px), linear-gradient(to bottom, #E7EEE9 1px, transparent 1px)',
          backgroundSize: '20% 25%',
        }}
      />
      <div className="absolute inset-x-8 bottom-8 border-b border-[#9CB2A4]" />
      <div className="absolute bottom-8 left-8 top-6 border-l border-[#9CB2A4]" />
      <div className="absolute inset-0 flex items-center justify-center px-6 text-center">
        <p className="rounded-full border border-[#DDE7E1] bg-white/90 px-4 py-2 text-sm text-[#789087] shadow-sm">
          {message}
        </p>
      </div>
    </div>
  );
}

export function VitalsTrendChart({ type, trend, isLoading = false, onTypeChange }: Props) {
  const [range, setRange] = useState<RangeKey>('all');
  if (isLoading) {
    return (
      <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 text-sm text-[#5C6D5F] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <span>Loading trend chart...</span>
          <VitalTypeDropdown type={type} onChange={onTypeChange} />
        </div>
      </section>
    );
  }

  if (!trend || trend.points.length < 2) {
    return (
      <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#108135]">Trend chart</p>
        <div className="flex items-center justify-between gap-3">
          <h2 className="mt-2 text-xl font-semibold text-[#1A2E22]">{getVitalTypeLabel(type)} trend</h2>
          <VitalTypeDropdown type={type} onChange={onTypeChange} />
        </div>
        <EmptyTrendChartBody message="Add at least two readings to unlock the trend line for this vital type." />
      </section>
    );
  }

  // Filtered before sorting and plotting, so every downstream calculation — axis bounds,
  // the empty state, the summary — reflects the window on screen rather than the full series.
  const windowed = trend.points.filter((point) => {
    const at = new Date(point.measuredAt).getTime();
    if (Number.isNaN(at)) return false;

    const days = RANGE_OPTIONS.find((option) => option.key === range)?.days ?? null;
    if (days === null) return true;
    return at >= Date.now() - days * 24 * 60 * 60 * 1000;
  });

  const plottedPoints = [...windowed].sort((left, right) => new Date(left.measuredAt).getTime() - new Date(right.measuredAt).getTime());
  const seenDateLabels = new Set<string>();
  const chartConfig = getChartConfig(type);

  const data = plottedPoints.map((point) => {
    const classification = getVitalDisplayClassification(point);
    const pointDateKey = dateKey(point.measuredAt);
    const label = seenDateLabels.has(pointDateKey) ? '' : formatLabel(point.measuredAt);
    const value = extractValue(point);
    seenDateLabels.add(pointDateKey);

    return {
      label,
      measuredAt: point.measuredAt,
      value,
      readingLabel: getReadingLabel(type, point, value),
      tooltipLabel: formatTooltipDate(point.measuredAt),
      tone: classification?.tone ?? 'slate',
      status: classification?.label ?? null,
    };
  }).filter((point) => typeof point.value === 'number' && Number.isFinite(point.value))
    .map((point, pointIndex) => ({ ...point, pointIndex }));
  if (data.length < 2) {
    // The range picker renders here too. Narrowing to 7 days on a sparse vital empties the
    // chart, and without the control the only way back would be reloading the page — the
    // message would also be wrong, since the readings exist, just not in this window.
    const narrowed = range !== 'all' && trend.points.length >= 2;

    return (
      <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#108135]">Trend chart</p>
        <div className="flex items-center justify-between gap-3">
          <h2 className="mt-2 text-xl font-semibold text-[#1A2E22]">{getVitalTypeLabel(type)} trend</h2>
          <VitalTypeDropdown type={type} onChange={onTypeChange} />
        </div>

        <RangePicker
          range={range}
          onRangeChange={setRange}
        />

        <EmptyTrendChartBody
          message={narrowed
            ? 'No readings in this range. Widen it or pick different dates.'
            : 'Add at least two readings to unlock the trend line for this vital type.'}
        />
      </section>
    );
  }
  const values = data.map((point) => point.value).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  const yMin = values.length === 0 ? chartConfig.defaultMin : Math.max(chartConfig.minFloor, Math.min(...values) - chartConfig.pad);
  const rawYMax = values.length === 0 ? chartConfig.defaultMax : Math.max(...values) + chartConfig.pad;
  const yMax = chartConfig.maxCeil == null ? rawYMax : Math.min(chartConfig.maxCeil, rawYMax);
  const xTickStep = data.length > 10 ? Math.ceil((data.length - 1) / 5) : 1;
  const xTicks = data
    .filter((point, index) => index === 0 || index === data.length - 1 || index % xTickStep === 0)
    .map((point) => point.pointIndex);
  const xDomain: [number, number] = data.length <= 1 ? [0, 1] : [data[0]?.pointIndex ?? 0, data[data.length - 1]?.pointIndex ?? data.length - 1];

  return (
    <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#108135]">Trend chart</p>
          <h2 className="mt-2 text-xl font-semibold text-[#1A2E22]">{getVitalTypeLabel(type)} trend</h2>
        </div>
        <VitalTypeDropdown type={type} onChange={onTypeChange} />
      </div>

      <RangePicker
        range={range}
        onRangeChange={setRange}
      />

      <div className="mt-6 h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="#E7EEE9" strokeDasharray="3 3" />
            <XAxis
              dataKey="pointIndex"
              type="number"
              domain={xDomain}
              ticks={xTicks}
              padding={{ left: 16, right: 16 }}
              interval={0}
              tickMargin={8}
              tickFormatter={(value) => data.find((point) => point.pointIndex === value)?.label ?? ''}
              stroke="#7A9186"
              tickLine={false}
              axisLine={false}
            />
            <YAxis domain={[yMin, yMax]} stroke="#7A9186" tickLine={false} axisLine={false} />
            {chartConfig.bandLow != null && chartConfig.bandHigh != null ? (
              <ReferenceArea y1={chartConfig.bandLow} y2={chartConfig.bandHigh} fill="#108135" fillOpacity={0.11} strokeOpacity={0} />
            ) : null}
            <Tooltip
              labelFormatter={(_, payload) => {
                const tooltipPayload = payload?.[0]?.payload as { tooltipLabel?: string } | undefined;
                return tooltipPayload?.tooltipLabel ?? '';
              }}
              formatter={(value, name, item) => {
                const payload = item.payload as { readingLabel?: string | null; status?: string | null };
                const label = payload.readingLabel ?? value;
                return payload.status ? [`${label} - ${payload.status}`, name] : [label, name];
              }}
            />
            <Line
              connectNulls
              type="linear"
              dataKey="value"
              stroke="#315C42"
              strokeOpacity={0.35}
              strokeWidth={2.5}
              dot={renderClassificationDot}
              activeDot={renderClassificationDot}
              name={type === 'blood_pressure' ? 'Blood pressure' : type === 'blood_sugar' ? 'Blood sugar (mg/dL)' : getVitalTypeLabel(type)}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

/**
 * The date-range control, shared by the chart and its empty state.
 *
 * Extracted because the empty state needs it too — narrowing the range is the most likely
 * reason the chart is empty, so that is exactly where the control has to be reachable.
 */
function RangePicker({
  range,
  onRangeChange,
}: {
  range: RangeKey;
  onRangeChange: (next: RangeKey) => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-1.5">
      {RANGE_OPTIONS.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={range === option.key}
          onClick={() => onRangeChange(option.key)}
          className={`inline-flex min-h-9 items-center rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            range === option.key ? 'bg-[#108135] text-white' : 'text-[#5C6D5F] hover:bg-[#F1F8F3] hover:text-[#1A2E22]'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
