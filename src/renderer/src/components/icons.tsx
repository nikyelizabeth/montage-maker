/**
 * Header icon set (UI plan 3, H5): 16 px inline SVG, simple strokes, `currentColor`, decorative (`aria-hidden`).
 * Buttons that show only an icon carry their own `aria-label` and tooltip. Drawn for Montage Maker.
 */
const PATHS = {
  logo: 'M2 12V4l4 4 2-3 2 3 4-4v8z',
  undo: 'M6 4 3 7l3 3M3 7h6a4 4 0 0 1 0 8H7',
  redo: 'M10 4l3 3-3 3M13 7H7a4 4 0 0 0 0 8h2',
  lock: 'M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3 7h10v7H3z',
  more: 'M3 8h.01M8 8h.01M13 8h.01',
  menu: 'M2 4h12M2 8h12M2 12h12',
  assistant: 'M3 3h10v7H8l-3 3v-3H3z',
  exitFullscreen: 'M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4',
  export: 'M8 2v8M5 5l3-3 3 3M3 10v4h10v-4',
  mixer: 'M4 2v12M8 2v12M12 2v12M2.5 6h3M6.5 10h3M10.5 5h3'
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 16 }: { name: IconName; size?: number }): React.JSX.Element {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      <path d={PATHS[name]} />
    </svg>
  )
}
