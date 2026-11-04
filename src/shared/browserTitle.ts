/** Title of an extra Browser window (taskbar, Alt+Tab). Pure so the privacy rule is tested. */
export const NEUTRAL_BROWSER_TITLE = 'Browser · Montage Maker'

export interface BrowserTitleInput {
  /** The page's title (may be empty). */
  pageTitle: string
  /** The app is locked, the Browser is locked, or this is a decoy session: no page text may show. */
  concealed: boolean
  /** The owner's privacy settings ask for neutral names (default for "Hidden"/"no names in notifications"). */
  neutral: boolean
}

export function browserHostTitle(i: BrowserTitleInput): string {
  if (i.concealed || i.neutral || !i.pageTitle.trim()) return NEUTRAL_BROWSER_TITLE
  return `${i.pageTitle.trim()} · Montage Maker`.slice(0, 120)
}
