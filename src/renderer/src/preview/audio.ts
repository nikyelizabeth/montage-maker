import { dbToGain, eventKfGain, fadeGain, type AudioEvent } from '../../../shared/montage/audio'
import { previewGatePlan, type ClipGate } from '../../../shared/montage/clipLoudness'
import { activeBands, eqOutputDb, webAudioBand } from '../../../shared/montage/eq'
import type { AudioMix, EqBand } from '../../../shared/types'
import type { SyncStats } from './decoders'
import { getMonitor, monitorGain, onMonitor, type Monitor } from './monitor'

/** Corrections smaller than this are inaudible drift; larger ones re-seek. */
const MAX_DRIFT = 0.06
/** Seconds ahead an upcoming event is loaded and parked at its start. */
const PRELOAD = 10
/** Panels whose sound the preview plays (two audio elements each); the export mixes all of them. */
export const MAX_PANEL_CHANNELS = 16

interface Deck {
  el: HTMLAudioElement
  src: MediaElementAudioSourceNode
  /** Optional noise gate (envelope → gain graph; same threshold/range/attack/release as export agate). */
  gate: GateNodes | null
  gateKey: string
  /** The event's EQ, between the gate (or source) and the gain. */
  eq: BiquadFilterNode[]
  eqKey: string
  gain: GainNode
  /** Event key this element is prepared for. */
  key: string | null
  url: string | null
}

/** The preview gate's nodes: audio goes input → vca (= output); the detector drives vca.gain. */
interface GateNodes {
  input: AudioNode
  output: AudioNode
  nodes: AudioNode[]
}

const squareCurve = (() => {
  const n = 4097
  const c = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1
    c[i] = x * x
  }
  return c
})()

interface Channel {
  events: AudioEvent[]
  decks: Deck[]
  /** This channel's own sum (meters tap it), into its group. */
  bus: GainNode
}

const eqKeys = new WeakMap<object, string>()
/** A stable string for a band list (cached per list). */
function bandsKey(bands: EqBand[] | undefined): string {
  if (!bands?.length) return ''
  let k = eqKeys.get(bands)
  if (k === undefined) {
    k = JSON.stringify(bands)
    eqKeys.set(bands, k)
  }
  return k
}

/** Biquads for `bands`, connected in a row; returns the first and last (or null for none). */
function biquads(ctx: BaseAudioContext, bands: EqBand[]): BiquadFilterNode[] {
  const out = bands.map((b) => {
    const f = ctx.createBiquadFilter()
    const w = webAudioBand(b)
    f.type = w.type
    f.frequency.value = w.frequency
    f.Q.value = w.Q
    f.gain.value = w.gain
    return f
  })
  for (let i = 1; i < out.length; i++) out[i - 1].connect(out[i])
  return out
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
 * through streaming audio elements, two per channel, each with the event's EQ and its own gain for
 * the event's level and fades. Each channel has its own bus (for its meter) into its group (music,
 * video sound, overlay sound); the groups are summed, then go through the master EQ, the master
 * gain (with normalization), an optional limiter and the meters, and last the monitor volume,
 * which only changes what is heard here. Events start at the clock time plus the output latency,
 * so what is heard lines up with the picture.
 */
export class AudioMixer {
  private ctx: AudioContext
  private channels = new Map<string, Channel>()
  private music: GainNode
  private panels: GainNode
  private overlays: GainNode
  private sum: GainNode
  private masterEq: BiquadFilterNode[] = []
  private masterEqKey = ''
  private master: GainNode
  private limiter: DynamicsCompressorNode
  private out: GainNode
  private monitor: GainNode
  private meters: { music: AnalyserNode; panels: AnalyserNode; overlays: AnalyserNode; pre: AnalyserNode; post: AnalyserNode }
  /** Meters of single channels, made when the mixer shows them. */
  private channelMeters = new Map<string, AnalyserNode>()
  private limiting = false
  private masterDb = 0
  private normalizeDb = 0
  private buf = new Float32Array(2048)
  private urlOf: (e: AudioEvent) => string | null = () => null
  private offMonitor: () => void
  private rateMuted = false
  private lastMonitor: Monitor = getMonitor()
  /** Panel channels left out of the preview (over MAX_PANEL_CHANNELS). */
  dropped = 0
  readonly stats: SyncStats = { max: 0, seeks: 0, samples: 0 }

  constructor(ctx: AudioContext) {
    this.ctx = ctx
    this.meters = { music: this.analyser(), panels: this.analyser(), overlays: this.analyser(), pre: this.analyser(), post: this.analyser() }
    this.music = ctx.createGain()
    this.panels = ctx.createGain()
    this.overlays = ctx.createGain()
    this.sum = ctx.createGain()
    this.master = ctx.createGain()
    this.out = ctx.createGain()
    this.monitor = ctx.createGain()
    this.limiter = ctx.createDynamicsCompressor()
    // As close to the export's `alimiter` (-1 dBFS ceiling) as Web Audio gets.
    this.limiter.threshold.value = -1
    this.limiter.knee.value = 0
    this.limiter.ratio.value = 20
    this.limiter.attack.value = 0.003
    this.limiter.release.value = 0.05
    for (const [group, meter] of [
      [this.music, this.meters.music],
      [this.panels, this.meters.panels],
      [this.overlays, this.meters.overlays]
    ] as const) {
      group.connect(meter)
      group.connect(this.sum)
    }
    this.sum.connect(this.master)
    this.route(false)
    this.out.connect(this.meters.post)
    this.out.connect(this.monitor)
    this.monitor.connect(ctx.destination)
    this.applyMonitor(getMonitor())
    this.offMonitor = onMonitor((m) => this.applyMonitor(m))
  }

  private analyser(): AnalyserNode {
    const a = this.ctx.createAnalyser()
    a.fftSize = 2048
    return a
  }

  private applyMonitor(m: Monitor): void {
    this.lastMonitor = m
    this.monitor.gain.setTargetAtTime(this.rateMuted ? 0 : monitorGain(m), this.ctx.currentTime, 0.02)
  }

  /** Silences the output at playback rates other than 1 (on the graph gain; the elements are never paused for it). */
  setRateMuted(on: boolean): void {
    this.rateMuted = on
    this.applyMonitor(this.lastMonitor)
  }

  /** sum → master EQ → master gain → (limiter) → out, with the clip meter after the master gain. */
  private route(limit: boolean): void {
    this.sum.disconnect()
    for (const f of this.masterEq) f.disconnect()
    this.master.disconnect()
    this.limiter.disconnect()
    if (this.masterEq.length) {
      this.sum.connect(this.masterEq[0])
      this.masterEq[this.masterEq.length - 1].connect(this.master)
    } else this.sum.connect(this.master)
    for (let i = 1; i < this.masterEq.length; i++) this.masterEq[i - 1].connect(this.masterEq[i])
    this.master.connect(this.meters.pre)
    if (limit) {
      this.master.connect(this.limiter)
      this.limiter.connect(this.out)
    } else this.master.connect(this.out)
    this.limiting = limit
  }

  private applyMaster(): void {
    this.master.gain.setTargetAtTime(dbToGain(this.masterDb + this.normalizeDb), this.ctx.currentTime, 0.01)
  }

  /** The normalization gain (dB) measured for the current mix, or 0. */
  setNormalize(db: number): void {
    if (db === this.normalizeDb) return
    this.normalizeDb = db
    this.applyMaster()
  }

  /** New events (the arrangement or the mix changed). `urlOf` gives a playable URL, or null while it isn't ready. */
  setEvents(events: AudioEvent[], mix: AudioMix, urlOf: (e: AudioEvent) => string | null): void {
    this.urlOf = urlOf
    this.masterDb = mix.master + eqOutputDb(mix.eq)
    this.applyMaster()
    const eqBands = activeBands(mix.eq)
    const eqKey = JSON.stringify(eqBands)
    if (eqKey !== this.masterEqKey) {
      for (const f of this.masterEq) f.disconnect()
      this.masterEq = biquads(this.ctx, eqBands)
      this.masterEqKey = eqKey
      this.route(mix.limiter)
    } else if (mix.limiter !== this.limiting) this.route(mix.limiter)
    const byChannel = new Map<string, AudioEvent[]>()
    for (const e of events) {
      const list = byChannel.get(e.channel)
      if (list) list.push(e)
      else byChannel.set(e.channel, [e])
    }
    const panelIds = [...byChannel.keys()].filter((c) => c.startsWith('panel:')).sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)))
    const overlayIds = [...byChannel.keys()].filter((c) => c.startsWith('overlay:'))
    const keep = new Set(['music', 'background', ...panelIds.slice(0, MAX_PANEL_CHANNELS), ...overlayIds])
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
        const bus = this.ctx.createGain()
        // Background sound joins the overlay group (both are extra media); its strip meters its own bus.
        bus.connect(id === 'music' ? this.music : id.startsWith('overlay:') || id === 'background' ? this.overlays : this.panels)
        ch = { events: [], decks: [this.makeDeck(bus), this.makeDeck(bus)], bus }
        this.channels.set(id, ch)
        const meter = this.channelMeters.get(id)
        if (meter) bus.connect(meter)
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
    const src = this.ctx.createMediaElementSource(el)
    src.connect(gain)
    gain.connect(bus)
    return { el, src, gate: null, gateKey: '', eq: [], eqKey: '', gain, key: null, url: null }
  }

  /** Gate then EQ between the deck's source and its gain (same order as export `eventChain`). */
  private setDeckChain(d: Deck, gate: ClipGate | undefined, bands: EqBand[] | undefined): void {
    const gKey = gate ? JSON.stringify(gate) : ''
    const eKey = bandsKey(bands)
    if (gKey === d.gateKey && eKey === d.eqKey) return
    d.src.disconnect()
    for (const n of d.gate?.nodes ?? []) n.disconnect()
    for (const f of d.eq) f.disconnect()
    d.gate = gate ? this.makeGate(gate) : null
    d.gateKey = gKey
    d.eq = bands?.length ? biquads(this.ctx, bands) : []
    d.eqKey = eKey
    let node: AudioNode = d.src
    if (d.gate) {
      node.connect(d.gate.input)
      node = d.gate.output
    }
    if (d.eq.length) {
      node.connect(d.eq[0])
      d.eq[d.eq.length - 1].connect(d.gain)
    } else node.connect(d.gain)
  }

  /**
   * A real noise gate from audio nodes (REVIEW-1.6.17 M4; math in `previewGatePlan`, reference in
   * `simulatePreviewGate`): runs on the audio rendering thread, no timers or main-thread polling.
   */
  private makeGate(g: ClipGate): GateNodes {
    const ctx = this.ctx
    const p = previewGatePlan(g, ctx.sampleRate)
    const vca = ctx.createGain()
    vca.gain.value = 0 // the detector's control signal (closedGain..1) is the whole gain
    const pre = ctx.createGain()
    pre.gain.value = p.preGain
    const square = ctx.createWaveShaper()
    square.curve = squareCurve
    const env = ctx.createIIRFilter([1 - p.envA], [1, -p.envA])
    const step = ctx.createWaveShaper()
    const n = 4097
    const curve = new Float32Array(n)
    for (let i = 0; i < n; i++) curve[i] = (i / (n - 1)) * 2 - 1 >= p.stepAt ? 1 : p.closedGain
    step.curve = curve
    const smooth = ctx.createIIRFilter([1 - p.smoothA], [1, -p.smoothA])
    pre.connect(square).connect(env).connect(step).connect(smooth).connect(vca.gain)
    const input = ctx.createGain()
    input.connect(vca)
    input.connect(pre)
    return { input, output: vca, nodes: [input, pre, square, env, step, smooth, vca] }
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
    // Clip speed (K4): the element plays faster or slower with its pitch kept (as the export's atempo).
    d.el.preservesPitch = true
    d.el.playbackRate = e.rate ?? 1
    d.el.currentTime = at
  }

  /** Where in its source event `e` is at output time `t`. */
  private sourceTime(e: AudioEvent, t: number): number {
    const s = e.in + Math.max(0, t - e.at) * (e.rate ?? 1)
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
    if (el.playbackRate !== (e.rate ?? 1)) el.playbackRate = e.rate ?? 1
    this.setDeckChain(d, e.gate, e.eq)
    d.gain.gain.setTargetAtTime(e.gain * fadeGain(e.fades, t - e.at) * eventKfGain(e, t - e.at), this.ctx.currentTime, 0.01)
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

  /**
   * Peak levels of the channels the mixer shows: 'master', 'music', 'panels', 'overlays', or one
   * channel ('panel:<i>', 'overlay:<id>', 'background'). Single-channel meters are made on first use.
   */
  channelLevels(ids: string[]): Record<string, number> {
    const out: Record<string, number> = {}
    for (const id of ids) {
      if (id === 'master') out[id] = this.peak(this.meters.post)
      else if (id === 'music' || id === 'panels' || id === 'overlays') out[id] = this.peak(this.meters[id])
      else {
        let m = this.channelMeters.get(id)
        if (!m) {
          m = this.analyser()
          this.channelMeters.set(id, m)
          this.channels.get(id)?.bus.connect(m)
        }
        out[id] = this.peak(m)
      }
    }
    return out
  }

  pause(): void {
    for (const ch of this.channels.values()) for (const d of ch.decks) d.el.pause()
  }

  /** Empties every deck; sources load again when next needed. */
  unloadAll(): void {
    for (const ch of this.channels.values()) for (const d of ch.decks) this.unload(d)
  }

  destroy(): void {
    this.offMonitor()
    for (const ch of this.channels.values()) for (const d of ch.decks) this.unload(d)
    this.channels.clear()
    this.master.disconnect()
    this.limiter.disconnect()
    this.monitor.disconnect()
  }
}
