# Enterprise Knowledge Assistant

A retrieval-augmented assistant that answers questions from company documents and shows the exact passage behind each answer. The interface follows the clarity and trust patterns of modern enterprise AI search: a clean workspace, suggested questions, cited answers, and a clear "I don't know" when the document does not cover the topic.

**Live demo:** [https://spry-spruce-b72zvg8.tmp.now](https://spry-spruce-b72zvg8.tmp.now)

## Features

- **Ask anything** — a focused search-style home with suggested questions for work arrangement, leave, technology standards, and out-of-scope checks.
- **Cited answers** — every answer points to the passage it came from. Open the source chips to read the full passage and its relevance score.
- **Grounded only** — answers come only from `Data/data.txt`. If the answer is not in the document, the assistant says so.
- **Local retrieval** — TF-IDF similarity ranks sentence-safe chunks, so the demo works without any API key.
- **Optional LLM** — set `OPENAI_API_KEY` to let a model write the answer from the retrieved passages. Citations stay the same.
- **Responsive** — works on desktop, tablet, and phone.

## Tech stack

- Next.js 15 (App Router) + React 19 + TypeScript
- Local TF-IDF retrieval in `lib/rag.ts`
- Route handler at `app/api/ask/route.ts`
- Optional OpenAI chat completions for answer writing
- Deployed on Vercel

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Build

```bash
npm run build
npm start
```

## Environment variables

```env
OPENAI_API_KEY=your_key_here      # optional
OPENAI_MODEL=gpt-4o-mini          # optional
```

Without `OPENAI_API_KEY`, the app uses extractive answers from the top passages.

## How it works

1. `loadChunks()` splits the handbook into sentence-safe chunks of up to 240 characters.
2. `retrieve()` ranks chunks against the question with TF-IDF cosine similarity.
3. `answerQuestion()` returns the top passages as sources and either an LLM answer or an extractive answer with `[n]` citations.

## Project structure

```
app/
├── api/ask/route.ts   # POST /api/ask
├── globals.css        # Design tokens and layout
├── layout.tsx
└── page.tsx           # Sidebar + workspace
components/
└── Chat.tsx           # Hero prompts, messages, sources, composer
lib/
└── rag.ts             # Chunking, retrieval, answer generation
Data/
└── data.txt           # Company handbook
```

## Deploy

Import the repo on Vercel. Keep the default Next.js settings. Add `OPENAI_API_KEY` in project settings only if you want model-written answers.

## License

MIT
