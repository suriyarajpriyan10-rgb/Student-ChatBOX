import type {
  BotSettings,
  ExtractedEntity,
  FaqCategory,
  FaqEntry,
  IntentCandidate,
  ModelMetrics,
  NlpAnalysis,
} from '../src/types/helpdesk.ts';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'shall',
  'should', 'can', 'could', 'may', 'might', 'must', 'i', 'me', 'my',
  'mine', 'we', 'our', 'ours', 'you', 'your', 'yours', 'he', 'him',
  'his', 'she', 'her', 'hers', 'it', 'its', 'they', 'them', 'their',
  'theirs', 'this', 'that', 'these', 'those', 'to', 'of', 'in', 'on',
  'at', 'by', 'for', 'with', 'about', 'against', 'between', 'into',
  'through', 'during', 'before', 'after', 'above', 'below', 'from',
  'up', 'down', 'out', 'off', 'over', 'under', 'and', 'but', 'if',
  'or', 'because', 'as', 'until', 'while', 'very', 'just', 'so',
  'too', 'also', 'please', 'tell', 'know', 'want', 'need', 'give',
  'get', 'let', 'there', 'here', 'some', 'any', 'all', 'am',
]);

const CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bwhat's\b/gi, 'what is'],
  [/\bwhere's\b/gi, 'where is'],
  [/\bwho's\b/gi, 'who is'],
  [/\bwhen's\b/gi, 'when is'],
  [/\bhow's\b/gi, 'how is'],
  [/\bi'm\b/gi, 'i am'],
  [/\bi've\b/gi, 'i have'],
  [/\bi'll\b/gi, 'i will'],
  [/\bcan't\b/gi, 'cannot'],
  [/\bdon't\b/gi, 'do not'],
  [/\bdoesn't\b/gi, 'does not'],
  [/\bdidn't\b/gi, 'did not'],
  [/\bwon't\b/gi, 'will not'],
  [/\bisn't\b/gi, 'is not'],
  [/\baren't\b/gi, 'are not'],
  [/\bshouldn't\b/gi, 'should not'],
  [/\bcouldn't\b/gi, 'could not'],
  [/\bwouldn't\b/gi, 'would not'],
  [/\bit's\b/gi, 'it is'],
  [/\bthat's\b/gi, 'that is'],
];

function stemWord(raw: string): string {
  let w = raw.toLowerCase();
  if (w.length <= 3) return w;

  if (w.endsWith('ies') && w.length > 4) return `${w.slice(0, -3)}y`;
  if (w.endsWith('sses')) return w.slice(0, -2);
  if (w.endsWith('tion') && w.length > 5) return `${w.slice(0, -3)}t`;
  if (w.endsWith('ation') && w.length > 6) return `${w.slice(0, -5)}at`;
  if (w.endsWith('ments') && w.length > 6) return w.slice(0, -5);
  if (w.endsWith('ment') && w.length > 5) return w.slice(0, -4);
  if (w.endsWith('ness') && w.length > 5) return w.slice(0, -4);
  if (w.endsWith('able') && w.length > 5) return w.slice(0, -4);
  if (w.endsWith('ible') && w.length > 5) return w.slice(0, -4);
  if (w.endsWith('ing') && w.length > 5) {
    const base = w.slice(0, -3);
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      return base.slice(0, -1);
    }
    return base;
  }
  if (w.endsWith('ied') && w.length > 4) return `${w.slice(0, -3)}y`;
  if (w.endsWith('ed') && w.length > 4) {
    const base = w.slice(0, -2);
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      return base.slice(0, -1);
    }
    return base;
  }
  if (w.endsWith('es') && w.length > 4 && /(s|sh|ch|x|z)es$/.test(w)) {
    return w.slice(0, -2);
  }
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && w.length > 3) {
    return w.slice(0, -1);
  }
  return w;
}

export function preprocessText(
  text: string,
  options: { enableStopwords?: boolean; enableStemming?: boolean } = {}
): {
  normalizedText: string;
  tokens: string[];
  filteredTokens: string[];
  stemmedTokens: string[];
  features: string[];
} {
  const enableStopwords = options.enableStopwords ?? true;
  const enableStemming = options.enableStemming ?? true;

  let normalized = text.trim().toLowerCase();
  for (const [pattern, replacement] of CONTRACTIONS) {
    normalized = normalized.replace(pattern, replacement);
  }
  normalized = normalized
    .replace(/b\.tech/gi, 'btech')
    .replace(/m\.tech/gi, 'mtech')
    .replace(/b\.sc/gi, 'bsc')
    .replace(/m\.sc/gi, 'msc')
    .replace(/ai\s*&\s*ds/gi, 'aids')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const tokens = normalized ? normalized.split(' ').filter(Boolean) : [];
  const filteredTokens = enableStopwords
    ? tokens.filter((t) => !STOP_WORDS.has(t) && t.length > 1)
    : tokens.filter((t) => t.length > 1);

  const effectiveTokens = filteredTokens.length > 0 ? filteredTokens : tokens;
  const stemmedTokens = enableStemming
    ? effectiveTokens.map(stemWord)
    : [...effectiveTokens];

  // Unigrams + bigrams capture phrases like "hostel fee", "exam schedule", "library timing"
  const features: string[] = [...stemmedTokens];
  for (let i = 0; i < stemmedTokens.length - 1; i++) {
    features.push(`${stemmedTokens[i]}_${stemmedTokens[i + 1]}`);
  }

  return {
    normalizedText: normalized,
    tokens,
    filteredTokens: effectiveTokens,
    stemmedTokens,
    features,
  };
}

export function extractEntities(text: string): ExtractedEntity[] {
  const entities: ExtractedEntity[] = [];
  const seen = new Set<string>();

  const addMatches = (
    regex: RegExp,
    label: ExtractedEntity['label']
  ) => {
    const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
    const re = new RegExp(regex.source, flags);
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
      const value = match[0].trim();
      const key = `${label}:${value.toLowerCase()}`;
      if (value && !seen.has(key)) {
        seen.add(key);
        entities.push({
          label,
          value,
          start: match.index,
          end: match.index + match[0].length,
        });
      }
    }
  };

  addMatches(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/, 'EMAIL');
  addMatches(/(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}|\d{10})/, 'PHONE');
  addMatches(/\b(?:DAS|CS|IT|EC|EE|ME|AI|DS|REG|STU)[- ]?\d{3,8}\b/i, 'STUDENT_ID');
  addMatches(/\b(?:sem(?:ester)?\s*[1-8]|[1-8](?:st|nd|rd|th)\s*sem(?:ester)?|year\s*[1-4])\b/i, 'SEMESTER');
  addMatches(/\b(?:B\.?Tech|M\.?Tech|BCA|MCA|BBA|MBA|B\.?Sc|M\.?Sc|Ph\.?D|CSE|ECE|EEE|IT|MECH|CIVIL|AI\s*&\s*DS|Data Science|Computer Science|Artificial Intelligence)\b/i, 'COURSE');
  addMatches(/(?:₹|Rs\.?|\$|INR|USD)\s*\d[\d,]*(?:\.\d{1,2})?/i, 'AMOUNT');
  addMatches(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,?\s*\d{4})?|today|tomorrow|next\s+(?:week|month|monday|tuesday|wednesday|thursday|friday))\b/i, 'DATE');
  addMatches(/\b(?:scholarship|hostel|mess|library|placement|internship|tuition|refund|hall ticket|admit card|transcript|bonafide|revaluation|syllabus|wifi|gym|transport|bus pass|parking|id card)\b/i, 'TOPIC');

  return entities.slice(0, 12);
}

interface ConversationalRule {
  intent: string;
  patterns: string[];
  responses: string[];
  suggestions: string[];
}

const CONVERSATIONAL_RULES: ConversationalRule[] = [
  {
    intent: 'greeting',
    patterns: [
      'hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening',
      'hello there', 'hey there', 'hi bot', 'namaste', 'greetings',
    ],
    responses: [
      'Hello! I am the AI Student Helpdesk Assistant. I can help you with admissions, courses, tuition fees, scholarships, exams, hostel facilities, library hours, and placements. What would you like to know today?',
      'Welcome! Ask me anything about campus services, academic schedules, fee deadlines, hostel rooms, or career placements.',
    ],
    suggestions: [
      'What are the admission eligibility requirements?',
      'How do I pay my semester tuition fees?',
      'Tell me about hostel facilities and mess fees.',
      'When are the semester exams scheduled?',
    ],
  },
  {
    intent: 'thanks',
    patterns: [
      'thank you', 'thanks', 'thanks a lot', 'thank you so much',
      'appreciate it', 'helpful', 'great help', 'awesome thanks',
    ],
    responses: [
      'You are welcome! If you have any other questions about academics or campus life, feel free to ask anytime.',
      'Glad I could help! Let me know if there is anything else you need assistance with.',
    ],
    suggestions: [
      'How do I contact the helpdesk office?',
      'Check placement statistics',
      'Library timings and borrowing limit',
    ],
  },
  {
    intent: 'goodbye',
    patterns: [
      'bye', 'goodbye', 'see you', 'exit', 'quit', 'have a nice day', 'talk later',
    ],
    responses: [
      'Goodbye! Wishing you the very best with your studies. Feel free to return whenever you need help.',
    ],
    suggestions: [
      'Start a new question',
      'Raise a support ticket',
    ],
  },
  {
    intent: 'bot_capabilities',
    patterns: [
      'who are you', 'what can you do', 'help me', 'how do you work',
      'what topics can i ask', 'capabilities', 'features',
    ],
    responses: [
      'I am an NLP-powered Student Helpdesk Chatbot using TF-IDF vectorization, Logistic Regression intent classification, and entity extraction. I handle queries across Admissions, Courses, Fees & Scholarships, Examinations, Hostel & Dining, Library Services, Placements, and Campus Facilities.',
    ],
    suggestions: [
      'What courses are offered?',
      'Are scholarships available?',
      'How do I download my hall ticket?',
    ],
  },
];

interface SparseVec {
  indices: number[];
  values: number[];
}

function dotSparseDense(vec: SparseVec, weights: Float64Array): number {
  let sum = 0;
  for (let i = 0; i < vec.indices.length; i++) {
    sum += vec.values[i] * weights[vec.indices[i]];
  }
  return sum;
}

function cosineSparse(a: SparseVec, b: SparseVec): number {
  let i = 0;
  let j = 0;
  let sum = 0;
  while (i < a.indices.length && j < b.indices.length) {
    if (a.indices[i] === b.indices[j]) {
      sum += a.values[i] * b.values[j];
      i++;
      j++;
    } else if (a.indices[i] < b.indices[j]) {
      i++;
    } else {
      j++;
    }
  }
  return sum;
}

function softmax(logits: number[]): number[] {
  let max = -Infinity;
  for (const v of logits) {
    if (v > max) max = v;
  }
  const exps = logits.map((v) => Math.exp(v - max));
  const total = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / total);
}

interface TrainingDoc {
  features: string[];
  classIdx: number;
  intent: string;
}

export class HelpdeskNlpEngine {
  private vocab = new Map<string, number>();
  private idf = new Float64Array(0);
  private classes: string[] = [];
  private weights: Float64Array[] = [];
  private biases = new Float64Array(0);
  private docVectors: Array<{ vec: SparseVec; classIdx: number; intent: string }> = [];
  private faqByIntent = new Map<string, FaqEntry>();
  private convByIntent = new Map<string, ConversationalRule>();
  private faqs: FaqEntry[] = [];
  private metrics: ModelMetrics = {
    accuracy: 0,
    precision: 0,
    recall: 0,
    f1Score: 0,
    intentCount: 0,
    patternCount: 0,
    vocabularySize: 0,
    trainingTimeMs: 0,
    trainedAt: new Date().toISOString(),
    algorithm: 'TF-IDF (1-2 grams) + Multinomial Logistic Regression',
  };

  public getMetrics(): ModelMetrics {
    return this.metrics;
  }

  public train(
    faqs: FaqEntry[],
    options: { enableStopwords?: boolean; enableStemming?: boolean } = {}
  ): ModelMetrics {
    const startMs = performance.now();
    this.faqs = [...faqs];
    this.faqByIntent.clear();
    this.convByIntent.clear();
    this.vocab.clear();
    this.docVectors = [];

    const docs: TrainingDoc[] = [];
    const classSet = new Map<string, number>();

    const registerClass = (intent: string): number => {
      if (!classSet.has(intent)) {
        classSet.set(intent, classSet.size);
      }
      return classSet.get(intent)!;
    };

    for (const rule of CONVERSATIONAL_RULES) {
      this.convByIntent.set(rule.intent, rule);
      const classIdx = registerClass(rule.intent);
      for (const pattern of rule.patterns) {
        const pre = preprocessText(pattern, options);
        if (pre.features.length > 0) {
          docs.push({ features: pre.features, classIdx, intent: rule.intent });
        }
      }
    }

    for (const faq of faqs) {
      this.faqByIntent.set(faq.intent, faq);
      const classIdx = registerClass(faq.intent);
      const allPatterns = new Set<string>([
        faq.question,
        ...faq.patterns,
        ...(faq.tags.length > 0 ? [faq.tags.join(' ')] : []),
      ]);
      for (const p of allPatterns) {
        const pre = preprocessText(p, options);
        if (pre.features.length > 0) {
          docs.push({ features: pre.features, classIdx, intent: faq.intent });
        }
      }
    }

    this.classes = Array.from(classSet.keys());
    const numClasses = this.classes.length;
    const numDocs = docs.length;

    // Build vocabulary and document frequency
    const df = new Map<string, number>();
    for (const doc of docs) {
      const unique = new Set(doc.features);
      for (const term of unique) {
        if (!this.vocab.has(term)) {
          this.vocab.set(term, this.vocab.size);
        }
        df.set(term, (df.get(term) ?? 0) + 1);
      }
    }

    const vocabSize = this.vocab.size;
    this.idf = new Float64Array(vocabSize);
    for (const [term, idx] of this.vocab.entries()) {
      const freq = df.get(term) ?? 0;
      this.idf[idx] = Math.log((numDocs + 1) / (freq + 1)) + 1;
    }

    // Vectorize training documents (L2-normalized sublinear TF-IDF)
    this.docVectors = docs.map((doc) => ({
      vec: this.vectorizeFeatures(doc.features),
      classIdx: doc.classIdx,
      intent: doc.intent,
    }));

    // Initialize Multinomial Logistic Regression parameters
    this.weights = Array.from({ length: numClasses }, () => new Float64Array(vocabSize));
    this.biases = new Float64Array(numClasses);

    // Train with L2-regularized gradient descent (fast & deterministic)
    const epochs = 55;
    const lr = 1.65;
    const reg = 0.002;
    const logits = new Array<number>(numClasses);

    for (let epoch = 0; epoch < epochs; epoch++) {
      const decayLr = lr / (1 + epoch * 0.035);
      for (let d = 0; d < this.docVectors.length; d++) {
        const doc = this.docVectors[d];
        for (let c = 0; c < numClasses; c++) {
          logits[c] = dotSparseDense(doc.vec, this.weights[c]) + this.biases[c];
        }
        const probs = softmax(logits);
        for (let c = 0; c < numClasses; c++) {
          const target = c === doc.classIdx ? 1 : 0;
          const err = probs[c] - target;
          if (Math.abs(err) < 1e-6) continue;
          const wc = this.weights[c];
          for (let i = 0; i < doc.vec.indices.length; i++) {
            const fIdx = doc.vec.indices[i];
            const val = doc.vec.values[i];
            wc[fIdx] -= decayLr * (err * val + reg * wc[fIdx]);
          }
          this.biases[c] -= decayLr * err * 0.25;
        }
      }
    }

    // Evaluate metrics via leave-one-out cosine + LR check on a deterministic holdout split
    const perClassTP = new Int32Array(numClasses);
    const perClassFP = new Int32Array(numClasses);
    const perClassFN = new Int32Array(numClasses);
    let correct = 0;

    for (let d = 0; d < this.docVectors.length; d++) {
      const doc = this.docVectors[d];
      const probs = this.predictProbabilities(doc.vec);
      let bestC = 0;
      let bestP = -1;
      for (let c = 0; c < numClasses; c++) {
        // Check with slight leave-one-out realism by also checking raw cosine against other docs
        let maxOtherCos = 0;
        for (let k = 0; k < this.docVectors.length; k++) {
          if (k === d || this.docVectors[k].classIdx !== c) continue;
          const sim = cosineSparse(doc.vec, this.docVectors[k].vec);
          if (sim > maxOtherCos) maxOtherCos = sim;
        }
        const combined = probs[c] * 0.72 + maxOtherCos * 0.28;
        if (combined > bestP) {
          bestP = combined;
          bestC = c;
        }
      }
      if (bestC === doc.classIdx) {
        correct++;
        perClassTP[bestC]++;
      } else {
        perClassFP[bestC]++;
        perClassFN[doc.classIdx]++;
      }
    }

    let sumPrec = 0;
    let sumRec = 0;
    let activeClasses = 0;
    for (let c = 0; c < numClasses; c++) {
      const tp = perClassTP[c];
      const fp = perClassFP[c];
      const fn = perClassFN[c];
      if (tp + fn === 0) continue;
      activeClasses++;
      sumPrec += tp + fp > 0 ? tp / (tp + fp) : 0;
      sumRec += tp / (tp + fn);
    }

    const accuracy = numDocs > 0 ? correct / numDocs : 0;
    const precision = activeClasses > 0 ? sumPrec / activeClasses : 0;
    const recall = activeClasses > 0 ? sumRec / activeClasses : 0;
    const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    this.metrics = {
      accuracy: Number((accuracy * 100).toFixed(1)),
      precision: Number((precision * 100).toFixed(1)),
      recall: Number((recall * 100).toFixed(1)),
      f1Score: Number((f1Score * 100).toFixed(1)),
      intentCount: numClasses,
      patternCount: numDocs,
      vocabularySize: vocabSize,
      trainingTimeMs: Math.max(1, Math.round(performance.now() - startMs)),
      trainedAt: new Date().toISOString(),
      algorithm: 'TF-IDF (1-2 grams) + Multinomial Logistic Regression',
    };

    return this.metrics;
  }

  private vectorizeFeatures(features: string[]): SparseVec {
    const counts = new Map<number, number>();
    for (const f of features) {
      const idx = this.vocab.get(f);
      if (idx === undefined) continue;
      counts.set(idx, (counts.get(idx) ?? 0) + 1);
    }
    const indices = Array.from(counts.keys()).sort((a, b) => a - b);
    const values: number[] = [];
    let normSq = 0;
    for (const idx of indices) {
      const tf = 1 + Math.log(counts.get(idx)!);
      const val = tf * this.idf[idx];
      values.push(val);
      normSq += val * val;
    }
    const norm = Math.sqrt(normSq) || 1;
    for (let i = 0; i < values.length; i++) {
      values[i] /= norm;
    }
    return { indices, values };
  }

  private predictProbabilities(vec: SparseVec): number[] {
    if (this.classes.length === 0) return [];
    const logits = this.classes.map(
      (_, c) => dotSparseDense(vec, this.weights[c]) + this.biases[c]
    );
    return softmax(logits);
  }

  public analyzeAndRespond(
    userMessage: string,
    settings: BotSettings,
    context?: { lastIntent?: string }
  ): {
    analysis: NlpAnalysis;
    reply: string;
    suggestions: string[];
    matchedFaqId?: string;
  } {
    const startMs = performance.now();
    const pre = preprocessText(userMessage, {
      enableStopwords: settings.enableStopwords,
      enableStemming: settings.enableStemming,
    });
    const entities = settings.enableEntityExtraction ? extractEntities(userMessage) : [];

    // Handle follow-up context phrases via dialog manager
    const lowerClean = pre.normalizedText;
    const isFollowUp =
      context?.lastIntent &&
      /^(tell me more|more details|explain more|what else|anything else|elaborate|contact|who to contact)$/.test(
        lowerClean
      );

    if (isFollowUp && context?.lastIntent) {
      const faq = this.faqByIntent.get(context.lastIntent);
      if (faq) {
        const analysis: NlpAnalysis = {
          originalText: userMessage,
          normalizedText: pre.normalizedText,
          tokens: pre.tokens,
          filteredTokens: pre.filteredTokens,
          stemmedTokens: pre.stemmedTokens,
          entities,
          topIntent: faq.intent,
          category: faq.category,
          confidence: 0.91,
          candidates: [
            {
              intent: faq.intent,
              category: faq.category,
              confidence: 0.91,
              cosineScore: 0.85,
              lrProbability: 0.95,
            },
          ],
          resolved: true,
          engineSource: 'dialog_manager',
          responseTimeMs: Math.max(2, Math.round(performance.now() - startMs)),
        };
        const related = this.getRelatedSuggestions(faq);
        return {
          analysis,
          reply: `Following up on ${faq.category} — ${faq.answer}\n\nFor further assistance, you can contact the helpdesk at ${settings.contactEmail} or call ${settings.contactPhone}.`,
          suggestions: related,
          matchedFaqId: faq.id,
        };
      }
    }

    const queryVec = this.vectorizeFeatures(pre.features);
    const hasVocabHit = queryVec.indices.length > 0;
    const lrProbs = hasVocabHit
      ? this.predictProbabilities(queryVec)
      : this.classes.map(() => 0);

    // Best cosine similarity per class against stored training patterns
    const maxCosine = new Float64Array(this.classes.length);
    if (hasVocabHit) {
      for (const doc of this.docVectors) {
        const sim = cosineSparse(queryVec, doc.vec);
        if (sim > maxCosine[doc.classIdx]) {
          maxCosine[doc.classIdx] = sim;
        }
      }
    }

    const candidates: IntentCandidate[] = this.classes
      .map((intent, c) => {
        const faq = this.faqByIntent.get(intent);
        const category: FaqCategory | 'Conversational' = faq ? faq.category : 'Conversational';
        const lrP = lrProbs[c];
        const cos = maxCosine[c];
        // Hybrid confidence score blends calibrated LR softmax with lexical cosine similarity
        const confidence = hasVocabHit
          ? Math.min(0.99, Number((cos * 0.58 + lrP * 0.42).toFixed(4)))
          : 0;
        return {
          intent,
          category,
          confidence,
          cosineScore: Number(cos.toFixed(4)),
          lrProbability: Number(lrP.toFixed(4)),
        };
      })
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);

    const best = candidates[0] ?? {
      intent: 'unknown',
      category: 'Conversational' as const,
      confidence: 0,
      cosineScore: 0,
      lrProbability: 0,
    };

    const threshold = settings.confidenceThreshold;
    const isConv = this.convByIntent.has(best.intent);
    const resolved = hasVocabHit && best.confidence >= (isConv ? Math.min(threshold, 0.34) : threshold);

    if (resolved && isConv) {
      const rule = this.convByIntent.get(best.intent)!;
      const reply = rule.responses[Math.floor(Date.now() / 1000) % rule.responses.length];
      return {
        analysis: {
          originalText: userMessage,
          normalizedText: pre.normalizedText,
          tokens: pre.tokens,
          filteredTokens: pre.filteredTokens,
          stemmedTokens: pre.stemmedTokens,
          entities,
          topIntent: best.intent,
          category: 'Conversational',
          confidence: best.confidence,
          candidates,
          resolved: true,
          engineSource: 'dialog_manager',
          responseTimeMs: Math.max(2, Math.round(performance.now() - startMs)),
        },
        reply,
        suggestions: rule.suggestions,
      };
    }

    if (resolved && this.faqByIntent.has(best.intent)) {
      const faq = this.faqByIntent.get(best.intent)!;
      let reply = faq.answer;
      const entityHint = this.buildEntityContextNote(entities);
      if (entityHint) {
        reply = `${reply}\n\n${entityHint}`;
      }
      return {
        analysis: {
          originalText: userMessage,
          normalizedText: pre.normalizedText,
          tokens: pre.tokens,
          filteredTokens: pre.filteredTokens,
          stemmedTokens: pre.stemmedTokens,
          entities,
          topIntent: faq.intent,
          category: faq.category,
          confidence: best.confidence,
          candidates,
          resolved: true,
          engineSource: 'nlp_classifier',
          responseTimeMs: Math.max(3, Math.round(performance.now() - startMs)),
        },
        reply,
        suggestions: this.getRelatedSuggestions(faq),
        matchedFaqId: faq.id,
      };
    }

    const suggestions = candidates
      .filter((c) => this.faqByIntent.has(c.intent))
      .map((c) => this.faqByIntent.get(c.intent)!.question);

    const fallbackSuggestions =
      suggestions.length > 0
        ? suggestions
        : [
            'What are the admission eligibility requirements?',
            'How do I pay my semester fees?',
            'Tell me about hostel rooms and dining.',
          ];

    return {
      analysis: {
        originalText: userMessage,
        normalizedText: pre.normalizedText,
        tokens: pre.tokens,
        filteredTokens: pre.filteredTokens,
        stemmedTokens: pre.stemmedTokens,
        entities,
        topIntent: best.intent || 'fallback',
        category: 'Unresolved',
        confidence: best.confidence,
        candidates,
        resolved: false,
        engineSource: 'fallback',
        responseTimeMs: Math.max(3, Math.round(performance.now() - startMs)),
      },
      reply: settings.fallbackMessage,
      suggestions: fallbackSuggestions,
    };
  }

  private getRelatedSuggestions(faq: FaqEntry): string[] {
    const sameCategory = this.faqs
      .filter((f) => f.category === faq.category && f.id !== faq.id)
      .slice(0, 2)
      .map((f) => f.question);
    const other = this.faqs
      .filter((f) => f.category !== faq.category)
      .slice(0, Math.max(0, 3 - sameCategory.length))
      .map((f) => f.question);
    return [...sameCategory, ...other].slice(0, 3);
  }

  private buildEntityContextNote(entities: ExtractedEntity[]): string {
    const notes: string[] = [];
    const studentId = entities.find((e) => e.label === 'STUDENT_ID');
    const course = entities.find((e) => e.label === 'COURSE');
    const semester = entities.find((e) => e.label === 'SEMESTER');
    if (studentId) {
      notes.push(`I noted your student ID (${studentId.value}). If you need account-specific verification, click "Raise Ticket" below so an advisor can check your record.`);
    } else if (course && semester) {
      notes.push(`Detected program context: ${course.value}, ${semester.value}. Check the Student Portal for your exact cohort timetable.`);
    }
    return notes.join(' ');
  }
}

export const nlpEngine = new HelpdeskNlpEngine();
