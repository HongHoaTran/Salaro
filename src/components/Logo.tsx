/** Salaro mark: blue "S" with a gold orbit, a wallet and pixel blocks. Vector redraw of the brand logo. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label="Salaro">
      <defs>
        <linearGradient id="sl-blue" x1="14" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7fd0ff" />
          <stop offset="0.55" stopColor="#3b82f0" />
          <stop offset="1" stopColor="#2a4fd0" />
        </linearGradient>
        <linearGradient id="sl-gold" x1="2" y1="40" x2="62" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f6d27a" stopOpacity="0.2" />
          <stop offset="0.5" stopColor="#ffd87a" />
          <stop offset="1" stopColor="#f0a93c" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <path
        d="M45 17C41 10.5 21 10.5 21 21.5C21 32 43 30.5 43 42.5C43 53.5 23 53.5 19 46.5"
        stroke="url(#sl-blue)"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <ellipse cx="32" cy="33" rx="29" ry="8.5" transform="rotate(-16 32 33)" stroke="url(#sl-gold)" strokeWidth="1.8" />
      <rect x="25.5" y="28" width="13" height="10" rx="2.4" fill="#f5efe2" />
      <path d="M25.5 31.5h13" stroke="#d9c9a3" strokeWidth="1" />
      <circle cx="36" cy="34.2" r="1.3" fill="#e0a43a" />
      <rect x="46" y="5" width="4.5" height="4.5" fill="#f6c76a" />
      <rect x="51.5" y="9.5" width="4.5" height="4.5" fill="#e9a944" />
      <rect x="46" y="14" width="4.5" height="4.5" fill="#f6c76a" opacity="0.7" />
    </svg>
  )
}
