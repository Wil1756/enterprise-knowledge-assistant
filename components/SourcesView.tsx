'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { Chunk, DocumentMeta } from '@/lib/rag';
import type { KnowledgeStats } from './Workspace';

interface SearchHit {
  chunkId: number;
  docId: string;
  docTitle: string;
  docCategory: string;
  section: string;
  text: string;
  score: number;
}

interface DocDetail {
  meta: DocumentMeta;
  chunks: Chunk[];
}

export default function SourcesView({
  documents,
  stats,
  focusDoc,
  onFocusDoc,
}: {
  documents: DocumentMeta[];
  stats: KnowledgeStats;
  focusDoc: string | null;
  onFocusDoc: (docId: string | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [category, setCategory] = useState('All');
  const [selectedId, setSelectedId] = useState<string>(focusDoc || documents[0]?.id || '');
  const [detail, setDetail] = useState<DocDetail | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [summary, setSummary] = useState<string[] | null>(null);
  const [summarizing, setSummarizing] = useState(false);

  useEffect(() => {
    if (focusDoc) {
      setSelectedId(focusDoc);
      setSummary(null);
    }
  }, [focusDoc]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setLoadingDoc(true);
    setSummary(null);
    fetch(`/api/documents?doc=${encodeURIComponent(selectedId)}`)
      .then((response) => response.json())
      .then((data) => {
        if (cancelled) return;
        if (data?.doc) setDetail(data.doc);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingDoc(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(trimmed)}`)
        .then((response) => response.json())
        .then((data) => setHits(Array.isArray(data?.hits) ? data.hits : []))
        .catch(() => setHits([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(documents.map((doc) => doc.category))).sort()],
    [documents]
  );

  const visibleDocs = documents.filter(
    (doc) => category === 'All' || doc.category === category
  );

  const selectDoc = (docId: string) => {
    setSelectedId(docId);
    onFocusDoc(docId);
  };

  const summarize = async () => {
    if (!selectedId || summarizing) return;
    setSummarizing(true);
    try {
      const response = await fetch('/api/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ docId: selectedId }),
      });
      const data = await response.json();
      setSummary(Array.isArray(data?.bullets) ? data.bullets : []);
    } catch {
      setSummary([]);
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar__title">
          <span className="topbar__crumb">Workspace</span>
          <span className="topbar__sep" aria-hidden="true">/</span>
          <span>Sources</span>
        </div>
        <div className="topbar__meta">
          <span className="dot" aria-hidden="true" />
          {stats.documents} documents · {stats.chunks} passages · {stats.words.toLocaleString()} words
        </div>
      </header>

      <div className="page__body">
        <div className="page__head" data-reveal>
          <div>
            <h1>Knowledge sources</h1>
            <p>
              Every document the assistant can read. Search passages, inspect a source, or
              summarize a document with AI.
            </p>
          </div>
          <div className="page__search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search every passage..."
              aria-label="Search every passage"
            />
            {searching && <span className="page__search-status">Searching...</span>}
          </div>
        </div>

        {query.trim() ? (
          <section className="search-results">
            <div className="search-results__head">
              <h2>Passage search</h2>
              <span>{hits.length} matches for &ldquo;{query.trim()}&rdquo;</span>
            </div>
            {hits.length === 0 && !searching ? (
              <div className="empty-card">
                <p>No passage matches that search. Try a different word.</p>
              </div>
            ) : (
              <div className="search-results__list">
                {hits.map((hit, index) => (
                  <button
                    type="button"
                    key={hit.chunkId}
                    className="hit-card"
                    data-reveal
                    style={{ '--reveal-delay': `${Math.min(index, 8) * 40}ms` } as CSSProperties}
                    onClick={() => {
                      setQuery('');
                      selectDoc(hit.docId);
                    }}
                  >
                    <div className="hit-card__head">
                      <span className="hit-card__doc">{hit.docTitle}</span>
                      <span className="hit-card__section">{hit.section}</span>
                      <span className="hit-card__score">score {hit.score.toFixed(2)}</span>
                    </div>
                    <p>{hit.text}</p>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            <div className="chip-row" data-reveal="fade">
              {categories.map((item) => (
                <button
                  type="button"
                  key={item}
                  className={`filter-chip ${category === item ? 'filter-chip--active' : ''}`}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="sources-layout">
              <div className="doc-grid">
                {visibleDocs.map((doc, index) => (
                  <button
                    type="button"
                    key={doc.id}
                    className={`doc-card ${selectedId === doc.id ? 'doc-card--active' : ''}`}
                    onClick={() => selectDoc(doc.id)}
                    data-reveal
                    style={{ '--reveal-delay': `${Math.min(index, 8) * 45}ms` } as CSSProperties}
                  >
                    <div className="doc-card__top">
                      <span className="doc-card__icon" aria-hidden="true">{doc.title.charAt(0)}</span>
                      <span className="doc-card__category">{doc.category}</span>
                    </div>
                    <div className="doc-card__title">{doc.title}</div>
                    <div className="doc-card__meta">
                      {doc.sections.length} sections · {doc.chunkCount} passages
                    </div>
                    <div className="doc-card__owner">
                      {doc.owner}
                      {doc.updated ? ` · updated ${doc.updated}` : ''}
                    </div>
                  </button>
                ))}
              </div>

              <aside className="doc-detail" data-reveal="fade">
                {loadingDoc && !detail ? (
                  <div className="empty-card"><p>Loading document...</p></div>
                ) : detail ? (
                  <>
                    <div className="doc-detail__head">
                      <div>
                        <span className="doc-detail__category">{detail.meta.category}</span>
                        <h2>{detail.meta.title}</h2>
                        <p>
                          {detail.meta.owner} · {detail.meta.sections.length} sections ·{' '}
                          {detail.meta.chunkCount} passages
                          {detail.meta.updated ? ` · updated ${detail.meta.updated}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={summarize}
                        disabled={summarizing}
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
                          <circle cx="12" cy="12" r="3.5" />
                        </svg>
                        {summarizing ? 'Summarizing...' : 'Summarize with AI'}
                      </button>
                    </div>

                    {summary && (
                      <div className="summary-card" data-reveal>
                        <div className="summary-card__title">AI summary</div>
                        {summary.length > 0 ? (
                          <ul>
                            {summary.map((line) => (
                              <li key={line}>{line}</li>
                            ))}
                          </ul>
                        ) : (
                          <p>Could not summarize this document.</p>
                        )}
                      </div>
                    )}

                    <div className="doc-detail__sections">
                      {detail.chunks.map((chunk) => (
                        <div className="passage" key={chunk.id}>
                          <div className="passage__head">
                            <span className="passage__section">{chunk.section}</span>
                            <span className="passage__id">passage #{chunk.id + 1}</span>
                          </div>
                          <p>{chunk.text}</p>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="empty-card"><p>Select a document to inspect its passages.</p></div>
                )}
              </aside>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
