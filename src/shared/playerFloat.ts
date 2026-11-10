/**
 * Where the media player shows (OP-2, owner 2026-11-09; UX audit F12). Pure: no React, no I/O.
 *
 * - The Player is a real page ('player' in the navigation store). Opening the player, or playing something, shows that page.
 * - The small floating player is only for "Play next" / "Add to queue" asked on another page. It shows on the page where it
 *   was started (its origin) and never follows the user onto another page by itself: elsewhere it hides and the queue is
 *   kept for the Player page. Opening the Player page adopts the queue; the float does not come back after that.
 */
export interface PlayerFloat {
  /** The queue was started or extended by a queue action on another page. */
  floating: boolean
  /** The page the float belongs to. */
  origin: string | null
}

export const NO_FLOAT: PlayerFloat = { floating: false, origin: null }

/** "Play next" / "Add to queue" on `view`: the float shows there (on the Player page itself, nothing floats). */
export function floatOnEnqueue(view: string): PlayerFloat {
  return view === 'player' ? NO_FLOAT : { floating: true, origin: view }
}

/** The shown page changed: the Player page adopts the queue; any other page leaves the float as it was. */
export function floatOnView(f: PlayerFloat, view: string): PlayerFloat {
  return view === 'player' && f.floating ? NO_FLOAT : f
}

/**
 * The status strip's context line on the Player page (UIREVIEW D4): the Player and what it plays, never the studio or the
 * project (the Player changes no project). `title` is the playing item's shown name; `count` the queue length.
 */
export function playerStatusLine(title: string | null, count: number): string {
  if (!title || count <= 0) return 'Player · nothing playing'
  return `Player · ${title}${count > 1 ? ` · ${count} in queue` : ''}`
}

/** The floating player is drawn only on its own page, with something queued, never on the Player page. */
export function floatShown(f: PlayerFloat, view: string, hasQueue: boolean): boolean {
  return hasQueue && f.floating && view !== 'player' && view === f.origin
}
