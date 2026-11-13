// Tempo/beat/phase sync interface (ST4). Pure, no I/O, no Electron.
// Backends (MIDI clock, MTC, Ableton Link adapter) implement TempoSyncBackend.
// The Ableton Link SDK is GPLv2+ (dual licensed): it is NOT linked here; see
// planning/roadmap/DEFERRED-FEATURES.md. SimulatedPeerSession is our own model used for tests
// and for the shared convergence rule; it is not the Link wire protocol.

export interface TempoSyncState { enabled: boolean; peers: number; tempo: number; beat: number; quantum: number }

export interface TempoSyncBackend {
  readonly id: string
  /** Off by default; the user must call enable explicitly. */
  setEnabled(on: boolean): void
  /** Number of other peers currently seen on the local subnet. */
  peerCount(): number
  /** Beat position at host time (seconds) for the session timeline; phase = beat mod quantum. */
  beatAt(timeSec: number): number
  phaseAt(timeSec: number): number
  tempo(): number
  /** Propose a tempo (bpm); the session may clamp it. */
  requestTempo(bpm: number): void
}

export const TEMPO_MIN = 20
export const TEMPO_MAX = 999

export function clampTempo(bpm: number): number {
  if (!Number.isFinite(bpm)) return 120
  return Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, bpm))
}

/** True for loopback, link-local and RFC1918 private IPv4 addresses only (local subnet rule). */
export function isLocalSubnetAddress(ip: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip)
  if (!m) return false
  const [a, b, c, d] = m.slice(1).map(Number)
  if ([a, b, c, d].some((n) => n > 255)) return false
  return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254)
}

/** Shared timeline: beat = beat0 + (t - t0) * tempo / 60. */
interface Timeline { t0: number; beat0: number; tempo: number }

/**
 * In-memory session of simulated peers. Rule: the most recent tempo change (by timestamp) wins and
 * every peer re-anchors on the same timeline at that instant, so beat/phase stay identical and
 * beat is continuous across the change.
 */
export class SimulatedPeerSession {
  private timeline: Timeline = { t0: 0, beat0: 0, tempo: 120 }
  private stamp = 0
  private readonly peers = new Map<string, boolean>()
  readonly quantum: number
  constructor(quantum = 4) { this.quantum = quantum }

  join(id: string): SimulatedPeer {
    this.peers.set(id, false)
    return new SimulatedPeer(this, id)
  }
  /** @internal */ setPeerEnabled(id: string, on: boolean): void { if (this.peers.has(id)) this.peers.set(id, on) }
  /** @internal */ isEnabled(id: string): boolean { return this.peers.get(id) === true }
  /** @internal */ enabledCount(): number { let n = 0; for (const v of this.peers.values()) if (v) n++; return n }
  /** @internal */ beatAt(t: number): number { const x = this.timeline; return x.beat0 + ((t - x.t0) * x.tempo) / 60 }
  /** @internal */ tempo(): number { return this.timeline.tempo }
  /** @internal */ setTempo(bpm: number, t: number): void {
    if (t < this.stamp) return
    this.stamp = t
    this.timeline = { t0: t, beat0: this.beatAt(t), tempo: clampTempo(bpm) }
  }
}

export class SimulatedPeer implements TempoSyncBackend {
  readonly id: string
  private readonly session: SimulatedPeerSession
  constructor(session: SimulatedPeerSession, id: string) { this.session = session; this.id = id }
  setEnabled(on: boolean): void { this.session.setPeerEnabled(this.id, on) }
  peerCount(): number { return this.session.isEnabled(this.id) ? Math.max(0, this.session.enabledCount() - 1) : 0 }
  beatAt(t: number): number { return this.session.beatAt(t) }
  phaseAt(t: number): number { const q = this.session.quantum; return ((this.beatAt(t) % q) + q) % q }
  tempo(): number { return this.session.tempo() }
  /** Ignored while this peer has Link-style sync disabled. */
  requestTempo(bpm: number, atTimeSec = 0): void { if (this.session.isEnabled(this.id)) this.session.setTempo(bpm, atTimeSec) }
}
