/**
 * Brand: A1 Sharp Peaks mark + MONTAGE MIRAGE wordmark (planning/designs/concept/LogoOptical.dc.html).
 * Optical sizes: micro (<=16 px), simple (<=48 px), full (larger). Decorative unless `title` is given.
 */
import { useId } from 'react'

const PEAKS = 'M5 36 L19 6 L32 27 L45 6 L59 36'
const REFLECTION = 'matrix(1 0 0 -0.5 2.5 62)'
const STROKE = { fill: 'none', strokeLinejoin: 'miter', strokeMiterlimit: 12 } as const

export type BrandMarkKind = 'micro' | 'simple' | 'full'

export function brandMarkKind(size: number): BrandMarkKind {
  return size <= 16 ? 'micro' : size <= 48 ? 'simple' : 'full'
}

export function BrandMark({ size = 24, title }: { size?: number; title?: string }): React.JSX.Element {
  const uid = useId().replace(/:/g, '')
  const grad = `mg${uid}`
  const kind = brandMarkKind(size)
  const bands =
    kind === 'full'
      ? [[44, 2.4, 0.66], [48.2, 2.4, 0.46], [52.4, 2.4, 0.3], [56.6, 2.4, 0.18]]
      : kind === 'simple'
        ? [[44, 3.2, 0.6], [49.6, 3.2, 0.32]]
        : []
  const sw = kind === 'full' ? 7.5 : 8.5
  return (
    <svg
      className="brand-mark"
      data-optical={kind}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={grad} gradientUnits="userSpaceOnUse" x1="4" y1="4" x2="60" y2="60">
          {/* --brand-a/--brand-b come from styles.css: house brand, or the accent tint in-app (never on login). */}
          <stop offset="0" stopColor="#FF4F9A" style={{ stopColor: 'var(--brand-a, #FF4F9A)' }} /> {/* design-check-allow: brand mark gradient (A1 Sharp Peaks) */}
          <stop offset="1" stopColor="#9B7BFF" style={{ stopColor: 'var(--brand-b, #9B7BFF)' }} /> {/* design-check-allow: brand mark gradient (A1 Sharp Peaks) */}
        </linearGradient>
        {bands.map(([y, h], i) => (
          <clipPath key={i} id={`${grad}c${i}`}>
            <rect x="0" y={y} width="64" height={h} />
          </clipPath>
        ))}
      </defs>
      {kind === 'micro' ? (
        <path d="M4 50 L19 14 L32 37 L45 14 L60 50" {...STROKE} stroke={`url(#${grad})`} strokeWidth={11} />
      ) : (
        <>
          <path d={PEAKS} {...STROKE} stroke={`url(#${grad})`} strokeWidth={sw} />
          {bands.map(([, , o], i) => (
            <g key={i} clipPath={`url(#${grad}c${i})`} opacity={o}>
              <path d={PEAKS} transform={REFLECTION} {...STROKE} stroke={`url(#${grad})`} strokeWidth={sw} />
            </g>
          ))}
        </>
      )}
    </svg>
  )
}

/** MONTAGE (bold) + MIRAGE (light, gradient). Styles live in the `.brand-wordmark` rules. */
export function Wordmark({ variant = 'inline' }: { variant?: 'inline' | 'stacked' }): React.JSX.Element {
  return (
    <span className={`brand-wordmark brand-wordmark-${variant}`} role="img" aria-label="Montage Mirage">
      <span className="brand-wordmark-montage" aria-hidden>MONTAGE</span>
      <span className="brand-wordmark-mirage" aria-hidden>MIRAGE</span>
    </span>
  )
}

/** Mark + wordmark lockup used by the top bar, Home and Login. */
export function BrandLockup({ size = 24, variant = 'inline' }: { size?: number; variant?: 'inline' | 'stacked' }): React.JSX.Element {
  return (
    <span className={`brand-lockup brand-lockup-${variant}`}>
      <BrandMark size={size} />
      <Wordmark variant={variant} />
    </span>
  )
}
