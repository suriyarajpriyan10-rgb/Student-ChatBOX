import fs from 'fs';
import path from 'path';
import type {
  BotSettings,
  Conversation,
  FaqEntry,
  SupportTicket,
} from '../src/types/helpdesk.ts';
import {
  buildInitialConversations,
  DEFAULT_SETTINGS,
  INITIAL_FAQS,
  INITIAL_TICKETS,
} from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const FAQS_FILE = path.join(DATA_DIR, 'faqs.json');
const CONVS_FILE = path.join(DATA_DIR, 'conversations.json');
const TICKETS_FILE = path.join(DATA_DIR, 'tickets.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJson<T>(filePath: string, fallback: () => T): T {
  ensureDir();
  if (!fs.existsSync(filePath)) {
    const initial = fallback();
    fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    const initial = fallback();
    fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

function writeJson<T>(filePath: string, data: T): void {
  ensureDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

export const jsonStore = {
  getFaqs(): FaqEntry[] {
    return readJson<FaqEntry[]>(FAQS_FILE, () => INITIAL_FAQS);
  },
  saveFaqs(faqs: FaqEntry[]): void {
    writeJson(FAQS_FILE, faqs);
  },
  getConversations(): Conversation[] {
    return readJson<Conversation[]>(CONVS_FILE, () => buildInitialConversations());
  },
  saveConversations(conversations: Conversation[]): void {
    writeJson(CONVS_FILE, conversations);
  },
  getTickets(): SupportTicket[] {
    return readJson<SupportTicket[]>(TICKETS_FILE, () => INITIAL_TICKETS);
  },
  saveTickets(tickets: SupportTicket[]): void {
    writeJson(TICKETS_FILE, tickets);
  },
  getSettings(): BotSettings {
    const stored = readJson<Partial<BotSettings>>(SETTINGS_FILE, () => DEFAULT_SETTINGS);
    return { ...DEFAULT_SETTINGS, ...stored };
  },
  saveSettings(settings: BotSettings): void {
    writeJson(SETTINGS_FILE, settings);
  },
  resetAll(): {
    faqs: FaqEntry[];
    conversations: Conversation[];
    tickets: SupportTicket[];
    settings: BotSettings;
  } {
    const faqs = INITIAL_FAQS.map((f) => ({ ...f, patterns: [...f.patterns], tags: [...f.tags] }));
    const conversations = buildInitialConversations();
    const tickets = INITIAL_TICKETS.map((t) => ({ ...t, replies: [...t.replies] }));
    const settings = { ...DEFAULT_SETTINGS };
    writeJson(FAQS_FILE, faqs);
    writeJson(CONVS_FILE, conversations);
    writeJson(TICKETS_FILE, tickets);
    writeJson(SETTINGS_FILE, settings);
    return { faqs, conversations, tickets, settings };
  },
};
