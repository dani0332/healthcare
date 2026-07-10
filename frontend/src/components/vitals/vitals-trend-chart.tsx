'use client';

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

export function VitalsTrendChart({ type, trend, isLoading = false }: Props) {
  if (isLoading) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        Loading trend chart...
      </section>
    );
  }

  if (!trend || trend.points.length < 2) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Trend chart</p>
        <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
          {getVitalTypeLabel(type)} trend
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#5c6d5f]">
          Add at least two readings to unlock the trend line for this vital type.
        </p>
      </section>
    );
  }

  const plottedPoints = [...trend.points].sort((left, right) => new Date(left.measuredAt).getTime() - new Date(right.measuredAt).getTime());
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
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Trend chart</p>
        <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
          {getVitalTypeLabel(type)} trend
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#5c6d5f]">
          Add at least two readings to unlock the trend line for this vital type.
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
    <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Trend chart</p>
          <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
            {getVitalTypeLabel(type)} trend
          </h2>
        </div>
        <div className="rounded-full bg-[#fbf8f4] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#8b7d6d]">
          {trend.summary?.trendDirection ?? 'steady'}
        </div>
      </div>

      <div className="mt-6 h-[320px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="#efe7de" strokeDasharray="3 3" />
            <XAxis
              dataKey="pointIndex"
              type="number"
              domain={xDomain}
              ticks={xTicks}
              interval={0}
              tickFormatter={(value) => data.find((point) => point.pointIndex === value)?.label ?? ''}
              stroke="#8b7d6d"
              tickLine={false}
              axisLine={false}
            />
            <YAxis domain={[yMin, yMax]} stroke="#8b7d6d" tickLine={false} axisLine={false} />
            {chartConfig.bandLow != null && chartConfig.bandHigh != null ? (
              <ReferenceArea y1={chartConfig.bandLow} y2={chartConfig.bandHigh} fill="#3B6B4E" fillOpacity={0.11} strokeOpacity={0} />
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
              stroke="#1A2E22"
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
