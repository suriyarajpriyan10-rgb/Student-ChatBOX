import { useMemo, useState } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { RefreshCw, Search } from 'lucide-react';
import type { AnalyticsData } from '../types/helpdesk';
import { CHART_COLORS, getChartTheme } from '../lib/charts';

interface AnalyticsViewProps {
  data: AnalyticsData | null;
  loading: boolean;
  isDark: boolean;
  onRetrain: () => Promise<void>;
  retraining: boolean;
}

export function AnalyticsView({
  data,
  loading,
  isDark,
  onRetrain,
  retraining,
}: AnalyticsViewProps) {
  const [intentQuery, setIntentQuery] = useState('');
  const theme = useMemo(() => getChartTheme(isDark), [isDark]);

  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="surface-card h-[140px]" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="surface-card h-[280px]" />
          <div className="surface-card h-[280px]" />
        </div>
      </div>
    );
  }

  const baseTooltip = {
    backgroundColor: theme.tooltipBg,
    borderColor: theme.tooltipBorder,
    borderWidth: 1,
    titleColor: theme.tooltipTitle,
    bodyColor: theme.tooltipBody,
    padding: 10,
    cornerRadius: 8,
  };

  const filteredIntents = data.intentPerformance.filter((row) => {
    const q = intentQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      row.intent.toLowerCase().includes(q) || row.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Model Evaluation Card */}
      <div className="surface-card p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-[#263247]">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
              NLP Intent Classification Performance
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1">
              {data.modelMetrics.algorithm} · {data.modelMetrics.patternCount} training patterns ·{' '}
              {data.modelMetrics.vocabularySize} vocabulary features
            </p>
          </div>
          <button
            type="button"
            onClick={onRetrain}
            disabled={retraining}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#7C5CFC] hover:bg-[#6A48F5] disabled:opacity-60 transition-colors flex items-center gap-2 self-start md:self-auto whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retraining ? 'animate-spin' : ''}`} />
            {retraining ? 'Retraining Model...' : 'Retrain Classifier'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5 pt-5">
          {[
            { label: 'Accuracy', value: `${data.modelMetrics.accuracy}%`, color: 'text-[#7C5CFC] dark:text-[#00D4FF]' },
            { label: 'Precision', value: `${data.modelMetrics.precision}%`, color: 'text-slate-900 dark:text-[#F8FAFC]' },
            { label: 'Recall', value: `${data.modelMetrics.recall}%`, color: 'text-slate-900 dark:text-[#F8FAFC]' },
            { label: 'F1 Score', value: `${data.modelMetrics.f1Score}%`, color: 'text-emerald-600 dark:text-[#22C55E]' },
            { label: 'Active Intents', value: `${data.modelMetrics.intentCount}`, color: 'text-slate-900 dark:text-[#F8FAFC]' },
            { label: 'Training Time', value: `${data.modelMetrics.trainingTimeMs} ms`, color: 'text-slate-900 dark:text-[#F8FAFC]' },
          ].map((m) => (
            <div key={m.label}>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">{m.label}</p>
              <p className={`font-display font-bold text-2xl mt-1 tabular-nums ${m.color}`}>
                {m.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface-card p-5">
          <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
            Confidence Score Distribution
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5 mb-4">
            Distribution of classifier confidence across recorded student queries
          </p>
          <div className="h-[250px]">
            <Bar
              data={{
                labels: data.confidenceBuckets.map((b) => b.range),
                datasets: [
                  {
                    label: 'Queries',
                    data: data.confidenceBuckets.map((b) => b.count),
                    backgroundColor: [
                      CHART_COLORS.red,
                      CHART_COLORS.amber,
                      CHART_COLORS.cyan,
                      CHART_COLORS.green,
                    ],
                    borderRadius: 6,
                    barThickness: 38,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: baseTooltip },
                scales: {
                  x: { grid: { display: false }, ticks: { color: theme.textColor, font: { size: 11 } } },
                  y: {
                    beginAtZero: true,
                    grid: { color: theme.gridColor },
                    ticks: { color: theme.textColor, precision: 0, font: { size: 11 } },
                  },
                },
              }}
            />
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
            Average Response Time Trend
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5 mb-4">
            Mean inference latency in milliseconds over the last 10 days
          </p>
          <div className="h-[250px]">
            <Line
              data={{
                labels: data.responseTimeTrend.map((r) => r.label),
                datasets: [
                  {
                    label: 'Latency (ms)',
                    data: data.responseTimeTrend.map((r) => r.avgMs),
                    borderColor: CHART_COLORS.cyan,
                    backgroundColor: 'rgba(0, 212, 255, 0.14)',
                    fill: true,
                    tension: 0.35,
                    pointRadius: 3,
                    pointBackgroundColor: CHART_COLORS.cyan,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: baseTooltip },
                scales: {
                  x: { grid: { display: false }, ticks: { color: theme.textColor, font: { size: 11 } } },
                  y: {
                    beginAtZero: true,
                    grid: { color: theme.gridColor },
                    ticks: { color: theme.textColor, font: { size: 11 } },
                  },
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface-card p-5">
          <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
            Peak Hourly Traffic
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5 mb-4">
            When students most frequently reach out to the helpdesk
          </p>
          <div className="h-[240px]">
            <Bar
              data={{
                labels: data.hourlyTraffic.map((h) => h.hour),
                datasets: [
                  {
                    label: 'Sessions',
                    data: data.hourlyTraffic.map((h) => h.count),
                    backgroundColor: CHART_COLORS.violet,
                    borderRadius: 5,
                  },
                ],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: baseTooltip },
                scales: {
                  x: { grid: { display: false }, ticks: { color: theme.textColor, font: { size: 11 } } },
                  y: {
                    beginAtZero: true,
                    grid: { color: theme.gridColor },
                    ticks: { color: theme.textColor, precision: 0, font: { size: 11 } },
                  },
                },
              }}
            />
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
            Category Volume Breakdown
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5 mb-4">
            Query counts grouped across institutional service domains
          </p>
          <div className="h-[240px]">
            <Bar
              data={{
                labels: data.categoryDistribution.map((c) => c.category),
                datasets: [
                  {
                    label: 'Queries',
                    data: data.categoryDistribution.map((c) => c.count),
                    backgroundColor: CHART_COLORS.green,
                    borderRadius: 5,
                  },
                ],
              }}
              options={{
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false }, tooltip: baseTooltip },
                scales: {
                  x: {
                    beginAtZero: true,
                    grid: { color: theme.gridColor },
                    ticks: { color: theme.textColor, precision: 0, font: { size: 11 } },
                  },
                  y: { grid: { display: false }, ticks: { color: theme.textColor, font: { size: 11 } } },
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Intent Performance Table */}
      <div className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#263247] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
              Intent Performance Table
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Training pattern coverage, total matches, and mean confidence per intent
            </p>
          </div>
          <div className="relative w-full sm:w-[240px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={intentQuery}
              onChange={(e) => setIntentQuery(e.target.value)}
              placeholder="Filter intents..."
              className="w-full h-8 pl-8 pr-3 text-xs rounded-lg bg-slate-100 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#101625] text-slate-500 dark:text-[#94A3B8]">
              <tr>
                <th className="px-5 py-2.5 font-medium">Intent</th>
                <th className="px-4 py-2.5 font-medium">Category</th>
                <th className="px-4 py-2.5 font-medium text-right">Patterns</th>
                <th className="px-4 py-2.5 font-medium text-right">Hits</th>
                <th className="px-4 py-2.5 font-medium text-right">Avg Confidence</th>
                <th className="px-5 py-2.5 font-medium text-right">Resolution</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#263247]">
              {filteredIntents.map((row) => (
                <tr key={row.intent} className="hover:bg-slate-50 dark:hover:bg-[#101625]/60">
                  <td className="px-5 py-2.5 font-mono text-slate-900 dark:text-[#F8FAFC]">
                    {row.intent}
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 dark:text-[#94A3B8]">
                    {row.category}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-300">
                    {row.patterns}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-medium text-slate-900 dark:text-[#F8FAFC]">
                    {row.hits}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#7C5CFC] dark:text-[#00D4FF] font-medium">
                    {row.avgConfidence}%
                  </td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-emerald-600 dark:text-[#22C55E] font-medium">
                    {row.resolvedRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
