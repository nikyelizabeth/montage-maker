/**
 * Header icon set (UI plan 3, H5): 16 px inline SVG, simple strokes, `currentColor`, decorative (`aria-hidden`).
 * Buttons that show only an icon carry their own `aria-label` and tooltip. Drawn for Montage Maker.
 */
const PATHS = {
  logo: 'M2 12V4l4 4 2-3 2 3 4-4v8z',
  undo: 'M6 4 3 7l3 3M3 7h6a4 4 0 0 1 0 8H7',
  redo: 'M10 4l3 3-3 3M13 7H7a4 4 0 0 0 0 8h2',
  lock: 'M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3 7h10v7H3z',
  /** Sync lock (CE): chain-link, never the letter Y and never the padlock. */
  syncLock: 'M5 6.5a2.5 2.5 0 0 1 2.5-2.5h1.5a2.5 2.5 0 0 1 0 5H7.5M11 9.5a2.5 2.5 0 0 1-2.5 2.5H7a2.5 2.5 0 0 1 0-5h1.5',
  more: 'M3 8h.01M8 8h.01M13 8h.01',
  search: 'M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM10.5 10.5L14 14',
  menu: 'M2 4h12M2 8h12M2 12h12',
  assistant: 'M3 3h10v7H8l-3 3v-3H3z',
  exitFullscreen: 'M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4',
  export: 'M8 2v8M5 5l3-3 3 3M3 10v4h10v-4',
  mixer: 'M4 2v12M8 2v12M12 2v12M2.5 6h3M6.5 10h3M10.5 5h3',
  save: 'M3 3h8l2 2v8H3zM5.5 3v3h4V3M5.5 13V9h5v4',
  importFiles: 'M8 10V2M5 7l3 3 3-3M3 11v3h10v-3',
  importFolder: 'M2 4h4l1.5 2H14v7H2zM8 8v3M6.5 9.5 8 11l1.5-1.5',
  text: 'M3 4V3h10v1M8 3v10M6 13h4',
  effects: 'M8 2l1.4 3.6L13 7l-3.6 1.4L8 12 6.6 8.4 3 7l3.6-1.4zM12.5 11.5v3M11 13h3',
  focus: 'M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4',
  music: 'M6 12V3l7-1.5V10M6 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM13 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  video: 'M2 4h8v8H2zM10 7l4-2v6l-4-2',
  /** Film strip — Montage (whole-video) Properties mode. */
  film: 'M2 3h12v10H2zM4 3v10M12 3v10M2 6h12M2 10h12',
  /** Cursor / pointer — Selection Properties mode. */
  select: 'M3 2l8 4.5-3.2 1.2L10 12l-1.6.6-2.2-4.2L3 10.5z',
  combined: 'M2 3h8v6H2zM5 12V8M5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM14 6v5',
  home: 'M2 7.5 8 2.5l6 5M3.5 6.5V13.5h3.5v-4h2v4h3.5V6.5',
  bookmarks: 'M4 2h8v12l-4-3-4 3z',
  history: 'M2.5 8a5.5 5.5 0 1 0 1.6-3.9M2.5 2.5v2.5H5M8 5v3l2 1.5',
  media: 'M2 3h12v10H2zM2 10l3.5-3 3 2.5 2-1.5 3.5 3M10.5 6h.01',
  /** Browser lock: a page frame with a padlock, so it is never mistaken for the app lock (menu row). */
  browserLock: 'M1.5 2.5h13v11h-13zM1.5 5h13M6 11.5V9.8a2 2 0 0 1 4 0v1.7M5.2 11.5h5.6v2H5.2z',
  /** Private Browsing: an eye with a stroke through it. */
  private: 'M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4zM8 6.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM2.5 13.5l11-11',
  star: 'M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.2L8 11.5l-3.8 2 .7-4.2-3.1-3 4.3-.6z',
  trash: 'M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v5M9.2 6.5v5',
  edit: 'M10.5 2.5l3 3-8 8H2.5v-3zM9 4l3 3',
  open: 'M9 2.5h4.5V7M13.5 2.5 7.5 8.5M11.5 9.5v4h-9v-9h4',
  refresh: 'M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3',
  download: 'M8 2v8M5 7l3 3 3-3M3 12.5h10',
  /** Browser Captures box: a frame with a lens (distinct from Media / Downloads). */
  captures: 'M2 5h3l1.5-1.5h3L11 5h3v8H2zM8 7.2a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z',
  folderAdd: 'M2 4h4l1.5 2H14v7H2zM8 7.5v4M6 9.5h4',
  help: 'M6 6a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2v.5M8 12h.01',
  /** Warning: a triangle with "!" (status warnings; never the help "?"). */
  warning: 'M8 2.2 14.3 13.3H1.7zM8 6.3v3.3M8 11.4h.01',
  /** Preview "+ Add panel": a frame with a plus (readable in every theme, including Light). */
  panelAdd: 'M3 3h10v10H3zM8 5.5v5M5.5 8h5',
  /** Preview "Draw panel": a dashed frame suggesting drag-to-draw. */
  panelDraw: 'M3 3h3M10 3h3M13 3v3M13 10v3M13 13h-3M6 13H3M3 13v-3M3 6V3'
} as const

/** Shared path data for React icons and canvas lane-header chips (same strokes). */
export const ICON_PATHS = PATHS

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 16 }: { name: IconName; size?: number }): React.JSX.Element {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      <path d={PATHS[name]} />
    </svg>
  )
}
