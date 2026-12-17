'use client';

import { useEffect, useRef, useState } from 'react';

interface Source {
  id: number;
  section: string;
  text: string;
  score: number;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  mode?: 'llm' | 'retrieval';
  error?: boolean;
}

export function Suggestion({ question }: { question: string }) {
  const ask = (value: string) => {
    window.dispatchEvent(new CustomEvent('ask-question', { detail: value }));
  };

  return (
    <button type="button" className="suggestion" onClick={() => ask(question)}>
      {question}
    </button>
  );
}

function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [openSources, setOpenSources] = useState<number | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const ask = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setLoading(true);
    setOpenSources(null);

    try {
      const response = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || 'Could not answer the question.');
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.answer,
          sources: data.sources,
          mode: data.mode,
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: error instanceof Error ? error.message : 'Could not answer the question.',
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handler = (event: Event) => {
      const question = (event as CustomEvent<string>).detail;
      if (question) ask(question);
    };
    window.addEventListener('ask-question', handler);
    return () => window.removeEventListener('ask-question', handler);
  });

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    ask(input);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      ask(input);
    }
  };

  return (
    <>
      <header className="topbar">
        <div className="topbar__title">Ask the company handbook</div>
        <div className="topbar__meta">
          <span className="dot" aria-hidden="true" />
          Retrieval-augmented answers with sources
        </div>
      </header>

      <div className="chat" ref={chatRef} aria-live="polite">
        {messages.length === 0 && (
          <div className="empty">
            <div className="empty__kicker">Enterprise knowledge assistant</div>
            <h2>Answers from your documents, with the sources behind them.</h2>
            <p>
              Ask about work arrangements, leave, technology standards, security, or support.
              Every answer points back to the passage it came from.
            </p>
          </div>
        )}

        {messages.map((message, index) => (
          <div
            key={index}
            className={`message message--${message.role}`}
          >
            <span className="message__label">
              {message.role === 'user' ? 'You' : 'Assistant'}
            </span>
            <div className="message__bubble">
              {message.error ? (
                <span className="error">{message.content}</span>
              ) : (
                message.content
              )}
            </div>

            {message.sources && message.sources.length > 0 && (
              <>
                <div className="sources">
                  {message.sources.map((source) => (
                    <button
                      type="button"
                      key={source.id}
                      className="source-chip"
                      onClick={() =>
                        setOpenSources(openSources === index ? null : index)
                      }
                      aria-expanded={openSources === index}
                    >
                      [{source.id + 1}] {source.section}
                    </button>
                  ))}
                  {message.mode === 'retrieval' && (
                    <span className="source-chip" style={{ cursor: 'default' }}>
                      Local retrieval
                    </span>
                  )}
                </div>

                {openSources === index && (
                  <div className="source-list">
                    {message.sources.map((source) => (
                      <div className="source-card" key={source.id}>
                        <div className="source-card__head">
                          <span className="source-card__section">
                            [{source.id + 1}] {source.section}
                          </span>
                          <span className="source-card__score">
                            relevance {source.score.toFixed(2)}
                          </span>
                        </div>
                        <div className="source-card__text">{source.text}</div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        ))}

        {loading && (
          <div className="message message--assistant">
            <span className="message__label">Assistant</span>
            <div className="message__bubble">
              <span className="typing" aria-label="Thinking">
                <span />
                <span />
                <span />
              </span>
            </div>
          </div>
        )}
      </div>

      <form className="composer" onSubmit={handleSubmit}>
        <div className="composer__inner">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about the handbook..."
            aria-label="Ask a question"
          />
          <button
            type="submit"
            className="send"
            disabled={loading || !input.trim()}
            aria-label="Send question"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 19V5" />
              <path d="M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
        <p className="composer__hint">
          Answers come only from the handbook. Press Enter to send, Shift + Enter for a new line.
        </p>
      </form>
    </>
  );
}

export default Chat;
