/**
 * Home project-card preview side cache (UX-home-project-card-previews / UX-home-previews-complete).
 * Never written into the project file. Uses thumbsDir + sealThumbnail / project .pcover
 * patterns for app-encrypted and password-protected projects.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { isProtectedPath } from '../shared/library'
import { customThumbName } from '../shared/customThumb'
import { readMusic } from '../shared/music/model'
import { sourcesOf } from '../shared/music/sources'
import {
  HOME_PREVIEW_AUDIO_SEC,
  HOME_PREVIEW_PROXY_SEC,
  HOME_PREVIEW_PROXY_SIDE,
  HOME_PREVIEW_STILL_SIDE,
  chorusMarkerOffsetSec,
  isAcceptableStillLuma,
  lockedHomePreview,
  loudestWindowStartSec,
  lumaStats,
  pickTimelineStill,
  previewKindFor,
  stillTimeCandidates,
  timelineStillAt,
  type HomePreview,
  type HomePreviewKind
} from '../shared/projectPreview'
import type { WorkspaceMode } from '../shared/workspaceMode'
import { decryptBuffer, encryptBuffer } from './crypto'
import { probeMedia, runFfmpeg } from './ffmpeg'
import { homePreviewVideoArgs } from './encoderArgs'
import { aacArgs } from '../shared/audioQuality'
import { projectCoverKey, readProject } from './projects'
import { projectCover } from './covers'
import { captureMusicWorkspaceStill } from './musicStillCapture'
import { scheduler } from './scheduler'
import { getDataKey, isEncrypted } from './security'
import { cachedThumbnail, readThumbnail, sealThumbnail, thumbsDir } from './storage'

function dataKey(): Buffer {
  const key = getDataKey()
  if (!key) throw new Error('App data is locked.')
  return key
}

function projectMedia(value: unknown): { id?: unknown; path?: unknown; kind?: unknown }[] {
  if (!value || typeof value !== 'object') return []
  const media = (value as { media?: unknown }).media
  return Array.isArray(media) ? (media as { id?: unknown; path?: unknown; kind?: unknown }[]) : []
}

function projectAudioTracks(value: unknown): { id?: unknown; path?: unknown; duration?: unknown }[] {
  if (!value || typeof value !== 'object') return []
  const audio = (value as { audio?: unknown }).audio
  return Array.isArray(audio) ? (audio as { id?: unknown; path?: unknown; duration?: unknown }[]) : []
}

type ArrangementLike = { duration: number; scenes?: { start: number; duration: number; card?: unknown; panels?: { clips?: { sourceId: string | null; start: number; duration: number; in?: number }[] }[] }[] }

function arrangementOf(value: unknown): ArrangementLike | null {
  if (!value || typeof value !== 'object') return null
  const a = (value as { arrangement?: unknown }).arrangement
  if (!a || typeof a !== 'object') return null
  const duration = Number((a as { duration?: unknown }).duration)
  if (!(duration > 0)) return null
  return a as ArrangementLike
}

interface PreviewMeta {
  kind: HomePreviewKind
  videoClipId?: string | null
  /** Absolute path of a cached playable file (audio or proxy), when present. */
  playFile?: string | null
  /** Stable timeline still time (seconds). */
  stillTime?: number | null
  /** Source id chosen for the still (timeline). */
  stillSourceId?: string | null
  /** Music hover audio start offset (seconds into the mix). */
  audioOffsetSec?: number | null
}

const hashProject = (project: string): string =>
  createHash('sha1').update(path.resolve(project).toLowerCase()).digest('hex')

const stillOut = (project: string): string =>
  path.join(thumbsDir(), `${customThumbName(`home-preview-${hashProject(project)}`)}.jpg`)

const playOut = (project: string, ext: string): string =>
  path.join(thumbsDir(), `${customThumbName(`home-preview-${hashProject(project)}-play`)}.${ext}`)

const metaOut = (project: string): string =>
  path.join(thumbsDir(), `${customThumbName(`home-preview-${hashProject(project)}`)}.json`)

function quietNow(): boolean {
  try {
    return existsSync(path.join(process.cwd(), 'planning', 'QUIET'))
  } catch {
    return false
  }
}

/**
 * Optional busy gate (recording / other). Defaults off so this module never starts the audio
 * service. Main may call `setHomePreviewBlocked(true)` while a take is open.
 */
let homePreviewBlocked = false
export function setHomePreviewBlocked(blocked: boolean): void {
  homePreviewBlocked = !!blocked
}
function generationBlocked(): boolean {
  return homePreviewBlocked || quietNow()
}

async function readMeta(project: string): Promise<PreviewMeta | null> {
  const file = metaOut(project)
  const enc = `${file}.enc`
  try {
    if (isEncrypted() && existsSync(enc)) {
      const raw = decryptBuffer(dataKey(), await readFile(enc)).toString('utf8')
      return JSON.parse(raw) as PreviewMeta
    }
    if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8')) as PreviewMeta
  } catch {
    return null
  }
  return null
}

async function writeMeta(project: string, meta: PreviewMeta): Promise<void> {
  await mkdir(thumbsDir(), { recursive: true })
  const file = metaOut(project)
  const body = Buffer.from(JSON.stringify(meta), 'utf8')
  if (isEncrypted()) {
    const key = getDataKey()
    if (!key) return
    await rm(file, { force: true }).catch(() => {})
    await writeFile(`${file}.enc`, encryptBuffer(key, body))
  } else {
    await rm(`${file}.enc`, { force: true }).catch(() => {})
    await writeFile(file, body)
  }
}

async function writeStillJpeg(project: string, jpeg: Buffer, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<string | null> {
  await mkdir(thumbsDir(), { recursive: true })
  const out = stillOut(project)
  if (pk.protected) {
    if (!pk.key) return null
    await rm(out, { force: true }).catch(() => {})
    await rm(`${out}.enc`, { force: true }).catch(() => {})
    await writeFile(`${out}.pcover`, encryptBuffer(pk.key, jpeg))
    return `${out}.pcover`
  }
  await rm(`${out}.pcover`, { force: true }).catch(() => {})
  await rm(`${out}.enc`, { force: true }).catch(() => {})
  await writeFile(out, jpeg)
  return sealThumbnail(out)
}

async function readStillUrl(project: string, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<string | null> {
  const out = stillOut(project)
  if (pk.protected) {
    const file = `${out}.pcover`
    if (!pk.key || !existsSync(file)) return null
    try {
      return `data:image/jpeg;base64,${decryptBuffer(pk.key, await readFile(file)).toString('base64')}`
    } catch {
      return null
    }
  }
  return cachedThumbnail(out)
}

async function toStillJpeg(data: Buffer): Promise<Buffer> {
  return sharp(data, { failOn: 'none' })
    .rotate()
    .resize(HOME_PREVIEW_STILL_SIDE, HOME_PREVIEW_STILL_SIDE, { fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#1a1d24' })
    .jpeg({ quality: 82 })
    .toBuffer()
}

/** Seal a playable preview file when app encryption is on; password-protected never gets a plaintext play file. */
async function sealPlayFile(file: string, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<string | null> {
  if (pk.protected) {
    await rm(file, { force: true }).catch(() => {})
    return null
  }
  if (!isEncrypted()) return file
  const key = getDataKey()
  if (!key || !existsSync(file)) return null
  const enc = `${file}.enc`
  await writeFile(enc, encryptBuffer(key, await readFile(file)))
  await rm(file, { force: true }).catch(() => {})
  return enc
}

async function playUrlFor(metaPlay: string | null | undefined, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<string | null> {
  if (pk.protected || !metaPlay) return null
  if (!existsSync(metaPlay)) return null
  if (metaPlay.endsWith('.enc')) {
    try {
      const raw = decryptBuffer(dataKey(), await readFile(metaPlay))
      const mime = metaPlay.includes('-play.mp4') || metaPlay.endsWith('.mp4.enc') ? 'video/mp4' : 'audio/mp4'
      return `data:${mime};base64,${raw.toString('base64')}`
    } catch {
      return null
    }
  }
  return metaPlay
}

/** Deletes every Home preview artifact for a project (called when the project is wiped / removed). */
export async function deleteProjectPreview(project: string): Promise<void> {
  if (!project) return
  const out = stillOut(project)
  const meta = metaOut(project)
  await rm(out, { force: true }).catch(() => {})
  await rm(`${out}.enc`, { force: true }).catch(() => {})
  await rm(`${out}.pcover`, { force: true }).catch(() => {})
  await rm(meta, { force: true }).catch(() => {})
  await rm(`${meta}.enc`, { force: true }).catch(() => {})
  for (const ext of ['m4a', 'mp4', 'webm', 'jpg']) {
    const p = playOut(project, ext)
    await rm(p, { force: true }).catch(() => {})
    await rm(`${p}.enc`, { force: true }).catch(() => {})
  }
}

/** Guest sign-out / wipe: drop all home-preview caches under thumbs. */
export async function clearAllProjectPreviews(): Promise<void> {
  const dir = thumbsDir()
  if (!existsSync(dir)) return
  const { readdir } = await import('node:fs/promises')
  for (const name of await readdir(dir).catch(() => [] as string[])) {
    if (!name.startsWith('custom-home-preview-')) continue
    await rm(path.join(dir, name), { force: true }).catch(() => {})
  }
}

/**
 * Resolves the Home card preview for a project. Locked password projects → black card.
 * Protected Library paths → null still (same as covers).
 */
export async function resolveProjectPreview(project: string, mode: WorkspaceMode | undefined): Promise<HomePreview> {
  const kind = previewKindFor(mode)
  if (!project || isProtectedPath(project)) return { kind, stillUrl: null, playUrl: null, locked: false }
  const pk = await projectCoverKey(project)
  if (pk.protected && !pk.key) return lockedHomePreview(kind)

  const meta = await readMeta(project)
  let still = await readStillUrl(project, pk)
  const playFile = meta?.playFile && existsSync(meta.playFile) ? meta.playFile : null

  if ((kind === 'video' || kind === 'combined') && !still) {
    const cover = await projectCover(project).catch(() => null)
    if (cover) still = cover
  }

  return {
    kind,
    stillUrl: still,
    playUrl: await playUrlFor(playFile, pk),
    locked: false,
    videoClipId: meta?.videoClipId ?? meta?.stillSourceId ?? null
  }
}

/** Stores a Music workspace screenshot captured by the renderer on save/close. */
export async function storeMusicWorkspaceStill(project: string, image: Buffer): Promise<void> {
  if (!project || isProtectedPath(project)) return
  const pk = await projectCoverKey(project)
  if (pk.protected && !pk.key) return
  const jpeg = await toStillJpeg(image)
  await writeStillJpeg(project, jpeg, pk)
  jpeg.fill(0)
  const prev = (await readMeta(project)) ?? { kind: 'music' as const }
  await writeMeta(project, { ...prev, kind: 'music' })
}

/**
 * After a successful save: refresh video still / schedule music-video proxy / music still + audio.
 * Low-priority background work; never blocks the save path for long. Skipped during QUIET or recording.
 */
export function schedulePreviewRefresh(project: string, mode: WorkspaceMode | undefined): void {
  if (!project || isProtectedPath(project)) return
  if (generationBlocked()) return
  const kind = previewKindFor(mode)
  void scheduler
    .run({ lane: 'thumb', priority: 'background', threads: 1, memMB: 128 }, async () => {
      try {
        if (generationBlocked()) return
        await refreshPreview(project, kind)
      } catch {
        /* best-effort */
      }
    })
    .catch(() => {})
}

async function refreshPreview(project: string, kind: HomePreviewKind): Promise<void> {
  const pk = await projectCoverKey(project)
  if (pk.protected && !pk.key) return

  if (kind === 'video') {
    await refreshVideoStill(project, pk)
    return
  }
  if (kind === 'combined') {
    await refreshMusicVideoProxy(project, pk)
    return
  }
  await refreshMusicStill(project, pk)
  await refreshMusicAudio(project, pk)
}

async function refreshMusicStill(project: string, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<void> {
  const jpeg = await captureMusicWorkspaceStill(project)
  if (!jpeg?.length) return
  try {
    const sized = await toStillJpeg(jpeg)
    await writeStillJpeg(project, sized, pk)
    sized.fill(0)
  } finally {
    jpeg.fill(0)
  }
  const prev = (await readMeta(project)) ?? { kind: 'music' as const }
  await writeMeta(project, { ...prev, kind: 'music' })
}

async function extractFrameJpeg(file: string, atSec: number): Promise<Buffer | null> {
  const dir = thumbsDir()
  await mkdir(dir, { recursive: true })
  const part = path.join(dir, `home-frame-${createHash('sha1').update(`${file}|${atSec}`).digest('hex')}.part.jpg`)
  try {
    await runFfmpeg([
      '-y',
      '-ss',
      String(Math.max(0, atSec)),
      '-i',
      file,
      '-frames:v',
      '1',
      '-vf',
      `scale=${HOME_PREVIEW_STILL_SIDE}:-2`,
      '-q:v',
      '5',
      '-threads',
      '1',
      '-update',
      '1',
      part
    ])
    if (!existsSync(part)) return null
    return await readFile(part)
  } catch {
    return null
  } finally {
    await rm(part, { force: true }).catch(() => {})
  }
}

async function framePassesLuma(jpeg: Buffer): Promise<boolean> {
  try {
    const { data, info } = await sharp(jpeg, { failOn: 'none' })
      .ensureAlpha(0)
      .raw()
      .toBuffer({ resolveWithObject: true })
    const { mean, stddev } = lumaStats(data, info.channels)
    return isAcceptableStillLuma(mean, stddev)
  } catch {
    return false
  }
}

async function pathForMediaId(projectDoc: Awaited<ReturnType<typeof readProject>>, id: string): Promise<string | null> {
  const hit = projectMedia(projectDoc.value).find((m) => m.id === id && typeof m.path === 'string')
  if (hit && typeof hit.path === 'string' && existsSync(hit.path) && !isProtectedPath(hit.path)) return hit.path
  return null
}

async function refreshTimelineStill(
  project: string,
  pk: Awaited<ReturnType<typeof projectCoverKey>>,
  kind: 'video' | 'combined'
): Promise<void> {
  const cover = await projectCover(project).catch(() => null)
  if (cover) {
    const prev = (await readMeta(project)) ?? { kind }
    await writeMeta(project, { ...prev, kind, videoClipId: null, stillTime: null, stillSourceId: null })
    return
  }
  let projectDoc: Awaited<ReturnType<typeof readProject>>
  try {
    projectDoc = await readProject(project)
  } catch {
    return
  }
  const arrangement = arrangementOf(projectDoc.value)
  const prev = await readMeta(project)
  const pick = pickTimelineStill(arrangement, { timelineTime: prev?.stillTime, sourceId: prev?.stillSourceId })
  if (!pick?.sourceId) {
    await writeMeta(project, { ...(prev ?? { kind }), kind, videoClipId: null, stillTime: null, stillSourceId: null })
    return
  }

  let chosen: { sourceId: string; sourceTime: number; timelineTime: number } | null = null
  let jpeg: Buffer | null = null
  const times = [pick.timelineTime, ...stillTimeCandidates(arrangement?.duration ?? 0).filter((t) => Math.abs(t - pick.timelineTime) > 1e-6)]
  for (const t of times) {
    const hit = timelineStillAt(arrangement, t)
    if (!hit?.sourceId || hit.titleCard) continue
    const file = await pathForMediaId(projectDoc, hit.sourceId)
    if (!file) continue
    const frame = await extractFrameJpeg(file, hit.sourceTime)
    if (!frame) continue
    if (await framePassesLuma(frame)) {
      chosen = { sourceId: hit.sourceId, sourceTime: hit.sourceTime, timelineTime: hit.timelineTime }
      jpeg = frame
      break
    }
    if (!jpeg) {
      chosen = { sourceId: hit.sourceId, sourceTime: hit.sourceTime, timelineTime: hit.timelineTime }
      jpeg = frame
    } else {
      frame.fill(0)
    }
  }
  if (!jpeg || !chosen) {
    await writeMeta(project, {
      ...(prev ?? { kind }),
      kind,
      videoClipId: pick.sourceId,
      stillTime: pick.timelineTime,
      stillSourceId: pick.sourceId
    })
    return
  }
  try {
    const sized = await toStillJpeg(jpeg)
    await writeStillJpeg(project, sized, pk)
    sized.fill(0)
  } catch {
    /* keep prior still */
  } finally {
    jpeg.fill(0)
  }
  await writeMeta(project, {
    ...(prev ?? { kind }),
    kind,
    videoClipId: chosen.sourceId,
    stillTime: chosen.timelineTime,
    stillSourceId: chosen.sourceId
  })
}

async function refreshVideoStill(project: string, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<void> {
  await refreshTimelineStill(project, pk, 'video')
}

function collectMixInputs(projectDoc: Awaited<ReturnType<typeof readProject>>): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const push = (p: string): void => {
    if (!p || seen.has(p) || isProtectedPath(p) || !existsSync(p)) return
    seen.add(p)
    out.push(p)
  }
  const music = readMusic((projectDoc.value as { music?: unknown }).music)
  if (music.status === 'ok') {
    for (const s of sourcesOf(music.section)) {
      if (typeof s.ref === 'string' && !s.ref.startsWith('mmlib:')) push(s.ref)
    }
  }
  for (const a of projectAudioTracks(projectDoc.value)) {
    if (typeof a.path === 'string') push(a.path)
  }
  for (const m of projectMedia(projectDoc.value)) {
    if (m.kind === 'audio' && typeof m.path === 'string') push(m.path)
  }
  return out.slice(0, 8)
}

async function scanRmsWindows(file: string, hopSec: number): Promise<{ rms: number[]; duration: number }> {
  const info = await probeMedia(file).catch(() => null)
  const duration = info?.duration && info.duration > 0 ? info.duration : 0
  if (!(duration > 0)) return { rms: [], duration: 0 }
  const dir = thumbsDir()
  await mkdir(dir, { recursive: true })
  // Cap scan length so Home preview never walks a long song second-by-second.
  const scanDur = Math.min(duration, 120)
  const rms: number[] = []
  const hops = Math.max(1, Math.ceil(scanDur / hopSec))
  for (let i = 0; i < hops; i++) {
    const t = i * hopSec
    if (t >= scanDur) break
    const slice = path.join(dir, `home-rms-slice-${i}-${createHash('sha1').update(`${file}|${t}`).digest('hex').slice(0, 8)}.part.wav`)
    try {
      await runFfmpeg(['-y', '-ss', String(t), '-t', String(Math.min(hopSec, scanDur - t)), '-i', file, '-ac', '1', '-ar', '8000', '-f', 'wav', slice])
      if (!existsSync(slice)) {
        rms.push(0)
        continue
      }
      const wav = await readFile(slice)
      let sum = 0
      let n = 0
      for (let o = 44; o + 1 < wav.length; o += 2) {
        const s = wav.readInt16LE(o)
        sum += Math.abs(s)
        n++
      }
      rms.push(n ? sum / n / 32768 : 0)
    } catch {
      rms.push(0)
    } finally {
      await rm(slice, { force: true }).catch(() => {})
    }
  }
  return { rms, duration }
}

async function buildOfflineMix(inputs: string[], outWav: string): Promise<boolean> {
  if (!inputs.length) return false
  await mkdir(path.dirname(outWav), { recursive: true })
  if (inputs.length === 1) {
    try {
      await runFfmpeg(['-y', '-i', inputs[0]!, '-ac', '2', '-ar', '44100', outWav])
      return existsSync(outWav)
    } catch {
      return false
    }
  }
  const args: string[] = ['-y']
  for (const f of inputs) args.push('-i', f)
  const labels = inputs.map((_, i) => `[${i}:a]`).join('')
  args.push('-filter_complex', `${labels}amix=inputs=${inputs.length}:duration=longest:normalize=0[a]`, '-map', '[a]', '-ac', '2', '-ar', '44100', outWav)
  try {
    await runFfmpeg(args)
    return existsSync(outWav)
  } catch {
    return false
  }
}

async function refreshMusicAudio(project: string, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<void> {
  let projectDoc: Awaited<ReturnType<typeof readProject>>
  try {
    projectDoc = await readProject(project)
  } catch {
    return
  }
  const inputs = collectMixInputs(projectDoc)
  if (!inputs.length) {
    const prev = (await readMeta(project)) ?? { kind: 'music' as const }
    await writeMeta(project, { ...prev, kind: 'music' })
    return
  }
  if (pk.protected) {
    const prev = (await readMeta(project)) ?? { kind: 'music' as const }
    await writeMeta(project, { ...prev, kind: 'music', playFile: null })
    return
  }

  const dir = thumbsDir()
  await mkdir(dir, { recursive: true })
  const mixWav = path.join(dir, `home-mix-${hashProject(project)}.part.wav`)
  const out = playOut(project, 'm4a')
  const part = `${out}.part.m4a`
  try {
    const mixed = await buildOfflineMix(inputs, mixWav)
    if (!mixed) return

    const music = readMusic((projectDoc.value as { music?: unknown }).music)
    let offset = 0
    if (music.status === 'ok') {
      const chorus = chorusMarkerOffsetSec(music.section.markers, music.section.sampleRate)
      if (chorus != null) offset = chorus
      else {
        const { rms, duration } = await scanRmsWindows(mixWav, 1)
        offset = loudestWindowStartSec(rms, 1, HOME_PREVIEW_AUDIO_SEC, duration)
      }
    } else {
      const { rms, duration } = await scanRmsWindows(mixWav, 1)
      offset = loudestWindowStartSec(rms, 1, HOME_PREVIEW_AUDIO_SEC, duration)
    }

    await runFfmpeg([
      '-y',
      '-ss',
      String(Math.max(0, offset)),
      '-t',
      String(HOME_PREVIEW_AUDIO_SEC),
      '-i',
      mixWav,
      '-vn',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      part
    ])
    if (!existsSync(part)) return
    await rm(out, { force: true }).catch(() => {})
    await rm(`${out}.enc`, { force: true }).catch(() => {})
    await rename(part, out)
    const sealed = await sealPlayFile(out, pk)
    const prev = (await readMeta(project)) ?? { kind: 'music' as const }
    await writeMeta(project, { ...prev, kind: 'music', playFile: sealed, audioOffsetSec: offset })
  } catch {
    await rm(part, { force: true }).catch(() => {})
  } finally {
    await rm(mixWav, { force: true }).catch(() => {})
  }
}

async function refreshMusicVideoProxy(project: string, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<void> {
  let projectDoc: Awaited<ReturnType<typeof readProject>>
  try {
    projectDoc = await readProject(project)
  } catch {
    return
  }

  // Still: set cover wins; else mid-timeline non-dark frame (same rule as Video).
  await refreshTimelineStill(project, pk, 'combined')

  const arrangement = arrangementOf(projectDoc.value)
  const duration = arrangement?.duration && arrangement.duration > 0 ? arrangement.duration : 0
  const proxySec = Math.min(HOME_PREVIEW_PROXY_SEC, duration > 0 ? duration : HOME_PREVIEW_PROXY_SEC)

  // Build a simple timeline concat from scene order (first panel clips) + song mix audio.
  const segments: { file: string; inSec: number; dur: number }[] = []
  if (arrangement?.scenes) {
    let remain = proxySec
    for (const s of arrangement.scenes) {
      if (!(remain > 0)) break
      if (s.card) continue
      const panel = s.panels?.[0]
      for (const c of panel?.clips ?? []) {
        if (!(remain > 0)) break
        if (!c.sourceId) continue
        const file = await pathForMediaId(projectDoc, c.sourceId)
        if (!file) continue
        const take = Math.min(c.duration, remain)
        if (!(take > 0.05)) continue
        segments.push({ file, inSec: Math.max(0, c.in ?? 0), dur: take })
        remain -= take
      }
    }
  }
  if (!segments.length) {
    const prev = (await readMeta(project)) ?? { kind: 'combined' as const }
    await writeMeta(project, { ...prev, kind: 'combined', playFile: null })
    return
  }

  if (pk.protected) {
    const prev = (await readMeta(project)) ?? { kind: 'combined' as const }
    await writeMeta(project, { ...prev, kind: 'combined', playFile: null, videoClipId: segments[0] ? path.basename(segments[0].file) : null })
    return
  }

  const dir = thumbsDir()
  await mkdir(dir, { recursive: true })
  const out = playOut(project, 'mp4')
  const part = `${out}.part.mp4`
  const listFile = path.join(dir, `home-mv-${hashProject(project)}.part.txt`)
  const audioInputs = collectMixInputs(projectDoc)

  try {
    // Trim each segment to a temp, then concat demuxer (reliable for mixed codecs via re-encode).
    const temps: string[] = []
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]!
      const tmp = path.join(dir, `home-mv-seg-${hashProject(project)}-${i}.part.mp4`)
      await runFfmpeg([
        '-y',
        '-ss',
        String(seg.inSec),
        '-t',
        String(seg.dur),
        '-i',
        seg.file,
        '-an',
        '-vf',
        `scale=${HOME_PREVIEW_PROXY_SIDE}:-2`,
        ...homePreviewVideoArgs(),
        '-threads',
        '1',
        tmp
      ])
      if (existsSync(tmp)) temps.push(tmp)
    }
    if (!temps.length) return
    const listBody = temps.map((t) => `file '${t.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n')
    await writeFile(listFile, listBody, 'utf8')

    const ffArgs: string[] = ['-y', '-f', 'concat', '-safe', '0', '-i', listFile]
    if (audioInputs[0]) {
      ffArgs.push('-ss', '0', '-t', String(proxySec), '-i', audioInputs[0])
      ffArgs.push('-c:v', 'copy', ...aacArgs(96), '-shortest', '-movflags', '+faststart', part)
    } else {
      ffArgs.push('-c', 'copy', '-movflags', '+faststart', part)
    }
    await runFfmpeg(ffArgs)
    for (const t of temps) await rm(t, { force: true }).catch(() => {})
    if (!existsSync(part)) {
      await writeMeta(project, { kind: 'combined', playFile: null })
      return
    }
    await rm(out, { force: true }).catch(() => {})
    await rm(`${out}.enc`, { force: true }).catch(() => {})
    await rename(part, out)
    const sealed = await sealPlayFile(out, pk)
    const prev = (await readMeta(project)) ?? { kind: 'combined' as const }
    await writeMeta(project, { ...prev, kind: 'combined', playFile: sealed, videoClipId: prev.stillSourceId ?? null })
  } catch {
    await rm(part, { force: true }).catch(() => {})
    const prev = (await readMeta(project)) ?? { kind: 'combined' as const }
    await writeMeta(project, { ...prev, kind: 'combined', playFile: null })
  } finally {
    await rm(listFile, { force: true }).catch(() => {})
  }
}
