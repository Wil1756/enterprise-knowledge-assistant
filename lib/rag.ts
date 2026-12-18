import fs from 'node:fs';
import path from 'node:path';

export interface Chunk {
  id: number;
  section: string;
  text: string;
}

export interface Source {
  id: number;
  section: string;
  text: string;
  score: number;
}

export interface RagResult {
  answer: string;
  sources: Source[];
  mode: 'llm' | 'retrieval';
}

const DATA_PATH = path.join(process.cwd(), 'Data', 'data.txt');

let cachedChunks: Chunk[] | null = null;

/** Split the handbook into small, overlapping chunks. */
export function loadChunks(): Chunk[] {
  if (cachedChunks) return cachedChunks;

  const raw = fs.readFileSync(DATA_PATH, 'utf8');
  const sections = raw
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  const chunks: Chunk[] = [];
  let currentSection = 'Company Handbook';

  for (const block of sections) {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
    // A short single line is a section heading.
    if (lines.length === 1 && lines[0].length < 40) {
      currentSection = lines[0];
      continue;
    }

    // A short first line followed by body text is also a section heading.
    if (lines.length > 1 && lines[0].length < 40) {
      currentSection = lines[0];
      lines.shift();
    }

    const text = lines.join(' ');
    const maxChunkSize = 240;

    if (text.length <= maxChunkSize) {
      chunks.push({ id: chunks.length, section: currentSection, text });
      continue;
    }

    // Long paragraphs: group whole sentences so chunks never cut a word in half.
    const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
    let buffer = '';
    for (const sentence of sentences) {
      if (buffer && (buffer + ' ' + sentence).length > maxChunkSize) {
        chunks.push({ id: chunks.length, section: currentSection, text: buffer });
        buffer = sentence;
      } else {
        buffer = buffer ? `${buffer} ${sentence}` : sentence;
      }
    }
    if (buffer) {
      chunks.push({ id: chunks.length, section: currentSection, text: buffer });
    }
  }

  cachedChunks = chunks;
  return chunks;
}

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does', 'for',
  'from', 'how', 'i', 'in', 'is', 'it', 'my', 'of', 'on', 'or', 'our', 'the',
  'their', 'this', 'to', 'we', 'what', 'when', 'where', 'which', 'who', 'why',
  'will', 'with', 'you', 'your',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

/** Simple TF-IDF index built at request time over a small corpus. */
function buildIndex(chunks: Chunk[]) {
  const docs = chunks.map((chunk) => tokenize(`${chunk.section} ${chunk.text}`));
  const df = new Map<string, number>();

  for (const tokens of docs) {
    for (const token of new Set(tokens)) {
      df.set(token, (df.get(token) ?? 0) + 1);
    }
  }

  const idf = (token: string) =>
    Math.log((chunks.length + 1) / ((df.get(token) ?? 0) + 1)) + 1;

  const vectors = docs.map((tokens) => {
    const tf = new Map<string, number>();
    for (const token of tokens) {
      tf.set(token, (tf.get(token) ?? 0) + 1);
    }
    const vector = new Map<string, number>();
    let norm = 0;
    for (const [token, count] of tf) {
      const weight = (count / tokens.length) * idf(token);
      vector.set(token, weight);
      norm += weight * weight;
    }
    return { vector, norm: Math.sqrt(norm) || 1 };
  });

  return { vectors, idf };
}

function cosine(query: Map<string, number>, queryNorm: number, doc: Map<string, number>, docNorm: number) {
  let dot = 0;
  for (const [token, weight] of query) {
    const other = doc.get(token);
    if (other) dot += weight * other;
  }
  return dot / (queryNorm * docNorm);
}

export function retrieve(question: string, k = 2): Source[] {
  const chunks = loadChunks();
  const { vectors, idf } = buildIndex(chunks);

  const queryTokens = tokenize(question);
  if (queryTokens.length === 0) return [];

  const tf = new Map<string, number>();
  for (const token of queryTokens) {
    tf.set(token, (tf.get(token) ?? 0) + 1);
  }
  const queryVector = new Map<string, number>();
  let norm = 0;
  for (const [token, count] of tf) {
    const weight = (count / queryTokens.length) * idf(token);
    queryVector.set(token, weight);
    norm += weight * weight;
  }
  const queryNorm = Math.sqrt(norm) || 1;

  const scored = chunks
    .map((chunk, index) => ({
      chunk,
      score: cosine(queryVector, queryNorm, vectors[index].vector, vectors[index].norm),
    }))
    .filter((item) => item.score > 0.05)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);

  return scored.map(({ chunk, score }) => ({
    id: chunk.id,
    section: chunk.section,
    text: chunk.text,
    score: Math.round(score * 100) / 100,
  }));
}

/** Pick the sentences that best match the question from the retrieved chunks. */
function extractAnswer(question: string, sources: Source[]): string {
  if (sources.length === 0) {
    return "I don't know. The company handbook does not cover that.";
  }

  // Short passages are already focused: return them whole.
  if (sources[0].text.length <= 220) {
    return `${sources[0].text} [${sources[0].id + 1}]`;
  }

  const queryTokens = new Set(tokenize(question));
  const sentences = sources
    .flatMap((source) =>
      source.text
        .split(/(?<=[.!?])\s+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean)
        .map((sentence) => ({ sentence, source }))
    )
    .map((item) => {
      const tokens = tokenize(item.sentence);
      const overlap = tokens.filter((token) => queryTokens.has(token)).length;
      return { ...item, overlap };
    })
    .filter((item) => item.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, 3);

  if (sentences.length === 0) {
    return `${sources[0].text} [${sources[0].id + 1}]`;
  }

  return sentences
    .map(({ sentence, source }) => `${sentence} [${source.id + 1}]`)
    .join(' ');
}

async function askLlm(question: string, sources: Source[]): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const context = sources
    .map((source) => `[${source.id + 1}] (${source.section}) ${source.text}`)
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
              'Answer the question using ONLY the provided context. Cite sources with [n]. If the answer is not in the context, reply exactly: I don\'t know.',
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
  const sources = retrieve(question, 2);
  const llmAnswer = await askLlm(question, sources);

  if (llmAnswer) {
    return { answer: llmAnswer, sources, mode: 'llm' };
  }

  return { answer: extractAnswer(question, sources), sources, mode: 'retrieval' };
}
