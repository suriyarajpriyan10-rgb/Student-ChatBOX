export type NavSection =
  | 'dashboard'
  | 'chat'
  | 'knowledge'
  | 'tickets'
  | 'analytics'
  | 'settings'
  | 'about';

export type FaqCategory =
  | 'Admissions'
  | 'Courses'
  | 'Fees & Scholarships'
  | 'Examinations'
  | 'Hostel & Dining'
  | 'Library Services'
  | 'Placements & Careers'
  | 'Campus Facilities'
  | 'General & Contact';

export interface FaqEntry {
  id: string;
  intent: string;
  category: FaqCategory;
  question: string;
  answer: string;
  patterns: string[];
  tags: string[];
  hitCount: number;
  updatedAt: string;
}

export interface ExtractedEntity {
  label:
    | 'EMAIL'
    | 'PHONE'
    | 'STUDENT_ID'
    | 'SEMESTER'
    | 'COURSE'
    | 'AMOUNT'
    | 'DATE'
    | 'TOPIC';
  value: string;
  start: number;
  end: number;
}

export interface IntentCandidate {
  intent: string;
  category: FaqCategory | 'Conversational';
  confidence: number;
  cosineScore: number;
  lrProbability: number;
}

export interface NlpAnalysis {
  originalText: string;
  normalizedText: string;
  tokens: string[];
  filteredTokens: string[];
  stemmedTokens: string[];
  entities: ExtractedEntity[];
  topIntent: string;
  category: FaqCategory | 'Conversational' | 'Unresolved';
  confidence: number;
  candidates: IntentCandidate[];
  resolved: boolean;
  engineSource: 'nlp_classifier' | 'dialog_manager' | 'gemini_fallback' | 'fallback';
  responseTimeMs: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  nlp?: NlpAnalysis;
  feedback?: 'up' | 'down' | null;
  suggestions?: string[];
  escalatedTicketId?: string;
}

export interface Conversation {
  id: string;
  studentName: string;
  studentId: string;
  title: string;
  startedAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  status: 'resolved' | 'unresolved' | 'escalated';
  primaryCategory: FaqCategory | 'Conversational' | 'Unresolved';
  satisfactionRating?: number; // 1-5
  lastIntent?: string;
}

export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type TicketStatus = 'Open' | 'In Progress' | 'Resolved' | 'Closed';

export interface TicketReply {
  id: string;
  author: string;
  role: 'admin' | 'student' | 'system';
  message: string;
  timestamp: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  description: string;
  category: FaqCategory | 'Technical' | 'Other';
  priority: TicketPriority;
  status: TicketStatus;
  studentName: string;
  studentEmail: string;
  studentId: string;
  conversationId?: string;
  createdAt: string;
  updatedAt: string;
  replies: TicketReply[];
}

export interface BotSettings {
  botName: string;
  institutionName: string;
  welcomeMessage: string;
  fallbackMessage: string;
  confidenceThreshold: number;
  enableStopwords: boolean;
  enableStemming: boolean;
  enableEntityExtraction: boolean;
  enableGeminiFallback: boolean;
  defaultTheme: 'dark' | 'light';
  adminName: string;
  adminRole: string;
  adminEmail: string;
  contactEmail: string;
  contactPhone: string;
}

export interface ModelMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  intentCount: number;
  patternCount: number;
  vocabularySize: number;
  trainingTimeMs: number;
  trainedAt: string;
  algorithm: string;
}

export interface DashboardData {
  stats: {
    totalConversations: number;
    totalQueries: number;
    resolvedQueries: number;
    unresolvedQueries: number;
    pendingTickets: number;
    avgResponseTimeMs: number;
    intentAccuracy: number;
    resolutionRate: number;
    avgSatisfaction: number;
    faqCount: number;
  };
  modelMetrics: ModelMetrics;
  dailyActivity: { date: string; label: string; conversations: number; queries: number }[];
  topFaqs: { intent: string; question: string; category: string; count: number }[];
  categoryDistribution: { category: string; count: number }[];
  resolvedVsUnresolved: { resolved: number; unresolved: number; escalated: number };
  satisfactionDistribution: { rating: number; label: string; count: number }[];
  recentConversations: {
    id: string;
    studentName: string;
    studentId: string;
    title: string;
    primaryCategory: string;
    status: string;
    queryCount: number;
    updatedAt: string;
  }[];
  recentTickets: SupportTicket[];
}

export interface AnalyticsData extends DashboardData {
  hourlyTraffic: { hour: string; count: number }[];
  confidenceBuckets: { range: string; count: number }[];
  responseTimeTrend: { label: string; avgMs: number }[];
  intentPerformance: {
    intent: string;
    category: string;
    patterns: number;
    hits: number;
    avgConfidence: number;
    resolvedRate: number;
  }[];
}

export interface AppNotification {
  id: string;
  type: 'ticket' | 'unresolved' | 'model' | 'info';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  targetSection: NavSection;
}

export interface GlobalSearchResult {
  faqs: FaqEntry[];
  tickets: SupportTicket[];
  conversations: {
    id: string;
    studentName: string;
    title: string;
    primaryCategory: string;
    updatedAt: string;
  }[];
}
