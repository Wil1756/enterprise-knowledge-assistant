import Chat, { Suggestion } from '@/components/Chat';
import { loadChunks } from '@/lib/rag';

export default function Home() {
  const chunks = loadChunks();

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand__mark" aria-hidden="true">K</div>
          <div>
            <div className="brand__name">Knowledge Assistant</div>
            <div className="brand__tag">Enterprise document search</div>
          </div>
        </div>

        <div>
          <div className="sidebar__section-title">Try a question</div>
          <div className="suggestions">
            <Suggestion question="What is the hybrid work schedule?" />
            <Suggestion question="How many days of annual leave do I get?" />
            <Suggestion question="What technology do backend services use?" />
            <Suggestion question="What is the transport plan?" />
          </div>
        </div>

        <div>
          <div className="sidebar__section-title">How it works</div>
          <ol className="pipeline">
            <li>
              <span className="pipeline__step">1</span>
              <span>Split the handbook into {chunks.length} overlapping chunks.</span>
            </li>
            <li>
              <span className="pipeline__step">2</span>
              <span>Rank chunks against the question with TF-IDF similarity.</span>
            </li>
            <li>
              <span className="pipeline__step">3</span>
              <span>Answer from the top passages and cite each source.</span>
            </li>
          </ol>
        </div>

        <div className="sidebar__foot">
          Grounded in <strong>Data/data.txt</strong> (Company Handbook). If the answer is not in
          the document, the assistant says so.
        </div>
      </aside>

      <main className="main">
        <Chat />
      </main>
    </div>
  );
}
