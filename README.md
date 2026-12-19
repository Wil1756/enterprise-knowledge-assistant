# Enterprise Knowledge Assistant

An enterprise AI search workspace built with retrieval-augmented generation (RAG). It indexes company documents, answers questions with cited passages, shows confidence, and includes a sources explorer, AI document summaries, and an evaluation dashboard.

## Features

- **Ask the knowledge base** — eight suggested questions across HR, engineering, security, finance, product, support, and Uganda operations.
- **Cited answers** — every answer links to the exact passage it came from. Open the source chips to read the passage, its document, section, relevance score, and BM25 score.
- **Confidence and honesty** — each answer shows a confidence level and score, offers follow-up questions, and says "I couldn't find that" when the documents do not cover the topic.
- **Do this next** — each grounded answer turns the matching policy sentences into up to three short action steps, and names the team that owns the document plus its last update date.
- **Multi-document knowledge base** — 9 documents with 90+ passages in `Data/documents/`, covering the company handbook, HR benefits, engineering standards, security policy, IT support, finance and procurement, product playbook, customer support, and Uganda operations.
- **Retrieval engine** — BM25 ranking with synonym expansion, document and section title boosts, and sentence-safe chunking.
- **Sources explorer** — browse documents by category, search every passage, inspect sections, and generate an extractive AI summary of any document.
- **Insights and evaluation** — 15 test questions measure whether the right document is retrieved and cited. The dashboard also shows usage, coverage, answer speed, recent questions, most-asked questions, feedback totals, and a **knowledge gaps** list of questions the documents could not answer well.
- **Answer tools** — copy an answer, mark it helpful or not helpful, and follow up with one click.
- **Optional LLM** — set `OPENAI_API_KEY` to let a model write the answer from the same retrieved passages. Citations stay the same.
- **Responsive** — desktop sidebar becomes a slide-out menu on phones and tablets.

## Tech stack

- Next.js 15 (App Router) + React 19 + TypeScript
- Local BM25 retrieval and evaluation in `lib/rag.ts`
- API routes: `/api/ask`, `/api/documents`, `/api/search`, `/api/summarize`, `/api/insights`, `/api/feedback`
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

1. `loadDocuments()` parses each document into sections and sentence-safe chunks.
2. `retrieve()` ranks chunks with BM25, synonym expansion, and title boosts.
3. `answerQuestion()` extracts the best sentences with `[n]` citations, or lets an LLM write from the same passages. It also builds the `nextSteps` action brief and adds the document owner and update date.
4. `evaluate()` runs the golden question set and reports retrieval accuracy.
5. `getInsights()` reports usage, coverage, latency, feedback, and knowledge gaps.

## API

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/ask` | Ask a question, get an answer, sources, confidence, next steps, owner, and follow-ups |
| GET | `/api/documents` | List documents, or pass `?doc=<id>` for sections and passages |
| GET | `/api/search?q=` | Search every passage in the knowledge base |
| POST | `/api/summarize` | Extract an AI summary for one document |
| GET | `/api/insights` | Usage insights and retrieval evaluation |
| POST | `/api/feedback` | Record helpful or not helpful feedback |

## Project structure

```
app/
├── api/                  # ask, documents, search, summarize, insights, feedback
├── globals.css
├── layout.tsx
└── page.tsx
components/
├── Chat.tsx              # Hero prompts, messages, citations, feedback
├── InsightsView.tsx      # Evaluation and usage dashboard
├── SourcesView.tsx       # Document explorer, passage search, AI summary
└── Workspace.tsx         # Sidebar navigation and views
lib/
└── rag.ts                # Parsing, retrieval, answers, evaluation
Data/
├── data.txt              # Original handbook
└── documents/            # 9 company documents
```

## Deploy

Import the repo on Vercel. Keep the default Next.js settings. Add `OPENAI_API_KEY` in project settings only if you want model-written answers.

## License

MIT
