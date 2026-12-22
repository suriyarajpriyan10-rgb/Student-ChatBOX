import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import type {
  AnalyticsData,
  AppNotification,
  BotSettings,
  Conversation,
  DashboardData,
  FaqEntry,
  ModelMetrics,
  NavSection,
  SupportTicket,
} from './types/helpdesk';
import { api } from './lib/api';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { ChatView } from './components/ChatView';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import { TicketsView } from './components/TicketsView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import { AboutView } from './components/AboutView';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('alcott-theme') : null;
    return saved ? saved === 'dark' : true;
  });

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [faqs, setFaqs] = useState<FaqEntry[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [settings, setSettings] = useState<BotSettings | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [modelMetrics, setModelMetrics] = useState<ModelMetrics | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [highlightFaqId, setHighlightFaqId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      document.body.style.backgroundColor = '#080B14';
      document.body.style.color = '#F8FAFC';
    } else {
      root.classList.remove('dark');
      document.body.style.backgroundColor = '#F4F6FA';
      document.body.style.color = '#0F172A';
    }
    try {
      window.localStorage.setItem('alcott-theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage quota errors
    }
  }, [isDark]);

  const notify = useCallback((message: string, tone: ToastState['tone'] = 'info') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const refreshMetricsViews = useCallback(async () => {
    try {
      const [dash, anl, notifs, tks] = await Promise.all([
        api.getDashboard(),
        api.getAnalytics(),
        api.getNotifications(),
        api.getTickets(),
      ]);
      setDashboard(dash);
      setAnalytics(anl);
      setNotifications(notifs);
      setTickets(tks);
      setModelMetrics(dash.modelMetrics);
    } catch {
      // keep existing UI state on transient failure
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, anl, faqList, convList, ticketList, cfg, notifs] = await Promise.all([
        api.getDashboard(),
        api.getAnalytics(),
        api.getFaqs(),
        api.getConversations(),
        api.getTickets(),
        api.getSettings(),
        api.getNotifications(),
      ]);
      setDashboard(dash);
      setAnalytics(anl);
      setFaqs(faqList);
      setConversations(convList);
      setTickets(ticketList);
      setSettings(cfg.settings);
      setGeminiConfigured(cfg.geminiConfigured);
      setModelMetrics(cfg.modelMetrics);
      setNotifications(notifs);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load helpdesk data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      const { metrics } = await api.retrainModel();
      setModelMetrics(metrics);
      await refreshMetricsViews();
      notify(
        `Model retrained: ${metrics.accuracy}% accuracy across ${metrics.intentCount} intents (${metrics.trainingTimeMs} ms).`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Retraining failed.', 'error');
    } finally {
      setRetraining(false);
    }
  };

  const pendingTicketCount = tickets.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress'
  ).length;

  return (
    <div className="min-h-screen flex bg-[#F4F6FA] dark:bg-[#080B14] text-slate-900 dark:text-[#F8FAFC] transition-colors">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          if (sec !== 'knowledge') setHighlightFaqId(null);
        }}
        pendingTicketCount={pendingTicketCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          isDark={isDark}
          onToggleTheme={() => setIsDark((v) => !v)}
          notifications={notifications}
          adminName={settings?.adminName ?? 'Suriya Priyan'}
          adminRole={settings?.adminRole ?? 'AI & Data Science Intern (DAS017656)'}
          onJumpToFaq={(faqId) => {
            setHighlightFaqId(faqId);
            setActiveSection('knowledge');
          }}
          onJumpToTicket={(ticketId) => {
            setSelectedTicketId(ticketId);
            setActiveSection('tickets');
          }}
          onJumpToConversation={(convId) => {
            setSelectedConversationId(convId);
            setActiveSection('chat');
          }}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardView
              data={dashboard}
              loading={loading}
              isDark={isDark}
              onNavigate={setActiveSection}
              onOpenConversation={(convId) => {
                setSelectedConversationId(convId);
                setActiveSection('chat');
              }}
              onOpenTicket={(ticketId) => {
                setSelectedTicketId(ticketId);
                setActiveSection('tickets');
              }}
            />
          )}

          {activeSection === 'chat' && (
            <ChatView
              conversations={conversations}
              selectedConversationId={selectedConversationId}
              onSelectConversation={setSelectedConversationId}
              onConversationsChange={setConversations}
              onDataUpdated={refreshMetricsViews}
              onNotify={notify}
              settings={settings}
            />
          )}

          {activeSection === 'knowledge' && (
            <KnowledgeBaseView
              faqs={faqs}
              onFaqsChange={setFaqs}
              onMetricsUpdate={setModelMetrics}
              onDataUpdated={refreshMetricsViews}
              onNotify={notify}
              retraining={retraining}
              onRetrain={handleRetrain}
              highlightFaqId={highlightFaqId}
            />
          )}

          {activeSection === 'tickets' && (
            <TicketsView
              tickets={tickets}
              selectedTicketId={selectedTicketId}
              onSelectTicket={setSelectedTicketId}
              onTicketsChange={setTickets}
              onDataUpdated={refreshMetricsViews}
              onNotify={notify}
              adminName={settings?.adminName ?? 'Suriya Priyan'}
            />
          )}

          {activeSection === 'analytics' && (
            <AnalyticsView
              data={analytics}
              loading={loading}
              isDark={isDark}
              onRetrain={handleRetrain}
              retraining={retraining}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              settings={settings}
              geminiConfigured={geminiConfigured}
              onSettingsSaved={(nextSettings, nextMetrics) => {
                setSettings(nextSettings);
                setModelMetrics(nextMetrics);
                refreshMetricsViews();
              }}
              onDataReset={async () => {
                await api.resetData();
                setSelectedConversationId(null);
                setSelectedTicketId(null);
                await loadAll();
              }}
              onConversationsCleared={() => {
                setConversations([]);
                setSelectedConversationId(null);
                refreshMetricsViews();
              }}
              onNotify={notify}
            />
          )}

          {activeSection === 'about' && <AboutView metrics={modelMetrics} />}
        </main>
      </div>

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-white dark:bg-[#151E2E] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] shadow-2xl text-xs font-medium max-w-sm"
        >
          {toast.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />}
          {toast.tone === 'error' && <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0" />}
          {toast.tone === 'info' && <Info className="w-4 h-4 text-[#00D4FF] shrink-0" />}
          <span className="leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="p-0.5 text-slate-400 hover:text-slate-900 dark:hover:text-[#F8FAFC]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
