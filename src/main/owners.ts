/**
 * State that several windows can each hold (D3 plan §1 "Multi-window state in main", hazard 4). Pure, no Electron
 * import. Each window is an owner keyed by its web contents id; a window that closes, crashes or is locked out drops
 * its entries, so a view can never leave playback "on" or keep background work wanted.
 */

/** Who is playing now: playback is on while any window reports it (preparation waits for it). */
export class PlaybackOwners {
  private readonly on = new Set<number>()

  /** Returns whether the overall state (any window playing) changed. */
  set(owner: number, playing: boolean): boolean {
    const before = this.active
    if (playing) this.on.add(owner)
    else this.on.delete(owner)
    return before !== this.active
  }

  drop(owner: number): boolean {
    return this.set(owner, false)
  }

  clear(): boolean {
    const before = this.active
    this.on.clear()
    return before !== this.active
  }

  get active(): boolean {
    return this.on.size > 0
  }
}

/** The files each window still needs (background proxies): the queue keeps what any window wants. */
export class WantedOwners {
  private readonly by = new Map<number, ReadonlySet<string>>()

  set(owner: number, paths: ReadonlySet<string>): void {
    this.by.set(owner, paths)
  }

  drop(owner: number): void {
    this.by.delete(owner)
  }

  clear(): void {
    this.by.clear()
  }

  has(path: string): boolean {
    for (const s of this.by.values()) if (s.has(path)) return true
    return false
  }
}
