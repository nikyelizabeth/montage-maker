/**
 * Music analysis worker thread (NF-6): runs "Detect tempo" / "Key & chords" off the main thread. Messages carry a
 * transferred Float32 mono buffer; the worker never touches files, keys or paths. One request per worker.
 */
import { parentPort } from 'node:worker_threads'
import { detectMusic, type MusicDetection } from '../../shared/music/musicDetect'

export interface MusicWorkerRequest { samples: Float32Array; sampleRate: number }
export type MusicWorkerResponse = { ok: true; detection: MusicDetection } | { ok: false; error: string }

parentPort!.once('message', (m: MusicWorkerRequest) => {
  let out: MusicWorkerResponse
  try {
    out = { ok: true, detection: detectMusic(m.samples, m.sampleRate) }
  } catch (e) {
    out = { ok: false, error: e instanceof Error ? e.message : 'The audio could not be analysed.' }
  }
  parentPort!.postMessage(out)
  parentPort!.close()
})
