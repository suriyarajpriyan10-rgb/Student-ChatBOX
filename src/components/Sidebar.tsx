import {
  BarChart3,
  BookOpen,
  Info,
  LayoutDashboard,
  MessageSquareText,
  Settings,
  TicketCheck,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/helpdesk';
import { BRAND_ASSETS } from '../lib/api';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  pendingTicketCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'chat', label: 'Student Chat', icon: MessageSquareText },
  { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  { id: 'tickets', label: 'Tickets', icon: TicketCheck },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'about', label: 'About Project', icon: Info },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  pendingTicketCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex h-full flex-col bg-[#F8FAFC] dark:bg-[#0D1320] border-r border-slate-200 dark:border-[#263247] transition-colors">
      {/* Brand Lockup */}
      <div className="flex items-center justify-between gap-3 px-5 h-[68px] border-b border-slate-200 dark:border-[#263247] shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectSection('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFC] rounded-lg"
        >
          <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 bg-[#151E2E] border border-slate-200 dark:border-[#263247]">
            <img
              src={BRAND_ASSETS.assistantEmblem}
              alt="Alcott Helpdesk AI Emblem"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="font-display font-bold text-[15px] leading-tight text-slate-900 dark:text-[#F8FAFC] truncate">
              Alcott Helpdesk
            </p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] truncate">
              Student AI · AI-EI-006
            </p>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] hover:bg-slate-200/60 dark:hover:bg-[#151E2E]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5CFC] ${
                isActive
                  ? 'bg-[#7C5CFC]/12 text-[#5B3DE8] dark:bg-[#7C5CFC]/18 dark:text-[#F8FAFC] border border-[#7C5CFC]/25 dark:border-[#7C5CFC]/40'
                  : 'text-slate-600 dark:text-[#94A3B8] border border-transparent hover:text-slate-900 dark:hover:text-[#F8FAFC] hover:bg-slate-200/60 dark:hover:bg-[#151E2E]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-[#7C5CFC] dark:text-[#00D4FF]' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'tickets' && pendingTicketCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] font-semibold text-amber-600 dark:text-[#F59E0B] shrink-0">
                  {pendingTicketCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quiet Institutional Footer */}
      <div className="px-5 py-4 border-t border-slate-200 dark:border-[#263247] shrink-0">
        <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
          Data Alcott Systems
        </p>
        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate mt-0.5 tabular-nums">
          Suriya Priyan · DAS017656
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 h-screen sticky top-0 z-30">
        {content}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[264px] max-w-[82vw] h-full z-10 shadow-2xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
