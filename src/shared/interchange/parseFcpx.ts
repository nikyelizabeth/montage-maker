/**
 * Modern FCPXML (Final Cut Pro X-style) reader — own walk of a minimal document we author
 * (version 1.9–1.11 style: resources + library/event/project/sequence/spine).
 * Times use "N/Ds" or "Ns" rational seconds.
 */
import { resolveMediaRef } from './paths'
import { parseInterchangeXml, xmlKid, xmlKids, xmlText, type XNode } from './safeXml'
import type { IxClip, IxParseResult, IxTimeline, IxTrack } from './types'
import type { ParseOpts } from './parseOtio'

/** FCPXML time "120/2500s" or "5s" → seconds. */
export function fcpxTime(v: string | undefined): number {
  if (!v) return 0
  const m = /^(-?\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?s$/i.exec(v.trim())
  if (!m) return 0
  const n = Number(m[1])
  const d = m[2] ? Number(m[2]) : 1
  return d > 0 && Number.isFinite(n) ? n / d : 0
}

function formatFps(format: XNode | undefined): { fps: number; width: number; height: number } {
  const fd = format?.attrs['frameDuration'] ?? '100/3000s'
  const frameSec = fcpxTime(fd) || 1 / 30
  const fps = frameSec > 0 ? 1 / frameSec : 30
  return {
    fps,
    width: Math.max(1, Number(format?.attrs['width']) || 1920),
    height: Math.max(1, Number(format?.attrs['height']) || 1080)
  }
}

type Asset = { path: string | null; name: string; hasVideo: boolean; hasAudio: boolean; duration: number }

function readAssets(resources: XNode | undefined, missing: string[], opts?: ParseOpts): { formats: Map<string, XNode>; assets: Map<string, Asset> } {
  const formats = new Map<string, XNode>()
  const assets = new Map<string, Asset>()
  for (const f of xmlKids(resources, 'format')) {
    if (f.attrs['id']) formats.set(f.attrs['id'], f)
  }
  for (const a of xmlKids(resources, 'asset')) {
    const id = a.attrs['id']
    if (!id) continue
    const src = a.attrs['src'] || xmlText(xmlKid(a, 'media-rep')) // rare
    const path = resolveMediaRef(a.attrs['src'] ?? src, missing, opts)
    assets.set(id, {
      path,
      name: a.attrs['name'] || 'Clip',
      hasVideo: a.attrs['hasVideo'] !== '0',
      hasAudio: a.attrs['hasAudio'] === '1',
      duration: fcpxTime(a.attrs['duration'])
    })
  }
  return { formats, assets }
}

function spineClips(
  spine: XNode | undefined,
  assets: Map<string, Asset>,
  fps: number,
  missing: string[],
  warnings: string[]
): IxClip[] {
  const clips: IxClip[] = []
  if (!spine) return clips
  for (const node of spine.children) {
    if (node.name !== 'asset-clip' && node.name !== 'clip' && node.name !== 'video' && node.name !== 'audio') continue
    const ref = node.attrs['ref']
    const asset = ref ? assets.get(ref) : undefined
    const offset = fcpxTime(node.attrs['offset'])
    const duration = fcpxTime(node.attrs['duration'])
    const start = fcpxTime(node.attrs['start'])
    if (duration <= 0) continue
    const name = node.attrs['name'] || asset?.name || 'Clip'
    const path = asset?.path ?? null
    if (!path && ref) missing.push(name)
    const tc = node.attrs['tcFormat']
    void tc
    // speed: format as timeMap or adjustStart — keep 1 unless laneRate present
    let speed = 1
    const rate = Number(node.attrs['audioRole'] ? 1 : node.attrs['lane'] ? 1 : 1)
    void rate
    for (const tm of xmlKids(node, 'timeMap')) {
      // uncommon; note only
      warnings.push('Variable speed maps in FCPXML become constant speed')
      void tm
    }
    clips.push({
      name,
      path,
      ...(path ? {} : { offline: 'missing' as const }),
      kind: asset && !asset.hasVideo && asset.hasAudio ? 'audio' : 'video',
      at: offset,
      duration,
      sourceIn: start,
      speed,
      sourceLength: asset?.duration || null,
      gainDb: 0,
      ...(asset ? { fileHasSound: asset.hasAudio } : {})
    })
    void fps
  }
  return clips.sort((a, b) => a.at - b.at)
}

/** Parse a modern FCPXML document. */
export function parseFcpx(text: string, opts?: ParseOpts): IxParseResult {
  const missing: string[] = []
  const warnings: string[] = []
  const root = parseInterchangeXml(text)
  if (!root || root.name !== 'fcpxml') {
    return {
      timeline: { name: 'Montage', fps: 30, width: 1920, height: 1080, duration: 0, video: [], audio: [], markers: [], notTranslated: [] },
      missingMedia: [],
      warnings: ['Not an FCPXML file.']
    }
  }
  const resources = xmlKid(root, 'resources')
  const { formats, assets } = readAssets(resources, missing, opts)
  const library = xmlKid(root, 'library')
  const event = xmlKid(library, 'event') ?? library
  const project = xmlKid(event, 'project') ?? xmlKid(root, 'project')
  const sequence = xmlKid(project, 'sequence') ?? xmlKid(root, 'sequence')
  if (!sequence) {
    return {
      timeline: { name: 'Montage', fps: 30, width: 1920, height: 1080, duration: 0, video: [], audio: [], markers: [], notTranslated: [] },
      missingMedia: [],
      warnings: ['No sequence was found in this FCPXML file.']
    }
  }
  const format = formats.get(sequence.attrs['format'] ?? '') ?? xmlKids(resources, 'format')[0]
  const { fps, width, height } = formatFps(format)
  const spine = xmlKid(sequence, 'spine')
  const spineAll = spineClips(spine, assets, fps, missing, warnings)
  const videoClips = spineAll.filter((c) => c.kind !== 'audio')
  const audioClips = spineAll.filter((c) => c.kind === 'audio')
  const duration = Math.max(
    fcpxTime(sequence.attrs['duration']),
    ...spineAll.map((c) => c.at + c.duration),
    0
  )
  const timeline: IxTimeline = {
    name: project?.attrs['name'] || sequence.attrs['name'] || 'Montage',
    fps,
    width,
    height,
    duration,
    video: videoClips.length ? [{ kind: 'video', name: 'Panel 1', clips: videoClips }] : [],
    audio: audioClips.length ? [{ kind: 'audio', name: 'Music', clips: audioClips }] : [],
    markers: [],
    notTranslated: ['Markers', 'Connected clips beyond the primary spine', 'Effects']
  }
  return { timeline, missingMedia: [...new Set(missing)], warnings }
}
