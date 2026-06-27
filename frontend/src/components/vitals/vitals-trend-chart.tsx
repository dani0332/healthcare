'use client';

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getVitalTypeLabel } from '@/lib/vitals';
import type { Vital, VitalTrendResponse, VitalType } from '@/types/vitals';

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

  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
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
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Trend chart</p>
        <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
          {getVitalTypeLabel(type)} trend
        </h2>
        <p className="mt-3 text-sm leading-7 text-[#5c6d5f]">
          Add at least two readings to unlock the trend line for this vital type.
        </p>
      </section>
    );
  }

  const data = trend.points.map((point) => ({
    label: formatLabel(point.measuredAt),
    measuredAt: point.measuredAt,
    systolic: point.systolic,
    diastolic: point.diastolic,
    value: extractValue(point),
  }));

  return (
    <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Trend chart</p>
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
          {type === 'blood_pressure' ? (
            <LineChart data={data}>
              <CartesianGrid stroke="#efe7de" strokeDasharray="3 3" />
              <XAxis dataKey="label" stroke="#8b7d6d" tickLine={false} axisLine={false} />
              <YAxis stroke="#8b7d6d" tickLine={false} axisLine={false} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="systolic" stroke="#4A7A5C" strokeWidth={2.5} dot={{ r: 4 }} name="Systolic" />
              <Line type="monotone" dataKey="diastolic" stroke="#D98B73" strokeWidth={2.5} dot={{ r: 4 }} name="Diastolic" />
            </LineChart>
          ) : type === 'blood_sugar' ? (
            <ScatterChart>
              <CartesianGrid stroke="#efe7de" strokeDasharray="3 3" />
              <XAxis dataKey="label" stroke="#8b7d6d" tickLine={false} axisLine={false} />
              <YAxis dataKey="value" stroke="#8b7d6d" tickLine={false} axisLine={false} name="Blood sugar (mg/dL)" />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} />
              <Scatter data={data} fill="#4A7A5C" />
            </ScatterChart>
          ) : (
            <LineChart data={data}>
              <CartesianGrid stroke="#efe7de" strokeDasharray="3 3" />
              <XAxis dataKey="label" stroke="#8b7d6d" tickLine={false} axisLine={false} />
              <YAxis stroke="#8b7d6d" tickLine={false} axisLine={false} />
              <Tooltip />
              <Line type="monotone" dataKey="value" stroke="#4A7A5C" strokeWidth={2.5} dot={{ r: 4 }} name={getVitalTypeLabel(type)} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
