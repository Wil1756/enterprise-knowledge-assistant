# Enterprise Knowledge Assistant

An enterprise AI search workspace built with retrieval augmented generation (RAG). It indexes company documents, answers questions with cited passages, shows confidence, and includes a sources explorer, AI document summaries, and an evaluation dashboard.

## Run locally

```bash
npm install
npm run dev
```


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

## License

MIT
