import { BarChart3 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch, type AnalyticsResponse } from '../lib/api';

export function AnalyticsModule() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<AnalyticsResponse>('/api/analytics')
      .then(setData)
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Unable to load analytics.')
      );
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#0F172A]">
        Loading live campus safety analytics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="h-5 w-5 text-blue-600" />
          <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">
            Live Campus Safety Analytics
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Metrics calculated directly from audited SOS, hazard, and emergency report records.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">Total SOS</p>
            <p className="mt-1 font-mono text-2xl font-bold text-red-600">
              {data.summary.totalSos}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">Total Incidents</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#0B192C] dark:text-white">
              {data.summary.totalIncidents}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">Resolved Cases</p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-600">
              {data.summary.resolvedCases}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">Pending Review</p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-600">
              {data.summary.pendingComplaints}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs text-slate-500">Avg Resolution</p>
            <p className="mt-1 font-mono text-2xl font-bold text-blue-600">
              {data.summary.averageResponseMinutes != null
                ? `${data.summary.averageResponseMinutes}m`
                : 'N/A'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
          <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
            Building-wise SOS &amp; Incident Activity
          </h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.buildingCounts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="building" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="sos" name="SOS" fill="#DC2626" radius={[4, 4, 0, 0]} />
                <Bar dataKey="incidents" name="Incidents" fill="#2563EB" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0F172A]">
          <h3 className="font-display text-base font-bold text-[#0B192C] dark:text-white">
            Reports by Category
          </h3>
          {data.byCategory.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No categorized incident data yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {data.byCategory.map((c) => (
                <div
                  key={c.category}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <span className="font-semibold text-[#0B192C] dark:text-white">
                    {c.category}
                  </span>
                  <span className="font-mono font-bold text-blue-600">{c.count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
