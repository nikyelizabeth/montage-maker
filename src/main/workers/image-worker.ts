/**
 * Bundled heic-decode / libheif fallback for HEIC/HEIF (COLOUR-HEIC).
 * Main prefers the Windows WIC/OS decoder when available (`heicOs.ts` / `images.openImage`); this worker runs only
 * when that path is missing or fails. Do not remove without a working substitute.
 */
import { readFile } from 'node:fs/promises'
import { parentPort } from 'node:worker_threads'
import decode from 'heic-decode'

export interface WorkerRequest {
  id: number
  op: 'heicInfo' | 'heicDecode'
  file: string
}

export interface WorkerResponse {
  id: number
  error?: string
  width?: number
  height?: number
  /** RGBA pixels (transferred, not copied). */
  data?: ArrayBuffer
}

parentPort!.on('message', async (req: WorkerRequest) => {
  try {
    const buffer = await readFile(req.file)
    if (req.op === 'heicInfo') {
      const [first] = await decode.all({ buffer })
      parentPort!.postMessage({ id: req.id, width: first.width, height: first.height } satisfies WorkerResponse)
      return
    }
    const img = await decode({ buffer })
    const data = img.data.buffer.slice(img.data.byteOffset, img.data.byteOffset + img.data.byteLength) as ArrayBuffer
    parentPort!.postMessage({ id: req.id, width: img.width, height: img.height, data } satisfies WorkerResponse, [data])
  } catch (err) {
    parentPort!.postMessage({ id: req.id, error: err instanceof Error ? err.message : String(err) } satisfies WorkerResponse)
  }
})
