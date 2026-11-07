/**
 * Peak worker thread (DAW-B7c): builds waveform peaks off the main thread. Messages carry transferred Float32 buffers of
 * interleaved stereo; the worker never touches files, keys or paths.
 */
import { parentPort } from 'node:worker_threads'
import { PeakBuilder, type PeakData } from '../../shared/audioPeaks'

export type PeakWorkerRequest =
  | { op: 'begin'; sampleRate: number; blockFrames: number }
  | { op: 'chunk'; samples: Float32Array }
  | { op: 'finish'; id: number }
  /** Cooperative shutdown: the worker closes its port and exits on its own (no forced terminate of an idle thread). */
  | { op: 'close' }

export interface PeakWorkerResponse { id: number; peaks: PeakData }

let builder: PeakBuilder | null = null

parentPort!.on('message', (m: PeakWorkerRequest) => {
  if (m.op === 'begin') builder = new PeakBuilder(m.sampleRate, m.blockFrames)
  else if (m.op === 'chunk') builder?.push(m.samples)
  else if (m.op === 'close') { builder = null; parentPort!.close() }
  else if (m.op === 'finish' && builder) {
    const peaks = builder.finish()
    builder = null
    parentPort!.postMessage({ id: m.id, peaks } satisfies PeakWorkerResponse)
  }
})
