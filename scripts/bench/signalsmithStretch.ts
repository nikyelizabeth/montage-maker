/**
 * Bench-only adapter (DAW-E9b): drives the Signalsmith Stretch WASM core (npm `signalsmith-stretch`, MIT) OFFLINE in Node
 * behind the same `StretchBackend` interface as the own `mirage` backend, so both can be measured on the same corpus.
 *
 * The npm build only exposes an AudioWorklet node. Its Emscripten core is reached by loading the module with a minimal
 * AudioWorklet stand-in (`AudioWorkletProcessor`, `registerProcessor`, `sampleRate`, `currentTime` globals), constructing the
 * captured processor once and using its `wasmModule` exports directly: `_presetDefault/_presetCheaper`, `_setBuffers`,
 * `_setTransposeSemitones`, `_seek`, `_process`, `_flush`, `_inputLatency`, `_outputLatency`.
 * Offline recipe (Signalsmith README): seek with the first `inputLatency` input samples, process the rest, then flush
 * `outputLatency` samples, so output sample 0 lines up with input sample 0.
 *
 * Returns null when the package is not installed (it is a devDependency used for measurement only).
 */
import type { StretchBackend, StretchInput, StretchJob, TimeMapPoint } from '../../src/shared/music/stretchDsp'
import { checkStretchInput } from '../../src/shared/music/stretchDsp'

interface WasmCore {
  _presetDefault(channels: number, sampleRate: number): void
  _presetCheaper(channels: number, sampleRate: number): void
  _setBuffers(channels: number, length: number): number
  _setTransposeSemitones(semitones: number, tonalityLimit: number): void
  _setFormantSemitones(semitones: number, compensate: boolean): void
  _seek(inputSamples: number, rate: number): void
  _process(inputSamples: number, outputSamples: number): void
  _flush(outputSamples: number): void
  _inputLatency(): number
  _outputLatency(): number
  _reset(): void
  HEAP8?: Int8Array
  exports?: { memory: WebAssembly.Memory }
}

let corePromise: Promise<WasmCore | null> | null = null

async function loadCore(): Promise<WasmCore | null> {
  const g = globalThis as Record<string, unknown>
  const saved = ['AudioWorkletProcessor', 'registerProcessor', 'sampleRate', 'currentTime'].map((k) => [k, g[k]] as const)
  let Proc: (new (options: unknown) => { wasmReady: boolean; wasmModule: WasmCore }) | null = null
  g.AudioWorkletProcessor = class { port = { postMessage(): void {}, onmessage: null as unknown } }
  g.registerProcessor = (_name: string, cls: typeof Proc) => { Proc = cls }
  g.sampleRate = 48000
  g.currentTime = 0
  try {
    const spec = 'signalsmith-stretch'
    await import(spec)
  } catch {
    return null
  } finally {
    // registerProcessor ran synchronously during the import; the processor below only needs `sampleRate` until it is ready.
    for (const [k, v] of saved) if (k !== 'sampleRate') { if (v === undefined) delete g[k]; else g[k] = v }
  }
  if (!Proc) return null
  const P = Proc as new (options: unknown) => { wasmReady: boolean; wasmModule: WasmCore }
  const node = new P({ numberOfOutputs: 1, outputChannelCount: [2] })
  for (let i = 0; i < 500 && !node.wasmReady; i++) await new Promise((r) => setTimeout(r, 10))
  if (saved[2]![1] === undefined) delete g.sampleRate
  else g.sampleRate = saved[2]![1]
  return node.wasmReady ? node.wasmModule : null
}

const BLOCK = 4096

function heap(core: WasmCore): ArrayBuffer {
  return (core.exports ? core.exports.memory.buffer : core.HEAP8!.buffer) as ArrayBuffer
}

/** Input position (fractional samples) for output position `d` along `map` (linear inside each segment). */
function mapAt(map: TimeMapPoint[], d: number): number {
  for (let i = 1; i < map.length; i++) {
    const a = map[i - 1]!
    const b = map[i]!
    if (d <= b.dst || i === map.length - 1) return a.src + ((d - a.dst) * (b.src - a.src)) / (b.dst - a.dst)
  }
  return map[map.length - 1]!.src
}

function stretchWith(core: WasmCore, preset: 'default' | 'cheaper', x: StretchInput): Float32Array[] {
  checkStretchInput(x)
  const nch = x.channels.length
  const inLen = x.channels[0]!.length
  const outLen = x.map[x.map.length - 1]!.dst
  if (preset === 'cheaper') core._presetCheaper(nch, x.sampleRate)
  else core._presetDefault(nch, x.sampleRate)
  core._reset()
  const inLat = core._inputLatency()
  const outLat = core._outputLatency()
  const cap = Math.max(BLOCK * 8, inLat + outLat + 16)
  const ptr = core._setBuffers(nch, cap)
  core._setTransposeSemitones(x.semitones, 8000 / x.sampleRate)
  core._setFormantSemitones(0, false)
  const inView = (c: number, n: number): Float32Array => new Float32Array(heap(core), ptr + 4 * cap * c, n)
  const outView = (c: number, n: number): Float32Array => new Float32Array(heap(core), ptr + 4 * cap * (c + nch), n)
  const read = (c: number, from: number, n: number): void => {
    const v = inView(c, n)
    const src = x.channels[c]!
    for (let i = 0; i < n; i++) {
      const j = from + i
      v[i] = j >= 0 && j < inLen ? src[j]! : 0
    }
  }
  const out = x.channels.map(() => new Float32Array(outLen))
  // Same timing as the library's own worklet: input fed while producing output sample `o` ends at map(o + outLat) + inLat,
  // so what comes out at `o` is the input at map(o) (no extra delay). Positions outside the input read as silence.
  const seekLen = inLat + outLat
  let inPos = Math.round(mapAt(x.map, outLat)) + inLat
  for (let c = 0; c < nch; c++) read(c, inPos - seekLen, seekLen)
  const firstRate = (x.map[1]!.src - x.map[0]!.src) / (x.map[1]!.dst - x.map[0]!.dst)
  core._seek(seekLen, firstRate)
  let o = 0
  while (o < outLen) {
    const n = Math.min(BLOCK, outLen - o)
    const want = Math.round(mapAt(x.map, o + n + outLat)) + inLat
    const take = Math.max(0, Math.min(cap, want - inPos))
    for (let c = 0; c < nch; c++) read(c, inPos, take)
    core._process(take, n)
    inPos += take
    for (let c = 0; c < nch; c++) out[c]!.set(outView(c, n), o)
    o += n
  }
  return out
}

function backendFor(core: WasmCore, preset: 'default' | 'cheaper'): StretchBackend {
  return {
    id: preset === 'default' ? 'signalsmith' : 'signalsmith-cheaper',
    label: `Signalsmith Stretch 1.3.2 (${preset} preset)`,
    licence: 'MIT',
    formantPreserving: true,
    create(input: StretchInput): StretchJob {
      let res: Float32Array[] | null = null
      const length = input.map[input.map.length - 1]!.dst
      return {
        length,
        step() { res ??= stretchWith(core, preset, input); return true },
        result() { if (!res) throw new Error('The stretch is not finished.'); return res }
      }
    }
  }
}

/** Signalsmith backends (default + cheaper preset), or null when `signalsmith-stretch` is not installed or will not load. */
export async function loadSignalsmithBackends(): Promise<StretchBackend[] | null> {
  corePromise ??= loadCore()
  const core = await corePromise
  return core ? [backendFor(core, 'default'), backendFor(core, 'cheaper')] : null
}
