/**
 * The player's volume normalization (MP-3): a Web Audio chain per playing item. Off, each element goes straight to the output
 * (exactly the unprocessed sound); on, it goes through a gain and a limiter so peaks never clip. The context is closed when
 * the item changes or the player closes, which releases the audio output.
 */
interface Chain {
  src: MediaElementAudioSourceNode
  gain: GainNode
  limiter: DynamicsCompressorNode
}

export class NormalizeGraph {
  readonly ctx = new AudioContext()
  private chains = new Map<HTMLMediaElement, Chain>()
  private on = false
  private db = 0

  /** Routes this element through the graph (once; later calls only refresh the routing). */
  attach(el: HTMLMediaElement): void {
    if (this.ctx.state === 'closed') return
    if (!this.chains.has(el)) {
      const src = this.ctx.createMediaElementSource(el)
      const gain = this.ctx.createGain()
      const limiter = this.ctx.createDynamicsCompressor()
      // A fast, hard limiter: threshold just under full scale.
      limiter.threshold.value = -1.5
      limiter.knee.value = 0
      limiter.ratio.value = 20
      limiter.attack.value = 0.003
      limiter.release.value = 0.1
      this.chains.set(el, { src, gain, limiter })
      gain.connect(limiter)
      limiter.connect(this.ctx.destination)
    }
    this.route()
    void this.ctx.resume().catch(() => {})
  }

  /** Switches the processing on (with this gain) or off (the original sound, gain 1, no limiter). */
  set(on: boolean, db: number): void {
    this.on = on
    this.db = db
    this.route()
  }

  /** The gain now applied in dB (0 when off). */
  get appliedDb(): number {
    return this.on ? this.db : 0
  }

  private route(): void {
    for (const c of this.chains.values()) {
      c.src.disconnect()
      if (this.on) {
        c.gain.gain.value = 10 ** (this.db / 20)
        c.src.connect(c.gain)
      } else {
        c.gain.gain.value = 1
        c.src.connect(this.ctx.destination)
      }
    }
  }

  close(): void {
    this.chains.clear()
    if (this.ctx.state !== 'closed') void this.ctx.close().catch(() => {})
  }
}
