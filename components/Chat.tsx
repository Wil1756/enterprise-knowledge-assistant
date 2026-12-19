'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';

export interface Source {
  id: number;
  citation: number;
  docId: string;
  docTitle: string;
  docCategory: string;
  section: string;
  text: string;
  score: number;
  relevance: number;
}

interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  mode?: 'llm' | 'retrieval';
  confidence?: 'high' | 'medium' | 'low';
  confidenceScore?: number;
  followUps?: string[];
  latencyMs?: number;
  grounded?: boolean;
  nextSteps?: string[];
  owner?: string;
  updated?: string;
  error?: boolean;
  feedback?: 'up' | 'down' | null;
}

const PROMPTS = [
  {
    question: 'What is the hybrid work schedule?',
    label: 'Work arrangement',
    tag: 'Handbook',
  },
  {
    question: 'How many days of annual leave do I get?',
    label: 'Leave policy',
    tag: 'Handbook',
  },
  {
    question: 'Can I paste customer data into external AI tools?',
    label: 'AI & data safety',
    tag: 'Security',
  },
  {
    question: 'What is the code review process?',
    label: 'Engineering standards',
    tag: 'Engineering',
  },
  {
    question: 'What is the domestic travel per diem?',
    label: 'Travel expenses',
    tag: 'Finance',
  },
  {
    question: 'How long is maternity leave?',
    label: 'Parental leave',
    tag: 'HR',
  },
  {
    question: 'What is the support response time?',
    label: 'Customer support',
    tag: 'Support',
  },
  {
    question: 'How do I report a security incident?',
    label: 'Incident reporting',
    tag: 'Security',
  },
];

const CONFIDENCE_LABEL: Record<string, string> = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence',
};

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
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const nextId = useRef(1);

  const ask = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    window.dispatchEvent(new CustomEvent('switch-view', { detail: 'ask' }));

    const userId = nextId.current++;
    setMessages((prev) => [...prev, { id: userId, role: 'user', content: trimmed }]);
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
          id: nextId.current++,
          role: 'assistant',
          content: data.answer,
          sources: data.sources,
          mode: data.mode,
          confidence: data.confidence,
          confidenceScore: data.confidenceScore,
          followUps: data.followUps,
          latencyMs: data.latencyMs,
          grounded: data.grounded,
          nextSteps: data.nextSteps,
          owner: data.owner,
          updated: data.updated,
          feedback: null,
        },
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: nextId.current++,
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
    const handler = () => {
      if (loading) return;
      setMessages([]);
      setOpenSources(null);
      setInput('');
    };
    window.addEventListener('new-chat', handler);
    return () => window.removeEventListener('new-chat', handler);
  }, [loading]);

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

  const copyAnswer = async (message: Message) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard can be blocked by the browser. Ignore.
    }
  };

  const sendFeedback = async (message: Message, helpful: boolean) => {
    setMessages((prev) =>
      prev.map((item) =>
        item.id === message.id ? { ...item, feedback: helpful ? 'up' : 'down' } : item
      )
    );
    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ helpful }),
      });
    } catch {
      // Feedback is best effort.
    }
  };

  return (
    <>
      <header className="topbar">
        <div className="topbar__title">
          <span className="topbar__crumb">Workspace</span>
          <span className="topbar__sep" aria-hidden="true">/</span>
          <span>Ask the knowledge base</span>
        </div>
        <div className="topbar__meta">
          <span className="dot" aria-hidden="true" />
          Indexed · cited answers · private
        </div>
        {messages.length > 0 && (
          <button type="button" className="topbar__action" onClick={() => window.dispatchEvent(new CustomEvent('new-chat'))}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            New chat
          </button>
        )}
      </header>

      <div className="chat" ref={chatRef} aria-live="polite">
        {messages.length === 0 && (
          <div className="hero">
            <div className="hero__badge" data-reveal="fade">
              <span className="hero__badge-dot" aria-hidden="true" />
              Enterprise knowledge assistant
            </div>
            <h1 data-reveal>Ask anything about your company.</h1>
            <p className="hero__lead" data-reveal>
              Nine company documents, one search box. Get answers in seconds and check every
              passage behind them before you act.
            </p>

            <div className="hero__cards">
              {PROMPTS.map((prompt, index) => (
                <button
                  type="button"
                  key={prompt.question}
                  className="prompt-card"
                  onClick={() => ask(prompt.question)}
                  data-reveal
                  style={{ '--reveal-delay': `${index * 55}ms` } as CSSProperties}
                >
                  <span className="prompt-card__label">
                    {prompt.label}
                    <span className="prompt-card__tag">{prompt.tag}</span>
                  </span>
                  <span className="prompt-card__question">{prompt.question}</span>
                  <span className="prompt-card__arrow" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </span>
                </button>
              ))}
            </div>

            <div className="hero__pipeline" data-reveal>
              <span className="hero__pipeline-title">How answers are built</span>
              <div className="hero__steps">
                <span>1. Rewrite query</span>
                <span>2. BM25 + synonym search</span>
                <span>3. Rank top passages</span>
                <span>4. Extract or LLM answer</span>
                <span>5. Cite and score</span>
              </div>
            </div>

            <div className="hero__trust" data-reveal>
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
          <div key={message.id} className={`message message--${message.role}`}>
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
                {message.role === 'assistant' && message.confidence && (
                  <span className={`message__confidence message__confidence--${message.confidence}`}>
                    <span className="message__confidence-dot" aria-hidden="true" />
                    {CONFIDENCE_LABEL[message.confidence]}
                    {typeof message.confidenceScore === 'number'
                      ? ` · ${Math.round(message.confidenceScore * 100)}%`
                      : ''}
                  </span>
                )}
              </span>
              <div className={`message__bubble ${message.grounded === false ? 'message__bubble--unknown' : ''}`}>
                {message.error ? (
                  <span className="error">{message.content}</span>
                ) : (
                  message.content
                )}
              </div>

              {message.role === 'assistant' && !message.error && (
                <div className="message__tools">
                  <button type="button" className="tool-button" onClick={() => copyAnswer(message)}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="9" y="9" width="12" height="12" rx="2" />
                      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
                    </svg>
                    {copiedId === message.id ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    className={`tool-button ${message.feedback === 'up' ? 'tool-button--active' : ''}`}
                    onClick={() => sendFeedback(message, true)}
                    aria-label="Helpful answer"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3Zm0 0 4-7a1.5 1.5 0 0 1 2.8.8L13 9h5.2a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 16.8 20H7" />
                    </svg>
                    Helpful
                  </button>
                  <button
                    type="button"
                    className={`tool-button ${message.feedback === 'down' ? 'tool-button--active' : ''}`}
                    onClick={() => sendFeedback(message, false)}
                    aria-label="Not helpful answer"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17 14V3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-3Zm0 0-4 7a1.5 1.5 0 0 1-2.8-.8L11 15H5.8a2 2 0 0 1-2-2.4l1.4-7A2 2 0 0 1 7.2 4H17" />
                    </svg>
                    Not helpful
                  </button>
                  {typeof message.latencyMs === 'number' && (
                    <span className="message__latency">{message.latencyMs} ms</span>
                  )}
                </div>
              )}

              {message.role === 'assistant' && !message.error && message.nextSteps && message.nextSteps.length > 0 && (
                <div className="action-brief">
                  <div className="action-brief__head">
                    <span className="action-brief__title">Do this next</span>
                    {message.owner ? (
                      <span className="action-brief__owner">
                        {message.owner}
                        {message.updated ? ` · updated ${message.updated}` : ''}
                      </span>
                    ) : null}
                  </div>
                  <ol className="action-brief__list">
                    {message.nextSteps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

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
                        title={`${source.docTitle} — ${source.section}`}
                      >
                        <span className="source-chip__num">{source.citation}</span>
                        {source.docTitle}
                        <span className="source-chip__section">· {source.section}</span>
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
                              <span className="source-chip__num">{source.citation}</span>
                              {source.docTitle} — {source.section}
                            </span>
                            <span className="source-card__score">
                              relevance {source.relevance.toFixed(2)}
                            </span>
                          </div>
                          <div className="source-card__text">{source.text}</div>
                          <div className="source-card__meta">
                            {source.docCategory} · passage #{source.id + 1} · BM25 score {source.score.toFixed(2)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {message.followUps && message.followUps.length > 0 && (
                <div className="follow-ups">
                  <span className="follow-ups__label">Ask next</span>
                  <div className="follow-ups__row">
                    {message.followUps.map((followUp) => (
                      <button
                        type="button"
                        key={followUp}
                        className="follow-up"
                        onClick={() => ask(followUp)}
                      >
                        {followUp}
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M5 12h14M13 6l6 6-6 6" />
                        </svg>
                      </button>
                    ))}
                  </div>
                </div>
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
            placeholder="Ask a question about any company document..."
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
          Answers come only from indexed company documents. Press Enter to send, Shift + Enter for a new line.
        </p>
      </form>
    </>
  );
}

export default Chat;
