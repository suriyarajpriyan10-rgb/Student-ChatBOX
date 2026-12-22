import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  BrainCircuit,
  MessageSquarePlus,
  Send,
  Star,
  ThumbsDown,
  ThumbsUp,
  TicketPlus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BotSettings,
  ChatMessage,
  Conversation,
  NlpAnalysis,
  SupportTicket,
  TicketPriority,
} from '../types/helpdesk';
import { api, BRAND_ASSETS, formatRelativeTime, formatTime } from '../lib/api';

interface ChatViewProps {
  conversations: Conversation[];
  selectedConversationId: string | null;
  onSelectConversation: (id: string | null) => void;
  onConversationsChange: (convs: Conversation[]) => void;
  onDataUpdated: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  settings: BotSettings | null;
}

const STARTER_PROMPTS = [
  'What are the admission eligibility requirements?',
  'What is the tuition fee structure for B.Tech AI & DS?',
  'Tell me about hostel facilities and mess fees.',
  'When are the semester exams scheduled?',
  'What are the library opening hours on Sunday?',
  'Share placement statistics and top recruiters.',
];

export function ChatView({
  conversations,
  selectedConversationId,
  onSelectConversation,
  onConversationsChange,
  onDataUpdated,
  onNotify,
  settings,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [studentName, setStudentName] = useState('Student Guest');
  const [studentId, setStudentId] = useState('DAS017656');
  const [activeNlp, setActiveNlp] = useState<NlpAnalysis | null>(null);
  const [ticketModalMsg, setTicketModalMsg] = useState<ChatMessage | null>(null);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState<SupportTicket['category']>('Other');
  const [ticketPriority, setTicketPriority] = useState<TicketPriority>('Medium');
  const [ticketEmail, setTicketEmail] = useState('student@dataalcott.edu');
  const [ticketSubmitting, setTicketSubmitting] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);

  const activeConv =
    conversations.find((c) => c.id === selectedConversationId) ?? null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConv?.messages.length, sending]);

  useEffect(() => {
    if (!activeConv) {
      setActiveNlp(null);
      return;
    }
    const lastWithNlp = [...activeConv.messages].reverse().find((m) => m.nlp);
    setActiveNlp(lastWithNlp?.nlp ?? null);
  }, [activeConv?.id, activeConv?.messages.length]);

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || sending) return;
    if (!rawText) setInput('');
    setSending(true);

    try {
      const { conversation, reply } = await api.sendChat({
        message: text,
        conversationId: activeConv?.id,
        studentName: studentName.trim() || 'Student Guest',
        studentId: studentId.trim() || 'DAS-GUEST',
      });
      const updatedList = [
        conversation,
        ...conversations.filter((c) => c.id !== conversation.id),
      ];
      onConversationsChange(updatedList);
      onSelectConversation(conversation.id);
      if (reply.nlp) setActiveNlp(reply.nlp);
      onDataUpdated();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleSend();
  };

  const handleFeedback = async (msg: ChatMessage, feedback: 'up' | 'down') => {
    if (!activeConv) return;
    try {
      const next = msg.feedback === feedback ? null : feedback;
      const updated = await api.submitFeedback(activeConv.id, {
        messageId: msg.id,
        feedback: next,
      });
      onConversationsChange(
        conversations.map((c) => (c.id === updated.id ? updated : c))
      );
      onDataUpdated();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save feedback.', 'error');
    }
  };

  const handleRating = async (rating: number) => {
    if (!activeConv) return;
    try {
      const updated = await api.submitFeedback(activeConv.id, { rating });
      onConversationsChange(
        conversations.map((c) => (c.id === updated.id ? updated : c))
      );
      onDataUpdated();
      onNotify(`Rated conversation ${rating}/5 stars.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not save rating.', 'error');
    }
  };

  const handleDeleteConv = async (id: string) => {
    try {
      await api.deleteConversation(id);
      const next = conversations.filter((c) => c.id !== id);
      onConversationsChange(next);
      if (selectedConversationId === id) {
        onSelectConversation(null);
      }
      onDataUpdated();
      onNotify('Conversation deleted.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete.', 'error');
    }
  };

  const openEscalateModal = (msg: ChatMessage) => {
    setTicketModalMsg(msg);
    setTicketSubject(activeConv?.title || 'Student helpdesk follow-up');
    const cat = msg.nlp?.category;
    if (cat && cat !== 'Conversational' && cat !== 'Unresolved') {
      setTicketCategory(cat);
    } else {
      setTicketCategory('Other');
    }
    setTicketPriority(msg.nlp && !msg.nlp.resolved ? 'High' : 'Medium');
  };

  const handleCreateTicket = async (e: FormEvent) => {
    e.preventDefault();
    if (!ticketModalMsg || !ticketSubject.trim()) return;
    setTicketSubmitting(true);
    try {
      const userQuestion = activeConv
        ? [...activeConv.messages]
            .slice(
              0,
              Math.max(
                0,
                activeConv.messages.findIndex((m) => m.id === ticketModalMsg.id)
              )
            )
            .reverse()
            .find((m) => m.role === 'user')?.content ?? ticketModalMsg.content
        : ticketModalMsg.content;

      const created = await api.createTicket({
        subject: ticketSubject.trim(),
        description: `Student query: ${userQuestion}\n\nAssistant response: ${ticketModalMsg.content}`,
        category: ticketCategory,
        priority: ticketPriority,
        studentName: activeConv?.studentName ?? studentName,
        studentEmail: ticketEmail.trim() || 'student@dataalcott.edu',
        studentId: activeConv?.studentId ?? studentId,
        conversationId: activeConv?.id,
      });
      // Refresh conversations list so escalated badge/status syncs
      const convs = await api.getConversations();
      onConversationsChange(convs);
      onDataUpdated();
      setTicketModalMsg(null);
      onNotify(`Support ticket ${created.id} created.`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create ticket.', 'error');
    } finally {
      setTicketSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-[calc(100vh-118px)] min-h-[560px]">
      {/* Conversation History Panel */}
      <div className="surface-card lg:w-[260px] shrink-0 flex flex-col overflow-hidden max-h-[200px] lg:max-h-none">
        <div className="p-3.5 border-b border-slate-200 dark:border-[#263247] flex items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-xs text-slate-900 dark:text-[#F8FAFC]">
            Conversations
          </h2>
          <button
            type="button"
            onClick={() => onSelectConversation(null)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white bg-[#7C5CFC] hover:bg-[#6A48F5] transition-colors whitespace-nowrap"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            New Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-[#263247]">
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] p-4 text-center">
              No chats yet. Ask your first question.
            </p>
          ) : (
            conversations.map((conv) => {
              const active = conv.id === selectedConversationId;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-start justify-between gap-2 px-3.5 py-3 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#7C5CFC]/10 dark:bg-[#7C5CFC]/16'
                      : 'hover:bg-slate-50 dark:hover:bg-[#101625]'
                  }`}
                  onClick={() => onSelectConversation(conv.id)}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-medium truncate ${
                        active
                          ? 'text-[#5B3DE8] dark:text-[#F8FAFC]'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {conv.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate mt-0.5 tabular-nums">
                      {conv.studentName} · {formatRelativeTime(conv.updatedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete conversation"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteConv(conv.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-rose-500 transition-opacity"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Active Student Profile Context */}
        <div className="p-3 border-t border-slate-200 dark:border-[#263247] bg-slate-50/70 dark:bg-[#0D1320]/70 space-y-1.5 hidden lg:block">
          <p className="text-[10px] font-medium text-slate-500 dark:text-[#94A3B8]">
            Student Session Context
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Name"
              aria-label="Student name"
              className="h-7 px-2 text-[11px] rounded bg-white dark:bg-[#151E2E] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
            />
            <input
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="ID"
              aria-label="Student ID"
              className="h-7 px-2 text-[11px] font-mono rounded bg-white dark:bg-[#151E2E] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
            />
          </div>
        </div>
      </div>

      {/* Main Chat Pane */}
      <div className="surface-card flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Chat Header */}
        <div className="px-4 sm:px-5 h-[56px] border-b border-slate-200 dark:border-[#263247] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={BRAND_ASSETS.assistantEmblem}
              alt="Assistant"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-[#263247] shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display font-semibold text-sm text-slate-900 dark:text-[#F8FAFC] truncate">
                {settings?.botName || 'Alcott Campus Assistant'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] truncate">
                TF-IDF + Logistic Regression · {settings?.institutionName || 'Data Alcott'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeConv && (
              <div className="hidden sm:flex items-center gap-0.5 mr-1" title="Rate this session">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`Rate ${star} stars`}
                    onClick={() => handleRating(star)}
                    className="p-0.5 text-slate-300 dark:text-slate-600 hover:text-amber-400 transition-colors"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        (activeConv.satisfactionRating ?? 0) >= star
                          ? 'fill-amber-400 text-amber-400'
                          : ''
                      }`}
                    />
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              className={`h-8 px-2.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showInspector
                  ? 'border-[#7C5CFC]/50 bg-[#7C5CFC]/12 text-[#5B3DE8] dark:text-[#00D4FF]'
                  : 'border-slate-200 dark:border-[#263247] text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
              }`}
            >
              <BrainCircuit className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">NLP Inspector</span>
            </button>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {!activeConv ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto py-8">
              <div className="w-14 h-14 rounded-2xl overflow-hidden border border-slate-200 dark:border-[#263247] mb-4">
                <img
                  src={BRAND_ASSETS.assistantEmblem}
                  alt="AI Student Helpdesk"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <h2 className="font-display font-bold text-xl text-slate-900 dark:text-[#F8FAFC]">
                How can I assist you today?
              </h2>
              <p className="text-sm text-slate-500 dark:text-[#94A3B8] mt-2 leading-relaxed">
                {settings?.welcomeMessage ||
                  'Ask me anything about admissions, courses, fees, scholarships, exams, hostel facilities, library services, or placements.'}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-6 w-full">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="text-left px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#101625] border border-slate-200 dark:border-[#263247] hover:border-[#7C5CFC]/60 transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            activeConv.messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    onClick={() => msg.nlp && setActiveNlp(msg.nlp)}
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      isUser
                        ? 'bg-[#7C5CFC] text-white rounded-br-sm'
                        : 'bg-slate-100 dark:bg-[#101625] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] rounded-bl-sm cursor-pointer'
                    }`}
                  >
                    {msg.content}
                  </div>

                  {/* Metadata & Actions */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 px-1 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    <span className="tabular-nums">{formatTime(msg.timestamp)}</span>
                    {msg.nlp && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#7C5CFC] dark:text-[#00D4FF]">
                          {msg.nlp.topIntent}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono tabular-nums ${
                            msg.nlp.resolved
                              ? 'text-emerald-600 dark:text-[#22C55E]'
                              : 'text-amber-600 dark:text-[#F59E0B]'
                          }`}
                        >
                          {Math.round(msg.nlp.confidence * 100)}%
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{msg.nlp.responseTimeMs} ms</span>
                      </>
                    )}
                    {!isUser && (
                      <div className="flex items-center gap-1 ml-1">
                        <button
                          type="button"
                          onClick={() => handleFeedback(msg, 'up')}
                          aria-label="Helpful response"
                          className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-[#151E2E] transition-colors ${
                            msg.feedback === 'up'
                              ? 'text-emerald-600 dark:text-[#22C55E]'
                              : 'text-slate-400'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFeedback(msg, 'down')}
                          aria-label="Unhelpful response"
                          className={`p-1 rounded hover:bg-slate-200 dark:hover:bg-[#151E2E] transition-colors ${
                            msg.feedback === 'down'
                              ? 'text-rose-500 dark:text-[#EF4444]'
                              : 'text-slate-400'
                          }`}
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                        {msg.escalatedTicketId ? (
                          <span className="text-[11px] font-medium text-amber-600 dark:text-[#F59E0B] ml-1 tabular-nums">
                            Ticket {msg.escalatedTicketId}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEscalateModal(msg)}
                            className="ml-1 flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] hover:text-[#7C5CFC] dark:hover:text-[#00D4FF] transition-colors"
                          >
                            <TicketPlus className="w-3 h-3" />
                            Raise Ticket
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Follow-up Suggestion Buttons */}
                  {!isUser && msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2 max-w-[85%]">
                      {msg.suggestions.map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => handleSend(sug)}
                          className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-[#151E2E] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#263247] hover:border-[#7C5CFC]/60 transition-colors"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-start">
              <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-slate-100 dark:bg-[#101625] border border-slate-200 dark:border-[#263247] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C5CFC] typing-dot" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#00D4FF] typing-dot" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#7C5CFC] typing-dot" />
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 border-t border-slate-200 dark:border-[#263247] bg-white dark:bg-[#101625]/70 flex items-center gap-2.5 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about admissions, fees, exams, hostel, library, or placements..."
            disabled={sending}
            className="flex-1 h-10 px-4 text-sm rounded-xl bg-slate-100 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC] transition-colors"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="h-10 px-4 rounded-xl bg-[#7C5CFC] hover:bg-[#6A48F5] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      {/* Live NLP Inspector Panel */}
      {showInspector && (
        <div className="surface-card xl:w-[290px] lg:w-[260px] shrink-0 hidden lg:flex flex-col overflow-hidden">
          <div className="px-4 h-[56px] border-b border-slate-200 dark:border-[#263247] flex items-center justify-between shrink-0">
            <h3 className="font-display font-semibold text-xs text-slate-900 dark:text-[#F8FAFC]">
              NLP Pipeline Inspector
            </h3>
            <button
              type="button"
              onClick={() => setShowInspector(false)}
              aria-label="Hide inspector"
              className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-[#F8FAFC]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {!activeNlp ? (
              <p className="text-slate-500 dark:text-[#94A3B8] text-center py-8 leading-relaxed">
                Send a message or click any assistant reply to inspect live tokenization, stemming, entity extraction, and intent confidence scores.
              </p>
            ) : (
              <>
                <div className="pb-3 border-b border-slate-100 dark:border-[#263247]">
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">Detected Intent</p>
                  <p className="font-mono text-sm font-semibold text-[#7C5CFC] dark:text-[#00D4FF] mt-0.5 break-all">
                    {activeNlp.topIntent}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-1">
                    {activeNlp.category} · {activeNlp.engineSource.replace('_', ' ')}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] mb-2">
                    Top Intent Candidates
                  </p>
                  <div className="space-y-2.5">
                    {activeNlp.candidates.map((cand) => {
                      const pct = Math.round(cand.confidence * 100);
                      return (
                        <div key={cand.intent}>
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="font-mono text-slate-800 dark:text-slate-200 truncate pr-2">
                              {cand.intent}
                            </span>
                            <span className="font-mono tabular-nums text-slate-600 dark:text-[#94A3B8]">
                              {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#0D1320] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#7C5CFC]"
                              style={{ width: `${Math.max(4, pct)}%` }}
                            />
                          </div>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 tabular-nums">
                            Cosine {cand.cosineScore.toFixed(2)} · LR {cand.lrProbability.toFixed(2)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-[#263247]">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5">
                    Stemmed Features ({activeNlp.stemmedTokens.length})
                  </p>
                  <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-[#0D1320] p-2.5 rounded-lg border border-slate-200 dark:border-[#263247] break-words">
                    {activeNlp.stemmedTokens.length > 0
                      ? activeNlp.stemmedTokens.join(', ')
                      : '—'}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-[#263247]">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] mb-1.5">
                    Extracted Entities ({activeNlp.entities.length})
                  </p>
                  {activeNlp.entities.length === 0 ? (
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      No named entities detected in this query.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {activeNlp.entities.map((ent, i) => (
                        <div
                          key={`${ent.label}-${i}`}
                          className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0D1320] border border-slate-200 dark:border-[#263247]"
                        >
                          <span className="font-medium text-slate-900 dark:text-[#F8FAFC] truncate">
                            {ent.value}
                          </span>
                          <span className="font-mono text-[10px] text-[#00D4FF] shrink-0 ml-2">
                            {ent.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Raise Support Ticket Modal */}
      {ticketModalMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="surface-card w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
                Escalate to Support Ticket
              </h3>
              <button
                type="button"
                onClick={() => setTicketModalMsg(null)}
                className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-[#F8FAFC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTicket} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Subject
                </label>
                <input
                  required
                  type="text"
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Category
                  </label>
                  <select
                    value={ticketCategory}
                    onChange={(e) => setTicketCategory(e.target.value as SupportTicket['category'])}
                    className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                  >
                    {[
                      'Admissions',
                      'Courses',
                      'Fees & Scholarships',
                      'Examinations',
                      'Hostel & Dining',
                      'Library Services',
                      'Placements & Careers',
                      'Campus Facilities',
                      'General & Contact',
                      'Technical',
                      'Other',
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Priority
                  </label>
                  <select
                    value={ticketPriority}
                    onChange={(e) => setTicketPriority(e.target.value as TicketPriority)}
                    className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                  >
                    {(['Low', 'Medium', 'High', 'Urgent'] as TicketPriority[]).map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Student Email
                </label>
                <input
                  required
                  type="email"
                  value={ticketEmail}
                  onChange={(e) => setTicketEmail(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTicketModalMsg(null)}
                  className="px-3.5 py-2 rounded-lg font-medium text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#101625]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={ticketSubmitting}
                  className="px-4 py-2 rounded-lg font-semibold text-white bg-[#7C5CFC] hover:bg-[#6A48F5] disabled:opacity-60"
                >
                  {ticketSubmitting ? 'Creating...' : 'Create Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
