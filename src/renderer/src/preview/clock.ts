import { atBoundary, clockAt, type PlayDir } from '../../../shared/transport'

/**
 * The one clock the preview follows. While playing it is the AudioContext's output clock (what is
 * being heard now), so pictures and music can't drift apart; while paused it is the playhead.
 * `rate` and `dir` scale and reverse it; every change re-anchors so the reading never jumps.
 */
export class Clock {
  readonly ctx: AudioContext
  private playing = false
  private base = 0
  private startedAt = 0
  private _rate = 1
  private _dir: PlayDir = 1
  duration = 0

  /** `ctx` is for tests; the app lets the clock make its own. */
  constructor(ctx?: AudioContext) {
    this.ctx = ctx ?? new AudioContext({ latencyHint: 'playback' })
  }

  /** Context time with sub-quantum precision, interpolated from the last output timestamp. */
  private ctxNow(): number {
    const ts = this.ctx.getOutputTimestamp?.()
    if (ts && ts.contextTime !== undefined && ts.performanceTime !== undefined && ts.contextTime > 0) {
      return ts.contextTime + (performance.now() - ts.performanceTime) / 1000
    }
    return this.ctx.currentTime
  }

  get isPlaying(): boolean {
    return this.playing
  }

  get rate(): number {
    return this._rate
  }

  get dir(): PlayDir {
    return this._dir
  }

  now(): number {
    if (!this.playing) return this.base
    return clockAt(this.base, this._dir, this._rate, this.ctxNow() - this.startedAt, this.duration)
  }

  /** A playing clock that has reached the end it is heading for. */
  get atBoundary(): boolean {
    return this.playing && atBoundary(this.now(), this._dir, this.duration)
  }

  private reanchor(): void {
    if (!this.playing) return
    this.base = this.now()
    this.startedAt = this.ctxNow()
  }

  setRate(r: number): void {
    if (!Number.isFinite(r) || r <= 0) return
    this.reanchor()
    this._rate = r
  }

  setDir(d: PlayDir): void {
    this.reanchor()
    this._dir = d
  }

  async play(): Promise<void> {
    if (this.playing) return
    if (this.ctx.state === 'suspended') await this.ctx.resume()
    if (this._dir > 0 && this.base >= this.duration) this.base = 0
    if (this._dir < 0 && this.base <= 0) this.base = this.duration
    this.startedAt = this.ctxNow()
    this.playing = true
  }

  pause(): void {
    if (!this.playing) return
    this.base = this.now()
    this.playing = false
  }

  seek(t: number): void {
    this.base = Math.min(this.duration, Math.max(0, t))
    if (this.playing) this.startedAt = this.ctxNow()
  }

  close(): void {
    void this.ctx.close().catch(() => {})
  }
}
