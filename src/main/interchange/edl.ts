/**
 * CMX 3600 EDL writer. An EDL holds one picture track and up to two sound channels: the top video
 * track (panel 1) and the first two sound tracks. Clips are named by `* FROM CLIP NAME` and
 * `* SOURCE FILE` comments (how Resolve and Premiere relink EDLs); speed is an M2 line.
 * Protected and removed media are left out (a gap).
 */
import type { IxTimeline } from './model'
import { placeTrack, rateOf, timecode, type Placed, type Rate } from './time'

const REEL = 'AX'

/** EDL titles and comments are one line of plain ASCII. */
const ascii = (s: string): string => s.replace(/[\r\n]+/g, ' ').replace(/[^\x20-\x7e]/g, '_').slice(0, 200)

function event(n: number, channel: string, p: Placed, r: Rate): string[] {
  const num = String(n).padStart(3, '0')
  const srcOut = p.srcIn + (p.clip.speed === 0 ? p.to - p.from : p.srcLen)
  const lines = [
    `${num}  ${REEL.padEnd(8)} ${channel.padEnd(5)} C        ${timecode(p.srcIn, r)} ${timecode(srcOut, r)} ${timecode(p.from, r)} ${timecode(p.to, r)}`
  ]
  if (p.clip.speed !== 1) {
    const fps = (p.clip.speed * r.timebase).toFixed(1)
    const v = (fps.startsWith('-') ? '-' + fps.slice(1).padStart(5, '0') : fps.padStart(5, '0')).padEnd(6)
    lines.push(`M2   ${REEL.padEnd(8)} ${v}               ${timecode(p.srcIn, r)}`)
  }
  lines.push(`* FROM CLIP NAME: ${ascii(p.clip.name)}`)
  if (p.clip.path) lines.push(`* SOURCE FILE: ${ascii(p.clip.path)}`)
  return lines
}

export function writeEdl(t: IxTimeline): string {
  const r = rateOf(t.fps)
  const usable = (p: Placed): boolean => !!p.clip.path && p.clip.offline !== 'protected' && p.clip.offline !== 'removed'
  const top = t.video[t.video.length - 1]
  const tracks: [string, Placed[]][] = []
  if (top) tracks.push(['V', placeTrack(top, r).filter(usable)])
  t.audio.slice(0, 2).forEach((a, i) => tracks.push([i === 0 ? 'A' : 'A2', placeTrack(a, r).filter(usable)]))
  const out = [`TITLE: ${ascii(t.name)}`, 'FCM: NON-DROP FRAME', '']
  let n = 0
  for (const [channel, placed] of tracks) for (const p of placed) out.push(...event(++n, channel, p, r), '')
  return out.join('\r\n')
}

/** What an EDL leaves out of this timeline, for the summary shown before saving. */
export function edlLimits(t: IxTimeline): string[] {
  const out: string[] = []
  if (t.video.length > 1) out.push(`Only panel 1 is in an EDL (${t.video.length - 1} more panel track(s) left out)`)
  if (t.audio.length > 2) out.push(`Only the first two sound tracks are in an EDL (${t.audio.length - 2} left out)`)
  if (t.markers.length) out.push('Markers')
  if ([...t.video, ...t.audio].some((tr) => tr.clips.some((c) => c.transitionIn))) out.push('Dissolves and fades (cuts only)')
  if (t.audio.some((tr) => tr.clips.some((c) => c.gainDb !== 0 || c.fadeIn || c.fadeOut))) out.push('Sound levels and fades')
  return out
}
