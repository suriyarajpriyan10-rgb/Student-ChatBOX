import { FormEvent, useEffect, useState } from 'react';
import { Download, RotateCcw, Save, Trash2 } from 'lucide-react';
import type { BotSettings, ModelMetrics } from '../types/helpdesk';
import { api } from '../lib/api';

interface SettingsViewProps {
  settings: BotSettings | null;
  geminiConfigured: boolean;
  onSettingsSaved: (settings: BotSettings, metrics: ModelMetrics) => void;
  onDataReset: () => Promise<void>;
  onConversationsCleared: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
}

export function SettingsView({
  settings,
  geminiConfigured,
  onSettingsSaved,
  onDataReset,
  onConversationsCleared,
  onNotify,
}: SettingsViewProps) {
  const [form, setForm] = useState<BotSettings | null>(settings);
  const [saving, setSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'clear_chats' | 'reset_all' | null>(null);

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  if (!form) {
    return <div className="surface-card h-[360px] animate-pulse" />;
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.saveSettings(form);
      onSettingsSaved(res.settings, res.modelMetrics);
      onNotify('Settings saved and NLP pipeline retrained.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === 'clear_chats') {
      try {
        await api.clearConversations();
        onConversationsCleared();
        onNotify('Conversation history cleared.', 'info');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Failed to clear history.', 'error');
      }
    } else if (action === 'reset_all') {
      try {
        await onDataReset();
        onNotify('Demo JSON data restored and model retrained.', 'success');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Failed to reset data.', 'error');
      }
    }
  };

  const toggle = (key: keyof BotSettings) => {
    setForm((prev) => (prev ? { ...prev, [key]: !prev[key] } : prev));
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {/* Assistant Identity */}
      <div className="surface-card p-6 space-y-4">
        <div>
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
            Assistant Identity & Messaging
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
            Configure how the student helpdesk assistant introduces itself and responds when unsure.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
              Chatbot Name
            </label>
            <input
              type="text"
              value={form.botName}
              onChange={(e) => setForm({ ...form, botName: e.target.value })}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
              Institution Name
            </label>
            <input
              type="text"
              value={form.institutionName}
              onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
              Helpdesk Contact Email
            </label>
            <input
              type="email"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
              Helpdesk Contact Phone
            </label>
            <input
              type="text"
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
            />
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
              Welcome Message
            </label>
            <textarea
              rows={2}
              value={form.welcomeMessage}
              onChange={(e) => setForm({ ...form, welcomeMessage: e.target.value })}
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
              Fallback Message (Below Confidence Threshold)
            </label>
            <textarea
              rows={2}
              value={form.fallbackMessage}
              onChange={(e) => setForm({ ...form, fallbackMessage: e.target.value })}
              className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
            />
          </div>
        </div>
      </div>

      {/* NLP Pipeline Controls */}
      <div className="surface-card p-6 space-y-5">
        <div>
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
            NLP Pipeline Configuration
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
            Saving changes immediately retrains the TF-IDF vectorizer and Logistic Regression model.
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              Minimum Confidence Threshold
            </span>
            <span className="font-mono font-semibold text-[#7C5CFC] dark:text-[#00D4FF] tabular-nums">
              {Math.round(form.confidenceThreshold * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.15}
            max={0.85}
            step={0.01}
            value={form.confidenceThreshold}
            onChange={(e) =>
              setForm({ ...form, confidenceThreshold: Number(e.target.value) })
            }
            className="w-full accent-[#7C5CFC]"
          />
          <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-1">
            Queries scoring below this threshold trigger the fallback message and offer ticket escalation.
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-[#263247]">
          {[
            {
              key: 'enableStopwords' as const,
              title: 'Stopword Removal',
              desc: 'Filter common English filler words (the, is, for, please) before TF-IDF vectorization.',
            },
            {
              key: 'enableStemming' as const,
              title: 'Token Stemming',
              desc: 'Normalize inflected words (payments → payment, admissions → admission) to improve generalization.',
            },
            {
              key: 'enableEntityExtraction' as const,
              title: 'Named Entity Extraction',
              desc: 'Detect emails, phone numbers, student IDs, courses, semesters, amounts, and dates.',
            },
            {
              key: 'enableGeminiFallback' as const,
              title: 'Smart Fallback for Unmatched Queries',
              desc: geminiConfigured
                ? 'When local NLP confidence is below threshold, generate a grounded response using the server-side model.'
                : 'Optional server-side fallback (requires GEMINI_API_KEY configured in server environment secrets).',
            },
          ].map((item) => {
            const enabled = Boolean(form[item.key]);
            return (
              <div key={item.key} className="flex items-center justify-between gap-4 py-3.5">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mt-0.5">
                    {item.desc}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => toggle(item.key)}
                  className={`relative w-10 h-5.5 rounded-full transition-colors shrink-0 ${
                    enabled ? 'bg-[#7C5CFC]' : 'bg-slate-300 dark:bg-[#263247]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                      enabled ? 'translate-x-[18px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-[#7C5CFC] hover:bg-[#6A48F5] disabled:opacity-60 flex items-center gap-2"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving & Retraining...' : 'Save Settings'}
          </button>
        </div>
      </div>

      {/* JSON Storage & Maintenance */}
      <div className="surface-card p-6 space-y-4">
        <div>
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
            JSON Data Storage & Maintenance
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
            Download snapshots of the persistent JSON files or restore default seed data.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {[
            { label: 'Export FAQs', href: '/api/export/faqs', file: 'helpdesk_faqs.json' },
            { label: 'Export Conversations', href: '/api/export/conversations', file: 'helpdesk_conversations.json' },
            { label: 'Export Tickets', href: '/api/export/tickets', file: 'helpdesk_tickets.json' },
            { label: 'Full Backup', href: '/api/export/all', file: 'ai_ei_006_backup.json' },
          ].map((exp) => (
            <a
              key={exp.href}
              href={exp.href}
              download={exp.file}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-[#F8FAFC] bg-slate-100 dark:bg-[#0D1320] border border-slate-200 dark:border-[#263247] hover:border-[#7C5CFC]/60 flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#00D4FF]" />
              {exp.label}
            </a>
          ))}
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-[#263247] flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmAction('clear_chats')}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-amber-600 dark:text-[#F59E0B] bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/15 flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Conversation History
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction('reset_all')}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-[#EF4444] bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/15 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="surface-card w-full max-w-sm p-6 shadow-2xl">
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
              {confirmAction === 'clear_chats'
                ? 'Clear all conversations?'
                : 'Reset all JSON data?'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-2 leading-relaxed">
              {confirmAction === 'clear_chats'
                ? 'This deletes all stored conversation logs from data/conversations.json.'
                : 'This restores the initial FAQs, conversations, tickets, and settings and retrains the classifier.'}
            </p>
            <div className="flex justify-end gap-2 mt-5 text-xs">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3.5 py-2 rounded-lg font-medium text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#101625]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="px-4 py-2 rounded-lg font-semibold text-white bg-[#EF4444] hover:bg-red-600"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
