/**
 * Final Cut Pro 7 XML (xmeml version 5) writer: the XML that Premiere Pro, DaVinci Resolve and most
 * editors import (not FCPX's .fcpxml). Every video track and sound track, source ranges, speed
 * (Time Remap), clip sound levels (Audio Levels) and sequence markers. Protected and removed media
 * are left out (a gap).
 */
import type { IxClip, IxTimeline, IxTrack } from './model'
import { fileUrl } from './otio'
import { linear, placeTrack, rateOf, toFrames, type Placed, type Rate } from './time'

const esc = (s: string): string =>
  s
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const rateXml = (r: Rate): string => `<rate><timebase>${r.timebase}</timebase><ntsc>${r.ntsc ? 'TRUE' : 'FALSE'}</ntsc></rate>`

/** pathurl as FCP 7 writes it: file://localhost/C:/… */
export const pathUrl = (p: string): string => fileUrl(p).replace(/^file:\/\/\//, 'file://localhost/')

function speedFilter(c: IxClip): string {
  if (c.speed === 1) return ''
  const pct = c.speed === 0 ? 0 : Math.abs(c.speed) * 100
  return (
    '<filter><effect><name>Time Remap</name><effectid>timeremap</effectid><effectcategory>motion</effectcategory>' +
    '<effecttype>motion</effecttype><mediatype>video</mediatype>' +
    '<parameter><parameterid>variablespeed</parameterid><name>variablespeed</name><valuemin>0</valuemin><valuemax>1</valuemax><value>0</value></parameter>' +
    `<parameter><parameterid>speed</parameterid><name>speed</name><valuemin>-100000</valuemin><valuemax>100000</valuemax><value>${pct.toFixed(2)}</value></parameter>` +
    `<parameter><parameterid>reverse</parameterid><name>reverse</name><value>${c.speed < 0 ? 'TRUE' : 'FALSE'}</value></parameter>` +
    '<parameter><parameterid>frameblending</parameterid><name>frameblending</name><value>FALSE</value></parameter>' +
    '</effect></filter>'
  )
}

function levelFilter(c: IxClip): string {
  if (c.gainDb === 0) return ''
  return (
    '<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid><effectcategory>audiolevels</effectcategory>' +
    '<effecttype>audiolevels</effecttype><mediatype>audio</mediatype>' +
    `<parameter><parameterid>level</parameterid><name>Level</name><valuemin>0</valuemin><valuemax>3.98109</valuemax><value>${linear(c.gainDb).toFixed(5)}</value></parameter>` +
    '</effect></filter>'
  )
}

interface Ctx {
  r: Rate
  w: number
  h: number
  files: Map<string, string>
  next: number
}

function fileXml(c: IxClip, ctx: Ctx): string {
  const p = c.path as string
  const known = ctx.files.get(p)
  if (known) return `<file id="${known}"/>`
  const id = `file-${ctx.files.size + 1}`
  ctx.files.set(p, id)
  const dur = c.sourceLength && c.sourceLength > 0 ? `<duration>${toFrames(c.sourceLength, ctx.r)}</duration>` : ''
  const video = c.kind === 'audio' ? '' : `<video><samplecharacteristics>${rateXml(ctx.r)}</samplecharacteristics></video>`
  // A video file with no sound stream must not declare one (Premiere/Resolve would link an empty audio channel pair).
  const audio = c.kind === 'audio' || (c.kind === 'video' && c.fileHasSound !== false) ? '<audio><channelcount>2</channelcount></audio>' : ''
  const name = p.split(/[\\/]/).pop() ?? c.name
  return `<file id="${id}"><name>${esc(name)}</name><pathurl>${esc(pathUrl(p))}</pathurl>${rateXml(ctx.r)}${dur}<media>${video}${audio}</media></file>`
}

function clipItem(p: Placed, kind: 'video' | 'audio', ctx: Ctx): string {
  const c = p.clip
  const id = `clipitem-${++ctx.next}`
  const srcOut = p.srcIn + p.srcLen
  const dur = c.sourceLength && c.sourceLength > 0 ? toFrames(c.sourceLength, ctx.r) : Math.max(srcOut, p.to - p.from)
  const filters = kind === 'video' ? speedFilter(c) : levelFilter(c)
  const sourcetrack = kind === 'audio' ? '<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>' : ''
  return (
    `<clipitem id="${id}"><name>${esc(c.name)}</name><enabled>TRUE</enabled><duration>${dur}</duration>${rateXml(ctx.r)}` +
    `<start>${p.from}</start><end>${p.to}</end><in>${p.srcIn}</in><out>${srcOut}</out>` +
    `${fileXml(c, ctx)}${sourcetrack}${filters}</clipitem>`
  )
}

function trackXml(t: IxTrack, ctx: Ctx): string {
  const items = placeTrack(t, ctx.r)
    .filter((p) => p.clip.path && p.clip.offline !== 'protected' && p.clip.offline !== 'removed')
    .map((p) => clipItem(p, t.kind, ctx))
  return `<track>${items.join('')}<enabled>TRUE</enabled><locked>FALSE</locked></track>`
}

export function writeFcpXml(t: IxTimeline): string {
  const r = rateOf(t.fps)
  const ctx: Ctx = { r, w: t.width, h: t.height, files: new Map(), next: 0 }
  // xmeml lists video tracks bottom first (V1 first); our video tracks are bottom first already.
  const video = t.video.map((v) => trackXml(v, ctx)).join('')
  const audio = t.audio.map((a) => trackXml(a, ctx)).join('')
  const markers = t.markers
    .map((m) => {
      const at = toFrames(m.at, r)
      const out = m.duration > 0 ? at + toFrames(m.duration, r) : -1
      return `<marker><name>${esc(m.name)}</name><comment>${esc(m.note ?? '')}</comment><in>${at}</in><out>${out}</out></marker>`
    })
    .join('')
  const format =
    `<format><samplecharacteristics>${rateXml(r)}<width>${t.width}</width><height>${t.height}</height>` +
    '<pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance></samplecharacteristics></format>'
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5">' +
    `<sequence id="sequence-1"><name>${esc(t.name)}</name><duration>${toFrames(t.duration, r)}</duration>${rateXml(r)}` +
    `<timecode>${rateXml(r)}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>` +
    `<media><video>${format}${video}</video><audio>${audio}</audio></media>${markers}</sequence></xmeml>\n`
  )
}

/** What FCP XML leaves out of this timeline. */
export function fcpXmlLimits(t: IxTimeline): string[] {
  const out: string[] = []
  if ([...t.video, ...t.audio].some((tr) => tr.clips.some((c) => c.transitionIn))) out.push('Dissolves and fades (cuts only)')
  if (t.audio.some((tr) => tr.clips.some((c) => c.fadeIn || c.fadeOut))) out.push('Sound fades')
  if (t.markers.length) out.push('Marker colours')
  return out
}
