/**
 * Track import / export I/O (Labs, 1.6.13 work-ahead).
 *
 * Main-process only: read a source project's music section (refusing locked
 * protected projects) and copy music-source media for a transfer bundle.
 * Encrypted / protected audio is copied as ciphertext only — never decrypted
 * to a plaintext temp. IPC: `music:track:readSource`, `music:track:copyMedia`,
 * `music:track:exportPackage` (registered via `registerTrackTransferIpc`).
 *
 * Security: copyMedia only accepts refs from a short-lived per-sender allowlist
 * issued by readSource (opaque sourceToken). exportPackage resolves allowed refs
 * from main's session project state, never from the renderer-supplied bundle paths
 * alone. destSourceId + dest filename are sanitized; results must stay under destDir.
 *
 * Electron / project I/O are required only inside IPC + read helpers so unit tests
 * can import the pure copy path without loading electron.
 */
import { randomUUID } from 'node:crypto'
import { copyFile, lstat, mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import {
  MAX_MEDIA_COPY_PLAN,
  isValidDestSourceId,
  musicSectionFromProject,
  parseTrackTransferBundle,
  sanitizeTransferBaseName,
  type MediaCopyMode,
  type MediaCopyPlanItem,
  type TrackTransferBundle
} from '../shared/music/trackTransfer'
import type { MusicSection } from '../shared/music/model'
import { FLAGS } from '../shared/startup'
import { testHooksOn } from '../shared/testHooks'
import { isProtectedPath } from '../shared/library'

const requireElectron = createRequire(import.meta.url)

function electron(): typeof import('electron') {
  return requireElectron('electron') as typeof import('electron')
}

export interface ReadSourceMusicOk {
  ok: true
  section: MusicSection
  /** True when the file uses a project password envelope. */
  protected: boolean
  /** Project domain id when protected; null otherwise. */
  protectionId: string | null
  /** Opaque token for copyMedia; required while the allowlist is live. */
  sourceToken?: string
}

export interface ReadSourceMusicErr {
  ok: false
  reason: string
  /** True when the caller must unlock with the project password. */
  needsUnlock?: boolean
}

export type ReadSourceMusicResult = ReadSourceMusicOk | ReadSourceMusicErr

/**
 * Read the music section of a project file. Protected projects must already be
 * unlocked in this session (same rule as opening the project).
 */
export async function readSourceProjectMusic(file: string): Promise<ReadSourceMusicResult> {
  if (typeof file !== 'string' || file.length < 1 || file.length > 4096) {
    return { ok: false, reason: 'project path is invalid' }
  }
  const { ProjectLockedError, isProtectedEnvelope } = await import('./projectFile')
  const { readProject } = await import('./projects')
  const { readProjectFile } = await import('./storage')
  try {
    // Peek the envelope first so we can return a clear unlock hint without throwing through layers.
    const rawPeek = await readProjectFile(file)
    if (isProtectedEnvelope(rawPeek)) {
      try {
        const read = await readProject(file)
        const music = musicSectionFromProject(read.value)
        if (!music.ok) return { ok: false, reason: music.reason }
        return {
          ok: true,
          section: music.section,
          protected: true,
          protectionId: read.protection?.id ?? rawPeek.record.id
        }
      } catch (err) {
        if (err instanceof ProjectLockedError) {
          return {
            ok: false,
            reason: 'This project has its own password. Unlock it to import tracks.',
            needsUnlock: true
          }
        }
        throw err
      }
    }
    const read = await readProject(file)
    const music = musicSectionFromProject(read.value)
    if (!music.ok) return { ok: false, reason: music.reason }
    return { ok: true, section: music.section, protected: false, protectionId: null }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not read the project'
    return { ok: false, reason: msg }
  }
}

export interface MediaCopyResultItem {
  sourceId: string
  destSourceId: string
  /** Absolute path or unchanged reference written into the destination MusicSource.ref. */
  ref: string
  copyMode: MediaCopyMode
  ok: boolean
  reason?: string
}

export interface ExecuteMediaCopyResult {
  copied: MediaCopyResultItem[]
  failed: MediaCopyResultItem[]
}

export interface SourceAllowlist {
  /** Normalized absolute paths and `mmlib:` refs that may be copied or referenced. */
  refs: ReadonlySet<string>
  /** Subset of refs that must stay ciphertext (never decrypted). */
  protectedRefs: ReadonlySet<string>
}

const SOURCE_TOKEN_TTL_MS = 10 * 60 * 1000

interface SourceTokenEntry extends SourceAllowlist {
  token: string
  senderId: number
  expiresAt: number
}

/** Per-sender short-lived allowlists from readSource (opaque sourceToken). */
const sourceTokens = new Map<string, SourceTokenEntry>()

function purgeExpiredTokens(now = Date.now()): void {
  for (const [k, e] of sourceTokens) {
    if (e.expiresAt <= now) sourceTokens.delete(k)
  }
}

/** Normalize a music-source ref for allowlist compare (absolute paths; mmlib unchanged). */
export function normalizeTransferRef(ref: string): string {
  if (typeof ref !== 'string' || !ref) return ''
  if (ref.startsWith('mmlib:')) return ref
  return path.resolve(ref)
}

/** Build the allowlist main trusts for a music section it opened itself. */
export function allowlistFromMusicSection(section: MusicSection): SourceAllowlist {
  const refs = new Set<string>()
  const protectedRefs = new Set<string>()
  for (const s of section.sources ?? []) {
    if (typeof s.ref !== 'string' || !s.ref) continue
    const key = normalizeTransferRef(s.ref)
    if (!key) continue
    refs.add(key)
    if (isProtectedPath(s.ref) || /\.mmenc$/i.test(s.ref) || /[/\\]protected-audio[/\\]/i.test(s.ref)) {
      protectedRefs.add(key)
    }
  }
  return { refs, protectedRefs }
}

function issueSourceToken(senderId: number, section: MusicSection): string {
  purgeExpiredTokens()
  for (const [k, e] of sourceTokens) {
    if (e.senderId === senderId) sourceTokens.delete(k)
  }
  const token = randomUUID()
  const allow = allowlistFromMusicSection(section)
  sourceTokens.set(token, {
    token,
    senderId,
    expiresAt: Date.now() + SOURCE_TOKEN_TTL_MS,
    refs: allow.refs,
    protectedRefs: allow.protectedRefs
  })
  return token
}

function lookupSourceToken(senderId: number, token: unknown): SourceAllowlist | null {
  purgeExpiredTokens()
  if (typeof token !== 'string' || !token) return null
  const entry = sourceTokens.get(token)
  if (!entry || entry.senderId !== senderId || entry.expiresAt <= Date.now()) return null
  return { refs: entry.refs, protectedRefs: entry.protectedRefs }
}

/** True when resolved `file` is a regular path strictly inside `dir` (no escape). */
export function isResolvedPathInsideDir(file: string, dir: string): boolean {
  const resolvedFile = path.resolve(file)
  const resolvedDir = path.resolve(dir)
  const sep = path.sep
  const prefix = resolvedDir.endsWith(sep) ? resolvedDir : resolvedDir + sep
  if (process.platform === 'win32') {
    return resolvedFile.toLowerCase().startsWith(prefix.toLowerCase()) && resolvedFile.length > prefix.length
  }
  return resolvedFile.startsWith(prefix) && resolvedFile.length > prefix.length
}

function resolveCopyMode(item: MediaCopyPlanItem, allow: SourceAllowlist | null): MediaCopyMode {
  const key = normalizeTransferRef(item.ref)
  if (item.copyMode === 'reference' || item.ref.startsWith('mmlib:')) return 'reference'
  if (
    item.copyMode === 'ciphertext' ||
    isProtectedPath(item.ref) ||
    /\.mmenc$/i.test(item.ref) ||
    (allow !== null && allow.protectedRefs.has(key))
  ) {
    return 'ciphertext'
  }
  return 'plain'
}

function failAll(plan: readonly MediaCopyPlanItem[], reason: string): ExecuteMediaCopyResult {
  return {
    copied: [],
    failed: plan.map((p) => ({
      sourceId: p.sourceId,
      destSourceId: p.destSourceId,
      ref: p.ref,
      copyMode: p.copyMode,
      ok: false,
      reason
    }))
  }
}

export interface ExecuteMediaCopyOptions {
  /** When set, every item.ref must be in this set (normalized). */
  allowlist: SourceAllowlist | null
  /** When true (default), reject plans that have no allowlist. */
  requireAllowlist?: boolean
}

/**
 * Copy music-source files for an import/export. Ciphertext sources are byte-copied
 * (no decrypt). Plain sources are byte-copied. Library refs are left unchanged.
 * `destDir` must be a directory the destination owns (caller creates it).
 */
export async function executeMediaCopy(
  plan: readonly MediaCopyPlanItem[],
  destDir: string,
  opts?: ExecuteMediaCopyOptions
): Promise<ExecuteMediaCopyResult> {
  const requireAllowlist = opts?.requireAllowlist !== false
  const allow = opts?.allowlist ?? null
  const copied: MediaCopyResultItem[] = []
  const failed: MediaCopyResultItem[] = []

  if (typeof destDir !== 'string' || destDir.length < 1) {
    return failAll(plan, 'destination folder is invalid')
  }
  if (plan.length > MAX_MEDIA_COPY_PLAN) {
    return failAll(plan, `media copy plan exceeds ${MAX_MEDIA_COPY_PLAN} items`)
  }
  if (requireAllowlist && !allow) {
    return failAll(plan, 'media copy allowlist is missing')
  }

  await mkdir(destDir, { recursive: true })
  const resolvedDestDir = path.resolve(destDir)

  for (const item of plan) {
    if (!isValidDestSourceId(item.destSourceId)) {
      failed.push({
        sourceId: item.sourceId,
        destSourceId: item.destSourceId,
        ref: item.ref,
        copyMode: item.copyMode,
        ok: false,
        reason: 'destination source id is invalid'
      })
      continue
    }

    const key = normalizeTransferRef(item.ref)
    if (allow && !allow.refs.has(key)) {
      failed.push({
        sourceId: item.sourceId,
        destSourceId: item.destSourceId,
        ref: item.ref,
        copyMode: item.copyMode,
        ok: false,
        reason: 'media ref is not in the allowed source set'
      })
      continue
    }

    const mode = resolveCopyMode(item, allow)
    if (mode === 'reference') {
      if (!item.ref.startsWith('mmlib:')) {
        failed.push({
          sourceId: item.sourceId,
          destSourceId: item.destSourceId,
          ref: item.ref,
          copyMode: mode,
          ok: false,
          reason: 'reference copy is only allowed for library refs'
        })
        continue
      }
      copied.push({
        sourceId: item.sourceId,
        destSourceId: item.destSourceId,
        ref: item.ref,
        copyMode: 'reference',
        ok: true
      })
      continue
    }

    try {
      const st = await lstat(item.ref)
      if (st.isSymbolicLink()) {
        failed.push({
          sourceId: item.sourceId,
          destSourceId: item.destSourceId,
          ref: item.ref,
          copyMode: mode,
          ok: false,
          reason: 'media path must not be a symbolic link'
        })
        continue
      }
      if (!st.isFile()) {
        failed.push({
          sourceId: item.sourceId,
          destSourceId: item.destSourceId,
          ref: item.ref,
          copyMode: mode,
          ok: false,
          reason: 'media path is not a regular file'
        })
        continue
      }

      const base = sanitizeTransferBaseName(path.basename(item.ref))
      const destName = `${item.destSourceId}-${base}`
      const destPath = path.resolve(resolvedDestDir, destName)
      if (!isResolvedPathInsideDir(destPath, resolvedDestDir)) {
        failed.push({
          sourceId: item.sourceId,
          destSourceId: item.destSourceId,
          ref: item.ref,
          copyMode: mode,
          ok: false,
          reason: 'destination path escapes the import folder'
        })
        continue
      }
      // Byte copy only — never decryptVerified / plaintext staging.
      await copyFile(item.ref, destPath)
      copied.push({
        sourceId: item.sourceId,
        destSourceId: item.destSourceId,
        ref: destPath,
        copyMode: mode,
        ok: true
      })
    } catch (err) {
      failed.push({
        sourceId: item.sourceId,
        destSourceId: item.destSourceId,
        ref: item.ref,
        copyMode: mode,
        ok: false,
        reason: err instanceof Error ? err.message : 'copy failed'
      })
    }
  }
  return { copied, failed }
}

/**
 * Apply successful copy results onto a remapped bundle's sources (updates `ref`).
 * Pure-ish: returns a new bundle object; does not touch disk.
 */
export function applyCopiedRefs(
  bundle: TrackTransferBundle,
  copied: readonly MediaCopyResultItem[]
): TrackTransferBundle {
  const parsed = parseTrackTransferBundle(bundle)
  if (!parsed.ok) return bundle
  const byDest = new Map(copied.filter((c) => c.ok).map((c) => [c.destSourceId, c.ref]))
  return {
    ...bundle,
    sources: bundle.sources.map((s) => {
      const ref = byDest.get(s.id)
      return ref !== undefined ? { ...s, ref } : s
    }),
    mediaCopy: bundle.mediaCopy.map((m) => {
      const ref = byDest.get(m.destSourceId)
      return ref !== undefined ? { ...m, ref } : m
    })
  }
}

/** Rewrite mediaCopy refs onto normalized allowlist keys (export: never trust raw bundle paths alone). */
export function bindMediaCopyToAllowlist(
  plan: readonly MediaCopyPlanItem[],
  allow: SourceAllowlist
): { ok: true; plan: MediaCopyPlanItem[] } | { ok: false; reason: string } {
  const out: MediaCopyPlanItem[] = []
  for (const item of plan) {
    const key = normalizeTransferRef(item.ref)
    if (!key || !allow.refs.has(key)) {
      return { ok: false, reason: 'media ref is not in the open project sources' }
    }
    out.push({ ...item, ref: key })
  }
  return { ok: true, plan: out }
}

/** IPC channel names (Labs track import/export). */
export const TRACK_TRANSFER_IPC = {
  readSource: 'music:track:readSource',
  copyMedia: 'music:track:copyMedia',
  exportPackage: 'music:track:exportPackage'
} as const

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any

const hooks = (): boolean => testHooksOn(process.env, electron().app.isPackaged)
const on = (): boolean => FLAGS.musicStudio || hooks()
const win = (e: unknown): import('electron').BrowserWindow | undefined =>
  electron().BrowserWindow.fromWebContents((e as { sender: Electron.WebContents }).sender) ?? undefined
const senderIdOf = (e: unknown): number => (e as { sender: { id: number } }).sender.id

const PROJECT_FILTER = { name: 'Montage Mirage project', extensions: ['montage.json', 'json'] }
const PACKAGE_FILTER = { name: 'Track package', extensions: ['mmtracks.json'] }

function isMediaCopyPlan(raw: unknown): raw is MediaCopyPlanItem[] {
  if (!Array.isArray(raw)) return false
  if (raw.length > MAX_MEDIA_COPY_PLAN) return false
  for (const item of raw) {
    if (!item || typeof item !== 'object') return false
    const o = item as Record<string, unknown>
    if (typeof o.sourceId !== 'string' || typeof o.destSourceId !== 'string' || typeof o.ref !== 'string') return false
    if (o.copyMode !== 'ciphertext' && o.copyMode !== 'plain' && o.copyMode !== 'reference') return false
  }
  return true
}

function parseCopyMediaArgs(raw: unknown): { token: string | null; plan: MediaCopyPlanItem[] } | null {
  if (isMediaCopyPlan(raw)) return { token: null, plan: raw }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (!isMediaCopyPlan(o.plan)) return null
  const token = typeof o.sourceToken === 'string' ? o.sourceToken : null
  return { token, plan: o.plan }
}

/** Allowed refs from the autosaved / open session project (main authority for export). */
export async function allowlistFromOpenSession(): Promise<SourceAllowlist | { error: string }> {
  const { readSession } = await import('./projects')
  const session = await readSession()
  if (!session) return { error: 'No open project session' }
  if ('locked' in session) return { error: 'The project session is locked' }
  const raw = session.raw
  if (!raw || typeof raw !== 'object') return { error: 'Project session is invalid' }
  const project = (raw as { project?: unknown }).project
  const music = musicSectionFromProject(project ?? raw)
  if (!music.ok) return { error: music.reason }
  return allowlistFromMusicSection(music.section)
}

/**
 * Register Labs track-transfer IPC. Editor window only; gated by musicStudio / test hooks.
 * Harness: `MM_TEST_OPEN_TRACK_PROJECT` / `MM_TEST_SAVE_TRACK_PACKAGE` answer dialogs when hooks are on.
 */
export function registerTrackTransferIpc(handle: Handle): void {
  const { app, dialog } = electron()
  handle(TRACK_TRANSFER_IPC.readSource, async (e) => {
    if (!on()) return { ok: false, reason: 'Track import is not available yet.' }
    let file: string | null
    if (hooks() && process.env['MM_TEST_OPEN_TRACK_PROJECT']) {
      file = process.env['MM_TEST_OPEN_TRACK_PROJECT']
    } else {
      const w = win(e)
      if (!w) return { ok: false, reason: 'No window' }
      const res = await dialog.showOpenDialog(w, {
        title: 'Import tracks from project',
        properties: ['openFile'],
        filters: [PROJECT_FILTER]
      })
      file = res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
    }
    if (!file) return { ok: false, cancelled: true }
    const read = await readSourceProjectMusic(file)
    if (!read.ok) return read
    const sourceToken = issueSourceToken(senderIdOf(e), read.section)
    return { ...read, sourceToken }
  })

  handle(TRACK_TRANSFER_IPC.copyMedia, async (e, rawArgs: unknown) => {
    if (!on()) return { ok: false, reason: 'Track import is not available yet.' }
    const parsed = parseCopyMediaArgs(rawArgs)
    if (!parsed) return { ok: false, reason: 'media copy plan is invalid' }
    const allow = lookupSourceToken(senderIdOf(e), parsed.token)
    if (!allow) return { ok: false, reason: 'source token is missing or expired; read the source project again' }
    // Durable under userData so sealed copies never land in a shared temp cache.
    const destDir = path.join(app.getPath('userData'), 'track-import', randomUUID())
    const result = await executeMediaCopy(parsed.plan, destDir, { allowlist: allow })
    return { ok: true, destDir, ...result }
  })

  handle(TRACK_TRANSFER_IPC.exportPackage, async (e, rawBundle: unknown) => {
    if (!on()) return { ok: false, reason: 'Track export is not available yet.' }
    const parsed = parseTrackTransferBundle(rawBundle)
    if (!parsed.ok) return { ok: false, reason: parsed.reason }
    const allow = await allowlistFromOpenSession()
    if ('error' in allow) return { ok: false, reason: allow.error }
    const bound = bindMediaCopyToAllowlist(parsed.bundle.mediaCopy, allow)
    if (!bound.ok) return { ok: false, reason: bound.reason }
    let file: string | null
    if (hooks() && process.env['MM_TEST_SAVE_TRACK_PACKAGE']) {
      file = process.env['MM_TEST_SAVE_TRACK_PACKAGE']
    } else {
      const w = win(e)
      if (!w) return { ok: false, reason: 'No window' }
      const res = await dialog.showSaveDialog(w, {
        title: 'Export tracks',
        defaultPath: 'Tracks.mmtracks.json',
        filters: [PACKAGE_FILTER]
      })
      file = res.canceled || !res.filePath ? null : res.filePath
    }
    if (!file) return { ok: false, cancelled: true }
    if (!file.toLowerCase().endsWith('.mmtracks.json')) file = `${file}.mmtracks.json`
    const mediaDir = path.join(path.dirname(file), `${path.basename(file, '.mmtracks.json')}-media`)
    const copy = await executeMediaCopy(bound.plan, mediaDir, { allowlist: allow })
    if (copy.failed.length) {
      return {
        ok: false,
        reason: copy.failed[0]?.reason ?? 'Could not copy media for the package',
        failed: copy.failed
      }
    }
    const outBundle = applyCopiedRefs(parsed.bundle, copy.copied)
    await writeFile(file, JSON.stringify(outBundle, null, 2), 'utf8')
    return { ok: true, file, mediaDir, copied: copy.copied.length }
  })
}

/** Test helper: clear short-lived tokens between cases. */
export function resetTrackTransferTokensForTests(): void {
  sourceTokens.clear()
}
