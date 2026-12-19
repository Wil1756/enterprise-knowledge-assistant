'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';

interface EvalRow {
  question: string;
  expectedDoc: string;
  retrievedDoc: string | null;
  citation: number | null;
  passed: boolean;
}

interface InsightsData {
  insights: {
    totalQuestions: number;
    answered: number;
    coverage: number;
    avgLatencyMs: number;
    recent: { question: string; answered: boolean; confidence: string; latencyMs: number; topDoc: string | null }[];
    topQuestions: { question: string; count: number }[];
    topDocs: { title: string; count: number }[];
    gaps: { question: string; count: number; at: number }[];
    feedback: { helpful: number; notHelpful: number };
  };
  evaluation: {
    total: number;
    passed: number;
    accuracy: number;
    rows: EvalRow[];
  };
  stats: {
    documents: number;
    chunks: number;
    words: number;
  };
}

const PIPELINE = [
  { step: '01', title: 'Query rewrite', text: 'Normalize the question, remove stop words, and expand synonyms such as PTO to leave.' },
  { step: '02', title: 'Hybrid retrieval', text: 'BM25 scores every passage. Document and section titles get a boost so policy pages rank first.' },
  { step: '03', title: 'Rerank and filter', text: 'Drop weak matches. Keep the top 3 passages with a relevance score for each.' },
  { step: '04', title: 'Answer synthesis', text: 'Extract the best sentences with citations, or let an LLM write the answer from the same passages.' },
  { step: '05', title: 'Trust checks', text: 'Attach confidence, citations, follow-up questions, and say I do not know when evidence is missing.' },
];

export default function InsightsView() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/insights');
      if (!response.ok) throw new Error('Could not load insights.');
      setData(await response.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load insights.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar__title">
          <span className="topbar__crumb">Workspace</span>
          <span className="topbar__sep" aria-hidden="true">/</span>
          <span>Insights</span>
        </div>
        <div className="topbar__meta">
          <span className="dot" aria-hidden="true" />
          Retrieval quality · usage · evaluation
        </div>
        <button type="button" className="topbar__action" onClick={load}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6" />
          </svg>
          Refresh
        </button>
      </header>

      <div className="page__body">
        <div className="page__head">
          <div>
            <h1>Insights and evaluation</h1>
            <p>
              See how the assistant performs, which questions people ask, and where retrieval
              needs more documents.
            </p>
          </div>
        </div>

        {loading && !data ? (
          <div className="empty-card"><p>Loading insights...</p></div>
        ) : error ? (
          <div className="empty-card"><p>{error}</p></div>
        ) : data ? (
          <>
            <div className="stat-grid">
              <div className="stat-card" data-reveal style={{ '--reveal-delay': '0ms' } as CSSProperties}>
                <span className="stat-card__label">Documents indexed</span>
                <span className="stat-card__value">{data.stats.documents}</span>
                <span className="stat-card__hint">{data.stats.chunks} passages · {data.stats.words.toLocaleString()} words</span>
              </div>
              <div className="stat-card" data-reveal style={{ '--reveal-delay': '60ms' } as CSSProperties}>
                <span className="stat-card__label">Evaluation accuracy</span>
                <span className="stat-card__value">{data.evaluation.accuracy}%</span>
                <span className="stat-card__hint">{data.evaluation.passed} of {data.evaluation.total} test questions pass</span>
              </div>
              <div className="stat-card" data-reveal style={{ '--reveal-delay': '120ms' } as CSSProperties}>
                <span className="stat-card__label">Questions this session</span>
                <span className="stat-card__value">{data.insights.totalQuestions}</span>
                <span className="stat-card__hint">{data.insights.coverage}% answered from documents</span>
              </div>
              <div className="stat-card" data-reveal style={{ '--reveal-delay': '180ms' } as CSSProperties}>
                <span className="stat-card__label">Average answer time</span>
                <span className="stat-card__value">{data.insights.avgLatencyMs} ms</span>
                <span className="stat-card__hint">
                  {data.insights.feedback.helpful} helpful · {data.insights.feedback.notHelpful} not helpful
                </span>
              </div>
            </div>

            <section className="panel" data-reveal>
              <div className="panel__head">
                <div>
                  <h2>Retrieval evaluation</h2>
                  <p>A fixed set of questions checks that the right document is retrieved and cited.</p>
                </div>
                <span className="panel__badge">{data.evaluation.passed}/{data.evaluation.total} pass</span>
              </div>
              <div className="eval-table">
                {data.evaluation.rows.map((row) => (
                  <div className="eval-row" key={row.question}>
                    <span className={`eval-row__status ${row.passed ? 'eval-row__status--pass' : 'eval-row__status--fail'}`}>
                      {row.passed ? 'Pass' : 'Fail'}
                    </span>
                    <span className="eval-row__question">{row.question}</span>
                    <span className="eval-row__doc">
                      {row.retrievedDoc || 'no match'}
                      {row.citation ? ` [${row.citation}]` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <div className="two-col">
              <section className="panel" data-reveal>
                <div className="panel__head">
                  <div>
                    <h2>Recent questions</h2>
                    <p>Live activity from this server session.</p>
                  </div>
                </div>
                {data.insights.recent.length === 0 ? (
                  <p className="panel__empty">No questions yet. Ask something in the Ask tab.</p>
                ) : (
                  <div className="activity-list">
                    {data.insights.recent.map((item, index) => (
                      <div className="activity-row" key={`${item.question}-${index}`}>
                        <span className={`activity-row__dot ${item.answered ? 'activity-row__dot--ok' : 'activity-row__dot--miss'}`} aria-hidden="true" />
                        <div>
                          <div className="activity-row__question">{item.question}</div>
                          <div className="activity-row__meta">
                            {item.answered ? `${item.confidence} confidence` : 'not answered'} · {item.latencyMs} ms
                            {item.topDoc ? ` · ${item.topDoc}` : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="panel" data-reveal style={{ '--reveal-delay': '80ms' } as CSSProperties}>
                <div className="panel__head">
                  <div>
                    <h2>Most asked</h2>
                    <p>Repeated questions point to gaps in onboarding docs.</p>
                  </div>
                </div>
                {data.insights.topQuestions.length === 0 ? (
                  <p className="panel__empty">No repeated questions yet.</p>
                ) : (
                  <div className="bar-list">
                    {data.insights.topQuestions.map((item) => (
                      <div className="bar-row" key={item.question}>
                        <span className="bar-row__label">{item.question}</span>
                        <span className="bar-row__count">{item.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <section className="panel" data-reveal>
              <div className="panel__head">
                <div>
                  <h2>Knowledge gaps</h2>
                  <p>Questions the documents could not answer well. Each one is a page your team should write next.</p>
                </div>
                <span className="panel__badge">{data.insights.gaps.length} open</span>
              </div>
              {data.insights.gaps.length === 0 ? (
                <p className="panel__empty">No unanswered or low-confidence questions in this session yet.</p>
              ) : (
                <div className="activity-list">
                  {data.insights.gaps.map((item) => (
                    <div className="activity-row" key={item.question}>
                      <span className="activity-row__dot activity-row__dot--miss" aria-hidden="true" />
                      <div>
                        <div className="activity-row__question">{item.question}</div>
                        <div className="activity-row__meta">
                          Asked {item.count} time{item.count === 1 ? '' : 's'} · no strong source in the knowledge base
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="panel" data-reveal>
              <div className="panel__head">
                <div>
                  <h2>How the AI pipeline works</h2>
                  <p>Five steps turn a question into a cited, grounded answer.</p>
                </div>
              </div>
              <div className="pipeline">
                {PIPELINE.map((item) => (
                  <div className="pipeline__step" key={item.step}>
                    <span className="pipeline__num">{item.step}</span>
                    <div className="pipeline__title">{item.title}</div>
                    <p>{item.text}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}
