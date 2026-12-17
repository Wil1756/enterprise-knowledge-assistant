# Enterprise Knowledge Assistant

A retrieval-augmented generation (RAG) assistant for enterprise document search. Ask a question about the company handbook and get an answer with the sources behind it.

**Live demo:** _deployed on Vercel_

## What it does

- Splits the source document into small overlapping chunks.
- Ranks chunks against the question with TF-IDF cosine similarity.
- Builds an answer from the best passages and cites each source.
- Says "I don't know" when the document does not cover the question.
- Uses an LLM for the final answer when `OPENAI_API_KEY` is set. Without a key, it uses a local extractive answer, so the demo works with no API key.

## Tech stack

- Next.js 15 (App Router) + TypeScript
- Server route `POST /api/ask` for retrieval and answer generation
- TF-IDF retrieval in `lib/rag.ts`
- Optional OpenAI-compatible chat completion for answer generation
- Original notebook `simple_rag_system.ipynb` kept for the Python pipeline (LangChain splitter, sentence-transformers, FAISS, Qwen)

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | No | Enables LLM answer generation. Without it, answers are extractive. |
| `OPENAI_MODEL` | No | Model name. Defaults to `gpt-4o-mini`. |

## Project structure

```
app/
├── api/ask/route.ts   # POST endpoint: question -> answer + sources
├── globals.css        # Design tokens and layout
├── layout.tsx
└── page.tsx           # Sidebar + chat shell
components/Chat.tsx    # Chat UI, citations, source cards
lib/rag.ts             # Chunking, TF-IDF retrieval, answer generation
Data/data.txt          # Company handbook knowledge base
simple_rag_system.ipynb
```

## Deploy

Import the repo in Vercel. The default Next.js settings work. Add `OPENAI_API_KEY` in the project settings only if you want LLM answers.

## License

MIT
