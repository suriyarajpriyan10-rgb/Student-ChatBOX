import type {
  AnalyticsData,
  AppNotification,
  BotSettings,
  ChatMessage,
  Conversation,
  DashboardData,
  FaqEntry,
  GlobalSearchResult,
  ModelMetrics,
  NlpAnalysis,
  SupportTicket,
  TicketPriority,
  TicketStatus,
} from '../types/helpdesk';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });
  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) errMsg = body.error;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(errMsg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getDashboard: () => request<DashboardData>('/api/dashboard'),
  getAnalytics: () => request<AnalyticsData>('/api/analytics'),
  getNotifications: () => request<AppNotification[]>('/api/notifications'),
  search: (q: string) => request<GlobalSearchResult>(`/api/search?q=${encodeURIComponent(q)}`),

  // Chat & NLP
  sendChat: (payload: {
    message: string;
    conversationId?: string;
    studentName?: string;
    studentId?: string;
  }) =>
    request<{ conversation: Conversation; reply: ChatMessage }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  analyzeText: (text: string) =>
    request<{ analysis: NlpAnalysis; reply: string; suggestions: string[] }>('/api/nlp/analyze', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  retrainModel: () => request<{ metrics: ModelMetrics }>('/api/nlp/retrain', { method: 'POST' }),

  // Conversations
  getConversations: () => request<Conversation[]>('/api/conversations'),
  submitFeedback: (
    conversationId: string,
    payload: { messageId?: string; feedback?: 'up' | 'down' | null; rating?: number }
  ) =>
    request<Conversation>(`/api/conversations/${conversationId}/feedback`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteConversation: (id: string) =>
    request<{ ok: boolean }>(`/api/conversations/${id}`, { method: 'DELETE' }),
  clearConversations: () => request<{ ok: boolean }>('/api/conversations', { method: 'DELETE' }),

  // FAQs
  getFaqs: () => request<FaqEntry[]>('/api/faqs'),
  createFaq: (payload: Omit<FaqEntry, 'id' | 'hitCount' | 'updatedAt'>) =>
    request<{ faq: FaqEntry; metrics: ModelMetrics }>('/api/faqs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFaq: (id: string, payload: Partial<FaqEntry>) =>
    request<{ faq: FaqEntry; metrics: ModelMetrics }>(`/api/faqs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteFaq: (id: string) =>
    request<{ ok: boolean; metrics: ModelMetrics }>(`/api/faqs/${id}`, {
      method: 'DELETE',
    }),

  // Tickets
  getTickets: () => request<SupportTicket[]>('/api/tickets'),
  createTicket: (payload: {
    subject: string;
    description: string;
    category: SupportTicket['category'];
    priority: TicketPriority;
    studentName: string;
    studentEmail: string;
    studentId: string;
    conversationId?: string;
  }) =>
    request<SupportTicket>('/api/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTicket: (
    id: string,
    payload: {
      status?: TicketStatus;
      priority?: TicketPriority;
      replyMessage?: string;
      author?: string;
    }
  ) =>
    request<SupportTicket>(`/api/tickets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteTicket: (id: string) =>
    request<{ ok: boolean }>(`/api/tickets/${id}`, { method: 'DELETE' }),

  // Settings & Data
  getSettings: () =>
    request<{ settings: BotSettings; geminiConfigured: boolean; modelMetrics: ModelMetrics }>(
      '/api/settings'
    ),
  saveSettings: (payload: Partial<BotSettings>) =>
    request<{ settings: BotSettings; modelMetrics: ModelMetrics }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  resetData: () => request<{ ok: boolean; metrics: ModelMetrics }>('/api/reset', { method: 'POST' }),
};

export const BRAND_ASSETS = {
  assistantEmblem: '/src/assets/images/assistant_emblem_1797949487872.jpg',
  adminAvatar: '/src/assets/images/admin_avatar_1797949489129.jpg',
  campusBanner: '/src/assets/images/campus_banner_1797949487258.jpg',
};

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}
