import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Menu,
  MessageSquareText,
  Moon,
  Search,
  Sun,
  TicketCheck,
} from 'lucide-react';
import type {
  AppNotification,
  GlobalSearchResult,
  NavSection,
} from '../types/helpdesk';
import { api, BRAND_ASSETS, formatRelativeTime } from '../lib/api';

interface TopBarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenMobileMenu: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  notifications: AppNotification[];
  adminName: string;
  adminRole: string;
  onJumpToFaq?: (faqId: string) => void;
  onJumpToTicket?: (ticketId: string) => void;
  onJumpToConversation?: (convId: string) => void;
}

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  chat: 'Student Chat',
  knowledge: 'Knowledge Base',
  tickets: 'Support Tickets',
  analytics: 'Analytics',
  settings: 'Settings',
  about: 'About Project',
};

export function TopBar({
  activeSection,
  onSelectSection,
  onOpenMobileMenu,
  isDark,
  onToggleTheme,
  notifications,
  adminName,
  adminRole,
  onJumpToFaq,
  onJumpToTicket,
  onJumpToConversation,
}: TopBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GlobalSearchResult | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }
    const timer = window.setTimeout(() => {
      api
        .search(trimmed)
        .then((res) => {
          setSearchResults(res);
          setSearchOpen(true);
        })
        .catch(() => {
          // ignore transient search errors
        });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasResults =
    searchResults &&
    (searchResults.faqs.length > 0 ||
      searchResults.tickets.length > 0 ||
      searchResults.conversations.length > 0);

  return (
    <header className="sticky top-0 z-20 h-[68px] bg-white/90 dark:bg-[#101625]/88 backdrop-blur-md border-b border-slate-200 dark:border-[#263247] px-4 sm:px-6 flex items-center justify-between gap-4 transition-colors">
      {/* Left: Mobile toggle + Page title */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#151E2E]"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="font-display font-semibold text-lg sm:text-xl text-slate-900 dark:text-[#F8FAFC] whitespace-nowrap truncate">
          {SECTION_TITLES[activeSection]}
        </h1>
      </div>

      {/* Center / Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {/* Global Search */}
        <div ref={searchRef} className="relative hidden md:block w-[220px] lg:w-[300px]">
          <Search className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => searchQuery.trim() && setSearchOpen(true)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search FAQs, tickets, chats..."
            aria-label="Global search"
            className="w-full h-9 pl-9 pr-3 text-sm rounded-lg bg-slate-100 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC] transition-colors"
          />
          {searchOpen && searchQuery.trim() && (
            <div className="absolute right-0 mt-2 w-[360px] max-w-[90vw] rounded-xl bg-white dark:bg-[#151E2E] border border-slate-200 dark:border-[#263247] shadow-xl p-2 z-50 max-h-[400px] overflow-y-auto">
              {!hasResults ? (
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] py-6 text-center">
                  No matching FAQs, tickets, or conversations found.
                </p>
              ) : (
                <div className="space-y-3">
                  {searchResults.faqs.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                        Knowledge Base
                      </p>
                      {searchResults.faqs.map((faq) => (
                        <button
                          key={faq.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            if (onJumpToFaq) onJumpToFaq(faq.id);
                            else onSelectSection('knowledge');
                          }}
                          className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-[#101625] transition-colors"
                        >
                          <BookOpen className="w-4 h-4 text-[#7C5CFC] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 dark:text-[#F8FAFC] truncate">
                              {faq.question}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                              {faq.category}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.tickets.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                        Support Tickets
                      </p>
                      {searchResults.tickets.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            if (onJumpToTicket) onJumpToTicket(t.id);
                            else onSelectSection('tickets');
                          }}
                          className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-[#101625] transition-colors"
                        >
                          <TicketCheck className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 dark:text-[#F8FAFC] truncate">
                              {t.id} · {t.subject}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                              {t.studentName} · {t.status}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.conversations.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                        Conversations
                      </p>
                      {searchResults.conversations.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            if (onJumpToConversation) onJumpToConversation(c.id);
                            else onSelectSection('chat');
                          }}
                          className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-[#101625] transition-colors"
                        >
                          <MessageSquareText className="w-4 h-4 text-[#00D4FF] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-900 dark:text-[#F8FAFC] truncate">
                              {c.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                              {c.studentName} · {c.primaryCategory}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Theme Indicator / Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] bg-slate-100 dark:bg-[#0D1320] border border-slate-200 dark:border-[#263247] hover:border-[#7C5CFC]/50 transition-colors whitespace-nowrap shrink-0"
        >
          {isDark ? <Moon className="w-3.5 h-3.5 text-[#00D4FF]" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
          <span className="hidden sm:inline">{isDark ? 'Dark' : 'Light'}</span>
        </button>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label="Open notifications"
            className="relative h-9 w-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] bg-slate-100 dark:bg-[#0D1320] border border-slate-200 dark:border-[#263247] hover:border-[#7C5CFC]/50 transition-colors shrink-0"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#7C5CFC] text-white text-[10px] font-semibold tabular-nums flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-[320px] max-w-[90vw] rounded-xl bg-white dark:bg-[#151E2E] border border-slate-200 dark:border-[#263247] shadow-xl overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-[#263247] flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  Notifications
                </span>
                <span className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  {notifications.length} recent
                </span>
              </div>
              <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100 dark:divide-[#263247]">
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8] py-8 text-center">
                    You are all caught up.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onSelectSection(n.targetSection);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-[#101625] transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-slate-900 dark:text-[#F8FAFC] truncate">
                          {n.title}
                        </p>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                          {formatRelativeTime(n.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1 line-clamp-2">
                        {n.message}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Admin Profile */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#151E2E] transition-colors shrink-0"
          >
            <img
              src={BRAND_ASSETS.adminAvatar}
              alt={adminName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-[#263247]"
            />
            <div className="hidden xl:block text-left leading-tight">
              <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] whitespace-nowrap">
                {adminName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] whitespace-nowrap">
                Administrator
              </p>
            </div>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-[240px] rounded-xl bg-white dark:bg-[#151E2E] border border-slate-200 dark:border-[#263247] shadow-xl p-2 z-50">
              <div className="px-3 py-2.5 border-b border-slate-100 dark:border-[#263247]">
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">{adminName}</p>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] truncate">{adminRole}</p>
              </div>
              <div className="pt-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onSelectSection('settings');
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#101625]"
                >
                  Bot & NLP Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onSelectSection('about');
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-medium rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#101625]"
                >
                  About Project (AI-EI-006)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
