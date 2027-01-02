import { Link } from 'react-router-dom'
import { useChat } from '../chat/context.ts'

/**
 * A sample of what the assistant returns, so visitors see the citations before
 * they ask. The answer text is quoted from the credit article.
 */
export function HeroAnswer() {
  const { setPanelOpen } = useChat()
  return (
    <figure className="hero-answer card">
      <figcaption className="hero-answer-label">
        <span className="kicker">Example answer</span>
        <span className="badge">From the site</span>
      </figcaption>
      <p className="msg msg-user">What is a grace period?</p>
      <p className="hero-answer-text">
        The time between the end of your billing cycle and your payment due date. If you pay your full balance by the
        due date, you usually won’t be charged interest on purchases.
        <sup className="cite">
          <a href="#hero-source" aria-label="Source 1">
            [1]
          </a>
        </sup>
      </p>
      <Link id="hero-source" to="/articles/how-credit-works" className="reply-card">
        <span className="meta">1. Site article · cites consumerfinance.gov</span>
        <strong>How does credit work, and how do I pay off debt?</strong>
      </Link>
      <button type="button" className="button button-secondary button-small" onClick={() => setPanelOpen(true)}>
        Ask your own question <span className="arrow" aria-hidden="true">→</span>
      </button>
    </figure>
  )
}
