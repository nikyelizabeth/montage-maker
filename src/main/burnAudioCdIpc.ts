/**
 * IPC for the Audio CD dialog (CD master image + IMAPI2 burn). Editor window only; refused unless `musicStudio` or the
 * test hooks are on. The window never names a path: open/save dialogs run here and the window only gets opaque
 * tokens for the chosen files (valid for this app session). The in-app harness answers the dialogs with
 * MM_TEST_CD_TRACKS (paths separated by "|"), MM_TEST_CD_OUT (folder) and MM_TEST_CD_IMAGE (.cue), honoured only with
 * the test hooks.
 *
 * The image and the disc are unencrypted PCM, so writing and burning are refused while a protected project is active
 * (as for MIDI and mix exports).
 *  - `music:cd:addTracks` (): `{ ok, tracks: { token, name, samples (frames), sampleRate (Hz), bits, channels }[], failed: { name, error }[] }`
 *  - `music:cd:writeImage` ({ album, tokens, baseName }): writes + verifies BIN/CUE/PQ/MD5; `{ ok, issues, imageToken?, folder?, files?, problems? }`
 *  - `music:cd:openImage` (): picks a .cue; `{ ok, imageToken, name, tracks, seconds, warnings, problems }`
 *  - `music:cd:drives` (): `{ ok, drives }` (read-only IMAPI2 query)
 *  - `music:cd:burn` ({ imageToken, recorderId }): burns; events go to the sender as `music:cd:burnEvent`
 *  - `music:cd:cancel` (): cancels a burn that has not started writing.
 */
import { randomUUID } from 'node:crypto'
import { basename } from 'node:path'
import { app, BrowserWindow, dialog } from 'electron'
import { FLAGS } from '../shared/startup'
import { testHooksOn } from '../shared/testHooks'
import { CD_FRAMES_PER_SECOND, CD_TEXT_MAX, type CdAlbum, type CdTrack } from '../shared/music/cdMaster'
import { activeAudioProtectionDomain } from './audioIpc'
import { readCdSourceWav, verifyCdImage, writeCdImage } from './ddpCdImage'
import { burnAudioCd, listCdBurners, prepareAudioCdBurn } from './burnAudioCd'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any
const hooks = (): boolean => testHooksOn(process.env, app.isPackaged)
const on = (): boolean => FLAGS.musicStudio || hooks()
const sender = (e: unknown): Electron.WebContents => (e as { sender: Electron.WebContents }).sender
const win = (e: unknown): BrowserWindow | undefined => BrowserWindow.fromWebContents(sender(e)) ?? undefined
const OFF = { ok: false, error: 'Audio CDs are not available yet.' }
export const PROTECTED_CD_REFUSAL = 'Audio CD images and discs are not encrypted, so they are not available while a protected project is open.'

/** Chosen files of this session: token -> absolute path. */
const sources = new Map<string, string>()
const images = new Map<string, string>()
const MAX_TOKENS = 500
const remember = (map: Map<string, string>, path: string): string => {
  if (map.size >= MAX_TOKENS) map.delete(map.keys().next().value as string)
  const token = randomUUID()
  map.set(token, path)
  return token
}

const text = (v: unknown, max = CD_TEXT_MAX * 2): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined)
const seconds = (v: unknown, max: number): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(v, max) : undefined)

/** Validates the album from the window (lengths come from the files later; text is capped, numbers clamped). */
export function readCdAlbumRequest(raw: unknown): CdAlbum | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (!Array.isArray(o['tracks']) || o['tracks'].length === 0 || o['tracks'].length > 99) return null
  const tracks: CdTrack[] = o['tracks'].map((t) => {
    const r = (t && typeof t === 'object' ? t : {}) as Record<string, unknown>
    const isrc = text(r['isrc'], 20)?.replace(/-/g, '').toUpperCase()
    const gap = seconds(r['gapSeconds'], 60)
    const xf = seconds(r['crossfadeSeconds'], 60)
    return {
      title: text(r['title']) ?? '',
      lengthSamples: 0,
      ...(text(r['performer']) ? { performer: text(r['performer'])! } : {}),
      ...(isrc ? { isrc } : {}),
      ...(gap !== undefined ? { gapSeconds: gap } : {}),
      ...(xf !== undefined ? { crossfadeSeconds: xf } : {})
    }
  })
  const upc = text(o['upc'], 20)
  return { title: text(o['title']) ?? '', ...(text(o['performer']) ? { performer: text(o['performer'])! } : {}), ...(upc ? { upc } : {}), tracks }
}

let burnAbort: AbortController | null = null

export function registerBurnAudioCdIpc(handle: Handle): void {
  handle('music:cd:addTracks', async (e) => {
    if (!on()) return OFF
    let files: string[]
    if (hooks() && process.env['MM_TEST_CD_TRACKS']) files = process.env['MM_TEST_CD_TRACKS'].split('|').filter(Boolean)
    else {
      const res = await dialog.showOpenDialog(win(e)!, { title: 'Add tracks', properties: ['openFile', 'multiSelections'], filters: [{ name: 'WAV audio', extensions: ['wav'] }] })
      files = res.canceled ? [] : res.filePaths
    }
    if (files.length === 0) return { ok: false, cancelled: true }
    const tracks: unknown[] = []
    const failed: { name: string; error: string }[] = []
    for (const f of files.slice(0, 99)) {
      try {
        const s = await readCdSourceWav(f)
        tracks.push({ token: remember(sources, f), name: basename(f), samples: s.samples, sampleRate: s.sampleRate, bits: s.bits, channels: s.channels })
      } catch (err) {
        failed.push({ name: basename(f), error: err instanceof Error ? err.message : 'This file cannot be read.' })
      }
    }
    return { ok: true, tracks, failed }
  })

  handle('music:cd:writeImage', async (e, raw: unknown) => {
    if (!on()) return OFF
    if (activeAudioProtectionDomain()) return { ok: false, error: PROTECTED_CD_REFUSAL }
    const req = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const album = readCdAlbumRequest(req['album'])
    const tokens = Array.isArray(req['tokens']) ? req['tokens'] : []
    const paths = tokens.map((t) => (typeof t === 'string' ? sources.get(t) : undefined))
    if (!album || paths.length !== album.tracks.length || paths.some((p) => !p)) return { ok: false, error: 'Add the tracks again: some files are no longer known.' }
    const baseName = text(req['baseName'], 120) ?? 'Album'
    let folder: string | null
    if (hooks() && process.env['MM_TEST_CD_OUT']) folder = process.env['MM_TEST_CD_OUT']
    else {
      const res = await dialog.showOpenDialog(win(e)!, { title: 'Choose a folder for the CD image', properties: ['openDirectory', 'createDirectory'] })
      folder = res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
    }
    if (!folder) return { ok: false, cancelled: true }
    // Re-check after the (modal) folder dialog: a protected project may have become active meanwhile.
    if (activeAudioProtectionDomain()) return { ok: false, error: PROTECTED_CD_REFUSAL }
    try {
      const r = await writeCdImage({ outDir: folder, baseName, album, trackWavs: paths as string[] })
      if (!r.ok || !r.files) return { ok: false, issues: r.issues }
      const v = await verifyCdImage(r.files.cue)
      if (!v.ok) return { ok: false, issues: r.issues, problems: v.problems }
      return { ok: true, issues: r.issues, imageToken: remember(images, r.files.cue), folder, files: Object.values(r.files).map((f) => basename(f)), checked: v.checked }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'The image could not be written.' }
    }
  })

  handle('music:cd:openImage', async (e) => {
    if (!on()) return OFF
    let file: string | null
    if (hooks() && process.env['MM_TEST_CD_IMAGE']) file = process.env['MM_TEST_CD_IMAGE']
    else {
      const res = await dialog.showOpenDialog(win(e)!, { title: 'Open a CD image', properties: ['openFile'], filters: [{ name: 'CUE sheet', extensions: ['cue'] }] })
      file = res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
    }
    if (!file) return { ok: false, cancelled: true }
    try {
      const p = await prepareAudioCdBurn(file)
      const tracks = p.plan?.tracks.length ?? 0
      return { ok: p.ok, problems: p.problems, warnings: p.warnings, name: basename(file), tracks, seconds: p.plan ? p.plan.sectors / CD_FRAMES_PER_SECOND : 0, ...(p.ok ? { imageToken: remember(images, file) } : {}) }
    } catch (err) {
      return { ok: false, problems: [err instanceof Error ? err.message : 'The image cannot be read.'], warnings: [] }
    }
  })

  handle('music:cd:drives', async () => {
    if (!on()) return OFF
    return listCdBurners()
  })

  handle('music:cd:burn', async (e, raw: unknown) => {
    if (!on()) return OFF
    if (activeAudioProtectionDomain()) return { ok: false, error: PROTECTED_CD_REFUSAL }
    const req = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
    const cue = typeof req['imageToken'] === 'string' ? images.get(req['imageToken']) : undefined
    const recorderId = typeof req['recorderId'] === 'string' ? req['recorderId'] : ''
    if (!cue) return { ok: false, error: 'Write or open the CD image again.' }
    if (burnAbort) return { ok: false, error: 'A CD is already being burned.' }
    const wc = sender(e)
    burnAbort = new AbortController()
    try {
      const r = await burnAudioCd(cue, recorderId, {
        signal: burnAbort.signal,
        onEvent: (ev) => { if (!wc.isDestroyed()) wc.send('music:cd:burnEvent', ev) }
      })
      return { ok: r.ok, warnings: r.warnings, ...(r.error ? { error: r.error } : {}), ...(r.cancelled ? { cancelled: true } : {}) }
    } finally {
      burnAbort = null
    }
  })

  handle('music:cd:cancel', () => {
    burnAbort?.abort()
    return { ok: true }
  })
}
