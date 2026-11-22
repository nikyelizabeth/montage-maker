// Local whisper.cpp STT adapter for K9 auto-captions. Pure Node: spawn + parse only.
// Downloads stay in the model manager; this module only unpacks a verified zip and runs whisper-cli.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { verifyModelFile } from '../models/download'
import {
  MODELS,
  WHISPER_CLI_EXE,
  WHISPER_EXTRACT_PREFIX,
  WHISPER_MODEL_ID,
  WHISPER_RUNTIME_ID,
  type ModelEntry
} from '../../shared/models'
import { registerTranscriber, type Transcriber, type TranscriptSegment } from '../../shared/mediaIndex'
import { extractZip, verifyExtracted } from './zipExtract'

export interface WhisperPrepared {
  exe: string
  dir: string
  modelPath: string
}

export interface WhisperHostDeps {
  prepare: () => Promise<WhisperPrepared>
  spawn?: typeof spawn
  timeoutMs?: number
}

/** Re-verify pins, unpack the CPU zip under `<root>/whisper/<id>/`, return exe + model paths. */
export function createWhisperPrepare(root: string, entries: readonly ModelEntry[] = MODELS): () => Promise<WhisperPrepared> {
  return async () => {
    const rt = entries.find((e) => e.id === WHISPER_RUNTIME_ID)
    const model = entries.find((e) => e.id === WHISPER_MODEL_ID)
    if (!rt || !model || !rt.extract) throw new Error('The captions runtime is not part of this build.')
    const rtDir = path.join(root, rt.id)
    for (const f of rt.files) if (!(await verifyModelFile(rtDir, f))) throw new Error('The captions runtime failed its check. Download it again.')
    const modelDir = path.join(root, model.id)
    for (const f of model.files) if (!(await verifyModelFile(modelDir, f))) throw new Error('The captions model failed its check. Download it again.')
    const dir = path.join(root, 'whisper', rt.id)
    const { hashes } = await extractZip(path.join(rtDir, rt.files[0]!.name), dir, rt.extract, [WHISPER_CLI_EXE], {
      stripPrefix: rt.extractPrefix ?? WHISPER_EXTRACT_PREFIX
    })
    if (!(await verifyExtracted(dir, hashes))) throw new Error('The captions runtime changed after unpacking.')
    return { exe: path.join(dir, WHISPER_CLI_EXE), dir, modelPath: path.join(modelDir, model.files[0]!.name) }
  }
}

/** Parse whisper-cli `-oj` JSON into timed segments (offsets are milliseconds). */
export function parseWhisperJson(raw: string): { lang: string; segments: TranscriptSegment[] } {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    throw new Error('Captions engine returned unreadable JSON.')
  }
  const root = data && typeof data === 'object' ? (data as Record<string, unknown>) : {}
  const result = root['result'] && typeof root['result'] === 'object' ? (root['result'] as Record<string, unknown>) : {}
  const lang = typeof result['language'] === 'string' && result['language'] ? result['language'] : 'und'
  const rows = Array.isArray(root['transcription']) ? root['transcription'] : []
  const segments: TranscriptSegment[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const r = row as Record<string, unknown>
    const text = typeof r['text'] === 'string' ? r['text'].trim() : ''
    if (!text) continue
    const offsets = r['offsets'] && typeof r['offsets'] === 'object' ? (r['offsets'] as Record<string, unknown>) : null
    const fromMs = typeof offsets?.['from'] === 'number' ? offsets['from'] : 0
    const toMs = typeof offsets?.['to'] === 'number' ? offsets['to'] : fromMs
    const start = Math.max(0, fromMs / 1000)
    const end = Math.max(start, toMs / 1000)
    segments.push({ start, end, text: text.slice(0, 200) })
  }
  return { lang, segments }
}

/**
 * Host that registers/unregisters the Transcriber hook and kills in-flight CLI children on lock.
 * Opt-in = both STT packs installed via the model manager (never at app start).
 */
export class WhisperHost {
  private readonly d: WhisperHostDeps
  private readonly children = new Set<ChildProcessWithoutNullStreams>()
  private registered = false

  constructor(deps: WhisperHostDeps) {
    this.d = deps
  }

  /** Register when both packs are installed; clear otherwise. */
  async sync(installed: (id: string) => boolean | Promise<boolean>): Promise<boolean> {
    const rtOk = await installed(WHISPER_RUNTIME_ID)
    const modelOk = await installed(WHISPER_MODEL_ID)
    if (rtOk && modelOk) {
      if (!this.registered) {
        registerTranscriber(this.asTranscriber())
        this.registered = true
      }
      return true
    }
    this.clear()
    return false
  }

  /** Lock / decoy / quit: kill children and drop the Transcriber hook. */
  clear(): void {
    for (const c of this.children) {
      try {
        c.kill()
      } catch {
        /* ignore */
      }
    }
    this.children.clear()
    if (this.registered) {
      registerTranscriber(null)
      this.registered = false
    }
  }

  private asTranscriber(): Transcriber {
    const runSpawn = this.d.spawn ?? spawn
    const timeoutMs = this.d.timeoutMs ?? 10 * 60 * 1000
    return {
      id: `whisper.cpp/${WHISPER_RUNTIME_ID}`,
      transcribe: async (file, signal) => {
        if (signal.aborted) return null
        const prepared = await this.d.prepare()
        const tmp = await mkdtemp(path.join(os.tmpdir(), 'mm-whisper-'))
        const outBase = path.join(tmp, 'out')
        const jsonPath = `${outBase}.json`
        try {
          const args = ['-m', prepared.modelPath, '-f', file, '-l', 'auto', '-oj', '-of', outBase, '-np', '-ng']
          const code = await new Promise<number | null>((resolve, reject) => {
            const c = runSpawn(prepared.exe, args, { cwd: prepared.dir, windowsHide: true }) as ChildProcessWithoutNullStreams
            this.children.add(c)
            const onAbort = (): void => {
              try {
                c.kill()
              } catch {
                /* ignore */
              }
            }
            signal.addEventListener('abort', onAbort, { once: true })
            const timer = setTimeout(onAbort, timeoutMs)
            c.on('error', (err) => {
              clearTimeout(timer)
              signal.removeEventListener('abort', onAbort)
              this.children.delete(c)
              reject(err)
            })
            c.on('close', (exit) => {
              clearTimeout(timer)
              signal.removeEventListener('abort', onAbort)
              this.children.delete(c)
              resolve(exit)
            })
          })
          if (signal.aborted) return null
          if (code !== 0) throw new Error(`Captions engine exited with code ${code ?? 'unknown'}`)
          return parseWhisperJson(await readFile(jsonPath, 'utf8'))
        } finally {
          await rm(tmp, { recursive: true, force: true }).catch(() => {})
        }
      }
    }
  }
}
