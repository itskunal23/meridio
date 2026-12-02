import { useId } from 'react'

/** Brand mark: a lowercase "m" built from two meridian arches, with a gold point for impact. Matches public/favicon.svg. */
export function Logo({ size = 24 }: { size?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}t`} x1="4" y1="0" x2="28" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2e2a1e" />
          <stop offset="1" stopColor="#0d0c08" />
        </linearGradient>
        <linearGradient id={`${id}m`} x1="9" y1="12" x2="23" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fbf7ec" />
          <stop offset="1" stopColor="#d9d2bf" />
        </linearGradient>
        <linearGradient id={`${id}g`} x1="21" y1="6" x2="26" y2="11" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f7dfa4" />
          <stop offset="1" stopColor="#c28f3e" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${id}t)`} />
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" fill="none" stroke="#fff" strokeOpacity="0.14" />
      <path
        d="M8.5 24V14.5M8.5 17.5C8.5 11.5 16 11.5 16 17.5V24M16 17.5C16 11.5 23.5 11.5 23.5 17.5V24"
        fill="none"
        stroke={`url(#${id}m)`}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="23.5" cy="8.6" r="1.9" fill={`url(#${id}g)`} />
    </svg>
  )
}
