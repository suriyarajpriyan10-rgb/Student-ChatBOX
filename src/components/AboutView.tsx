import { ArrowRight, Download } from 'lucide-react';
import type { ModelMetrics } from '../types/helpdesk';
import { BRAND_ASSETS } from '../lib/api';

interface AboutViewProps {
  metrics: ModelMetrics | null;
}

const PROJECT_DETAILS = [
  { label: 'Project Name', value: 'AI Student Helpdesk Chatbot' },
  { label: 'Task ID', value: 'AI-EI-006' },
  { label: 'Domain', value: 'Educational Institution Solutions' },
  { label: 'Category', value: 'NLP – Conversational AI' },
  { label: 'Internship', value: 'Free Online AI & Data Science Internship' },
  { label: 'Company', value: 'Data Alcott Systems' },
  { label: 'Student Name', value: 'Suriya Priyan' },
  { label: 'Student Code', value: 'DAS017656' },
];

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Text Preprocessing',
    description: 'Lowercasing, contraction expansion, punctuation normalization, and tokenization (NLTK-equivalent).',
  },
  {
    step: '02',
    title: 'Filtering & Stemming',
    description: 'Configurable stopword removal and suffix stemming to reduce lexical variance across student phrasing.',
  },
  {
    step: '03',
    title: 'Entity Extraction',
    description: 'Regex & linguistic extraction for emails, phone numbers, student IDs, semesters, courses, fees, and dates.',
  },
  {
    step: '04',
    title: 'TF-IDF Vectorization',
    description: 'Sublinear unigram and bigram term weighting with smoothed IDF and L2 vector normalization.',
  },
  {
    step: '05',
    title: 'Intent Classification',
    description: 'Multinomial Logistic Regression (softmax cross-entropy) blended with pattern cosine similarity.',
  },
  {
    step: '06',
    title: 'Dialog Manager & Storage',
    description: 'Multi-turn follow-up handling, confidence thresholding, ticket escalation, and persistent JSON storage.',
  },
];

export function AboutView({ metrics }: AboutViewProps) {
  return (
    <div className="space-y-6">
      {/* Banner Header */}
      <div className="surface-card overflow-hidden relative">
        <div className="relative h-[220px] sm:h-[260px] w-full bg-[#0D1320]">
          <img
            src={BRAND_ASSETS.campusBanner}
            alt="Modern university innovation hall and library at twilight"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#080B14] via-[#080B14]/65 to-[#080B14]/25" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#00D4FF] mb-1.5">
                Task AI-EI-006 · Data Alcott Systems
              </p>
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-white text-balance">
                AI Student Helpdesk Chatbot
              </h2>
              <p className="text-sm text-slate-200 mt-2 max-w-xl">
                An intelligent conversational helpdesk that classifies student questions across admissions, courses, fees, examinations, hostel facilities, library services, and placements.
              </p>
            </div>
            <a
              href="/api/export/all"
              download="ai_ei_006_backup.json"
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#7C5CFC] hover:bg-[#6A48F5] transition-colors flex items-center gap-2 self-start sm:self-auto whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON Data
            </a>
          </div>
        </div>
      </div>

      {/* Project Metadata & Live Model Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="surface-card lg:col-span-2 p-6">
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC] mb-4">
            Project & Internship Details
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
            {PROJECT_DETAILS.map((item) => (
              <div
                key={item.label}
                className="pb-3 border-b border-slate-100 dark:border-[#263247]"
              >
                <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                  {item.label}
                </p>
                <p className="text-sm font-medium text-slate-900 dark:text-[#F8FAFC] mt-0.5 tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-6 flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
              Author Profile
            </h3>
            <div className="flex items-center gap-3.5 mt-4">
              <img
                src={BRAND_ASSETS.adminAvatar}
                alt="Suriya Priyan"
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-[#263247]"
              />
              <div>
                <p className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
                  Suriya Priyan
                </p>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8] tabular-nums">
                  Student Code: DAS017656
                </p>
                <p className="text-xs text-[#7C5CFC] dark:text-[#00D4FF] mt-0.5">
                  AI & Data Science Intern
                </p>
              </div>
            </div>
          </div>

          {metrics && (
            <div className="pt-4 border-t border-slate-100 dark:border-[#263247] space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-[#94A3B8]">Classifier Accuracy</span>
                <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-[#22C55E]">
                  {metrics.accuracy}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-[#94A3B8]">Vocabulary Features</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                  {metrics.vocabularySize}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-[#94A3B8]">Trained Intents</span>
                <span className="font-mono tabular-nums text-slate-900 dark:text-[#F8FAFC]">
                  {metrics.intentCount}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* NLP Pipeline Architecture */}
      <div className="surface-card p-6">
        <div className="mb-5">
          <h3 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC]">
            Conversational NLP Pipeline
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1">
            Every student message passes through six live processing stages before generating a response.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {PIPELINE_STEPS.map((s) => (
            <div
              key={s.step}
              className="p-4 rounded-xl bg-slate-50 dark:bg-[#101625] border border-slate-200 dark:border-[#263247]"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-mono text-xs font-semibold text-[#7C5CFC] dark:text-[#00D4FF] tabular-nums">
                  {s.step}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {s.title}
              </h4>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                {s.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Runtime Stack & Compatibility Transparency Note */}
      <div className="surface-card p-6">
        <h3 className="font-display font-semibold text-base text-slate-900 dark:text-[#F8FAFC] mb-2">
          Runtime Architecture Note
        </h3>
        <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed max-w-4xl">
          This interactive web application implements the complete requested AI Student Helpdesk architecture natively in this Node.js runtime: REST API backend (Express), TF-IDF vectorizer (unigrams & bigrams), Multinomial Logistic Regression classifier, NLTK-style preprocessing & stemming, spaCy-style entity extraction, custom ChatterBot-compatible dialog manager, Chart.js analytics dashboard, and persistent JSON file storage under <code className="font-mono text-[#7C5CFC] dark:text-[#00D4FF]">./data/*.json</code> with zero external database required.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 pt-4 border-t border-slate-100 dark:border-[#263247] text-xs">
          <div>
            <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">JSON Data Files</p>
            <p className="text-slate-500 dark:text-[#94A3B8] mt-1 font-mono leading-relaxed">
              data/faqs.json<br />
              data/conversations.json<br />
              data/tickets.json<br />
              data/settings.json
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">Core Capabilities</p>
            <p className="text-slate-500 dark:text-[#94A3B8] mt-1 leading-relaxed">
              Live intent retraining on FAQ edits<br />
              Real-time NLP pipeline inspector<br />
              Multi-turn context follow-ups<br />
              Direct chat-to-ticket escalation
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-[#F8FAFC]">Supported Domains</p>
            <p className="text-slate-500 dark:text-[#94A3B8] mt-1 leading-relaxed">
              Admissions & Courses<br />
              Fees, Scholarships & Refunds<br />
              Exams, Hostel & Library<br />
              Placements, IT & Transport
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
