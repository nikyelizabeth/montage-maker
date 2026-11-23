// Live caption controller (LP-captions). Pure Node, dependencies injected: no network, no model download, no IPC here.
// The transcriber is the existing local whisper.cpp hook (`WhisperHost` -> `Transcriber`); this adds no second AI bus.
import {
  captionStartRefusal,
  idleCaptions,
  pushCaptionCue,
  stopCaptions,
  visibleCaptionCues,
  type CaptionLiveCue,
  type CaptionLivePrefs,
  type CaptionLiveState,
  type CaptionRefusal
} from '../../shared/live/captions'
import type { Transcriber } from '../../shared/mediaIndex'

export interface CaptionServiceDeps {
  prefs: () => CaptionLivePrefs
  modelInstalled: () => boolean | Promise<boolean>
  /** True when the audio source feeding captions is protected / decoy-isolated. */
  sourceProtected: () => boolean
  locked: () => boolean
  /** The registered local transcriber, or null when the STT packs are not installed. */
  transcriber: () => Transcriber | null
  onChange?: (visible: CaptionLiveCue[]) => void
  now?: () => number
}

export type CaptionStart = { ok: true } | { ok: false; reason: CaptionRefusal }

export class CaptionService {
  private state: CaptionLiveState = idleCaptions()
  private ctl: AbortController | null = null
  private readonly d: CaptionServiceDeps
  private t0 = 0

  constructor(deps: CaptionServiceDeps) {
    this.d = deps
  }

  get active(): boolean {
    return this.state.active
  }

  async start(): Promise<CaptionStart> {
    const reason = captionStartRefusal({
      prefs: this.d.prefs(),
      modelInstalled: (await this.d.modelInstalled()) && this.d.transcriber() !== null,
      sourceProtected: this.d.sourceProtected(),
      locked: this.d.locked()
    })
    if (reason) return { ok: false, reason }
    this.ctl = new AbortController()
    this.t0 = (this.d.now ?? Date.now)()
    this.state = { active: true, cues: [] }
    this.emit()
    return { ok: true }
  }

  /** Transcribe one finished audio chunk (a local temp file the caller owns). Never throws; failures just add no cue. */
  async feed(file: string, chunkStartMs: number): Promise<void> {
    const ctl = this.ctl
    const tr = this.d.transcriber()
    if (!ctl || !tr || !this.state.active) return
    // Re-check on every chunk: protection, lock and manual mute can change mid-session; the manual switch wins.
    if (this.d.locked() || this.d.sourceProtected()) return this.stop()
    if (this.d.prefs().muted) return
    let out: Awaited<ReturnType<Transcriber['transcribe']>> = null
    try {
      out = await tr.transcribe(file, ctl.signal)
    } catch {
      return
    }
    if (!out || ctl.signal.aborted || !this.state.active) return
    for (const seg of out.segments) {
      this.state = pushCaptionCue(this.state, this.d.prefs(), {
        tStartMs: chunkStartMs + seg.start * 1000,
        tEndMs: chunkStartMs + seg.end * 1000,
        text: seg.text
      })
    }
    this.emit()
  }

  visible(): CaptionLiveCue[] {
    return visibleCaptionCues(this.state, this.d.prefs(), (this.d.now ?? Date.now)() - this.t0)
  }

  /** Live Stop / program stop / Go Live stop / lock / quit. */
  stop(): void {
    this.ctl?.abort()
    this.ctl = null
    this.state = stopCaptions()
    this.emit()
  }

  private emit(): void {
    this.d.onChange?.(this.visible())
  }
}

/**
 * Chunked audio feed: finished temp chunks are transcribed one at a time; a chunk that arrives while one is running is
 * dropped (captions favour staying current over completeness). Lock / Stop / Go Live stop call `stop()`, which clears
 * the overlay and ignores later chunks. Owns no files: the caller deletes each chunk.
 */
export class CaptionChunkFeeder {
  private busy = false
  private readonly svc: CaptionService
  constructor(svc: CaptionService) {
    this.svc = svc
  }

  async push(file: string, chunkStartMs: number): Promise<boolean> {
    if (this.busy || !this.svc.active) return false
    this.busy = true
    try {
      await this.svc.feed(file, chunkStartMs)
      return true
    } finally {
      this.busy = false
    }
  }

  stop(): void {
    this.svc.stop()
  }
}
