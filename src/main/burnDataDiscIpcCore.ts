/**
 * Data disc dialog IPC logic (no Electron import, so it is unit-tested directly; `burnDataDiscIpc.ts` wires it to
 * Electron's dialogs and the guarded IPC handlers). The window never names a path: file/folder/save dialogs run in main and the
 * window only holds opaque tokens for the chosen sources (valid for this app session).
 *
 * Writing an ISO or a disc puts the files there unencrypted, so both are refused while a protected project is active
 * (the same rule as the Audio CD dialog), and checked again after the modal save dialog.
 *
 * Channels (replies are `{ ok, ... }`):
 *  - `disc:data:add` ({ kind: 'files' | 'folder' }): `{ ok, items: { token, name, dir, bytes, files }[], failed: string[] }`
 *    (`bytes` = file data in bytes, `files` = file count; folders are walked, links skipped)
 *  - `disc:data:plan` ({ tokens, label }): `{ ok, problems, warnings, label, totalBytes, estimateBytes, fits, capacityBytes, fileSystems, files, folders }`
 *    (bytes; `fits` = smallest disc kind 'cd' | 'dvd' | 'dvd-dl' | 'bd' | 'bd-dl', `capacityBytes` = its writable size)
 *  - `disc:data:drives` (): `{ ok, drives: DataBurner[], error? }` (read-only IMAPI2 query)
 *  - `disc:data:saveIso` ({ tokens, label }): main-side save dialog, never replaces a file; `{ ok, name?, bytes?, error? }`
 *  - `disc:data:burn` ({ tokens, label, recorderId }): one burn at a time; events go to the sender as `disc:data:burnEvent`
 *  - `disc:data:cancel` (): cancels a burn that has not started writing (the runner ignores it once writing).
 */
import { basename } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { BurnEvent, BurnRunOptions, BurnRunResult, DataBurner } from './burnAudioCd'
import type { DataDiscPlan, DataDiscPlanResult } from './burnDataDisc'
import { DATA_DISC_SECTORS, FSI } from './burnDataDisc'

export const PROTECTED_DATA_DISC_REFUSAL = 'Files on a disc or an ISO image are not encrypted, so burning is not available while a protected project is open.'
export const DATA_DISC_BURN_EVENT = 'disc:data:burnEvent'
const MAX_TOKENS = 500
const MAX_LABEL = 64

/** What one handler call knows about its caller. */
export interface DataDiscCaller { send: (channel: string, payload: unknown) => void; window?: unknown }

export interface DataDiscIpcDeps {
  /** Main-side open dialog; returns absolute paths ([] = cancelled). */
  pick: (caller: DataDiscCaller, kind: 'files' | 'folder') => Promise<string[]>
  /** Main-side save dialog for the ISO; null = cancelled. */
  pickIso: (caller: DataDiscCaller, suggested: string) => Promise<string | null>
  /** A protected project is active (writing unencrypted files is refused). */
  protectedActive: () => boolean
  prepare: (sources: string[], label?: string) => Promise<DataDiscPlanResult>
  /** Walks one source for the item list (bytes + file count). */
  measure: (source: string) => Promise<{ bytes: number; files: number; dir: boolean; problems: string[] }>
  drives: () => Promise<{ ok: boolean; drives: DataBurner[]; error?: string }>
  writeIso: (plan: DataDiscPlan, isoPath: string) => Promise<BurnRunResult>
  burn: (sources: string[], recorderId: string, opts: BurnRunOptions & { label?: string }) => Promise<BurnRunResult & { warnings: string[] }>
  exists: (path: string) => Promise<boolean>
}

export type DataDiscHandler = (caller: DataDiscCaller, raw?: unknown) => Promise<unknown> | unknown

const fsNames = (flags: number): string[] => [
  ...(flags & FSI.iso9660 ? ['ISO 9660'] : []), ...(flags & FSI.joliet ? ['Joliet'] : []), ...(flags & FSI.udf ? ['UDF'] : [])
]

/** Builds the channel handlers over injected services (one token table and one burn slot per call). */
export function createDataDiscIpc(deps: DataDiscIpcDeps): Record<string, DataDiscHandler> {
  const sources = new Map<string, string>()
  const remember = (path: string): string => {
    if (sources.size >= MAX_TOKENS) sources.delete(sources.keys().next().value as string)
    const token = randomUUID()
    sources.set(token, path)
    return token
  }
  const req = (raw: unknown): Record<string, unknown> => (raw && typeof raw === 'object' ? raw as Record<string, unknown> : {})
  const label = (raw: unknown): string | undefined => (typeof raw === 'string' ? raw.slice(0, MAX_LABEL) : undefined)
  /** Resolves the window's tokens to paths; null when any is unknown (the window must add them again). */
  const paths = (raw: unknown): string[] | null => {
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_TOKENS) return null
    const out = raw.map((t) => (typeof t === 'string' ? sources.get(t) : undefined))
    return out.every((p): p is string => !!p) ? out : null
  }
  const UNKNOWN = { ok: false, error: 'Add the files again: some of them are no longer known.' }
  let burnAbort: AbortController | null = null

  return {
    'disc:data:add': async (caller, raw) => {
      const kind = req(raw)['kind'] === 'folder' ? 'folder' : 'files'
      const chosen = await deps.pick(caller, kind)
      if (!chosen.length) return { ok: false, cancelled: true }
      const items: { token: string; name: string; dir: boolean; bytes: number; files: number }[] = []
      const failed: string[] = []
      for (const p of chosen.slice(0, MAX_TOKENS)) {
        const m = await deps.measure(p)
        if (m.problems.length) { failed.push(...m.problems); continue }
        items.push({ token: remember(p), name: basename(p), dir: m.dir, bytes: m.bytes, files: m.files })
      }
      return { ok: true, items, failed }
    },

    'disc:data:plan': async (_caller, raw) => {
      const r = req(raw)
      const src = paths(r['tokens'])
      if (!src) return { ...UNKNOWN, problems: [UNKNOWN.error], warnings: [] }
      const p = await deps.prepare(src, label(r['label']))
      if (!p.ok || !p.plan) return { ok: false, problems: p.problems, warnings: p.warnings }
      const pl = p.plan
      return {
        ok: true, problems: [], warnings: p.warnings, label: pl.label, totalBytes: pl.totalBytes, estimateBytes: pl.estimateBytes,
        fits: pl.fits, capacityBytes: DATA_DISC_SECTORS[pl.fits] * 2048, fileSystems: fsNames(pl.fileSystems), files: pl.files.length, folders: pl.dirs.length
      }
    },

    'disc:data:drives': () => deps.drives(),

    'disc:data:saveIso': async (caller, raw) => {
      if (deps.protectedActive()) return { ok: false, error: PROTECTED_DATA_DISC_REFUSAL }
      const r = req(raw)
      const src = paths(r['tokens'])
      if (!src) return UNKNOWN
      const p = await deps.prepare(src, label(r['label']))
      if (!p.ok || !p.plan) return { ok: false, error: p.problems[0] ?? 'These files cannot be put on a disc.' }
      const target = await deps.pickIso(caller, `${p.plan.label}.iso`)
      if (!target) return { ok: false, cancelled: true }
      // Re-check after the (modal) save dialog: a protected project may have become active meanwhile.
      if (deps.protectedActive()) return { ok: false, error: PROTECTED_DATA_DISC_REFUSAL }
      // The image is written with CreateNew: an existing file is never replaced (the dialog's overwrite prompt included).
      if (await deps.exists(target)) return { ok: false, error: 'A file with that name already exists. Choose a new name; existing files are never replaced.' }
      const w = await deps.writeIso(p.plan, target)
      if (!w.ok) return { ok: false, error: w.error ?? 'The ISO image could not be written.' }
      const img = w.events.find((e): e is Extract<BurnEvent, { phase: 'data-image' }> => e.phase === 'data-image')
      return { ok: true, name: basename(target), bytes: img ? img.blocks * img.blockSize : undefined, warnings: p.warnings }
    },

    'disc:data:burn': async (caller, raw) => {
      if (deps.protectedActive()) return { ok: false, error: PROTECTED_DATA_DISC_REFUSAL }
      const r = req(raw)
      const src = paths(r['tokens'])
      if (!src) return UNKNOWN
      const recorderId = typeof r['recorderId'] === 'string' ? r['recorderId'] : ''
      if (!recorderId || recorderId.length > 512) return { ok: false, error: 'Choose a disc writer.' }
      if (burnAbort) return { ok: false, error: 'A disc is already being burned.' }
      // Re-check immediately before writing: a protected project may have become active after the first check
      // (same rule as the ISO path after its save dialog; there is no modal here, but the check is cheap).
      if (deps.protectedActive()) return { ok: false, error: PROTECTED_DATA_DISC_REFUSAL }
      burnAbort = new AbortController()
      try {
        const lbl = label(r['label'])
        const res = await deps.burn(src, recorderId, {
          signal: burnAbort.signal,
          ...(lbl !== undefined ? { label: lbl } : {}),
          onEvent: (ev) => caller.send(DATA_DISC_BURN_EVENT, ev)
        })
        return { ok: res.ok, warnings: res.warnings, ...(res.error ? { error: res.error } : {}), ...(res.cancelled ? { cancelled: true } : {}) }
      } finally {
        burnAbort = null
      }
    },

    'disc:data:cancel': () => {
      burnAbort?.abort()
      return { ok: true }
    }
  }
}
