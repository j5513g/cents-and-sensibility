import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { BusyError, type AskReply, type Mode } from '../api.ts'
import { articleBySlug } from '../content/articles.ts'
import { AnswerText, CitationLink } from './AnswerText.tsx'
import { useChat } from './context.ts'

const modes: { value: Mode; label: string; hint: string }[] = [
  { value: 'answer', label: 'Answer', hint: 'A short, direct answer.' },
  { value: 'tutor', label: 'Tutor', hint: 'One idea at a time, with a question to check you got it.' },
]

const examples = ['How do I start a budget?', 'Avalanche or snowball for paying off debt?', 'What is a Roth IRA?']
const articleExamples = ['Give me the key points of this article', 'Explain the hardest term in this article']

export function Chat({ articleSlug }: { articleSlug?: string }) {
  const { messages, mode, setMode, pending, error, send, rewrite, clear } = useChat()
  const [draft, setDraft] = useState('')
  const [rewriting, setRewriting] = useState(false)
  /** What the student typed before Rewrite, for Undo, plus a short status line. */
  const [rewriteNote, setRewriteNote] = useState<{ text: string; original?: string } | null>(null)
  const log = useRef<HTMLDivElement>(null)
  const article = articleBySlug(articleSlug)

  useEffect(() => {
    // Show the start of the newest message, so long answers read from the top.
    const box = log.current
    const last = box?.lastElementChild as HTMLElement | null
    if (box && last) box.scrollTop = last.offsetTop - box.offsetTop - 12
  }, [messages.length, pending])

  async function submit(question: string) {
    const q = question.trim()
    if (!q || pending || rewriting) return
    setDraft('')
    setRewriteNote(null)
    if (!(await send(q, article?.slug))) setDraft((current) => current || q)
  }

  async function onRewrite() {
    const q = draft.trim()
    if (!q || rewriting || pending) return
    setRewriting(true)
    setRewriteNote(null)
    try {
      const result = await rewrite(q)
      if (result.changed) {
        setDraft(result.question)
        setRewriteNote({ text: 'Rewritten for clearer results. Edit it if anything’s off, then press Ask.', original: draft })
      } else {
        setRewriteNote({ text: 'Your question is already clear. Press Ask.' })
      }
    } catch (err) {
      setRewriteNote({
        text: err instanceof BusyError ? 'Rewrite is busy right now. You can still press Ask.' : 'Couldn’t rewrite it. You can still press Ask.',
      })
    } finally {
      setRewriting(false)
    }
  }

  function undoRewrite() {
    if (rewriteNote?.original !== undefined) setDraft(rewriteNote.original)
    setRewriteNote(null)
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    void submit(draft)
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      void submit(draft)
    }
  }

  return (
    <div className="chat">
      <div className="chat-bar">
        <div className="chips" role="group" aria-label="Reply style">
          {modes.map((m) => (
            <button
              key={m.value}
              type="button"
              className="chip"
              aria-pressed={mode === m.value}
              title={m.hint}
              onClick={() => setMode(m.value)}
            >
              {m.label}
            </button>
          ))}
        </div>
        {messages.length > 0 && (
          <button type="button" className="link-button" onClick={clear}>
            Clear chat
          </button>
        )}
      </div>
      <p className="meta chat-hint">{modes.find((m) => m.value === mode)!.hint}</p>
      {article && (
        <p className="meta chat-context">
          Asking about: <strong>{article.title}</strong>
        </p>
      )}

      <div className="chat-log" ref={log} role="log" aria-label="Conversation" tabIndex={0}>
        {messages.length === 0 && !pending && (
          <div className="chat-empty">
            <p>Try one of these:</p>
            {(article ? articleExamples : examples).map((q) => (
              <button key={q} type="button" className="chip" onClick={() => void submit(q)}>
                {q}
              </button>
            ))}
          </div>
        )}
        {messages.map((m) =>
          m.role === 'user' ? (
            <p key={m.id} className="msg msg-user">
              <span className="visually-hidden">You asked: </span>
              {m.text}
            </p>
          ) : (
            <Reply key={m.id} reply={m.reply} />
          ),
        )}
        {pending && <p className="msg msg-pending meta">Checking the articles…</p>}
      </div>

      {error && (
        <p className="chat-error" role="alert">
          {error}
        </p>
      )}
      <form className="chat-form" onSubmit={onSubmit}>
        <label htmlFor="chat-input" className="visually-hidden">
          Your question
        </label>
        <textarea
          id="chat-input"
          rows={2}
          maxLength={1000}
          placeholder="Ask a money question"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          aria-describedby={rewriteNote ? 'rewrite-note' : undefined}
          readOnly={rewriting}
        />
        <div className="chat-actions">
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={() => void onRewrite()}
            disabled={rewriting || pending || !draft.trim()}
            title="Turns a long or messy question into a clear one. You can check it before asking."
          >
            <SparkIcon />
            {rewriting ? 'Rewriting…' : 'Rewrite'}
          </button>
          <button type="submit" className="button" disabled={pending || rewriting || !draft.trim()}>
            Ask <span className="arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </form>
      <p id="rewrite-note" className="meta rewrite-note" aria-live="polite">
        {rewriteNote && (
          <>
            {rewriteNote.text}{' '}
            {rewriteNote.original !== undefined && (
              <button type="button" className="link-button" onClick={undoRewrite}>
                Undo
              </button>
            )}
          </>
        )}
      </p>
      <p className="meta chat-note">
        Questions are sent to Google Gemini. Don’t share account numbers, passwords or your Social Security number. Your
        chat is saved only in this browser.
      </p>
    </div>
  )
}

function SparkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        d="M8 1.5l1.4 3.6 3.6 1.4-3.6 1.4L8 11.5 6.6 7.9 3 6.5l3.6-1.4L8 1.5zM12.5 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4z"
        fill="currentColor"
      />
    </svg>
  )
}

function Reply({ reply }: { reply: AskReply }) {
  const cards = reply.articles.flatMap((slug) => articleBySlug(slug) ?? [])
  const outside = reply.citations.filter((c) => !c.slug)
  return (
    <div className="msg msg-reply">
      {reply.kind === 'outside' && <p className="badge">Outside the site</p>}
      <AnswerText text={reply.text} citations={reply.citations} />
      {outside.length > 0 && (
        <ol className="reply-sources" aria-label="Sources">
          {outside.map((c) => (
            <li key={c.n} value={c.n}>
              <CitationLink citation={c}>{c.title}</CitationLink>
            </li>
          ))}
        </ol>
      )}
      {cards.map((a) => (
        <Link key={a.slug} to={`/articles/${a.slug}`} className="reply-card">
          <span className="meta">
            {reply.citations.find((c) => c.slug === a.slug)?.n}. From the site · {a.readingMinutes} min read
          </span>
          <strong>{a.title}</strong>
        </Link>
      ))}
      {reply.furtherReading && reply.furtherReading.length > 0 && (
        <div className="further-reading">
          <p className="meta">Learn more on the official site (not used for this answer):</p>
          <ul>
            {reply.furtherReading.map((l) => (
              <li key={l.url}>
                <a href={l.url} target="_blank" rel="noreferrer">
                  {l.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="reply-disclaimer">
        {reply.disclaimer} <Link to="/sources#disclaimer">More</Link>
      </p>
    </div>
  )
}
