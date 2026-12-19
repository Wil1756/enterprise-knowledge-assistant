import fs from 'node:fs';
import path from 'node:path';

export interface DocumentMeta {
  id: string;
  title: string;
  category: string;
  owner: string;
  updated: string;
  filename: string;
  sections: string[];
  chunkCount: number;
  wordCount: number;
}

export interface Chunk {
  id: number;
  docId: string;
  docTitle: string;
  docCategory: string;
  section: string;
  text: string;
  chunkIndex: number;
}

export interface Source {
  id: number;
  citation: number;
  docId: string;
  docTitle: string;
  docCategory: string;
  section: string;
  text: string;
  score: number;
  relevance: number;
}

export interface RagResult {
  answer: string;
  sources: Source[];
  mode: 'llm' | 'retrieval';
  confidence: 'high' | 'medium' | 'low';
  confidenceScore: number;
  followUps: string[];
  latencyMs: number;
  grounded: boolean;
  nextSteps: string[];
  owner: string;
  updated: string;
}

export interface SearchHit {
  chunkId: number;
  docId: string;
  docTitle: string;
  docCategory: string;
  section: string;
  text: string;
  score: number;
}

export interface AnalyticsEvent {
  question: string;
  answered: boolean;
  confidence: string;
  mode: string;
  latencyMs: number;
  topDoc: string | null;
  at: number;
}

const DOCS_PATH = path.join(process.cwd(), 'Data', 'documents');
const LEGACY_PATH = path.join(process.cwd(), 'Data', 'data.txt');

let cachedDocs: DocumentMeta[] | null = null;
let cachedChunks: Chunk[] | null = null;
let cachedIndex: ReturnType<typeof buildIndex> | null = null;

const analytics: AnalyticsEvent[] = [];
const feedback = { helpful: 0, notHelpful: 0 };

/** Parse a markdown-like document with `# title`, `@key: value`, and `## sections`. */
function parseDocument(raw: string, filename: string): { meta: DocumentMeta; blocks: { section: string; text: string }[] } {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let title = filename.replace(/\.txt$/, '');
  const meta: Record<string, string> = {};
  const blocks: { section: string; text: string }[] = [];
  let section: string | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (section === null) return;
    const text = buffer
      .map((line) => line.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) blocks.push({ section, text });
    buffer = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('# ')) {
      title = trimmed.slice(2).trim();
      continue;
    }

    if (trimmed.startsWith('@')) {
      const match = trimmed.match(/^@([a-zA-Z]+):\s*(.+)$/);
      if (match) meta[match[1].toLowerCase()] = match[2].trim();
      continue;
    }

    if (trimmed.startsWith('## ')) {
      flush();
      section = trimmed.slice(3).trim();
      continue;
    }

    if (section === null) {
      section = 'Overview';
    }
    buffer.push(trimmed);
  }
  flush();

  const id = filename.replace(/\.txt$/, '');
  const words = blocks.reduce((sum, block) => sum + block.text.split(/\s+/).length, 0);

  return {
    meta: {
      id,
      title,
      category: meta.category || 'General',
      owner: meta.owner || 'Knowledge Team',
      updated: meta.updated || '',
      filename,
      sections: blocks.map((block) => block.section),
      chunkCount: 0,
      wordCount: words,
    },
    blocks,
  };
}

/** Split long section text into sentence-safe chunks of about 280 characters. */
function splitSection(text: string, maxSize = 280): string[] {
  if (text.length <= maxSize) return [text];

  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks: string[] = [];
  let buffer = '';

  for (const sentence of sentences) {
    if (buffer && (buffer + ' ' + sentence).length > maxSize) {
      chunks.push(buffer);
      buffer = sentence;
    } else {
      buffer = buffer ? `${buffer} ${sentence}` : sentence;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

function loadAll(): { docs: DocumentMeta[]; chunks: Chunk[] } {
  if (cachedDocs && cachedChunks) return { docs: cachedDocs, chunks: cachedChunks };

  const docs: DocumentMeta[] = [];
  const chunks: Chunk[] = [];
  const sources: { filename: string; raw: string }[] = [];

  if (fs.existsSync(DOCS_PATH)) {
    for (const filename of fs.readdirSync(DOCS_PATH).filter((name) => name.endsWith('.txt')).sort()) {
      sources.push({ filename, raw: fs.readFileSync(path.join(DOCS_PATH, filename), 'utf8') });
    }
  }

  // Keep the original handbook as a fallback when the documents folder is absent.
  if (sources.length === 0 && fs.existsSync(LEGACY_PATH)) {
    sources.push({ filename: 'data.txt', raw: fs.readFileSync(LEGACY_PATH, 'utf8') });
  }

  for (const { filename, raw } of sources) {
    const { meta, blocks } = parseDocument(raw, filename);
    let count = 0;

    for (const block of blocks) {
      const parts = splitSection(block.text);
      parts.forEach((part, chunkIndex) => {
        chunks.push({
          id: chunks.length,
          docId: meta.id,
          docTitle: meta.title,
          docCategory: meta.category,
          section: block.section,
          text: part,
          chunkIndex,
        });
        count += 1;
      });
    }

    meta.chunkCount = count;
    docs.push(meta);
  }

  cachedDocs = docs;
  cachedChunks = chunks;
  cachedIndex = null;
  return { docs, chunks };
}

export function loadChunks(): Chunk[] {
  return loadAll().chunks;
}

export function loadDocuments(): DocumentMeta[] {
  return loadAll().docs;
}

export function getDocument(docId: string): { meta: DocumentMeta; chunks: Chunk[] } | null {
  const { docs, chunks } = loadAll();
  const meta = docs.find((doc) => doc.id === docId);
  if (!meta) return null;
  return { meta, chunks: chunks.filter((chunk) => chunk.docId === docId) };
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'by', 'can', 'could', 'do', 'does',
  'for', 'from', 'get', 'got', 'has', 'have', 'how', 'i', 'if', 'in', 'into', 'is', 'it',
  'its', 'many', 'me', 'my', 'of', 'on', 'or', 'our', 'much', 'should', 'tell', 'that',
  'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'to', 'us', 'was',
  'we', 'were', 'what', 'when', 'where', 'which', 'who', 'why', 'will', 'with', 'would',
  'you', 'your', 'about', 'after', 'before', 'all', 'any', 'also', 'more', 'most', 'not',
  'long', 'often', 'fast', 'early', 'soon', 'big', 'small', 'usually', 'normally',
]);

/** Group synonyms so a question matches the words used in the documents. */
const SYNONYM_GROUPS: string[][] = [
  ['leave', 'vacation', 'pto', 'holiday', 'holidays', 'time', 'off'],
  ['remote', 'wfh', 'home', 'telework', 'hybrid'],
  ['wifi', 'internet', 'network', 'connectivity', 'bandwidth'],
  ['salary', 'pay', 'wage', 'raise', 'compensation', 'band', 'bands'],
  ['expense', 'expenses', 'reimbursement', 'reimburse', 'claim', 'receipts', 'receipt'],
  ['refund', 'refunds', 'money', 'back'],
  ['security', 'secure', 'password', 'passwords', 'mfa', 'authentication', 'phishing'],
  ['ai', 'artificial', 'intelligence', 'llm', 'chatgpt', 'copilot', 'assistant', 'model'],
  ['laptop', 'computer', 'device', 'devices', 'hardware', 'machine'],
  ['travel', 'trip', 'flight', 'flights', 'airfare', 'hotel', 'accommodation'],
  ['maternity', 'paternity', 'parental', 'baby', 'parent'],
  ['sick', 'illness', 'medical', 'doctor'],
  ['generator', 'power', 'blackout', 'outage', 'inverter', 'electricity'],
  ['transport', 'ride', 'driver', 'vehicle', 'car', 'taxi', 'mileage'],
  ['deploy', 'deployment', 'release', 'releases', 'ship', 'rollback'],
  ['incident', 'outage', 'sev1', 'sev2', 'on-call'],
  ['review', 'reviews', 'pull', 'request', 'merge', 'approval'],
  ['test', 'tests', 'testing', 'coverage'],
  ['backup', 'backups', 'restore'],
  ['training', 'learning', 'course', 'courses', 'certification', 'budget'],
  ['vendor', 'supplier', 'suppliers', 'procurement', 'purchase'],
  ['office', 'offices', 'location', 'locations', 'kampala'],
  ['nssf', 'paye', 'tax', 'statutory', 'payslip'],
  ['privacy', 'data', 'personal', 'gdpr', 'deletion'],
  ['bonus', 'referral', 'reward'],
  ['onboarding', 'induction', 'new', 'joiner'],
  ['probation', 'confirmation'],
  ['grievance', 'complaint', 'harassment', 'ethics'],
  ['launch', 'go-live', 'ship', 'release'],
  ['csat', 'satisfaction', 'survey', 'feedback'],
];

const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const word of group) {
    const merged = new Set<string>(group);
    for (const extra of SYNONYMS.get(word) ?? []) merged.add(extra);
    SYNONYMS.set(word, Array.from(merged));
  }
}

function normalizeToken(token: string): string {
  let value = token.toLowerCase();
  if (value.length > 4 && value.endsWith('ies')) value = `${value.slice(0, -3)}y`;
  else if (value.length > 3 && value.endsWith('s') && !value.endsWith('ss')) value = value.slice(0, -1);
  if (value.length > 5 && value.endsWith('ing')) value = value.slice(0, -3);
  return value;
}

function tokenize(text: string, expand = false): string[] {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token))
    .map(normalizeToken);

  if (!expand) return base;

  const expanded = new Set<string>();
  for (const token of base) {
    expanded.add(token);
    for (const synonym of SYNONYMS.get(token) ?? []) expanded.add(normalizeToken(synonym));
  }
  return Array.from(expanded);
}

const BM25_K1 = 1.5;
const BM25_B = 0.75;

interface Index {
  docs: { tokens: string[]; titleTokens: string[]; sectionTokens: string[]; length: number }[];
  df: Map<string, number>;
  avgLength: number;
}

/** BM25 index built once over every chunk. Field boosts reward document and section titles. */
function buildIndex(chunks: Chunk[]): Index {
  const docs = chunks.map((chunk) => {
    const tokens = tokenize(`${chunk.docTitle} ${chunk.section} ${chunk.text}`);
    return {
      tokens,
      titleTokens: tokenize(`${chunk.docTitle} ${chunk.docCategory}`),
      sectionTokens: tokenize(chunk.section),
      length: tokens.length,
    };
  });

  const df = new Map<string, number>();
  for (const doc of docs) {
    for (const token of new Set(doc.tokens)) df.set(token, (df.get(token) ?? 0) + 1);
  }

  const avgLength = docs.reduce((sum, doc) => sum + doc.length, 0) / (docs.length || 1);
  return { docs, df, avgLength };
}

function getIndex(): { chunks: Chunk[]; index: Index } {
  const { chunks } = loadAll();
  if (!cachedIndex) cachedIndex = buildIndex(chunks);
  return { chunks, index: cachedIndex };
}

function bm25(queryTokens: string[], chunk: Chunk, index: Index, position: number): number {
  const doc = index.docs[position];
  if (!doc) return 0;

  const tf = new Map<string, number>();
  for (const token of doc.tokens) tf.set(token, (tf.get(token) ?? 0) + 1);
  const titleSet = new Set(doc.titleTokens);
  const sectionSet = new Set(doc.sectionTokens);

  let score = 0;
  for (const token of queryTokens) {
    const freq = tf.get(token) ?? 0;
    const df = index.df.get(token) ?? 0;
    if (df === 0) continue;

    const idf = Math.log(1 + (index.docs.length - df + 0.5) / (df + 0.5));
    const denom = freq + BM25_K1 * (1 - BM25_B + BM25_B * (doc.length / (index.avgLength || 1)));
    let part = idf * ((freq * (BM25_K1 + 1)) / (denom || 1));

    if (titleSet.has(token)) part *= 1.25;
    if (sectionSet.has(token)) part *= 1.9;
    score += part;
  }

  // Phrase boost: section name words appear together in the question.
  const sectionWords = doc.sectionTokens;
  if (sectionWords.length > 0 && sectionWords.every((word) => queryTokens.includes(word))) {
    score += 1.5;
  }

  return score;
}

const NO_ANSWER = "I couldn't find that in the knowledge base. Try rephrasing, or ask about a document in the Sources tab.";

/**
 * Reject weak matches. If the question has words the documents never use,
 * the matched words must cover most of the question before we answer.
 */
function hasEnoughEvidence(question: string, sources: Source[]): boolean {
  if (sources.length === 0) return false;
  const { index } = getIndex();
  const base = Array.from(new Set(tokenize(question)));
  if (base.length === 0) return false;

  const vocab = base.filter((token) => (index.df.get(token) ?? 0) > 0);
  const haystack = new Set(
    sources.flatMap((source) => tokenize(`${source.docTitle} ${source.section} ${source.text}`, true))
  );
  const matched = vocab.filter((token) => haystack.has(token)).length;
  const unknown = base.length - vocab.length;

  if (matched === 0) return false;
  if (unknown > 0 && matched / base.length < 0.75) return false;
  return true;
}

export function retrieve(question: string, k = 3): Source[] {
  const { chunks, index } = getIndex();
  const baseTokens = tokenize(question);
  if (baseTokens.length === 0) return [];

  // Weight original words higher than synonym expansions.
  const expanded = tokenize(question, true);
  const queryTokens = [...baseTokens, ...expanded.filter((token) => !baseTokens.includes(token))];

  const scored = chunks
    .map((chunk, position) => ({
      chunk,
      raw: bm25(queryTokens, chunk, index, position),
    }))
    .filter((item) => item.raw > 1.2)
    .sort((a, b) => b.raw - a.raw);

  if (scored.length === 0) return [];

  const topRaw = scored[0].raw;
  const top = scored.slice(0, k).map((item, position) => ({
    id: item.chunk.id,
    citation: position + 1,
    docId: item.chunk.docId,
    docTitle: item.chunk.docTitle,
    docCategory: item.chunk.docCategory,
    section: item.chunk.section,
    text: item.chunk.text,
    score: Math.round(item.raw * 100) / 100,
    relevance: Math.round((item.raw / topRaw) * 100) / 100,
  }));

  return top;
}

/** Pick the sentences that best match the question from the retrieved chunks. */
function extractAnswer(question: string, sources: Source[]): { answer: string; grounded: boolean } {
  if (sources.length === 0) return { answer: NO_ANSWER, grounded: false };

  const baseQuery = new Set(tokenize(question));
  const queryTokens = new Set(tokenize(question, true));

  const { chunks, index } = getIndex();
  const totalChunks = chunks.length || 1;
  // Rare words such as "email" or "maternity" count more than common ones such as "time".
  const weightOf = (token: string) => {
    const df = index.df.get(token) ?? 0;
    return df === 0 ? 0.2 : Math.log(1 + (totalChunks - df + 0.5) / (df + 0.5));
  };

  const candidates = sources.flatMap((source) =>
    source.text
      .split(/(?<=[.!?])\s+/)
      .map((sentence) => sentence.trim())
      .filter(Boolean)
      .map((sentence, position) => {
        const tokens = tokenize(sentence, true);
        // Direct question words count three times more than synonym matches.
        let overlap = 0;
        let direct = 0;
        for (const token of new Set(tokens)) {
          if (baseQuery.has(token)) {
            overlap += 3 * weightOf(token);
            direct += 1;
          } else if (queryTokens.has(token)) {
            overlap += weightOf(token);
          }
        }
        return { sentence, source, overlap, direct, position };
      })
  );

  const ranked = candidates
    .filter((item) => item.overlap > 0)
    .sort(
      (a, b) =>
        b.overlap - a.overlap ||
        b.direct - a.direct ||
        a.source.citation - b.source.citation ||
        a.position - b.position
    );

  // Prefer sentences that share real question words, not only synonyms.
  const direct = ranked.filter((item) => item.direct > 0);
  const pool = direct.length > 0 ? direct : ranked;

  if (pool.length === 0) {
    return { answer: `${sources[0].text} [${sources[0].citation}]`, grounded: true };
  }

  const topScore = pool[0].overlap;
  const chosen = pool.filter((item) => item.overlap >= topScore * 0.85).slice(0, 2);
  const anchor = chosen[0].source;

  // Add the next sentence and other chunks of the same section so the answer keeps
  // the detail that follows (for example the Tuesday office day after the hybrid rule).
  const keep = new Map<string, (typeof candidates)[number]>();
  const add = (item: (typeof candidates)[number]) => {
    keep.set(`${item.source.id}|${item.position}`, item);
  };
  for (const item of chosen) {
    add(item);
    const next = candidates.find(
      (candidate) => candidate.source.id === item.source.id && candidate.position === item.position + 1
    );
    if (next) add(next);
  }
  for (const source of sources) {
    if (source.docId === anchor.docId && source.section === anchor.section) {
      for (const item of candidates) {
        if (item.source.id === source.id) add(item);
      }
    }
  }

  // Keep sentences in source order so the answer reads naturally.
  const ordered = Array.from(keep.values()).sort(
    (a, b) => a.source.citation - b.source.citation || a.position - b.position
  );
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const item of ordered) {
    if (lines.length >= 6) break;
    if (seen.has(item.sentence)) continue;
    seen.add(item.sentence);
    lines.push(`${item.sentence} [${item.source.citation}]`);
  }

  return { answer: lines.join(' '), grounded: true };
}

function buildFollowUps(sources: Source[], question: string): string[] {
  if (sources.length === 0) {
    return [
      'What is the annual leave policy?',
      'How do I report a security incident?',
      'What is the travel per diem?',
    ];
  }

  const { docs } = loadAll();
  const top = sources[0];
  const doc = docs.find((item) => item.id === top.docId);
  const asked = question.toLowerCase();
  const picks: string[] = [];

  if (doc) {
    for (const section of doc.sections) {
      if (picks.length >= 3) break;
      if (section.toLowerCase() === top.section.toLowerCase()) continue;
      const candidate = `What does the policy say about ${section.toLowerCase()}?`;
      if (!asked.includes(section.toLowerCase())) picks.push(candidate);
    }
  }

  const crossDoc: Record<string, string> = {
    'company-handbook': 'Can I work remotely on Fridays?',
    'hr-benefits': 'How does the learning budget work?',
    'engineering-standards': 'What is the code review process?',
    'security-policy': 'How do I report a security incident?',
    'it-support': 'How do I get a new laptop?',
    'finance-procurement': 'What are the travel approval limits?',
    'product-playbook': 'What is on the launch checklist?',
    'customer-support': 'What are the refund rules?',
    'uganda-operations': 'How does the power backup work in offices?',
  };

  for (const source of sources) {
    const hint = crossDoc[source.docId];
    if (hint && !picks.includes(hint) && !asked.includes(hint.toLowerCase().slice(0, 20))) {
      picks.push(hint);
    }
  }

  return picks.slice(0, 3);
}

const ACTION_CUES = [
  'must', 'should', 'need to', 'needs to', 'submit', 'report', 'contact', 'request',
  'book', 'use ', 'send', 'upload', 'inform', 'notify', 'complete', 'approve',
  'approval', 'within', 'before', 'do not', 'never', 'only', 'apply', 'open ', 'raise ', 'log ',
];

/** Turn the matching policy sentences into short, practical action steps. */
function buildNextSteps(question: string, sources: Source[]): string[] {
  if (sources.length === 0) return [];
  const steps: string[] = [];
  const seen = new Set<string>();
  const questionTokens = new Set(tokenize(question, true));

  const collect = (source: Source, limit: number) => {
    const sentences = source.text
      .split(/(?<=[.!?])\s+/)
      .map((sentence) => sentence.trim())
      .filter(Boolean);

    for (const sentence of sentences) {
      if (steps.length >= limit) break;
      const lower = sentence.toLowerCase();
      if (!ACTION_CUES.some((cue) => lower.includes(cue))) continue;
      // A step must stay on topic: it needs at least one word from the question.
      const sentenceTokens = tokenize(sentence, true);
      if (!sentenceTokens.some((token) => questionTokens.has(token))) continue;
      const clean = sentence.replace(/\s*\[\d+\]/g, '').replace(/\s+/g, ' ').trim();
      if (clean.length < 24 || clean.length > 200) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      steps.push(clean);
    }
  };

  // The top passage is the best source for steps. Add other passages only if needed.
  collect(sources[0], 3);
  if (steps.length < 2) {
    for (const source of sources.slice(1)) {
      if (steps.length >= 3) break;
      collect(source, 3);
    }
  }

  return steps;
}

function confidenceFrom(sources: Source[]): { label: 'high' | 'medium' | 'low'; score: number } {
  if (sources.length === 0) return { label: 'low', score: 0 };
  const top = sources[0];
  const raw = top.score;
  const label = raw >= 8 ? 'high' : raw >= 4 ? 'medium' : 'low';
  const score = Math.max(0.1, Math.min(0.99, raw / 14));
  return { label, score: Math.round(score * 100) / 100 };
}

async function askLlm(question: string, sources: Source[]): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const context = sources
    .map((source) => `[${source.citation}] (${source.docTitle} — ${source.section}) ${source.text}`)
    .join('\n\n');

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0,
        messages: [
          {
            role: 'system',
            content:
              "Answer the question using ONLY the provided context. Cite sources with [n]. If the answer is not in the context, reply exactly: I couldn't find that in the knowledge base.",
          },
          {
            role: 'user',
            content: `Context:\n${context}\n\nQuestion:\n${question}`,
          },
        ],
      }),
    });

    if (!response.ok) return null;
    const data = await response.json();
    const answer = data?.choices?.[0]?.message?.content;
    return typeof answer === 'string' && answer.trim() ? answer.trim() : null;
  } catch {
    return null;
  }
}

export async function answerQuestion(question: string): Promise<RagResult> {
  const started = Date.now();
  const retrieved = retrieve(question, 3);
  const sources = hasEnoughEvidence(question, retrieved) ? retrieved : [];
  const llmAnswer = sources.length > 0 ? await askLlm(question, sources) : null;
  const confidence = sources.length > 0 ? confidenceFrom(sources) : { label: 'low' as const, score: 0 };

  let answer: string;
  let mode: RagResult['mode'];
  let grounded = sources.length > 0;

  if (llmAnswer) {
    answer = llmAnswer;
    mode = 'llm';
    grounded = !/couldn't find|don't know/i.test(llmAnswer);
  } else {
    const extracted = extractAnswer(question, sources);
    answer = extracted.answer;
    grounded = extracted.grounded;
    mode = 'retrieval';
  }

  const latencyMs = Date.now() - started;
  const firstCited = answer.match(/\[(\d+)\]/);
  const answerSource =
    sources.find((source) => firstCited && source.citation === Number(firstCited[1])) ?? sources[0];
  const topDoc = answerSource
    ? loadAll().docs.find((doc) => doc.id === answerSource.docId)
    : undefined;

  analytics.push({
    question,
    answered: grounded,
    confidence: confidence.label,
    mode,
    latencyMs,
    topDoc: sources[0]?.docTitle ?? null,
    at: Date.now(),
  });
  if (analytics.length > 200) analytics.shift();

  // Next steps come only from the passages that the answer actually cites.
  const cited = new Set(
    Array.from(answer.matchAll(/\[(\d+)\]/g)).map((match) => Number(match[1]))
  );
  const stepSources = sources.filter((source) => cited.has(source.citation));
  let nextSteps = buildNextSteps(question, stepSources.length > 0 ? stepSources : sources);
  if (nextSteps.length === 0 && topDoc?.owner) {
    nextSteps = [`Ask the ${topDoc.owner} for the exact process or form.`];
  }

  return {
    answer,
    sources,
    mode,
    confidence: confidence.label,
    confidenceScore: confidence.score,
    followUps: buildFollowUps(sources, question),
    latencyMs,
    grounded,
    nextSteps,
    owner: topDoc?.owner ?? '',
    updated: topDoc?.updated ?? '',
  };
}

export function searchKnowledge(query: string, limit = 8): SearchHit[] {
  const { chunks, index } = getIndex();
  const tokens = tokenize(query, true);
  if (tokens.length === 0) return [];

  return chunks
    .map((chunk, position) => ({ chunk, raw: bm25(tokens, chunk, index, position) }))
    .filter((item) => item.raw > 0.6)
    .sort((a, b) => b.raw - a.raw)
    .slice(0, limit)
    .map((item) => ({
      chunkId: item.chunk.id,
      docId: item.chunk.docId,
      docTitle: item.chunk.docTitle,
      docCategory: item.chunk.docCategory,
      section: item.chunk.section,
      text: item.chunk.text,
      score: Math.round(item.raw * 100) / 100,
    }));
}

/** Extractive summary: first sentence of each section, capped to max bullets. */
export function summarizeDocument(docId: string, maxBullets = 8): { docTitle: string; bullets: string[] } | null {
  const doc = getDocument(docId);
  if (!doc) return null;

  const bullets: string[] = [];
  for (const chunk of doc.chunks) {
    if (chunk.chunkIndex !== 0) continue;
    if (bullets.length >= maxBullets) break;
    const first = chunk.text.split(/(?<=[.!?])\s+/)[0] || chunk.text;
    bullets.push(`${chunk.section}: ${first}`);
  }

  return { docTitle: doc.meta.title, bullets };
}

export function getStats() {
  const { docs, chunks } = loadAll();
  const categories = Array.from(new Set(docs.map((doc) => doc.category))).sort();
  return {
    documents: docs.length,
    chunks: chunks.length,
    categories,
    words: docs.reduce((sum, doc) => sum + doc.wordCount, 0),
    updated: docs.map((doc) => doc.updated).filter(Boolean).sort().at(-1) ?? '',
  };
}

const GOLDEN_SET: { question: string; docId: string; mustInclude: string[] }[] = [
  { question: 'What is the hybrid work schedule?', docId: 'company-handbook', mustInclude: ['tuesday'] },
  { question: 'How many days of annual leave do I get?', docId: 'company-handbook', mustInclude: ['30'] },
  { question: 'What technology do backend services use?', docId: 'engineering-standards', mustInclude: ['python'] },
  { question: 'How much is the learning budget?', docId: 'hr-benefits', mustInclude: ['3,000,000'] },
  { question: 'How long is maternity leave?', docId: 'hr-benefits', mustInclude: ['120'] },
  { question: 'What is the minimum test coverage?', docId: 'engineering-standards', mustInclude: ['80'] },
  { question: 'How fast must I report a security incident?', docId: 'security-policy', mustInclude: ['hour'] },
  { question: 'Can I paste customer data into external AI tools?', docId: 'security-policy', mustInclude: ['no', 'not'] },
  { question: 'What is the domestic travel per diem?', docId: 'finance-procurement', mustInclude: ['120,000'] },
  { question: 'What is the support response time for email?', docId: 'customer-support', mustInclude: ['4'] },
  { question: 'How often are performance reviews?', docId: 'hr-benefits', mustInclude: ['june', 'december'] },
  { question: 'What is the NSSF employer contribution?', docId: 'uganda-operations', mustInclude: ['10'] },
  { question: 'How do I report a technical issue?', docId: 'it-support', mustInclude: ['portal'] },
  { question: 'What is the launch checklist?', docId: 'product-playbook', mustInclude: ['rollback'] },
  { question: 'How long are sprints?', docId: 'product-playbook', mustInclude: ['2', 'two'] },
];

export function evaluate() {
  let passed = 0;
  const rows = GOLDEN_SET.map((item) => {
    const sources = retrieve(item.question, 3);
    const { answer, grounded } = extractAnswer(item.question, sources);
    const lower = answer.toLowerCase();
    const docHit = sources.some((source) => source.docId === item.docId);
    const keywordHit = item.mustInclude.some((word) => lower.includes(word));
    const ok = grounded && docHit && keywordHit;
    if (ok) passed += 1;
    return {
      question: item.question,
      expectedDoc: item.docId,
      retrievedDoc: sources[0]?.docId ?? null,
      citation: sources[0]?.citation ?? null,
      passed: ok,
    };
  });

  return {
    total: rows.length,
    passed,
    accuracy: Math.round((passed / rows.length) * 100),
    rows,
  };
}

export function getInsights() {
  const total = analytics.length;
  const answered = analytics.filter((event) => event.answered).length;
  const avgLatency = total
    ? Math.round(analytics.reduce((sum, event) => sum + event.latencyMs, 0) / total)
    : 0;
  const counts = new Map<string, number>();
  for (const event of analytics) {
    const key = event.question.toLowerCase().trim();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const topQuestions = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([question, count]) => ({ question, count }));

  const docCounts = new Map<string, number>();
  for (const event of analytics) {
    if (event.topDoc) docCounts.set(event.topDoc, (docCounts.get(event.topDoc) ?? 0) + 1);
  }
  const topDocs = Array.from(docCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([title, count]) => ({ title, count }));

  // Questions the documents could not answer well become a to-write list.
  const gapMap = new Map<string, { question: string; count: number; at: number }>();
  for (const event of analytics) {
    if (event.answered && event.confidence !== 'low') continue;
    const key = event.question.toLowerCase().trim();
    const current = gapMap.get(key);
    gapMap.set(key, {
      question: current?.question ?? event.question.trim(),
      count: (current?.count ?? 0) + 1,
      at: Math.max(current?.at ?? 0, event.at),
    });
  }
  const gaps = Array.from(gapMap.values())
    .sort((a, b) => b.count - a.count || b.at - a.at)
    .slice(0, 6);

  return {
    totalQuestions: total,
    answered,
    coverage: total ? Math.round((answered / total) * 100) : 0,
    avgLatencyMs: avgLatency,
    recent: analytics.slice(-8).reverse(),
    topQuestions,
    topDocs,
    gaps,
    feedback,
  };
}

export function recordFeedback(helpful: boolean) {
  if (helpful) feedback.helpful += 1;
  else feedback.notHelpful += 1;
  return feedback;
}
