'use client';

import { useEffect, useState } from 'react';
import Chat, { Suggestion } from './Chat';
import SourcesView from './SourcesView';
import InsightsView from './InsightsView';
import Motion from './Motion';
import type { DocumentMeta } from '@/lib/rag';

export interface KnowledgeStats {
  documents: number;
  chunks: number;
  categories: string[];
  words: number;
  updated: string;
}

type View = 'ask' | 'sources' | 'insights';

const NAV: { id: View; label: string; icon: React.ReactNode }[] = [
  {
    id: 'ask',
    label: 'Ask',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
    ),
  },
  {
    id: 'sources',
    label: 'Sources',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19.5V5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2.5Z" />
        <path d="M8 7h7M8 11h7" />
      </svg>
    ),
  },
  {
    id: 'insights',
    label: 'Insights',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 12h4l3 8 4-16 3 8h4" />
      </svg>
    ),
  },
];

const SUGGESTIONS = [
  'What is the hybrid work schedule?',
  'How many days of annual leave do I get?',
  'Can I paste customer data into external AI tools?',
  'What is the code review process?',
  'What is the domestic travel per diem?',
  'How do I report a security incident?',
];

const VIEW_TITLE: Record<View, string> = {
  ask: 'Ask the knowledge base',
  sources: 'Knowledge sources',
  insights: 'Insights and evaluation',
};

export default function Workspace({
  initialDocuments,
  initialStats,
}: {
  initialDocuments: DocumentMeta[];
  initialStats: KnowledgeStats;
}) {
  const [view, setView] = useState<View>('ask');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [focusDoc, setFocusDoc] = useState<string | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const next = (event as CustomEvent<View>).detail;
      if (next === 'ask' || next === 'sources' || next === 'insights') setView(next);
    };
    window.addEventListener('switch-view', handler);
    return () => window.removeEventListener('switch-view', handler);
  }, []);

  const openDoc = (docId: string) => {
    setFocusDoc(docId);
    setView('sources');
    setSidebarOpen(false);
  };

  const selectView = (next: View) => {
    setView(next);
    setSidebarOpen(false);
  };

  return (
    <div className="app">
      <Motion />
      <div className="mobile-bar">
        <button
          type="button"
          className="mobile-bar__menu"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open menu"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <div className="mobile-bar__brand">
          <span className="brand__mark" aria-hidden="true">K</span>
          <span>{VIEW_TITLE[view]}</span>
        </div>
      </div>

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'sidebar--open' : ''}`}>
        <div className="brand">
          <div className="brand__mark" aria-hidden="true">K</div>
          <div>
            <div className="brand__name">Knowledge Assistant</div>
            <div className="brand__tag">Enterprise AI search</div>
          </div>
          <button
            type="button"
            className="sidebar__close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <nav className="nav" aria-label="Workspace">
          {NAV.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`nav__item ${view === item.id ? 'nav__item--active' : ''}`}
              onClick={() => selectView(item.id)}
              aria-current={view === item.id ? 'page' : undefined}
            >
              {item.icon}
              {item.label}
              {item.id === 'sources' && (
                <span className="nav__count">{initialStats.documents}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar__block">
          <div className="sidebar__label">
            Knowledge sources
            <span className="sidebar__label-meta">{initialStats.chunks} passages</span>
          </div>
          <div className="sidebar__docs">
            {initialDocuments.map((doc) => (
              <button
                type="button"
                key={doc.id}
                className={`source-item source-item--button ${focusDoc === doc.id && view === 'sources' ? 'source-item--active' : ''}`}
                onClick={() => openDoc(doc.id)}
                title={`${doc.title} · ${doc.chunkCount} passages`}
              >
                <span className="source-item__icon" aria-hidden="true">
                  {doc.title.charAt(0)}
                </span>
                <div className="source-item__text">
                  <div className="source-item__name">{doc.title}</div>
                  <div className="source-item__meta">
                    {doc.category} · {doc.chunkCount} passages
                  </div>
                </div>
                <span className="source-item__status" title="Indexed" aria-label="Indexed" />
              </button>
            ))}
          </div>
        </div>

        <div className="sidebar__block">
          <div className="sidebar__label">Try a question</div>
          <div className="suggestions">
            {SUGGESTIONS.map((question) => (
              <Suggestion key={question} question={question} />
            ))}
          </div>
        </div>

        <div className="sidebar__foot">
          <span className="sidebar__foot-dot" aria-hidden="true" />
          Answers are grounded in {initialStats.documents} documents. Every answer cites the passage it came from.
        </div>
      </aside>

      <main className="main">
        <div className="view-panel" hidden={view !== 'ask'}>
          <Chat />
        </div>
        {view === 'sources' && (
          <SourcesView
            documents={initialDocuments}
            stats={initialStats}
            focusDoc={focusDoc}
            onFocusDoc={setFocusDoc}
          />
        )}
        {view === 'insights' && <InsightsView />}
      </main>
    </div>
  );
}
