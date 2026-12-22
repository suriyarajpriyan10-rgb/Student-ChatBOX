import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

export const CHART_COLORS = {
  violet: '#7C5CFC',
  cyan: '#00D4FF',
  green: '#22C55E',
  amber: '#F59E0B',
  red: '#EF4444',
  indigo: '#6366F1',
  teal: '#14B8A6',
  rose: '#F43F5E',
  slate: '#64748B',
};

export function getChartTheme(isDark: boolean) {
  return {
    textColor: isDark ? '#94A3B8' : '#475569',
    gridColor: isDark ? 'rgba(38, 50, 71, 0.7)' : 'rgba(226, 232, 240, 0.9)',
    tooltipBg: isDark ? '#0D1320' : '#0F172A',
    tooltipBorder: isDark ? '#263247' : '#334155',
    tooltipTitle: '#F8FAFC',
    tooltipBody: '#CBD5E1',
  };
}

export const CATEGORY_PALETTE = [
  '#7C5CFC',
  '#00D4FF',
  '#22C55E',
  '#F59E0B',
  '#6366F1',
  '#14B8A6',
  '#F43F5E',
  '#38BDF8',
  '#A78BFA',
];
