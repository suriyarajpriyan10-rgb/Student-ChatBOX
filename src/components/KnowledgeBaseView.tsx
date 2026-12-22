import { FormEvent, useState } from 'react';
import {
  FlaskConical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { FaqCategory, FaqEntry, ModelMetrics, NlpAnalysis } from '../types/helpdesk';
import { api } from '../lib/api';

interface KnowledgeBaseViewProps {
  faqs: FaqEntry[];
  onFaqsChange: (faqs: FaqEntry[]) => void;
  onMetricsUpdate: (metrics: ModelMetrics) => void;
  onDataUpdated: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error' | 'info') => void;
  retraining: boolean;
  onRetrain: () => Promise<void>;
  highlightFaqId?: string | null;
}

const CATEGORIES: FaqCategory[] = [
  'Admissions',
  'Courses',
  'Fees & Scholarships',
  'Examinations',
  'Hostel & Dining',
  'Library Services',
  'Placements & Careers',
  'Campus Facilities',
  'General & Contact',
];

export function KnowledgeBaseView({
  faqs,
  onFaqsChange,
  onMetricsUpdate,
  onDataUpdated,
  onNotify,
  retraining,
  onRetrain,
  highlightFaqId,
}: KnowledgeBaseViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | FaqCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FaqEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FaqEntry | null>(null);

  // Form fields
  const [intent, setIntent] = useState('');
  const [category, setCategory] = useState<FaqCategory>('Admissions');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [patternsText, setPatternsText] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);

  // NLP Tester state
  const [testPhrase, setTestPhrase] = useState('');
  const [testResult, setTestResult] = useState<NlpAnalysis | null>(null);
  const [testing, setTesting] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setIntent('');
    setCategory('Admissions');
    setQuestion('');
    setAnswer('');
    setPatternsText('');
    setTagsText('');
    setModalOpen(true);
  };

  const openEdit = (faq: FaqEntry) => {
    setEditing(faq);
    setIntent(faq.intent);
    setCategory(faq.category);
    setQuestion(faq.question);
    setAnswer(faq.answer);
    setPatternsText(faq.patterns.join('\n'));
    setTagsText(faq.tags.join(', '));
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    setSaving(true);
    const patterns = patternsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const tags = tagsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (editing) {
        const res = await api.updateFaq(editing.id, {
          intent: intent.trim() || editing.intent,
          category,
          question: question.trim(),
          answer: answer.trim(),
          patterns: patterns.length > 0 ? patterns : [question.trim()],
          tags,
        });
        onFaqsChange(faqs.map((f) => (f.id === res.faq.id ? res.faq : f)));
        onMetricsUpdate(res.metrics);
        onNotify('FAQ updated and NLP model retrained.', 'success');
      } else {
        const res = await api.createFaq({
          intent: intent.trim(),
          category,
          question: question.trim(),
          answer: answer.trim(),
          patterns: patterns.length > 0 ? patterns : [question.trim()],
          tags,
        });
        onFaqsChange([res.faq, ...faqs]);
        onMetricsUpdate(res.metrics);
        onNotify('New FAQ added and NLP model retrained.', 'success');
      }
      setModalOpen(false);
      onDataUpdated();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save FAQ.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await api.deleteFaq(deleteTarget.id);
      onFaqsChange(faqs.filter((f) => f.id !== deleteTarget.id));
      onMetricsUpdate(res.metrics);
      setDeleteTarget(null);
      onDataUpdated();
      onNotify('FAQ removed and classifier retrained.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete FAQ.', 'error');
    }
  };

  const handleTest = async (e: FormEvent) => {
    e.preventDefault();
    if (!testPhrase.trim()) return;
    setTesting(true);
    try {
      const res = await api.analyzeText(testPhrase.trim());
      setTestResult(res.analysis);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Analysis failed.', 'error');
    } finally {
      setTesting(false);
    }
  };

  const filtered = faqs.filter((f) => {
    if (categoryFilter !== 'All' && f.category !== categoryFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      f.question.toLowerCase().includes(q) ||
      f.answer.toLowerCase().includes(q) ||
      f.intent.toLowerCase().includes(q) ||
      f.patterns.some((p) => p.toLowerCase().includes(q)) ||
      f.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600 dark:text-[#94A3B8]">
            {faqs.length} FAQ intents stored in <code className="font-mono text-xs text-[#7C5CFC] dark:text-[#00D4FF]">data/faqs.json</code>. Every edit automatically retrains the TF-IDF classifier.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRetrain}
            disabled={retraining}
            className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-[#F8FAFC] bg-white dark:bg-[#151E2E] border border-slate-200 dark:border-[#263247] hover:border-[#7C5CFC]/50 disabled:opacity-60 flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${retraining ? 'animate-spin' : ''}`} />
            Retrain Model
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#7C5CFC] hover:bg-[#6A48F5] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add FAQ Intent
          </button>
        </div>
      </div>

      {/* Live Intent Tester */}
      <div className="surface-card p-4 sm:p-5">
        <form onSubmit={handleTest} className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <FlaskConical className="w-4 h-4 text-[#00D4FF]" />
            <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] whitespace-nowrap">
              Test Classifier
            </span>
          </div>
          <input
            type="text"
            value={testPhrase}
            onChange={(e) => setTestPhrase(e.target.value)}
            placeholder="Try a phrase like 'how much is hostel mess fee for 1st sem?'"
            className="flex-1 h-9 px-3 text-xs rounded-lg bg-slate-100 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
          />
          <button
            type="submit"
            disabled={!testPhrase.trim() || testing}
            className="h-9 px-4 rounded-lg text-xs font-semibold text-slate-900 bg-[#00D4FF] hover:bg-[#00BCE2] disabled:opacity-50 whitespace-nowrap"
          >
            {testing ? 'Analyzing...' : 'Predict Intent'}
          </button>
        </form>
        {testResult && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-[#263247] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            <span>
              Intent:{' '}
              <strong className="font-mono text-[#7C5CFC] dark:text-[#00D4FF]">
                {testResult.topIntent}
              </strong>
            </span>
            <span>
              Confidence:{' '}
              <strong
                className={`font-mono tabular-nums ${
                  testResult.resolved
                    ? 'text-emerald-600 dark:text-[#22C55E]'
                    : 'text-amber-600 dark:text-[#F59E0B]'
                }`}
              >
                {Math.round(testResult.confidence * 100)}%
              </strong>
            </span>
            <span>
              Category: <strong className="text-slate-900 dark:text-[#F8FAFC]">{testResult.category}</strong>
            </span>
            <span className="text-slate-500 dark:text-[#94A3B8] tabular-nums">
              Latency: {testResult.responseTimeMs} ms
            </span>
            {testResult.entities.length > 0 && (
              <span className="text-slate-500 dark:text-[#94A3B8]">
                Entities: {testResult.entities.map((e) => `${e.value} (${e.label})`).join(', ')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...CATEGORIES] as const).map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'bg-[#7C5CFC] text-white'
                    : 'bg-white dark:bg-[#151E2E] text-slate-600 dark:text-[#94A3B8] border border-slate-200 dark:border-[#263247] hover:text-slate-900 dark:hover:text-[#F8FAFC]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
        <div className="relative w-full lg:w-[250px] shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions or intents..."
            className="w-full h-9 pl-8 pr-3 text-xs rounded-lg bg-white dark:bg-[#151E2E] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
          />
        </div>
      </div>

      {/* FAQ Cards Grid */}
      {filtered.length === 0 ? (
        <div className="surface-card p-12 text-center">
          <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC]">
            No matching FAQ entries found
          </p>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1">
            Adjust your filter or add a new FAQ intent to expand the chatbot knowledge base.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((faq) => {
            const highlighted = faq.id === highlightFaqId;
            return (
              <div
                key={faq.id}
                className={`surface-card surface-card-hover p-5 flex flex-col justify-between gap-3 ${
                  highlighted ? 'ring-2 ring-[#00D4FF]' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#7C5CFC] dark:text-[#00D4FF]">
                        {faq.category} · <span className="font-mono">{faq.intent}</span>
                      </p>
                      <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-[#F8FAFC] mt-1">
                        {faq.question}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(faq)}
                        aria-label={`Edit ${faq.intent}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#101625]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(faq)}
                        aria-label={`Delete ${faq.intent}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-[#101625]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-2 leading-relaxed line-clamp-3">
                    {faq.answer}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-[#263247] flex items-center justify-between text-[11px] text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  <span>{faq.patterns.length} training patterns</span>
                  <span>{faq.hitCount} matches</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="surface-card w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
                {editing ? 'Edit FAQ Intent' : 'Add FAQ Intent'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-[#F8FAFC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as FaqCategory)}
                    className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                    Intent Key (optional)
                  </label>
                  <input
                    type="text"
                    value={intent}
                    onChange={(e) => setIntent(e.target.value)}
                    placeholder="e.g. sports_facilities"
                    className="w-full h-9 px-3 font-mono rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Canonical Question
                </label>
                <input
                  required
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="What sports facilities are available on campus?"
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Official Response
                </label>
                <textarea
                  required
                  rows={4}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Provide a clear, accurate institutional answer..."
                  className="w-full p-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Training Patterns (one per line)
                </label>
                <textarea
                  rows={4}
                  value={patternsText}
                  onChange={(e) => setPatternsText(e.target.value)}
                  placeholder={'sports facilities campus\nis there a gym or cricket ground\nindoor games availability'}
                  className="w-full p-3 font-mono text-[11px] rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-[#94A3B8] mb-1">
                  Keywords / Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="sports, gym, ground, fitness"
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-[#0D1320] text-slate-900 dark:text-[#F8FAFC] border border-slate-200 dark:border-[#263247] focus:outline-none focus:border-[#7C5CFC]"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg font-medium text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#101625]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg font-semibold text-white bg-[#7C5CFC] hover:bg-[#6A48F5] disabled:opacity-60"
                >
                  {saving ? 'Saving & Retraining...' : editing ? 'Save Changes' : 'Add & Train'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="surface-card w-full max-w-sm p-6 shadow-2xl">
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
              Delete FAQ Intent?
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-2 leading-relaxed">
              This will permanently remove <strong className="font-mono">{deleteTarget.intent}</strong> from <code className="font-mono">faqs.json</code> and retrain the classifier.
            </p>
            <div className="flex items-center justify-end gap-2 mt-5 text-xs">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg font-medium text-slate-600 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#101625]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-2 rounded-lg font-semibold text-white bg-[#EF4444] hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
