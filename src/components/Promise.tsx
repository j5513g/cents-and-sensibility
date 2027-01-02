import { Link } from 'react-router-dom'
import { stagger } from '../useReveal.ts'

type Item = { title: string; body: string; icon: 'source' | 'ads' | 'limits' | 'private' }

const items: Item[] = [
  {
    icon: 'source',
    title: 'Every fact has a source',
    body: 'Articles cite official .gov pages, and every answer from the assistant numbers its sources.',
  },
  {
    icon: 'ads',
    title: 'No ads, no sponsors',
    body: 'Nothing to sell you. We never recommend a card, loan, app or stock.',
  },
  {
    icon: 'limits',
    title: 'Honest about limits',
    body: 'General information, not personal advice. When a question needs a professional, we say so.',
  },
  {
    icon: 'private',
    title: 'Private by default',
    body: 'No accounts and no sign-up. Your chat stays in your own browser.',
  },
]

function Icon({ name }: { name: Item['icon'] }) {
  const paths: Record<Item['icon'], string> = {
    source: 'M6 3h9l5 5v13H6zM15 3v5h5M9 13h8M9 17h6',
    ads: 'M12 3a9 9 0 100 18 9 9 0 000-18zM5.6 5.6l12.8 12.8',
    limits: 'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6zM9 12l2 2 4-4',
    private: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 017 0v3',
  }
  return (
    <svg className="promise-icon" viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">
      <path d={paths[name]} />
    </svg>
  )
}

export function Promise() {
  return (
    <section className="promise" aria-labelledby="promise-title">
      <div className="section-head" data-reveal>
        <div>
          <p className="kicker">Why you can trust it</p>
          <h2 id="promise-title">Our promise</h2>
        </div>
        <Link to="/sources">
          See every source <span className="arrow" aria-hidden="true">→</span>
        </Link>
      </div>
      <ul className="promise-grid">
        {items.map((item, i) => (
          <li key={item.title} data-reveal style={stagger(i)}>
            <Icon name={item.icon} />
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
