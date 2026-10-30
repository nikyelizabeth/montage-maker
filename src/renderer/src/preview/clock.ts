/**
 * The one clock the preview follows. While playing it is the AudioContext's output clock (what is
 * being heard now), so pictures and music can't drift apart; while paused it is the playhead.
 */
export class Clock {
  readonly ctx: AudioContext
  private playing = false
  private base = 0
  private startedAt = 0
  duration = 0

  constructor() {
    this.ctx = new AudioContext({ latencyHint: 'playback' })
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

  now(): number {
    if (!this.playing) return this.base
    return Math.min(this.duration, Math.max(0, this.base + this.ctxNow() - this.startedAt))
  }

  async play(): Promise<void> {
    if (this.playing) return
    if (this.ctx.state === 'suspended') await this.ctx.resume()
    if (this.base >= this.duration) this.base = 0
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
