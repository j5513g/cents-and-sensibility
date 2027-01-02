// Original illustrations for "Cents & Sensibility": a cent coin, quill, ink and coins.

/** The coin logo, also used as the favicon (public/favicon.svg). */
export function CoinMark({ size = 32 }: { size?: number }) {
  return (
    <svg className="coin-mark" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <circle cx="16" cy="16" r="14.5" className="coin-face" />
      <circle cx="16" cy="16" r="11" className="coin-ring" />
      <path d="M20.2 12.2a5.2 5.2 0 1 0 0 7.6" className="coin-sign" />
      <path d="M16.8 8.6v14.8" className="coin-sign" />
    </svg>
  )
}
