import { useMemo } from 'react';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MessageSquare,
  MessagesSquare,
  Target,
  TicketCheck,
} from 'lucide-react';
import type { DashboardData, NavSection } from '../types/helpdesk';
import { CATEGORY_PALETTE, CHART_COLORS, getChartTheme } from '../lib/charts';
import { formatRelativeTime } from '../lib/api';

interface DashboardViewProps {
  data: DashboardData | null;
  loading: boolean;
  isDark: boolean;
  onNavigate: (section: NavSection) => void;
  onOpenConversation: (convId: string) => void;
  onOpenTicket: (ticketId: string) => void;
}

export function DashboardView({
  data,
  loading,
  isDark,
  onNavigate,
  onOpenConversation,
  onOpenTicket,
}: DashboardViewProps) {
  const theme = useMemo(() => getChartTheme(isDark), [isDark]);

  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="surface-card h-[108px]" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="surface-card xl:col-span-2 h-[320px]" />
          <div className="surface-card h-[320px]" />
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Conversations',
      value: data.stats.totalConversations.toLocaleString(),
      detail: `${data.stats.faqCount} active intents`,
      icon: MessagesSquare,
      accent: 'text-[#7C5CFC]',
    },
    {
      label: 'Total Student Queries',
      value: data.stats.totalQueries.toLocaleString(),
      detail: 'Last 14 days logged',
      icon: MessageSquare,
      accent: 'text-[#00D4FF]',
    },
    {
      label: 'Resolved Queries',
      value: data.stats.resolvedQueries.toLocaleString(),
      detail: `${data.stats.resolutionRate}% resolution rate`,
      icon: CheckCircle2,
      accent: 'text-[#22C55E]',
    },
    {
      label: 'Pending Tickets',
      value: data.stats.pendingTickets.toLocaleString(),
      detail: 'Open & in progress',
      icon: TicketCheck,
      accent: 'text-[#F59E0B]',
    },
    {
      label: 'Average Response Time',
      value: `${data.stats.avgResponseTimeMs} ms`,
      detail: 'Local NLP inference',
      icon: Clock,
      accent: 'text-[#00D4FF]',
    },
    {
      label: 'Intent Recognition Accuracy',
      value: `${data.stats.intentAccuracy}%`,
      detail: `F1 score ${data.modelMetrics.f1Score}%`,
      icon: Target,
      accent: 'text-[#7C5CFC]',
    },
  ];

  const baseTooltip = {
    backgroundColor: theme.tooltipBg,
    borderColor: theme.tooltipBorder,
    borderWidth: 1,
    titleColor: theme.tooltipTitle,
    bodyColor: theme.tooltipBody,
    padding: 10,
    cornerRadius: 8,
  };

  const dailyChartData = {
    labels: data.dailyActivity.map((d) => d.label),
    datasets: [
      {
        label: 'Student Queries',
        data: data.dailyActivity.map((d) => d.queries),
        borderColor: CHART_COLORS.violet,
        backgroundColor: 'rgba(124, 92, 252, 0.16)',
        fill: true,
        tension: 0.35,
        pointRadius: 3,
        pointHoverRadius: 5,
        pointBackgroundColor: CHART_COLORS.violet,
      },
      {
        label: 'Conversations',
        data: data.dailyActivity.map((d) => d.conversations),
        borderColor: CHART_COLORS.cyan,
        backgroundColor: 'rgba(0, 212, 255, 0.08)',
        fill: true,
        tension: 0.35,
        pointRadius: 3,
        pointHoverRadius: 5,
        pointBackgroundColor: CHART_COLORS.cyan,
      },
    ],
  };

  const topFaqChartData = {
    labels: data.topFaqs.map((f) =>
      f.question.length > 34 ? `${f.question.slice(0, 32)}…` : f.question
    ),
    datasets: [
      {
        label: 'Query Hits',
        data: data.topFaqs.map((f) => f.count),
        backgroundColor: CHART_COLORS.violet,
        hoverBackgroundColor: CHART_COLORS.cyan,
        borderRadius: 6,
        barThickness: 18,
      },
    ],
  };

  const categoryChartData = {
    labels: data.categoryDistribution.map((c) => c.category),
    datasets: [
      {
        data: data.categoryDistribution.map((c) => c.count),
        backgroundColor: CATEGORY_PALETTE,
        borderColor: isDark ? '#151E2E' : '#FFFFFF',
        borderWidth: 2,
      },
    ],
  };

  const resolutionChartData = {
    labels: ['Resolved', 'Unresolved', 'Escalated'],
    datasets: [
      {
        data: [
          data.resolvedVsUnresolved.resolved,
          data.resolvedVsUnresolved.unresolved,
          data.resolvedVsUnresolved.escalated,
        ],
        backgroundColor: [CHART_COLORS.green, CHART_COLORS.red, CHART_COLORS.amber],
        borderColor: isDark ? '#151E2E' : '#FFFFFF',
        borderWidth: 2,
      },
    ],
  };

  const satisfactionChartData = {
    labels: data.satisfactionDistribution.map((s) => s.label),
    datasets: [
      {
        label: 'Responses',
        data: data.satisfactionDistribution.map((s) => s.count),
        backgroundColor: [
          CHART_COLORS.green,
          CHART_COLORS.cyan,
          CHART_COLORS.amber,
          '#F97316',
          CHART_COLORS.red,
        ],
        borderRadius: 6,
        barThickness: 26,
      },
    ],
  };

  const statusTextColor = (status: string) => {
    if (status === 'resolved' || status === 'Resolved' || status === 'Closed') {
      return 'text-emerald-600 dark:text-[#22C55E]';
    }
    if (status === 'escalated' || status === 'In Progress') {
      return 'text-amber-600 dark:text-[#F59E0B]';
    }
    return 'text-rose-600 dark:text-[#EF4444]';
  };

  return (
    <div className="space-y-6">
      {/* Intro Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
            Overview of student conversations, NLP intent classification, and open helpdesk tickets.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('knowledge')}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-[#F8FAFC] bg-white dark:bg-[#151E2E] border border-slate-200 dark:border-[#263247] hover:border-[#7C5CFC]/50 transition-colors whitespace-nowrap"
          >
            Manage FAQs
          </button>
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#7C5CFC] hover:bg-[#6A48F5] transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            Open Student Chat
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 6 KPI Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="surface-card surface-card-hover p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
                  {card.label}
                </p>
                <Icon className={`w-4 h-4 shrink-0 ${card.accent}`} />
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-display font-bold text-2xl sm:text-[28px] leading-none text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                  {card.value}
                </p>
                <span className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums truncate">
                  {card.detail}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Primary Row: Daily Activity + Category Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="surface-card xl:col-span-2 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
                Daily Conversation Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                Student queries and total conversations over the past 10 days
              </p>
            </div>
          </div>
          <div className="h-[260px] w-full">
            <Line
              data={dailyChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: 'index', intersect: false },
                plugins: {
                  legend: {
                    position: 'top',
                    align: 'end',
                    labels: {
                      color: theme.textColor,
                      boxWidth: 10,
                      boxHeight: 10,
                      usePointStyle: true,
                      font: { size: 12 },
                    },
                  },
                  tooltip: baseTooltip,
                },
                scales: {
                  x: {
                    grid: { display: false },
                    ticks: { color: theme.textColor, font: { size: 11 } },
                  },
                  y: {
                    beginAtZero: true,
                    grid: { color: theme.gridColor },
                    ticks: {
                      color: theme.textColor,
                      precision: 0,
                      font: { size: 11 },
                    },
                  },
                },
              }}
            />
          </div>
        </div>

        <div className="surface-card p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
              Query Category Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Share of incoming student requests by topic
            </p>
          </div>
          <div className="h-[260px] w-full flex items-center justify-center">
            <Doughnut
              data={categoryChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '64%',
                plugins: {
                  legend: {
                    position: 'bottom',
                    labels: {
                      color: theme.textColor,
                      boxWidth: 9,
                      boxHeight: 9,
                      usePointStyle: true,
                      padding: 10,
                      font: { size: 11 },
                    },
                  },
                  tooltip: baseTooltip,
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Secondary Row: Top FAQs + Resolved vs Unresolved + Satisfaction */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="surface-card lg:col-span-5 p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
              Most Frequently Asked Questions
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Top matched intents from the FAQ knowledge base
            </p>
          </div>
          <div className="h-[240px] w-full">
            <Bar
              data={topFaqChartData}
              options={{
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: baseTooltip,
                },
                scales: {
                  x: {
                    beginAtZero: true,
                    grid: { color: theme.gridColor },
                    ticks: { color: theme.textColor, font: { size: 11 } },
                  },
                  y: {
                    grid: { display: false },
                    ticks: { color: theme.textColor, font: { size: 11 } },
                  },
                },
              }}
            />
          </div>
        </div>

        <div className="surface-card lg:col-span-3 p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
              Query Resolution
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Resolved vs unresolved & escalated
            </p>
          </div>
          <div className="h-[240px] w-full flex items-center justify-center">
            <Doughnut
              data={resolutionChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '66%',
                plugins: {
                  legend: {
                    position: 'bottom',
                    labels: {
                      color: theme.textColor,
                      boxWidth: 9,
                      boxHeight: 9,
                      usePointStyle: true,
                      padding: 12,
                      font: { size: 11 },
                    },
                  },
                  tooltip: baseTooltip,
                },
              }}
            />
          </div>
        </div>

        <div className="surface-card lg:col-span-4 p-5 flex flex-col">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
                Student Satisfaction
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
                Feedback rating distribution (1–5 stars)
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-semibold text-emerald-600 dark:text-[#22C55E]">
              {data.stats.avgSatisfaction} / 5
            </span>
          </div>
          <div className="h-[240px] w-full">
            <Bar
              data={satisfactionChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: baseTooltip,
                },
                scales: {
                  x: {
                    grid: { display: false },
                    ticks: { color: theme.textColor, font: { size: 11 } },
                  },
                  y: {
                    beginAtZero: true,
                    grid: { color: theme.gridColor },
                    ticks: {
                      color: theme.textColor,
                      precision: 0,
                      font: { size: 11 },
                    },
                  },
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Recent Activity Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Recent Conversations */}
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#263247] flex items-center justify-between">
            <h2 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
              Recent Conversations
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="text-xs font-medium text-[#7C5CFC] dark:text-[#00D4FF] hover:underline"
            >
              View all
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#101625] text-slate-500 dark:text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Student & Topic</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#263247]">
                {data.recentConversations.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-8 text-center text-slate-500 dark:text-[#94A3B8]">
                      No conversations recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.recentConversations.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => onOpenConversation(c.id)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-[#101625]/70 transition-colors"
                    >
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900 dark:text-[#F8FAFC] truncate max-w-[260px]">
                          {c.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                          {c.studentName} · {c.primaryCategory}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`font-medium capitalize ${statusTextColor(c.status)}`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right text-slate-500 dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                        {formatRelativeTime(c.updatedAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Tickets */}
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-[#263247] flex items-center justify-between">
            <h2 className="font-display font-semibold text-[15px] text-slate-900 dark:text-[#F8FAFC]">
              Recent Support Tickets
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tickets')}
              className="text-xs font-medium text-[#7C5CFC] dark:text-[#00D4FF] hover:underline"
            >
              Manage queue
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#101625] text-slate-500 dark:text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Ticket</th>
                  <th className="px-3 py-2.5 font-medium">Priority</th>
                  <th className="px-5 py-2.5 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#263247]">
                {data.recentTickets.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-8 text-center text-slate-500 dark:text-[#94A3B8]">
                      No support tickets in queue.
                    </td>
                  </tr>
                ) : (
                  data.recentTickets.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => onOpenTicket(t.id)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-[#101625]/70 transition-colors"
                    >
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900 dark:text-[#F8FAFC] truncate max-w-[260px]">
                          {t.subject}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5 tabular-nums">
                          {t.id} · {t.studentName}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                        {t.priority}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <span className={`font-medium ${statusTextColor(t.status)}`}>
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
