import Chat, { Suggestion } from '@/components/Chat';
import { loadChunks } from '@/lib/rag';

export default function Home() {
  const chunks = loadChunks();

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand__mark" aria-hidden="true">K</div>
          <div>
            <div className="brand__name">Knowledge Assistant</div>
            <div className="brand__tag">Enterprise AI search</div>
          </div>
        </div>

        <nav className="nav" aria-label="Workspace">
          <span className="nav__item nav__item--active">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            Ask
          </span>
          <span className="nav__item">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 19.5V5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2.5Z" />
              <path d="M8 7h7M8 11h7" />
            </svg>
            Sources
          </span>
          <span className="nav__item">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12h4l3 8 4-16 3 8h4" />
            </svg>
            Activity
          </span>
        </nav>

        <div className="sidebar__block">
          <div className="sidebar__label">Knowledge sources</div>
          <div className="source-item">
            <span className="source-item__icon" aria-hidden="true">H</span>
            <div className="source-item__text">
              <div className="source-item__name">Company Handbook</div>
              <div className="source-item__meta">
                Data/data.txt · {chunks.length} passages
              </div>
            </div>
            <span className="source-item__status" title="Indexed" aria-label="Indexed" />
          </div>
        </div>

        <div className="sidebar__block">
          <div className="sidebar__label">Try a question</div>
          <div className="suggestions">
            <Suggestion question="What is the hybrid work schedule?" />
            <Suggestion question="How many days of annual leave do I get?" />
            <Suggestion question="What technology do backend services use?" />
            <Suggestion question="What is the transport plan?" />
          </div>
        </div>

        <div className="sidebar__foot">
          <span className="sidebar__foot-dot" aria-hidden="true" />
          Answers are grounded in the handbook. Every answer cites the passage it came from.
        </div>
      </aside>

      <main className="main">
        <Chat />
      </main>
    </div>
  );
}
