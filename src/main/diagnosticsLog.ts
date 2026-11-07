import { appendFileSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { redactStack, redactText, redactValue, type LogValue } from '../shared/logRedact'

/**
 * Local diagnostics log (PQ-1). Structured JSON lines, rotated by size, never uploaded. Every field passes through
 * logRedact before it is written, so no media content, project text, file names, stream keys or tokens reach disk.
 * A protected profile gets the stricter setting (no path text at all) and its log lives only under that profile's
 * own folder, which the caller chooses. Main-process only; the real-time audio thread never calls this (the audio
 * service reports through its own lock-free ring to a logger thread, see PQ-1 follow-ups).
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'
export type LogProcess = 'main' | 'renderer' | 'audio-service' | 'gpu' | 'utility'
const RANK: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 }

export interface LogRecord {
  t: number
  level: LogLevel
  proc: LogProcess
  /** Correlation id: ties one user action or job across processes. */
  cid?: string
  /** A short event name from our own code, e.g. "app.start", "render-process-gone". */
  ev: string
  msg?: string
  data?: LogValue
}

export interface LoggerOptions {
  dir: string
  /** Rotate when the current file would pass this size. */
  maxFileBytes?: number
  /** Files kept besides the current one. */
  maxFiles?: number
  level?: LogLevel
  protectedProfile?: boolean
  now?: () => number
}

export const DEFAULT_MAX_FILE_BYTES = 512 * 1024
export const DEFAULT_MAX_FILES = 4
const FILE = 'mirage.log'
const MAX_LINE = 8 * 1024

export const newCorrelationId = (): string => randomBytes(6).toString('hex')

export interface Logger {
  log(level: LogLevel, proc: LogProcess, ev: string, msg?: string, data?: unknown, cid?: string): void
  error(proc: LogProcess, ev: string, err: unknown, data?: unknown, cid?: string): void
  setLevel(level: LogLevel): void
  files(): string[]
  dir: string
}

const SAFE_EV = /[^A-Za-z0-9._:-]/g

/** Serialises a record to one redacted line (exported for tests and the bundle preview). */
export function formatRecord(r: LogRecord, protectedProfile = false): string {
  const clean: LogRecord = {
    t: Math.floor(r.t),
    level: r.level,
    proc: r.proc,
    ...(r.cid ? { cid: r.cid.replace(SAFE_EV, '').slice(0, 24) } : {}),
    ev: r.ev.replace(SAFE_EV, '_').slice(0, 60),
    ...(r.msg ? { msg: redactText(r.msg, { protectedProfile, maxLength: 600 }) } : {}),
    ...(r.data !== undefined ? { data: redactValue(r.data, { protectedProfile }) } : {})
  }
  const line = JSON.stringify(clean)
  return line.length > MAX_LINE ? JSON.stringify({ ...clean, data: '…', msg: clean.msg?.slice(0, 200) }) : line
}

function rotate(dir: string, maxFiles: number): void {
  // mirage.log -> mirage.1.log -> mirage.2.log ...; the oldest beyond maxFiles is deleted.
  rmSync(join(dir, `mirage.${maxFiles}.log`), { force: true })
  for (let i = maxFiles - 1; i >= 1; i--) {
    try {
      renameSync(join(dir, `mirage.${i}.log`), join(dir, `mirage.${i + 1}.log`))
    } catch {
      // missing is fine
    }
  }
  try {
    renameSync(join(dir, FILE), join(dir, 'mirage.1.log'))
  } catch {
    // missing is fine
  }
}

export function createLogger(opts: LoggerOptions): Logger {
  const dir = opts.dir
  const maxBytes = Math.max(4096, opts.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES)
  const maxFiles = Math.max(1, opts.maxFiles ?? DEFAULT_MAX_FILES)
  const now = opts.now ?? Date.now
  const prot = !!opts.protectedProfile
  let level: LogLevel = opts.level ?? 'info'
  let size = -1

  const currentSize = (): number => {
    try {
      return statSync(join(dir, FILE)).size
    } catch {
      return 0
    }
  }

  const write = (r: LogRecord): void => {
    if (RANK[r.level] < RANK[level]) return
    try {
      mkdirSync(dir, { recursive: true })
      const line = `${formatRecord(r, prot)}\n`
      if (size < 0) size = currentSize()
      if (size > 0 && size + Buffer.byteLength(line) > maxBytes) {
        rotate(dir, maxFiles)
        size = 0
      }
      appendFileSync(join(dir, FILE), line)
      size += Buffer.byteLength(line)
    } catch {
      // Logging must never break the app.
    }
  }

  return {
    dir,
    log: (lv, proc, ev, msg, data, cid) => write({ t: now(), level: lv, proc, ev, msg, data: data as LogValue | undefined, cid }),
    error: (proc, ev, err, data, cid) => {
      const e = err instanceof Error ? err : new Error(String(err))
      write({
        t: now(), level: 'error', proc, ev, cid,
        msg: `${e.name}: ${e.message}`,
        data: { ...(typeof data === 'object' && data ? (data as object) : {}), stack: redactStack(e.stack, { protectedProfile: prot }) } as LogValue
      })
    },
    setLevel: (l) => {
      level = l
    },
    files: () => {
      try {
        return readdirSync(dir).filter((f) => /^mirage(\.\d+)?\.log$/.test(f)).sort().map((f) => join(dir, f))
      } catch {
        return []
      }
    }
  }
}
