import { musicAt, musicGain, type MusicPlan } from '../../../shared/montage/resolve'
import type { SyncStats } from './decoders'

/** Corrections smaller than this are inaudible drift; larger ones re-seek the track. */
const MAX_DRIFT = 0.06

interface Deck {
  el: HTMLAudioElement
  part: number
}

/**
 * Music for the preview: the export's track order, looping and fade-out (from `musicPlan`), played
 * through two streaming audio elements (current and next) routed into the clock's AudioContext.
 */
export class MusicPlayer {
  private decks: Deck[]
  private gain: GainNode
  private plan: MusicPlan | null = null
  private urls: string[] = []
  private ctx: AudioContext
  readonly stats: SyncStats = { max: 0, seeks: 0, samples: 0 }

  constructor(ctx: AudioContext) {
    this.ctx = ctx
    this.gain = ctx.createGain()
    this.gain.connect(ctx.destination)
    this.decks = [0, 1].map(() => {
      const el = new Audio()
      el.preload = 'auto'
      el.crossOrigin = 'anonymous'
      ctx.createMediaElementSource(el).connect(this.gain)
      return { el, part: -1 }
    })
  }

  setMusic(plan: MusicPlan, urls: string[]): void {
    const same = this.plan && JSON.stringify(this.plan.parts) === JSON.stringify(plan.parts) && urls.join('\n') === this.urls.join('\n')
    this.plan = plan
    this.urls = urls
    if (!same) for (const d of this.decks) this.load(d, -1)
  }

  private load(d: Deck, part: number, offset = 0): void {
    d.part = part
    const url = part >= 0 && this.plan ? this.urls[this.plan.parts[part].track] : ''
    if (!url) {
      d.el.pause()
      d.el.removeAttribute('src')
      d.el.load()
      return
    }
    if (d.el.src !== url) d.el.src = url
    d.el.currentTime = offset
  }

  /** Called every frame with the clock time. Returns false while the current track can't play yet. */
  sync(clockTime: number, playing: boolean): boolean {
    const plan = this.plan
    // The clock is what is heard now; audio fed now is heard after the output latency.
    const t = playing ? clockTime + this.latency() : clockTime
    const at = plan ? musicAt(plan, t) : null
    if (!plan || !at) {
      for (const d of this.decks) if (!d.el.paused) d.el.pause()
      return true
    }
    let cur = this.decks.find((d) => d.part === at.part)
    if (!cur) {
      cur = this.decks.find((d) => d.part !== at.part + 1) ?? this.decks[0]
      this.load(cur, at.part, at.offset)
    }
    const other = this.decks.find((d) => d !== cur)!
    if (at.part + 1 < plan.parts.length && plan.parts[at.part].length - at.offset < 10) {
      // Parked at the start of the next part (it may still hold a position from an earlier seek).
      if (other.part !== at.part + 1) this.load(other, at.part + 1, 0)
      else if (other.el.currentTime > 0.01 && !other.el.seeking) other.el.currentTime = 0
    }
    if (!other.el.paused) other.el.pause()

    this.gain.gain.setTargetAtTime(musicGain(plan, t), this.ctx.currentTime, 0.015)
    const el = cur.el
    // A file can decode slightly shorter than its probed length: silence until the next part,
    // rather than play() restarting the finished track.
    if (el.ended || (el.duration > 0 && at.offset >= el.duration - 0.005)) {
      if (!el.paused) el.pause()
      return true
    }
    const drift = el.currentTime - at.offset
    if (playing) {
      if (!el.paused && !el.seeking && el.readyState >= 3) {
        this.stats.samples++
        this.stats.max = Math.max(this.stats.max, Math.abs(drift))
      }
      if (Math.abs(drift) > MAX_DRIFT && !el.seeking) {
        this.stats.seeks++
        el.currentTime = at.offset
      }
      if (el.paused) void el.play().catch(() => {})
    } else {
      if (!el.paused) el.pause()
      if (Math.abs(drift) > 0.02 && !el.seeking) el.currentTime = at.offset
    }
    return el.readyState >= 3 || !playing
  }

  latency(): number {
    return (this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0)
  }

  /** Seconds the current track is off from where it should be (for the sync check). */
  drift(clockTime: number): number | null {
    const t = clockTime + this.latency()
    const at = this.plan ? musicAt(this.plan, t) : null
    const d = at && this.decks.find((x) => x.part === at.part)
    return d && !d.el.paused ? d.el.currentTime - at.offset : null
  }

  pause(): void {
    for (const d of this.decks) d.el.pause()
  }

  destroy(): void {
    for (const d of this.decks) {
      d.el.pause()
      d.el.removeAttribute('src')
      d.el.load()
    }
    this.gain.disconnect()
  }
}
