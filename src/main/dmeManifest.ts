/**
 * POST-delivery-wiring: writes the DME delivery manifest once a stem batch has finished (see `shared/music/dmeDelivery.ts`).
 *
 * Electron-free. The caller says where each stem went (`files`, stem file name -> path as written, `.mmenc` for a protected project)
 * and how to open a sink: a plain project gets an atomic `.part` + rename, a protected project gets the same encrypted sink the stems
 * used, so the manifest never lands on disk as plaintext. The checksum is of the file as delivered (for a protected project, of the
 * sealed `.mmenc` bytes: the plaintext is never read back from disk). The manifest is not part of any render key.
 */
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { buildDmeManifest, dmeManifestJson, type DmeDeliveryPlan, type DmeRenderResult } from '../shared/music/dmeDelivery'
import type { RenderSink } from './audioRender'

export interface DmeManifestWrite {
  /** The folder the stems were written to. */
  folder: string
  plan: DmeDeliveryPlan
  /** Stem file name (as in the plan) -> the path it was written to. */
  files: Readonly<Record<string, string>>
  meta: { title: string; sampleRate: number; format: string }
  /** True for a protected project: the manifest file gets `.mmenc` and is written through `openSink` only. */
  sealed: boolean
  openSink: (file: string) => Promise<RenderSink>
}

/** Size and SHA-256 of a file, streamed (a stem can be large). */
export async function hashFile(file: string): Promise<{ bytes: number; sha256: string }> {
  const h = createHash('sha256')
  let bytes = 0
  await new Promise<void>((resolve, reject) => {
    const s = createReadStream(file)
    s.on('data', (d) => { h.update(d); bytes += (d as Buffer).length })
    s.on('error', reject)
    s.on('end', resolve)
  })
  const st = await stat(file)
  if (st.size !== bytes) throw new Error(`The stem "${path.basename(file)}" changed while it was being checked`)
  return { bytes, sha256: h.digest('hex') }
}

/** Hashes every planned stem, builds and writes the manifest. Returns its path. Throws (nothing written) when a stem is missing. */
export async function writeDmeManifest(w: DmeManifestWrite): Promise<string> {
  const results: DmeRenderResult[] = []
  for (const s of w.plan.stems) {
    const written = w.files[s.file]
    if (!written) throw new Error(`The stem "${s.file}" was not written`)
    results.push({ file: s.file, ...(await hashFile(written)) })
  }
  const text = dmeManifestJson(buildDmeManifest(w.plan, results, w.meta))
  const target = path.resolve(path.join(w.folder, w.plan.manifestFile + (w.sealed ? '.mmenc' : '')))
  const sink = await w.openSink(target)
  try {
    await sink.write(Buffer.from(text, 'utf8'))
    await sink.commit()
  } catch (e) {
    await sink.abort().catch(() => undefined)
    throw e
  }
  return target
}
