import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { isProtectedPath } from '../shared/library'
import { CUSTOM_THUMB_SIDE, customThumbName } from '../shared/customThumb'
import { canEmbedCover } from '../shared/thumbCrop'
import { FFPROBE, runCapture, runFfmpeg } from './ffmpeg'
import { renameRetrying } from './atomic'
import { cachedThumbnail, sealThumbnail, thumbsDir } from './storage'
import { decryptBuffer, encryptBuffer } from './crypto'
import { projectCoverKey } from './projects'

/*
 * Project covers and export covers (spec 25). Additive, no project format change:
 *  - project cover: <userData>/thumbs/custom-project-<sha1(project file path)>.jpg (.enc while app encryption is on),
 *    so the automatic-thumbnail cleaner leaves it. A picture from protected media is refused.
 *  - cover of a password-protected project: only ever stored as <same name>.pcover, encrypted with that project's
 *    key (never plain, never under app encryption alone). It is readable only while the project's password has
 *    been entered here and is returned as an in-memory data URL (no file is written to be served).
 *  - export cover: a picture stored inside a finished MP4/M4V/MOV/MKV file (attached picture). Only the
 *    chosen file is rewritten, through a temporary copy that replaces it when ffmpeg succeeded. Players
 *    and websites decide for themselves whether they show it.
 */

const coverOut = (project: string): string => path.join(thumbsDir(), `${customThumbName(`project-${createHash('sha1').update(path.resolve(project).toLowerCase()).digest('hex')}`)}.jpg`)

function refuseProtected(project: string, sourceProtected: boolean): void {
  if (sourceProtected) throw new Error('That picture comes from protected media, so it can’t become the cover of an unprotected project or file. Save an unencrypted copy first if you want that.')
}

async function toJpeg(data: Buffer, side: number): Promise<Buffer> {
  return sharp(data, { failOn: 'none' }).rotate().resize(side, side, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#1a1d24' }).jpeg({ quality: 88 }).toBuffer()
}

/** The project cover picture (readable through the media protocol), or null. */
export async function projectCover(project: string): Promise<string | null> {
  if (!project || isProtectedPath(project)) return null
  const pk = await projectCoverKey(project)
  if (pk.protected) {
    const base = coverOut(project)
    // A plain cover made before the project was protected must not stay on disk.
    await rm(base, { force: true }).catch(() => {})
    await rm(`${base}.enc`, { force: true }).catch(() => {})
    const file = `${base}.pcover`
    if (!pk.key || !existsSync(file)) return null
    try {
      return `data:image/jpeg;base64,${decryptBuffer(pk.key, await readFile(file)).toString('base64')}`
    } catch {
      return null
    }
  }
  return cachedThumbnail(coverOut(project))
}

export async function setProjectCover(project: string, image: Buffer, sourceProtected: boolean): Promise<string> {
  if (!project) throw new Error('Save the project first: a cover belongs to the saved project file.')
  refuseProtected(project, sourceProtected)
  if (isProtectedPath(project)) throw new Error('Covers for projects in protected folders are not supported yet.')
  const jpeg = await toJpeg(image, CUSTOM_THUMB_SIDE)
  await mkdir(thumbsDir(), { recursive: true })
  const out = coverOut(project)
  const pk = await projectCoverKey(project)
  if (pk.protected) {
    if (!pk.key) throw new Error('Unlock the project first.')
    await rm(out, { force: true })
    await rm(`${out}.enc`, { force: true })
    await writeFile(`${out}.pcover`, encryptBuffer(pk.key, jpeg))
    jpeg.fill(0)
    return `${out}.pcover`
  }
  await rm(`${out}.enc`, { force: true })
  await writeFile(out, jpeg)
  return sealThumbnail(out)
}

export async function resetProjectCover(project: string): Promise<void> {
  if (!project) return
  const out = coverOut(project)
  await rm(out, { force: true })
  await rm(`${out}.enc`, { force: true })
  await rm(`${out}.pcover`, { force: true })
}

/** Writes `image` into `file` as its cover. Refused for files in protected folders and for unsupported types. */
export async function embedCover(file: string, image: Buffer, sourceProtected: boolean): Promise<void> {
  if (!canEmbedCover(file)) throw new Error('This file type can’t hold a cover picture. MP4, M4V, MOV and MKV can.')
  refuseProtected(file, sourceProtected)
  const info = await stat(file).catch(() => null)
  if (!info?.isFile()) throw new Error('That file is missing.')
  const jpeg = await toJpeg(image, 1280)
  const dir = path.dirname(file)
  const ext = path.extname(file)
  const stamp = `${process.pid}-${Date.now()}`
  const pic = path.join(dir, `.cover-${stamp}.jpg`)
  const tmp = path.join(dir, `.cover-${stamp}${ext}`)
  try {
    await writeFile(pic, jpeg)
    const mkv = ext.toLowerCase() === '.mkv'
    if (mkv) {
      await runFfmpeg(['-y', '-i', file, '-map', '0', '-c', 'copy', '-attach', pic, '-metadata:s:t:0', 'mimetype=image/jpeg', '-metadata:s:t:0', 'filename=cover.jpg', tmp])
    } else {
      const n = (await runCapture(FFPROBE, ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=index', '-of', 'csv=p=0', file]).catch(() => '')).split(/\r?\n/).filter((l) => l.trim()).length
      await runFfmpeg(['-y', '-i', file, '-i', pic, '-map', '0', '-map', '1', '-c', 'copy', `-disposition:v:${n}`, 'attached_pic', tmp])
    }
    if (!existsSync(tmp)) throw new Error('The cover could not be written into that file.')
    await renameRetrying(tmp, file)
  } finally {
    await rm(pic, { force: true }).catch(() => {})
    await rm(tmp, { force: true }).catch(() => {})
  }
}
