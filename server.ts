import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import type {
  AnalyticsData,
  AppNotification,
  BotSettings,
  Conversation,
  DashboardData,
  FaqEntry,
  SupportTicket,
} from './src/types/helpdesk.ts';
import { nlpEngine } from './server/nlp.ts';
import { jsonStore } from './server/store.ts';

const PORT = 3000;

function initializeModel() {
  const faqs = jsonStore.getFaqs();
  const settings = jsonStore.getSettings();
  nlpEngine.train(faqs, {
    enableStopwords: settings.enableStopwords,
    enableStemming: settings.enableStemming,
  });
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

async function tryGeminiFallback(
  userMessage: string,
  faqs: FaqEntry[],
  settings: BotSettings
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !settings.enableGeminiFallback) return null;
  try {
    const ai = new GoogleGenAI({ apiKey });
    const context = faqs
      .slice(0, 18)
      .map((f) => `[${f.category}] ${f.question}: ${f.answer}`)
      .join('\n');
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `You are ${settings.botName} at ${settings.institutionName}.
Answer the student's question concisely, politely, and accurately in 2-4 sentences.
Use the institutional FAQ facts below when applicable; if a question requires personal account access or isn't covered, advise raising a support ticket or emailing ${settings.contactEmail}.

Institutional FAQs:
${context}

Student question: ${userMessage}`,
    });
    return response.text?.trim() || null;
  } catch {
    return null;
  }
}

function computeDashboardData(): DashboardData {
  const faqs = jsonStore.getFaqs();
  const conversations = jsonStore.getConversations();
  const tickets = jsonStore.getTickets();
  const metrics = nlpEngine.getMetrics();

  let totalQueries = 0;
  let resolvedQueries = 0;
  let unresolvedQueries = 0;
  let escalatedCount = 0;
  let totalResponseMs = 0;
  let responseCount = 0;
  let ratingSum = 0;
  let ratingCount = 0;

  const categoryCounts = new Map<string, number>();
  const satisfactionCounts = new Map<number, number>([
    [1, 0], [2, 0], [3, 0], [4, 0], [5, 0],
  ]);

  for (const conv of conversations) {
    if (conv.status === 'escalated') escalatedCount++;
    if (typeof conv.satisfactionRating === 'number' && conv.satisfactionRating >= 1 && conv.satisfactionRating <= 5) {
      ratingSum += conv.satisfactionRating;
      ratingCount++;
      satisfactionCounts.set(
        conv.satisfactionRating,
        (satisfactionCounts.get(conv.satisfactionRating) ?? 0) + 1
      );
    }

    for (const msg of conv.messages) {
      if (msg.role === 'user') totalQueries++;
      if (msg.role === 'assistant' && msg.nlp) {
        if (msg.nlp.resolved) resolvedQueries++;
        else unresolvedQueries++;
        totalResponseMs += msg.nlp.responseTimeMs;
        responseCount++;
        const cat = msg.nlp.category || 'Unresolved';
        if (cat !== 'Conversational') {
          categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
        }
      }
    }
  }

  // Last 10 days daily activity
  const dailyMap = new Map<string, { date: string; label: string; conversations: number; queries: number }>();
  for (let i = 9; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    dailyMap.set(key, { date: key, label, conversations: 0, queries: 0 });
  }
  for (const conv of conversations) {
    const key = conv.startedAt.slice(0, 10);
    const bucket = dailyMap.get(key);
    if (bucket) {
      bucket.conversations++;
      bucket.queries += conv.messages.filter((m) => m.role === 'user').length;
    }
  }

  const topFaqs = [...faqs]
    .sort((a, b) => b.hitCount - a.hitCount)
    .slice(0, 6)
    .map((f) => ({
      intent: f.intent,
      question: f.question,
      category: f.category,
      count: f.hitCount,
    }));

  const categoryDistribution = Array.from(categoryCounts.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const pendingTickets = tickets.filter(
    (t) => t.status === 'Open' || t.status === 'In Progress'
  ).length;

  const avgResponseTimeMs = responseCount > 0 ? Math.round(totalResponseMs / responseCount) : 16;
  const resolutionRate =
    resolvedQueries + unresolvedQueries > 0
      ? Number(((resolvedQueries / (resolvedQueries + unresolvedQueries)) * 100).toFixed(1))
      : 0;

  return {
    stats: {
      totalConversations: conversations.length,
      totalQueries,
      resolvedQueries,
      unresolvedQueries,
      pendingTickets,
      avgResponseTimeMs,
      intentAccuracy: metrics.accuracy,
      resolutionRate,
      avgSatisfaction: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : 4.5,
      faqCount: faqs.length,
    },
    modelMetrics: metrics,
    dailyActivity: Array.from(dailyMap.values()),
    topFaqs,
    categoryDistribution,
    resolvedVsUnresolved: {
      resolved: resolvedQueries,
      unresolved: unresolvedQueries,
      escalated: escalatedCount,
    },
    satisfactionDistribution: [5, 4, 3, 2, 1].map((rating) => ({
      rating,
      label: `${rating} Star${rating > 1 ? 's' : ''}`,
      count: satisfactionCounts.get(rating) ?? 0,
    })),
    recentConversations: [...conversations]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 6)
      .map((c) => ({
        id: c.id,
        studentName: c.studentName,
        studentId: c.studentId,
        title: c.title,
        primaryCategory: c.primaryCategory,
        status: c.status,
        queryCount: c.messages.filter((m) => m.role === 'user').length,
        updatedAt: c.updatedAt,
      })),
    recentTickets: [...tickets]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 5),
  };
}

function computeAnalyticsData(): AnalyticsData {
  const base = computeDashboardData();
  const conversations = jsonStore.getConversations();
  const faqs = jsonStore.getFaqs();

  const hourlyCounts = new Array<number>(24).fill(0);
  const confBuckets = [
    { range: '0–40%', count: 0 },
    { range: '40–60%', count: 0 },
    { range: '60–80%', count: 0 },
    { range: '80–100%', count: 0 },
  ];
  const intentStats = new Map<
    string,
    { sumConf: number; count: number; resolved: number }
  >();

  for (const conv of conversations) {
    const hr = new Date(conv.startedAt).getHours();
    if (!Number.isNaN(hr)) hourlyCounts[hr]++;
    for (const msg of conv.messages) {
      if (msg.role === 'assistant' && msg.nlp) {
        const cPct = msg.nlp.confidence * 100;
        if (cPct < 40) confBuckets[0].count++;
        else if (cPct < 60) confBuckets[1].count++;
        else if (cPct < 80) confBuckets[2].count++;
        else confBuckets[3].count++;

        const cur = intentStats.get(msg.nlp.topIntent) ?? {
          sumConf: 0,
          count: 0,
          resolved: 0,
        };
        cur.sumConf += msg.nlp.confidence;
        cur.count++;
        if (msg.nlp.resolved) cur.resolved++;
        intentStats.set(msg.nlp.topIntent, cur);
      }
    }
  }

  const hourlyTraffic = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19].map((h) => ({
    hour: `${h}:00`,
    count: hourlyCounts[h],
  }));

  const responseTimeTrend = base.dailyActivity.map((day) => {
    const dayConvs = conversations.filter((c) => c.startedAt.slice(0, 10) === day.date);
    let sum = 0;
    let cnt = 0;
    for (const c of dayConvs) {
      for (const m of c.messages) {
        if (m.role === 'assistant' && m.nlp) {
          sum += m.nlp.responseTimeMs;
          cnt++;
        }
      }
    }
    return {
      label: day.label,
      avgMs: cnt > 0 ? Math.round(sum / cnt) : base.stats.avgResponseTimeMs,
    };
  });

  const intentPerformance = faqs
    .map((f) => {
      const s = intentStats.get(f.intent);
      return {
        intent: f.intent,
        category: f.category,
        patterns: f.patterns.length,
        hits: f.hitCount,
        avgConfidence: s ? Number(((s.sumConf / s.count) * 100).toFixed(1)) : 88.5,
        resolvedRate: s ? Number(((s.resolved / s.count) * 100).toFixed(0)) : 100,
      };
    })
    .sort((a, b) => b.hits - a.hits);

  return {
    ...base,
    hourlyTraffic,
    confidenceBuckets: confBuckets,
    responseTimeTrend,
    intentPerformance,
  };
}

async function startServer() {
  initializeModel();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: nlpEngine.getMetrics() });
  });

  app.get('/api/dashboard', (_req, res) => {
    res.json(computeDashboardData());
  });

  app.get('/api/analytics', (_req, res) => {
    res.json(computeAnalyticsData());
  });

  app.get('/api/notifications', (_req, res) => {
    const tickets = jsonStore.getTickets();
    const conversations = jsonStore.getConversations();
    const metrics = nlpEngine.getMetrics();
    const notifications: AppNotification[] = [];

    for (const t of tickets.filter((tk) => tk.status === 'Open' || tk.status === 'In Progress').slice(0, 3)) {
      notifications.push({
        id: `notif-t-${t.id}`,
        type: 'ticket',
        title: `${t.priority} Priority Ticket · ${t.id}`,
        message: t.subject,
        timestamp: t.updatedAt,
        read: false,
        targetSection: 'tickets',
      });
    }

    for (const c of conversations.filter((cv) => cv.status === 'unresolved').slice(0, 2)) {
      notifications.push({
        id: `notif-c-${c.id}`,
        type: 'unresolved',
        title: 'Low-confidence student query',
        message: `${c.studentName}: "${c.title}"`,
        timestamp: c.updatedAt,
        read: false,
        targetSection: 'chat',
      });
    }

    notifications.push({
      id: 'notif-model',
      type: 'model',
      title: 'NLP classifier trained',
      message: `${metrics.intentCount} intents · ${metrics.accuracy}% accuracy · ${metrics.vocabularySize} features`,
      timestamp: metrics.trainedAt,
      read: true,
      targetSection: 'knowledge',
    });

    res.json(notifications);
  });

  app.get('/api/search', (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    if (!q) {
      res.json({ faqs: [], tickets: [], conversations: [] });
      return;
    }
    const faqs = jsonStore
      .getFaqs()
      .filter(
        (f) =>
          f.question.toLowerCase().includes(q) ||
          f.answer.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q) ||
          f.intent.toLowerCase().includes(q) ||
          f.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 6);
    const tickets = jsonStore
      .getTickets()
      .filter(
        (t) =>
          t.id.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.studentName.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
      )
      .slice(0, 5);
    const conversations = jsonStore
      .getConversations()
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.studentName.toLowerCase().includes(q) ||
          c.studentId.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((c) => ({
        id: c.id,
        studentName: c.studentName,
        title: c.title,
        primaryCategory: c.primaryCategory,
        updatedAt: c.updatedAt,
      }));
    res.json({ faqs, tickets, conversations });
  });

  // CHAT & NLP ENDPOINTS
  app.post('/api/chat', async (req, res) => {
    const message = String(req.body?.message ?? '').trim();
    const conversationId = req.body?.conversationId ? String(req.body.conversationId) : undefined;
    const studentName = String(req.body?.studentName ?? 'Student Guest').trim() || 'Student Guest';
    const studentId = String(req.body?.studentId ?? 'DAS-GUEST').trim() || 'DAS-GUEST';

    if (!message || message.length > 1000) {
      res.status(400).json({ error: 'Please provide a valid message (1–1000 characters).' });
      return;
    }

    const startWall = performance.now();
    const settings = jsonStore.getSettings();
    const faqs = jsonStore.getFaqs();
    const conversations = jsonStore.getConversations();

    let conv = conversationId ? conversations.find((c) => c.id === conversationId) : undefined;
    const result = nlpEngine.analyzeAndRespond(message, settings, {
      lastIntent: conv?.lastIntent,
    });

    let finalReply = result.reply;
    if (!result.analysis.resolved && settings.enableGeminiFallback) {
      const geminiReply = await tryGeminiFallback(message, faqs, settings);
      if (geminiReply) {
        finalReply = geminiReply;
        result.analysis.resolved = true;
        result.analysis.engineSource = 'gemini_fallback';
        result.analysis.responseTimeMs = Math.max(
          result.analysis.responseTimeMs,
          Math.round(performance.now() - startWall)
        );
      }
    }

    // Increment hit count if matched an FAQ
    if (result.matchedFaqId) {
      const idx = faqs.findIndex((f) => f.id === result.matchedFaqId);
      if (idx !== -1) {
        faqs[idx].hitCount += 1;
        jsonStore.saveFaqs(faqs);
      }
    }

    const nowIso = new Date().toISOString();
    const userMsg = {
      id: makeId('msg-u'),
      role: 'user' as const,
      content: message,
      timestamp: nowIso,
    };
    const botMsg = {
      id: makeId('msg-a'),
      role: 'assistant' as const,
      content: finalReply,
      timestamp: new Date(Date.now() + 5).toISOString(),
      nlp: result.analysis,
      suggestions: result.suggestions,
      feedback: null,
    };

    if (!conv) {
      conv = {
        id: makeId('conv'),
        studentName,
        studentId,
        title: message.slice(0, 60),
        startedAt: nowIso,
        updatedAt: nowIso,
        messages: [userMsg, botMsg],
        status: result.analysis.resolved ? 'resolved' : 'unresolved',
        primaryCategory:
          result.analysis.category === 'Conversational'
            ? 'General & Contact'
            : result.analysis.category,
        lastIntent: result.analysis.resolved ? result.analysis.topIntent : undefined,
      };
      conversations.unshift(conv);
    } else {
      conv.messages.push(userMsg, botMsg);
      conv.updatedAt = nowIso;
      if (result.analysis.category !== 'Conversational') {
        conv.primaryCategory = result.analysis.category;
      }
      if (conv.status !== 'escalated') {
        conv.status = result.analysis.resolved ? 'resolved' : 'unresolved';
      }
      if (result.analysis.resolved && result.analysis.category !== 'Conversational') {
        conv.lastIntent = result.analysis.topIntent;
      }
    }

    jsonStore.saveConversations(conversations);
    res.json({ conversation: conv, reply: botMsg });
  });

  app.post('/api/nlp/analyze', (req, res) => {
    const text = String(req.body?.text ?? '').trim();
    if (!text) {
      res.status(400).json({ error: 'Text is required.' });
      return;
    }
    const settings = jsonStore.getSettings();
    const result = nlpEngine.analyzeAndRespond(text, settings);
    res.json(result);
  });

  app.post('/api/nlp/retrain', (_req, res) => {
    const faqs = jsonStore.getFaqs();
    const settings = jsonStore.getSettings();
    const metrics = nlpEngine.train(faqs, {
      enableStopwords: settings.enableStopwords,
      enableStemming: settings.enableStemming,
    });
    res.json({ metrics });
  });

  // CONVERSATIONS
  app.get('/api/conversations', (_req, res) => {
    const convs = jsonStore
      .getConversations()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json(convs);
  });

  app.get('/api/conversations/:id', (req, res) => {
    const conv = jsonStore.getConversations().find((c) => c.id === req.params.id);
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json(conv);
  });

  app.post('/api/conversations/:id/feedback', (req, res) => {
    const { messageId, feedback, rating } = req.body ?? {};
    const convs = jsonStore.getConversations();
    const conv = convs.find((c) => c.id === req.params.id);
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    if (messageId) {
      const msg = conv.messages.find((m) => m.id === messageId);
      if (msg) {
        msg.feedback = feedback === 'up' || feedback === 'down' ? feedback : null;
        if (feedback === 'up' && !conv.satisfactionRating) conv.satisfactionRating = 5;
        if (feedback === 'down' && !conv.satisfactionRating) conv.satisfactionRating = 2;
      }
    }
    if (typeof rating === 'number' && rating >= 1 && rating <= 5) {
      conv.satisfactionRating = rating;
    }
    jsonStore.saveConversations(convs);
    res.json(conv);
  });

  app.delete('/api/conversations/:id', (req, res) => {
    const convs = jsonStore.getConversations().filter((c) => c.id !== req.params.id);
    jsonStore.saveConversations(convs);
    res.json({ ok: true });
  });

  app.delete('/api/conversations', (_req, res) => {
    jsonStore.saveConversations([]);
    res.json({ ok: true });
  });

  // FAQ KNOWLEDGE BASE CRUD
  app.get('/api/faqs', (_req, res) => {
    res.json(jsonStore.getFaqs());
  });

  app.post('/api/faqs', (req, res) => {
    const { intent, category, question, answer, patterns, tags } = req.body ?? {};
    if (!question?.trim() || !answer?.trim() || !category?.trim()) {
      res.status(400).json({ error: 'Question, answer, and category are required.' });
      return;
    }
    const faqs = jsonStore.getFaqs();
    const safeIntent = String(intent || question)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 48) || makeId('intent');

    const newFaq: FaqEntry = {
      id: makeId('faq'),
      intent: safeIntent,
      category,
      question: String(question).trim(),
      answer: String(answer).trim(),
      patterns: Array.isArray(patterns) && patterns.length > 0
        ? patterns.map((p: string) => String(p).trim()).filter(Boolean)
        : [String(question).trim()],
      tags: Array.isArray(tags)
        ? tags.map((t: string) => String(t).trim()).filter(Boolean)
        : [],
      hitCount: 0,
      updatedAt: new Date().toISOString(),
    };
    faqs.unshift(newFaq);
    jsonStore.saveFaqs(faqs);
    const settings = jsonStore.getSettings();
    const metrics = nlpEngine.train(faqs, {
      enableStopwords: settings.enableStopwords,
      enableStemming: settings.enableStemming,
    });
    res.status(201).json({ faq: newFaq, metrics });
  });

  app.put('/api/faqs/:id', (req, res) => {
    const faqs = jsonStore.getFaqs();
    const idx = faqs.findIndex((f) => f.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'FAQ entry not found.' });
      return;
    }
    const cur = faqs[idx];
    const { intent, category, question, answer, patterns, tags } = req.body ?? {};
    faqs[idx] = {
      ...cur,
      intent: intent ? String(intent).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') : cur.intent,
      category: category ?? cur.category,
      question: question ? String(question).trim() : cur.question,
      answer: answer ? String(answer).trim() : cur.answer,
      patterns: Array.isArray(patterns)
        ? patterns.map((p: string) => String(p).trim()).filter(Boolean)
        : cur.patterns,
      tags: Array.isArray(tags)
        ? tags.map((t: string) => String(t).trim()).filter(Boolean)
        : cur.tags,
      updatedAt: new Date().toISOString(),
    };
    jsonStore.saveFaqs(faqs);
    const settings = jsonStore.getSettings();
    const metrics = nlpEngine.train(faqs, {
      enableStopwords: settings.enableStopwords,
      enableStemming: settings.enableStemming,
    });
    res.json({ faq: faqs[idx], metrics });
  });

  app.delete('/api/faqs/:id', (req, res) => {
    const faqs = jsonStore.getFaqs().filter((f) => f.id !== req.params.id);
    jsonStore.saveFaqs(faqs);
    const settings = jsonStore.getSettings();
    const metrics = nlpEngine.train(faqs, {
      enableStopwords: settings.enableStopwords,
      enableStemming: settings.enableStemming,
    });
    res.json({ ok: true, metrics });
  });

  // TICKETS CRUD
  app.get('/api/tickets', (_req, res) => {
    const tickets = jsonStore
      .getTickets()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json(tickets);
  });

  app.post('/api/tickets', (req, res) => {
    const { subject, description, category, priority, studentName, studentEmail, studentId, conversationId } =
      req.body ?? {};
    if (!subject?.trim() || !description?.trim()) {
      res.status(400).json({ error: 'Subject and description are required.' });
      return;
    }
    const tickets = jsonStore.getTickets();
    const nextNum = 1042 + tickets.length;
    const nowIso = new Date().toISOString();
    const ticket: SupportTicket = {
      id: `TKT-${nextNum}`,
      subject: String(subject).trim(),
      description: String(description).trim(),
      category: category || 'Other',
      priority: priority || 'Medium',
      status: 'Open',
      studentName: String(studentName || 'Student User').trim(),
      studentEmail: String(studentEmail || 'student@dataalcott.edu').trim(),
      studentId: String(studentId || 'DAS-STUDENT').trim(),
      conversationId: conversationId ? String(conversationId) : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
      replies: [
        {
          id: makeId('rep'),
          author: 'Alcott Campus Assistant',
          role: 'system',
          message: conversationId
            ? 'Ticket escalated from Student Chat and assigned to the helpdesk queue.'
            : 'Support ticket created and queued for advisor review.',
          timestamp: nowIso,
        },
      ],
    };
    tickets.unshift(ticket);
    jsonStore.saveTickets(tickets);

    if (conversationId) {
      const convs = jsonStore.getConversations();
      const conv = convs.find((c) => c.id === conversationId);
      if (conv) {
        conv.status = 'escalated';
        conv.updatedAt = nowIso;
        const lastBot = [...conv.messages].reverse().find((m) => m.role === 'assistant');
        if (lastBot) lastBot.escalatedTicketId = ticket.id;
        jsonStore.saveConversations(convs);
      }
    }

    res.status(201).json(ticket);
  });

  app.put('/api/tickets/:id', (req, res) => {
    const tickets = jsonStore.getTickets();
    const idx = tickets.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const { status, priority, replyMessage, author } = req.body ?? {};
    const ticket = tickets[idx];
    if (status) ticket.status = status;
    if (priority) ticket.priority = priority;
    if (replyMessage?.trim()) {
      ticket.replies.push({
        id: makeId('rep'),
        author: String(author || 'Suriya Priyan').trim(),
        role: 'admin',
        message: String(replyMessage).trim(),
        timestamp: new Date().toISOString(),
      });
    }
    ticket.updatedAt = new Date().toISOString();
    jsonStore.saveTickets(tickets);
    res.json(ticket);
  });

  app.delete('/api/tickets/:id', (req, res) => {
    const tickets = jsonStore.getTickets().filter((t) => t.id !== req.params.id);
    jsonStore.saveTickets(tickets);
    res.json({ ok: true });
  });

  // SETTINGS
  app.get('/api/settings', (_req, res) => {
    res.json({
      settings: jsonStore.getSettings(),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      modelMetrics: nlpEngine.getMetrics(),
    });
  });

  app.put('/api/settings', (req, res) => {
    const current = jsonStore.getSettings();
    const incoming = req.body ?? {};
    const updated: BotSettings = {
      ...current,
      ...incoming,
      confidenceThreshold: Math.min(
        0.9,
        Math.max(0.15, Number(incoming.confidenceThreshold ?? current.confidenceThreshold))
      ),
    };
    jsonStore.saveSettings(updated);
    const metrics = nlpEngine.train(jsonStore.getFaqs(), {
      enableStopwords: updated.enableStopwords,
      enableStemming: updated.enableStemming,
    });
    res.json({ settings: updated, modelMetrics: metrics });
  });

  // EXPORT JSON DATA
  app.get('/api/export/:type', (req, res) => {
    const { type } = req.params;
    if (type === 'faqs') {
      res.setHeader('Content-Disposition', 'attachment; filename="helpdesk_faqs.json"');
      res.json(jsonStore.getFaqs());
      return;
    }
    if (type === 'conversations') {
      res.setHeader('Content-Disposition', 'attachment; filename="helpdesk_conversations.json"');
      res.json(jsonStore.getConversations());
      return;
    }
    if (type === 'tickets') {
      res.setHeader('Content-Disposition', 'attachment; filename="helpdesk_tickets.json"');
      res.json(jsonStore.getTickets());
      return;
    }
    if (type === 'all') {
      res.setHeader('Content-Disposition', 'attachment; filename="ai_ei_006_backup.json"');
      res.json({
        project: 'AI Student Helpdesk Chatbot (AI-EI-006)',
        exportedAt: new Date().toISOString(),
        settings: jsonStore.getSettings(),
        faqs: jsonStore.getFaqs(),
        conversations: jsonStore.getConversations(),
        tickets: jsonStore.getTickets(),
        modelMetrics: nlpEngine.getMetrics(),
      });
      return;
    }
    res.status(400).json({ error: 'Invalid export type.' });
  });

  app.post('/api/reset', (_req, res) => {
    const data = jsonStore.resetAll();
    const metrics = nlpEngine.train(data.faqs, {
      enableStopwords: data.settings.enableStopwords,
      enableStemming: data.settings.enableStemming,
    });
    res.json({ ok: true, metrics });
  });

  // Vite middleware (dev) or static dist serving (prod)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Student Helpdesk Chatbot server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
