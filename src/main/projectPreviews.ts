/**
 * Home project-card preview side cache (UX-home-project-card-previews).
 * Never written into the project file. Uses thumbsDir + sealThumbnail / project .pcover
 * patterns for app-encrypted and password-protected projects.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { isProtectedPath } from '../shared/library'
import { customThumbName } from '../shared/customThumb'
import {
  HOME_PREVIEW_AUDIO_SEC,
  HOME_PREVIEW_PROXY_SIDE,
  HOME_PREVIEW_STILL_SIDE,
  lockedHomePreview,
  pickStableVideoClip,
  previewKindFor,
  videoClipsFromMedia,
  type HomePreview,
  type HomePreviewKind
} from '../shared/projectPreview'
import type { WorkspaceMode } from '../shared/workspaceMode'
import { decryptBuffer, encryptBuffer } from './crypto'
import { runFfmpeg } from './ffmpeg'
import { projectCoverKey, readProject } from './projects'
import { projectCover } from './covers'
import { scheduler } from './scheduler'
import { getDataKey, isEncrypted } from './security'
import { cachedThumbnail, readThumbnail, sealThumbnail, thumbsDir } from './storage'
import { thumbnail } from './thumbs'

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

interface PreviewMeta {
  kind: HomePreviewKind
  videoClipId?: string | null
  /** Absolute path of a cached playable file (audio or proxy), when present. */
  playFile?: string | null
}

const hashProject = (project: string): string =>
  createHash('sha1').update(path.resolve(project).toLowerCase()).digest('hex')

const stillOut = (project: string): string =>
  path.join(thumbsDir(), `${customThumbName(`home-preview-${hashProject(project)}`)}.jpg`)

const playOut = (project: string, ext: string): string =>
  path.join(thumbsDir(), `${customThumbName(`home-preview-${hashProject(project)}-play`)}.${ext}`)

const metaOut = (project: string): string =>
  path.join(thumbsDir(), `${customThumbName(`home-preview-${hashProject(project)}`)}.json`)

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
  let playFile = meta?.playFile && existsSync(meta.playFile) ? meta.playFile : null

  // Video: prefer the project's set cover; else a stable random clip frame (generate in background if missing).
  if (kind === 'video' && !still) {
    const cover = await projectCover(project).catch(() => null)
    if (cover) still = cover
  }

  return {
    kind,
    stillUrl: still,
    playUrl: pk.protected ? null : playFile,
    locked: false,
    videoClipId: meta?.videoClipId ?? null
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
 * After a successful save: refresh video still / schedule music-video proxy / keep music still.
 * Low-priority background work; never blocks the save path for long.
 */
export function schedulePreviewRefresh(project: string, mode: WorkspaceMode | undefined): void {
  if (!project || isProtectedPath(project)) return
  const kind = previewKindFor(mode)
  void scheduler
    .run({ lane: 'thumb', priority: 'background', threads: 1, memMB: 96 }, async () => {
      try {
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
  // Music still comes from the renderer capture; try a short audio preview from first audio media.
  await refreshMusicAudio(project, pk)
}

async function refreshVideoStill(project: string, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<void> {
  // Prefer the user's set project cover — nothing else to generate.
  const cover = await projectCover(project).catch(() => null)
  if (cover) {
    await writeMeta(project, { kind: 'video', videoClipId: null, playFile: null })
    return
  }
  let projectDoc: Awaited<ReturnType<typeof readProject>>
  try {
    projectDoc = await readProject(project)
  } catch {
    return
  }
  const clips = videoClipsFromMedia(projectMedia(projectDoc.value))
  const prev = await readMeta(project)
  const pick = pickStableVideoClip(project, clips, prev?.videoClipId)
  if (!pick) {
    await writeMeta(project, { kind: 'video', videoClipId: null, playFile: null })
    return
  }
  const thumb = await thumbnail(pick.path, 'background')
  if (!thumb) {
    await writeMeta(project, { kind: 'video', videoClipId: pick.id, playFile: null })
    return
  }
  try {
    const buf = await readThumbnail(thumb)
    const jpeg = await toStillJpeg(buf)
    await writeStillJpeg(project, jpeg, pk)
    jpeg.fill(0)
  } catch {
    /* keep prior still */
  }
  await writeMeta(project, { kind: 'video', videoClipId: pick.id, playFile: null })
}

async function refreshMusicAudio(project: string, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<void> {
  let projectDoc: Awaited<ReturnType<typeof readProject>>
  try {
    projectDoc = await readProject(project)
  } catch {
    return
  }
  const audioPath = projectMedia(projectDoc.value).find((m) => m.kind === 'audio' && typeof m.path === 'string' && !isProtectedPath(String(m.path)))?.path
  if (typeof audioPath !== 'string' || !existsSync(audioPath)) {
    const prev = (await readMeta(project)) ?? { kind: 'music' as const }
    await writeMeta(project, { ...prev, kind: 'music' })
    return
  }
  if (pk.protected) {
    // No plaintext play file for password-protected projects on disk; hover play stays off until sealed media path exists.
    const prev = (await readMeta(project)) ?? { kind: 'music' as const }
    await writeMeta(project, { ...prev, kind: 'music', playFile: null })
    return
  }
  const out = playOut(project, 'm4a')
  await mkdir(thumbsDir(), { recursive: true })
  const part = `${out}.part.m4a`
  try {
    await runFfmpeg([
      '-y',
      '-t',
      String(HOME_PREVIEW_AUDIO_SEC),
      '-i',
      audioPath,
      '-vn',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      part
    ])
    if (existsSync(part)) {
      await rm(out, { force: true }).catch(() => {})
      const { rename } = await import('node:fs/promises')
      await rename(part, out)
      const prev = (await readMeta(project)) ?? { kind: 'music' as const }
      await writeMeta(project, { ...prev, kind: 'music', playFile: out })
    }
  } catch {
    await rm(part, { force: true }).catch(() => {})
  }
}

async function refreshMusicVideoProxy(project: string, pk: Awaited<ReturnType<typeof projectCoverKey>>): Promise<void> {
  let projectDoc: Awaited<ReturnType<typeof readProject>>
  try {
    projectDoc = await readProject(project)
  } catch {
    return
  }
  const clips = videoClipsFromMedia(projectMedia(projectDoc.value)).filter((c) => !isProtectedPath(c.path) && existsSync(c.path))
  const pick = clips[0]
  if (!pick) {
    await writeMeta(project, { kind: 'combined', playFile: null })
    return
  }
  // Still from the first clip while the proxy builds.
  const thumb = await thumbnail(pick.path, 'background')
  if (thumb) {
    try {
      const buf = await readThumbnail(thumb)
      const jpeg = await toStillJpeg(buf)
      await writeStillJpeg(project, jpeg, pk)
      jpeg.fill(0)
    } catch {
      /* ignore */
    }
  }
  if (pk.protected) {
    await writeMeta(project, { kind: 'combined', playFile: null, videoClipId: pick.id })
    return
  }
  const out = playOut(project, 'mp4')
  await mkdir(thumbsDir(), { recursive: true })
  const part = `${out}.part.mp4`
  try {
    await runFfmpeg([
      '-y',
      '-t',
      String(HOME_PREVIEW_AUDIO_SEC),
      '-i',
      pick.path,
      '-vf',
      `scale=${HOME_PREVIEW_PROXY_SIDE}:-2`,
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '28',
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-movflags',
      '+faststart',
      part
    ])
    if (existsSync(part)) {
      await rm(out, { force: true }).catch(() => {})
      const { rename } = await import('node:fs/promises')
      await rename(part, out)
      await writeMeta(project, { kind: 'combined', playFile: out, videoClipId: pick.id })
    }
  } catch {
    await rm(part, { force: true }).catch(() => {})
    await writeMeta(project, { kind: 'combined', playFile: null, videoClipId: pick.id })
  }
}
