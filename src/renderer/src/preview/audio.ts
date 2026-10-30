import { dbToGain, fadeGain, type AudioEvent } from '../../../shared/montage/audio'
import type { AudioMix } from '../../../shared/types'
import type { SyncStats } from './decoders'

/** Corrections smaller than this are inaudible drift; larger ones re-seek. */
const MAX_DRIFT = 0.06
/** Seconds ahead an upcoming event is loaded and parked at its start. */
const PRELOAD = 10
/** Panels whose sound the preview plays (two audio elements each); the export mixes all of them. */
export const MAX_PANEL_CHANNELS = 16

interface Deck {
  el: HTMLAudioElement
  gain: GainNode
  /** Event key this element is prepared for. */
  key: string | null
  url: string | null
}

interface Channel {
  events: AudioEvent[]
  decks: Deck[]
  bus: GainNode
}

export interface MixLevels {
  /** Peak levels since the last read, linear (1 = full scale). */
  music: number
  panels: number
  master: number
  /** The mix went over full scale before the limiter. */
  clipping: boolean
}

/**
 * The preview's sound: the shared event list (`audioEvents`, also what the export mixes) played
 * through streaming audio elements, two per channel, each with its own gain for the event's level
 * and fades. Music and panel sound go through their own meters into the master gain, an optional
 * limiter and the output. Events start at the clock time plus the output latency, so what is heard
 * lines up with the picture.
 */
export class AudioMixer {
  private ctx: AudioContext
  private channels = new Map<string, Channel>()
  private music: GainNode
  private panels: GainNode
  private master: GainNode
  private limiter: DynamicsCompressorNode
  private meters: { music: AnalyserNode; panels: AnalyserNode; pre: AnalyserNode; post: AnalyserNode }
  private limiting = false
  private buf = new Float32Array(2048)
  private urlOf: (e: AudioEvent) => string | null = () => null
  /** Panel channels left out of the preview (over MAX_PANEL_CHANNELS). */
  dropped = 0
  readonly stats: SyncStats = { max: 0, seeks: 0, samples: 0 }

  constructor(ctx: AudioContext) {
    this.ctx = ctx
    const analyser = (): AnalyserNode => {
      const a = ctx.createAnalyser()
      a.fftSize = 2048
      return a
    }
    this.meters = { music: analyser(), panels: analyser(), pre: analyser(), post: analyser() }
    this.music = ctx.createGain()
    this.panels = ctx.createGain()
    this.master = ctx.createGain()
    this.limiter = ctx.createDynamicsCompressor()
    // As close to the export's `alimiter` (-1 dBFS ceiling) as Web Audio gets.
    this.limiter.threshold.value = -1
    this.limiter.knee.value = 0
    this.limiter.ratio.value = 20
    this.limiter.attack.value = 0.003
    this.limiter.release.value = 0.05
    this.music.connect(this.meters.music)
    this.music.connect(this.master)
    this.panels.connect(this.meters.panels)
    this.panels.connect(this.master)
    this.master.connect(this.meters.pre)
    this.route(false)
    this.meters.post.connect(ctx.destination)
  }

  private route(limit: boolean): void {
    this.master.disconnect()
    this.limiter.disconnect()
    this.master.connect(this.meters.pre)
    if (limit) {
      this.master.connect(this.limiter)
      this.limiter.connect(this.meters.post)
    } else this.master.connect(this.meters.post)
    this.limiting = limit
  }

  /** New events (the arrangement or the mix changed). `urlOf` gives a playable URL, or null while it isn't ready. */
  setEvents(events: AudioEvent[], mix: AudioMix, urlOf: (e: AudioEvent) => string | null): void {
    this.urlOf = urlOf
    this.master.gain.setTargetAtTime(dbToGain(mix.master), this.ctx.currentTime, 0.01)
    if (mix.limiter !== this.limiting) this.route(mix.limiter)
    const byChannel = new Map<string, AudioEvent[]>()
    for (const e of events) {
      const list = byChannel.get(e.channel)
      if (list) list.push(e)
      else byChannel.set(e.channel, [e])
    }
    const panelIds = [...byChannel.keys()].filter((c) => c.startsWith('panel:')).sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)))
    const overlayIds = [...byChannel.keys()].filter((c) => c.startsWith('overlay:'))
    const keep = new Set(['music', ...panelIds.slice(0, MAX_PANEL_CHANNELS), ...overlayIds])
    this.dropped = Math.max(0, panelIds.length - MAX_PANEL_CHANNELS)
    for (const [id, ch] of this.channels) {
      if (!keep.has(id) || !byChannel.has(id)) {
        for (const d of ch.decks) this.unload(d)
        ch.events = []
      }
    }
    for (const id of keep) {
      const list = byChannel.get(id)
      if (!list) continue
      let ch = this.channels.get(id)
      if (!ch) {
        const bus = id === 'music' ? this.music : this.panels
        ch = { events: [], decks: [this.makeDeck(bus), this.makeDeck(bus)], bus }
        this.channels.set(id, ch)
      }
      ch.events = list
    }
  }

  private makeDeck(bus: GainNode): Deck {
    const el = new Audio()
    el.preload = 'auto'
    el.crossOrigin = 'anonymous'
    const gain = this.ctx.createGain()
    gain.gain.value = 0
    this.ctx.createMediaElementSource(el).connect(gain)
    gain.connect(bus)
    return { el, gain, key: null, url: null }
  }

  private unload(d: Deck): void {
    d.el.pause()
    if (d.url) {
      d.el.removeAttribute('src')
      d.el.load()
    }
    d.key = null
    d.url = null
    d.gain.gain.value = 0
  }

  private prepare(d: Deck, e: AudioEvent, url: string, at: number): void {
    d.key = e.key
    if (d.url !== url) {
      d.url = url
      d.el.src = url
    }
    d.el.loop = e.loop !== null
    d.el.currentTime = at
  }

  /** Where in its source event `e` is at output time `t`. */
  private sourceTime(e: AudioEvent, t: number): number {
    const s = e.in + Math.max(0, t - e.at)
    return e.loop ? s % e.loop : s
  }

  /** Called every frame with the clock time. Returns false while a playing event can't play yet. */
  sync(clockTime: number, playing: boolean): boolean {
    const t = playing ? clockTime + this.latency() : clockTime
    let ready = true
    for (const [id, ch] of this.channels) {
      const ev = ch.events
      if (!ev.length) continue
      // Last event starting at or before t; one before it may still be sounding (a crossfade).
      let lo = 0
      let hi = ev.length - 1
      let i = -1
      while (lo <= hi) {
        const mid = (lo + hi) >> 1
        if (ev[mid].at <= t) {
          i = mid
          lo = mid + 1
        } else hi = mid - 1
      }
      const active: AudioEvent[] = []
      for (let k = i; k >= 0 && k >= i - 3; k--) if (t < ev[k].at + ev[k].duration) active.unshift(ev[k])
      const wanted = active.slice(-2)
      const upcoming = ev[i + 1] && ev[i + 1].at - t < PRELOAD ? ev[i + 1] : null
      const used = new Set<Deck>()
      for (const e of wanted) {
        const url = this.urlOf(e)
        if (!url) continue
        let d = ch.decks.find((x) => x.key === e.key && x.url === url)
        if (!d) {
          d = ch.decks.find((x) => !used.has(x) && !wanted.some((w) => w.key === x.key)) ?? ch.decks.find((x) => !used.has(x))!
          this.prepare(d, e, url, this.sourceTime(e, t))
        }
        used.add(d)
        if (!this.play(d, e, t, playing, id === 'music')) ready = false
      }
      for (const d of ch.decks) {
        if (used.has(d)) continue
        if (!d.el.paused) d.el.pause()
        d.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.005)
        // Park a free element at the start of what comes next.
        if (upcoming && !ch.decks.some((x) => x.key === upcoming.key)) {
          const url = this.urlOf(upcoming)
          if (url) this.prepare(d, upcoming, url, upcoming.in)
          used.add(d)
        }
      }
    }
    return ready
  }

  private play(d: Deck, e: AudioEvent, t: number, playing: boolean, music: boolean): boolean {
    const el = d.el
    const want = this.sourceTime(e, t)
    d.gain.gain.setTargetAtTime(e.gain * fadeGain(e.fades, t - e.at), this.ctx.currentTime, 0.01)
    // A file can decode slightly shorter than its probed length: silence rather than restart it.
    if (!e.loop && (el.ended || (el.duration > 0 && want >= el.duration - 0.005))) {
      if (!el.paused) el.pause()
      return true
    }
    let drift = el.currentTime - want
    if (e.loop) drift -= e.loop * Math.round(drift / e.loop)
    if (playing) {
      if (music && !el.paused && !el.seeking && el.readyState >= 3) {
        this.stats.samples++
        this.stats.max = Math.max(this.stats.max, Math.abs(drift))
      }
      if (Math.abs(drift) > MAX_DRIFT && !el.seeking) {
        if (music) this.stats.seeks++
        el.currentTime = want
      }
      if (el.paused) void el.play().catch(() => {})
    } else {
      if (!el.paused) el.pause()
      if (Math.abs(drift) > 0.02 && !el.seeking) el.currentTime = want
    }
    return el.readyState >= 3 || !playing
  }

  latency(): number {
    return (this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0)
  }

  /** Seconds the sounding music is off from where it should be (for the sync check). */
  drift(clockTime: number): number | null {
    const ch = this.channels.get('music')
    if (!ch) return null
    const t = clockTime + this.latency()
    const e = ch.events.find((x) => x.at <= t && t < x.at + x.duration)
    const d = e && ch.decks.find((x) => x.key === e.key)
    return d && !d.el.paused ? d.el.currentTime - this.sourceTime(e, t) : null
  }

  private peak(a: AnalyserNode): number {
    a.getFloatTimeDomainData(this.buf)
    let m = 0
    for (let i = 0; i < this.buf.length; i++) {
      const v = Math.abs(this.buf[i])
      if (v > m) m = v
    }
    return m
  }

  levels(): MixLevels {
    const pre = this.peak(this.meters.pre)
    return { music: this.peak(this.meters.music), panels: this.peak(this.meters.panels), master: this.peak(this.meters.post), clipping: pre >= 1 }
  }

  pause(): void {
    for (const ch of this.channels.values()) for (const d of ch.decks) d.el.pause()
  }

  destroy(): void {
    for (const ch of this.channels.values()) for (const d of ch.decks) this.unload(d)
    this.channels.clear()
    this.master.disconnect()
    this.limiter.disconnect()
  }
}
