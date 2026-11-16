/**
 * Modern FCPXML writer (version 1.11-style). Minimal spine of asset-clips; own document, no SDK.
 * Pair with shared/interchange/parseFcpx for round-trips we author ourselves.
 */
import type { IxClip, IxTimeline } from '../../shared/interchange/types'
import { fileUrl } from './otio'
import { rateOf, toFrames } from './time'

const esc = (s: string): string =>
  s
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/** Rational seconds string used by FCPXML ("N/Ds"), aligned to the timeline frame rate. */
export function fcpxSeconds(seconds: number, fps: number): string {
  const r = rateOf(fps)
  const frames = Math.max(0, toFrames(seconds, r))
  if (r.ntsc) return `${frames * 1001}/${r.timebase * 1000}s`
  return `${frames}/${r.timebase}s`
}

function frameDuration(fps: number): string {
  const r = rateOf(fps)
  if (r.ntsc) return `1001/${r.timebase * 1000}s`
  return `1/${r.timebase}s`
}

function assetId(i: number): string {
  return `r${i + 2}`
}

export function writeFcpx(t: IxTimeline): string {
  const r = rateOf(t.fps)
  const formatId = 'r1'
  const assets = new Map<string, { id: string; clip: IxClip }>()
  const all = [...t.video, ...t.audio].flatMap((tr) => tr.clips).filter((c) => c.path && c.offline !== 'protected' && c.offline !== 'removed')
  for (const c of all) {
    const p = c.path as string
    if (!assets.has(p)) assets.set(p, { id: assetId(assets.size), clip: c })
  }
  const fd = frameDuration(t.fps)
  const resources = [
    `<format id="${formatId}" name="FFVideoFormat${t.height}p${Math.round(r.fps)}" frameDuration="${fd}" width="${t.width}" height="${t.height}"/>`,
    ...[...assets.entries()].map(([path, { id, clip }]) => {
      const dur = clip.sourceLength && clip.sourceLength > 0 ? fcpxSeconds(clip.sourceLength, t.fps) : fcpxSeconds(clip.sourceIn + clip.duration * Math.max(Math.abs(clip.speed), 1), t.fps)
      const hasVideo = clip.kind !== 'audio' ? '1' : '0'
      const hasAudio = clip.kind === 'audio' || clip.fileHasSound !== false ? '1' : '0'
      return `<asset id="${id}" name="${esc(clip.name)}" src="${esc(fileUrl(path))}" start="0s" duration="${dur}" hasVideo="${hasVideo}" hasAudio="${hasAudio}"/>`
    })
  ].join('')

  // Primary spine = top video track (last in bottom-first list), else first audio
  const top = t.video[t.video.length - 1] ?? t.audio[0]
  const spineClips = (top?.clips ?? [])
    .filter((c) => c.path && c.offline !== 'protected' && c.offline !== 'removed')
    .map((c) => {
      const id = assets.get(c.path as string)?.id
      if (!id) return ''
      return (
        `<asset-clip ref="${id}" name="${esc(c.name)}" offset="${fcpxSeconds(c.at, t.fps)}" ` +
        `duration="${fcpxSeconds(c.duration, t.fps)}" start="${fcpxSeconds(c.sourceIn, t.fps)}"/>`
      )
    })
    .join('')

  const seqDur = fcpxSeconds(t.duration, t.fps)
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE fcpxml>\n' +
    `<fcpxml version="1.11"><resources>${resources}</resources>` +
    `<library><event name="Montage Mirage"><project name="${esc(t.name)}">` +
    `<sequence format="${formatId}" tcStart="0s" duration="${seqDur}" tcFormat="NDF">` +
    `<spine>${spineClips}</spine></sequence></project></event></library></fcpxml>\n`
  )
}

export function fcpxLimits(t: IxTimeline): string[] {
  const out: string[] = []
  if (t.video.length > 1) out.push(`Only the top video track is in FCPXML (${t.video.length - 1} more left out)`)
  if (t.audio.length) out.push('Sound tracks beyond embedded clip audio')
  if (t.markers.length) out.push('Markers')
  if ([...t.video, ...t.audio].some((tr) => tr.clips.some((c) => c.transitionIn))) out.push('Dissolves (cuts only)')
  return out
}
