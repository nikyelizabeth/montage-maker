/** Title of an extra Browser window (taskbar, Alt+Tab). Pure so the privacy rule is tested. */
import { BRAND_NAME } from './brand'

export const NEUTRAL_BROWSER_TITLE = `Browser · ${BRAND_NAME}`
export const PRIVATE_BROWSER_TITLE = `Private · Browser · ${BRAND_NAME}`

export interface BrowserTitleInput {
  /** The page's title (may be empty). */
  pageTitle: string
  /** The app is locked, the Browser is locked, or this is a decoy session: no page text may show. */
  concealed: boolean
  /** The owner's privacy settings ask for neutral names (default for "Hidden"/"no names in notifications"). */
  neutral: boolean
  /** A Private Browsing window: always marked "Private", and the page title never shows. */
  private?: boolean
}

export function browserHostTitle(i: BrowserTitleInput): string {
  if (i.private) return PRIVATE_BROWSER_TITLE
  if (i.concealed || i.neutral || !i.pageTitle.trim()) return NEUTRAL_BROWSER_TITLE
  return `${i.pageTitle.trim()} · ${BRAND_NAME}`.slice(0, 120)
}
