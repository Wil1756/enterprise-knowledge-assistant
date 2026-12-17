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

const PROMPTS = [
  {
    question: 'What is the hybrid work schedule?',
    label: 'Work arrangement',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path d="M8 2v4M16 2v4M3 10h18" />
      </svg>
    ),
  },
  {
    question: 'How many days of annual leave do I get?',
    label: 'Leave policy',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
        <circle cx="12" cy="12" r="3.5" />
      </svg>
    ),
  },
  {
    question: 'What technology do backend services use?',
    label: 'Technology standards',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m8 9-4 3 4 3M16 9l4 3-4 3M13.5 6l-3 12" />
      </svg>
    ),
  },
  {
    question: 'What is the transport plan?',
    label: 'Out of scope test',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01" />
      </svg>
    ),
  },
];

export function Suggestion({ question }: { question: string }) {
  const ask = (value: string) => {
    window.dispatchEvent(new CustomEvent('ask-question', { detail: value }));
  };

  return (
    <button type="button" className="suggestion" onClick={() => ask(question)}>
      <span>{question}</span>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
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
        <div className="topbar__title">
          <span className="topbar__crumb">Workspace</span>
          <span className="topbar__sep" aria-hidden="true">/</span>
          <span>Ask the company handbook</span>
        </div>
        <div className="topbar__meta">
          <span className="dot" aria-hidden="true" />
          Indexed · cited answers · private
        </div>
      </header>

      <div className="chat" ref={chatRef} aria-live="polite">
        {messages.length === 0 && (
          <div className="hero">
            <div className="hero__badge">
              <span className="hero__badge-dot" aria-hidden="true" />
              Enterprise knowledge assistant
            </div>
            <h1>Ask anything about your company.</h1>
            <p className="hero__lead">
              Get answers from the handbook in seconds. Every answer shows the exact passage it
              came from, so you can check it before you act.
            </p>

            <div className="hero__cards">
              {PROMPTS.map((prompt) => (
                <button
                  type="button"
                  key={prompt.question}
                  className="prompt-card"
                  onClick={() => ask(prompt.question)}
                >
                  <span className="prompt-card__icon">{prompt.icon}</span>
                  <span className="prompt-card__label">{prompt.label}</span>
                  <span className="prompt-card__question">{prompt.question}</span>
                  <span className="prompt-card__arrow" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </span>
                </button>
              ))}
            </div>

            <div className="hero__trust">
              <span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                Grounded in your documents
              </span>
              <span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
                  <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
                </svg>
                Every answer cites its source
              </span>
              <span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="4" y="10" width="16" height="11" rx="2.5" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
                Says &ldquo;I don&rsquo;t know&rdquo; when unsure
              </span>
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <div key={index} className={`message message--${message.role}`}>
            {message.role === 'assistant' && (
              <div className="message__avatar" aria-hidden="true">K</div>
            )}
            <div className="message__body">
              <span className="message__label">
                {message.role === 'user' ? 'You' : 'Assistant'}
                {message.role === 'assistant' && message.mode && (
                  <span className="message__mode">
                    {message.mode === 'llm' ? 'AI answer' : 'Local retrieval'}
                  </span>
                )}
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
                    <span className="sources__label">Sources</span>
                    {message.sources.map((source) => (
                      <button
                        type="button"
                        key={source.id}
                        className="source-chip"
                        onClick={() => setOpenSources(openSources === index ? null : index)}
                        aria-expanded={openSources === index}
                      >
                        <span className="source-chip__num">{source.id + 1}</span>
                        {source.section}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="sources__toggle"
                      onClick={() => setOpenSources(openSources === index ? null : index)}
                      aria-expanded={openSources === index}
                    >
                      {openSources === index ? 'Hide passages' : 'View passages'}
                    </button>
                  </div>

                  {openSources === index && (
                    <div className="source-list">
                      {message.sources.map((source) => (
                        <div className="source-card" key={source.id}>
                          <div className="source-card__head">
                            <span className="source-card__section">
                              <span className="source-chip__num">{source.id + 1}</span>
                              {source.section}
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
          </div>
        ))}

        {loading && (
          <div className="message message--assistant">
            <div className="message__avatar" aria-hidden="true">K</div>
            <div className="message__body">
              <span className="message__label">Assistant</span>
              <div className="message__bubble">
                <span className="typing" aria-label="Thinking">
                  <span />
                  <span />
                  <span />
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <form className="composer" onSubmit={handleSubmit}>
        <div className="composer__inner">
          <svg className="composer__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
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
