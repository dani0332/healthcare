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
import { getVitalDisplayClassification, getVitalToneHex, getVitalTypeLabel } from '@/lib/vitals';
import type { Vital, VitalClassificationTone, VitalTrendResponse, VitalType } from '@/types/vitals';

type Props = {
  type: VitalType;
  trend?: VitalTrendResponse;
  isLoading?: boolean;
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

type RangeKey = (typeof RANGE_OPTIONS)[number]['key'] | 'custom';

export function VitalsTrendChart({ type, trend, isLoading = false }: Props) {
  const [range, setRange] = useState<RangeKey>('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  if (isLoading) {
    return (
      <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 text-sm text-[#5C6D5F] sm:p-6">
        Loading trend chart...
      </section>
    );
  }

  if (!trend || trend.points.length < 2) {
    return (
      <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#108135]">Trend chart</p>
        <h2 className="mt-2 text-xl font-semibold text-[#1A2E22]">
          {getVitalTypeLabel(type)} trend
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#5C6D5F]">
          Add at least two readings to unlock the trend line for this vital type.
        </p>
      </section>
    );
  }

  // Filtered before sorting and plotting, so every downstream calculation — axis bounds,
  // the empty state, the summary — reflects the window on screen rather than the full series.
  const windowed = trend.points.filter((point) => {
    const at = new Date(point.measuredAt).getTime();
    if (Number.isNaN(at)) return false;

    if (range === 'custom') {
      const from = customFrom ? new Date(`${customFrom}T00:00:00`).getTime() : null;
      // End of the chosen day, not its start, or a single-day range matches nothing.
      const to = customTo ? new Date(`${customTo}T23:59:59.999`).getTime() : null;
      if (from !== null && at < from) return false;
      if (to !== null && at > to) return false;
      return true;
    }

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
        <h2 className="mt-2 text-xl font-semibold text-[#1A2E22]">
          {getVitalTypeLabel(type)} trend
        </h2>

        <RangePicker
          type={type}
          range={range}
          onRangeChange={setRange}
          customFrom={customFrom}
          customTo={customTo}
          onCustomFromChange={setCustomFrom}
          onCustomToChange={setCustomTo}
        />

        <p className="mt-4 text-sm leading-7 text-[#5C6D5F]">
          {narrowed
            ? 'No readings in this range. Widen it or pick different dates.'
            : 'Add at least two readings to unlock the trend line for this vital type.'}
        </p>
      </section>
    );
  }
  const values = data.map((point) => point.value).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  const yMin = values.length === 0 ? chartConfig.defaultMin : Math.max(chartConfig.minFloor, Math.min(...values) - chartConfig.pad);
  const rawYMax = values.length === 0 ? chartConfig.defaultMax : Math.max(...values) + chartConfig.pad;
  const yMax = chartConfig.maxCeil == null ? rawYMax : Math.min(chartConfig.maxCeil, rawYMax);
  const xTicks = data.map((point) => point.pointIndex);
  const xDomain: [number, number] = data.length <= 1 ? [0, 1] : [data[0]?.pointIndex ?? 0, data[data.length - 1]?.pointIndex ?? data.length - 1];

  return (
    <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#108135]">Trend chart</p>
          <h2 className="mt-2 text-xl font-semibold text-[#1A2E22]">
            {getVitalTypeLabel(type)} trend
          </h2>
        </div>
        <div className="rounded-full bg-[#EBF4EE] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#315C42]">
          {trend.summary?.trendDirection ?? 'steady'}
        </div>
      </div>

      <RangePicker
        type={type}
        range={range}
        onRangeChange={setRange}
        customFrom={customFrom}
        customTo={customTo}
        onCustomFromChange={setCustomFrom}
        onCustomToChange={setCustomTo}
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
              interval={0}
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
  type,
  range,
  onRangeChange,
  customFrom,
  customTo,
  onCustomFromChange,
  onCustomToChange,
}: {
  type: VitalType;
  range: RangeKey;
  onRangeChange: (next: RangeKey) => void;
  customFrom: string;
  customTo: string;
  onCustomFromChange: (next: string) => void;
  onCustomToChange: (next: string) => void;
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
      <button
        type="button"
        aria-pressed={range === 'custom'}
        onClick={() => onRangeChange('custom')}
        className={`inline-flex min-h-9 items-center rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
          range === 'custom' ? 'bg-[#108135] text-white' : 'text-[#5C6D5F] hover:bg-[#F1F8F3] hover:text-[#1A2E22]'
        }`}
      >
        Custom
      </button>

      {range === 'custom' ? (
        <span className="flex flex-wrap items-center gap-1.5">
          <label className="sr-only" htmlFor={`trend-from-${type}`}>From</label>
          <input
            id={`trend-from-${type}`}
            type="date"
            value={customFrom}
            max={customTo || undefined}
            onChange={(event) => onCustomFromChange(event.target.value)}
            className="min-h-9 rounded-lg border border-[#DCE8E0] px-2 py-1.5 text-xs text-[#1A2E22] outline-none focus:border-[#108135]"
          />
          <span className="text-xs text-[#8A9A8D]">to</span>
          <label className="sr-only" htmlFor={`trend-to-${type}`}>To</label>
          <input
            id={`trend-to-${type}`}
            type="date"
            value={customTo}
            min={customFrom || undefined}
            onChange={(event) => onCustomToChange(event.target.value)}
            className="min-h-9 rounded-lg border border-[#DCE8E0] px-2 py-1.5 text-xs text-[#1A2E22] outline-none focus:border-[#108135]"
          />
        </span>
      ) : null}
    </div>
  );
}
