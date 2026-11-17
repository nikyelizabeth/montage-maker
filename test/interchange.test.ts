import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildInterchange, defaultTimelineName, formatForFile } from '../src/main/interchange'
import {
  clipSpeed,
  fileOf,
  interchangeTimeline,
  ixClipFromPanelClip,
  noteClipFeatures,
  offlineCounts,
  soundFlags,
  transitionInOf
} from '../src/main/interchange/model'
import { markerColour, writeOtio } from '../src/main/interchange/otio'
import { fcpXmlLimits } from '../src/main/interchange/fcpxml'
import { findSendApps, isSendAppId } from '../src/main/interchange/sendTo'
import { rateOf, timecode, toFrames } from '../src/main/interchange/time'
import {
  applyInterchange,
  hasUnsafeDoctype,
  isNetworkPath,
  mediaPathFromRef,
  pathUnderRoot,
  resolveMediaRef,
  parseEdl,
  parseFcp7,
  parseFcpx,
  parseInterchange,
  parseOtio
} from '../src/shared/interchange'
import type { Arrangement, ClipInstance } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUDIO_MIX, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const media = (id: string, path: string, kind: MediaItem['kind'], natural: number | null): MediaItem => ({
  id,
  path,
  name: path.split('/').pop() as string,
  kind,
  naturalDuration: natural,
  width: 1920,
  height: 1080,
  durationOverride: null,
  filter: 'inherit',
  panels: [],
  hasAudio: kind === 'video'
})

const clip = (id: string, sourceId: string | null, start: number, duration: number, extra: Partial<ClipInstance> = {}): ClipInstance => ({
  id,
  sourceId,
  start,
  duration,
  hold: 0,
  filter: 'none',
  ...extra
})

function project(opts: { panelsSound?: boolean; fps?: number } = {}): Project {
  const render = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: opts.fps ?? 25,
    resolution: '1920x1080' as const,
    audioMix: { ...DEFAULT_AUDIO_MIX, panelsMute: !opts.panelsSound }
  }
  const arrangement: Arrangement = {
    scenes: [
      {
        id: 's0',
        start: 0,
        duration: 7,
        layout: { kind: 'auto-grid', count: 1 },
        panels: [
          {
            id: 'p0',
            index: 0,
            mirrorOf: null,
            flip: 'none',
            offset: 0,
            length: 7,
            itemCount: 3,
            passLength: 7,
            clips: [
              clip('0.0', 'v1', 0, 2, { in: 1, gain: -6 }),
              clip('0.1', 'img', 2, 2),
              clip('0.2', 'prot', 4, 1),
              clip('0.3', 'v1', 5, 1, { in: 3, speed: 2 }),
              clip('0.4', null, 6, 1)
            ]
          }
        ]
      }
    ],
    duration: 7,
    mediaDuration: 7,
    audioDuration: 30,
    unusedCount: 0,
    generatedFrom: 'test',
    edited: true,
    music: [{ id: 'm0', sourceId: 'a1', in: 5, duration: 6, gain: -6 }],
    markers: [{ id: 'k1', t: 1, name: 'Drop & go', color: '#1e88e5', note: 'beat <1>' }]
  }
  return {
    version: 4,
    media: [
      media('v1', 'C:/clips/a b.mp4', 'video', 10),
      media('img', 'C:/clips/photo.jpg', 'image', null),
      media('prot', 'mmlib:secret-asset', 'video', 8)
    ],
    audio: [{ id: 'a1', path: 'C:/music/song.wav', name: 'song.wav', duration: 30 }],
    render,
    panels: normalizePanels([], render.layout),
    seed: 1,
    arrangement
  } as Project
}

test('time: rates, frames and timecode', () => {
  assert.deepEqual(rateOf(25), { timebase: 25, ntsc: false, fps: 25 })
  const ntsc = rateOf(29.97)
  assert.equal(ntsc.timebase, 30)
  assert.equal(ntsc.ntsc, true)
  assert.equal(toFrames(1, rateOf(25)), 25)
  assert.equal(timecode(25 * 3661 + 7, rateOf(25)), '01:01:01:07')
})

test('model: absolute times, source ins, speed, offline kinds, fillers', () => {
  const t = interchangeTimeline(project())
  assert.equal(t.video.length, 1)
  const clips = t.video[0].clips
  assert.deepEqual(
    clips.map((c) => [c.kind, c.at, c.duration, c.sourceIn, c.speed, c.offline ?? null]),
    [
      ['video', 0, 2, 1, 1, null],
      ['image', 2, 2, 0, 1, null],
      ['video', 4, 1, 0, 1, 'protected'],
      ['video', 5, 1, 3, 2, null],
      ['filler', 6, 1, 0, 1, 'filler']
    ]
  )
  assert.equal(clips[2].path, null)
  assert.equal(clips[2].name, 'Protected item')
  // Default mix: panel sound off, music only.
  assert.deepEqual(t.audio.map((a) => a.name), ['Music'])
  assert.equal(t.audio[0].clips[0].sourceIn, 5)
  assert.equal(t.audio[0].clips[0].gainDb, -6)
})

test('model: panel sound tracks follow the mix and skip protected clips', () => {
  const t = interchangeTimeline(project({ panelsSound: true }))
  assert.deepEqual(t.audio.map((a) => a.name), ['Panel 1 sound', 'Music'])
  assert.deepEqual(t.audio[0].clips.map((c) => c.at), [0, 5])
})

test('model helpers: fileOf never exposes protected paths; clipSpeed/sound/transition', () => {
  assert.deepEqual(fileOf(undefined), { path: null, offline: 'removed' })
  assert.deepEqual(fileOf({ path: 'mmlib:secret' }), { path: null, offline: 'protected' })
  assert.deepEqual(fileOf({ path: 'C:/a.mp4', missing: true }), { path: 'C:/a.mp4', offline: 'missing' })
  assert.deepEqual(fileOf({ path: 'C:/a.mp4' }), { path: 'C:/a.mp4' })

  assert.equal(clipSpeed(clip('x', 'v1', 0, 1, { freeze: true })), 0)
  assert.equal(clipSpeed(clip('x', 'v1', 0, 1, { reverse: true, speed: 2 })), -2)
  assert.equal(clipSpeed(clip('x', 'v1', 0, 1)), 1)

  const video = media('v1', 'C:/a.mp4', 'video', 10)
  assert.deepEqual(soundFlags(video, clip('x', 'v1', 0, 1), 1), { fileHasSound: true, sound: true })
  assert.deepEqual(soundFlags(video, clip('x', 'v1', 0, 1, { muteAudio: true }), 1), { fileHasSound: true })
  assert.deepEqual(soundFlags(video, clip('x', 'v1', 0, 1), 0), { fileHasSound: true })
  assert.deepEqual(soundFlags(media('img', 'C:/p.jpg', 'image', null), clip('x', 'img', 0, 1), 1), {})

  assert.deepEqual(transitionInOf(clip('x', 'v1', 0, 1, { transition: { kind: 'dissolve', duration: 0.5 } })), {
    kind: 'dissolve',
    duration: 0.5
  })
  assert.equal(transitionInOf(clip('x', 'v1', 0, 1, { transition: { kind: 'spiral', duration: 0.5 } })), undefined)
})

test('model helpers: ixClipFromPanelClip filler/protected; noteClipFeatures; offlineCounts', () => {
  const filler = ixClipFromPanelClip(clip('f', null, 0, 1), 2, 1, 0, undefined)
  assert.equal(filler.kind, 'filler')
  assert.equal(filler.offline, 'filler')
  assert.equal(filler.path, null)

  const prot = media('prot', 'mmlib:secret-asset', 'video', 8)
  const ix = ixClipFromPanelClip(clip('p', 'prot', 0, 1), 0, 1, 0, prot)
  assert.equal(ix.name, 'Protected item')
  assert.equal(ix.offline, 'protected')
  assert.equal(ix.path, null)

  const notes = new Set<string>()
  noteClipFeatures(
    clip('x', 'v1', 0, 1, { hold: 0.1, transition: { kind: 'spiral', duration: 0.4 }, flip: 'h' }),
    { id: 'p0', index: 0, mirrorOf: null, flip: 'none', offset: 0, length: 1, itemCount: 1, passLength: 1, clips: [] },
    notes
  )
  assert.ok(notes.has('Held last frames (the clip ends at its last source frame instead)'))
  assert.ok(notes.has('Stylised transitions (spiral, zoom, wipes…) become cuts'))
  assert.ok(notes.has('Crop and flip'))

  const t = interchangeTimeline(project())
  assert.deepEqual(offlineCounts(t), { protected: 1, missing: 0, removed: 0 })
})

test('no format ever names protected media', () => {
  for (const f of ['otio', 'edl', 'fcpxml'] as const) {
    const r = buildInterchange(project({ panelsSound: true }), f)
    assert.ok(!r.text.includes('mmlib'), f)
    assert.ok(!r.text.includes('secret'), f)
    assert.equal(r.offline.protected, 1, f) // the picture clip; its sound is left out entirely
  }
})

test('otio: tracks, gaps, references, time warp, markers', () => {
  const doc = JSON.parse(buildInterchange(project(), 'otio').text)
  assert.equal(doc.OTIO_SCHEMA, 'Timeline.1')
  const [v, a] = doc.tracks.children
  assert.equal(v.kind, 'Video')
  assert.equal(a.kind, 'Audio')
  assert.deepEqual(
    v.children.map((c: { OTIO_SCHEMA: string }) => c.OTIO_SCHEMA),
    ['Clip.2', 'Clip.2', 'Clip.2', 'Clip.2']
  )
  const [first, , prot, fast] = v.children
  assert.equal(first.media_references.DEFAULT_MEDIA.target_url, 'file:///C:/clips/a%20b.mp4')
  assert.deepEqual([first.source_range.start_time.value, first.source_range.duration.value], [25, 50])
  assert.equal(first.media_references.DEFAULT_MEDIA.available_range.duration.value, 250)
  assert.equal(prot.media_references.DEFAULT_MEDIA.OTIO_SCHEMA, 'MissingReference.1')
  assert.equal(fast.effects[0].OTIO_SCHEMA, 'LinearTimeWarp.1')
  assert.equal(fast.effects[0].time_scalar, 2)
  assert.deepEqual([fast.source_range.start_time.value, fast.source_range.duration.value], [75, 25])
  assert.equal(a.children[0].media_references.DEFAULT_MEDIA.target_url, 'file:///C:/music/song.wav')
  const m = doc.tracks.markers[0]
  assert.equal(m.color, 'BLUE')
  assert.equal(m.marked_range.start_time.value, 25)
  assert.equal(m.comment, 'beat <1>')
})

test('otio: a gap before a late clip, dissolve between adjacent clips', () => {
  const t = interchangeTimeline(project())
  const [a, b] = t.video[0].clips
  t.video[0].clips = [{ ...a, at: 1 }, { ...b, at: 3, transitionIn: { kind: 'dissolve', duration: 0.4 } }]
  const doc = JSON.parse(writeOtio(t))
  const kids = doc.tracks.children[0].children
  assert.deepEqual(kids.map((c: { OTIO_SCHEMA: string }) => c.OTIO_SCHEMA), ['Gap.1', 'Clip.2', 'Transition.1', 'Clip.2'])
  assert.equal(kids[0].source_range.duration.value, 25)
  assert.equal(kids[2].in_offset.value, 5)
  assert.equal(kids[2].out_offset.value, 5)
  // FCP XML and EDL write cuts and say so.
  assert.ok(fcpXmlLimits(t).includes('Dissolves and fades (cuts only)'))
})

test('edl: CMX 3600 events, M2 speed line, clip names, music channel', () => {
  const r = buildInterchange(project(), 'edl')
  const lines = r.text.split('\r\n')
  assert.equal(lines[0], 'TITLE: Montage')
  assert.equal(lines[1], 'FCM: NON-DROP FRAME')
  assert.ok(lines.includes('001  AX       V     C        00:00:01:00 00:00:03:00 00:00:00:00 00:00:02:00'), r.text)
  assert.ok(lines.includes('* SOURCE FILE: C:/clips/a b.mp4'))
  assert.ok(lines.includes('003  AX       V     C        00:00:03:00 00:00:05:00 00:00:05:00 00:00:06:00'), r.text)
  assert.ok(lines.includes('M2   AX       050.0                00:00:03:00'), r.text)
  assert.ok(lines.includes('004  AX       A     C        00:00:05:00 00:00:11:00 00:00:00:00 00:00:06:00'), r.text)
  assert.ok(r.notTranslated.includes('Markers'))
})

test('fcp xml: escaped names, pathurl, shared file ids, speed and level filters, markers', () => {
  const x = buildInterchange(project({ panelsSound: true }), 'fcpxml').text
  assert.ok(x.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5">'))
  assert.ok(x.includes('<pathurl>file://localhost/C:/clips/a%20b.mp4</pathurl>'))
  assert.ok(x.includes('<file id="file-1"/>'), 'second use of a file refers to the first')
  assert.ok(x.includes('<parameterid>speed</parameterid><name>speed</name><valuemin>-100000</valuemin><valuemax>100000</valuemax><value>200.00</value>'))
  assert.ok(x.includes('<value>0.50119</value>'), 'clip -6 dB as a linear level')
  assert.ok(x.includes('<marker><name>Drop &amp; go</name><comment>beat &lt;1&gt;</comment><in>25</in><out>-1</out></marker>'))
  assert.ok(x.includes('<start>125</start><end>150</end><in>75</in><out>125</out>'))
  assert.equal((x.match(/<clipitem /g) ?? []).length, 3 + 2 + 1)
  assert.ok(x.includes('<width>1920</width><height>1080</height>'))
})

test('save dialog: extension picks the format, names are made safe', () => {
  assert.equal(formatForFile('C:/x/Cut.EDL'), 'edl')
  assert.equal(formatForFile('C:/x/Cut.xml'), 'fcpxml')
  assert.equal(formatForFile('C:/x/Cut.fcpxml'), 'fcpx')
  assert.equal(formatForFile('C:/x/Cut.otio'), 'otio')
  assert.equal(formatForFile('C:/x.y/Cut'), 'otio')
  assert.equal(defaultTimelineName('My: "cut"?'), 'My cut')
  assert.equal(defaultTimelineName(null), 'Montage')
  // Round-trip finding (3514gb): "Trip.montage.json" reached the writers as "Trip.montage".
  assert.equal(defaultTimelineName('Trip.montage'), 'Trip')
  assert.equal(defaultTimelineName('.montage'), 'Montage')
})

test('safe paths and XML: refuse network/mmlib and unsafe DTD', () => {
  assert.equal(mediaPathFromRef('https://evil.example/a.mp4'), null)
  assert.equal(mediaPathFromRef('mmlib:secret'), null)
  assert.equal(mediaPathFromRef('file:///C:/clips/a%20b.mp4'), 'C:\\clips\\a b.mp4')
  assert.equal(mediaPathFromRef('file://localhost/C:/clips/x.mp4'), 'C:\\clips\\x.mp4')
  assert.equal(hasUnsafeDoctype('<!DOCTYPE xmeml SYSTEM "http://x">'), true)
  assert.equal(hasUnsafeDoctype('<!DOCTYPE xmeml [ <!ENTITY a "b"> ]>'), true)
  assert.equal(hasUnsafeDoctype('<!DOCTYPE xmeml>'), false)
})

test('network/UNC references are never checked on disk and are reported for manual relink', () => {
  const unc = '\\\\evil\\share\\a.mp4'
  const calls: string[] = []
  const opts = { exists: (p: string) => (calls.push(p), true) }
  const edl = `TITLE: t\nFCM: NON-DROP FRAME\n001  AX  V  C  00:00:00:00 00:00:01:00 00:00:00:00 00:00:01:00\n* FROM CLIP NAME: a\n* SOURCE FILE: ${unc}\n`
  const fcp7 = `<?xml version="1.0"?><xmeml version="4"><sequence><name>s</name><rate><timebase>25</timebase></rate><media><video><track><clipitem id="c1"><name>a</name><start>0</start><end>25</end><in>0</in><out>25</out><file id="f1"><name>a</name><pathurl>file://evil/share/a.mp4</pathurl></file></clipitem></track></video></media></sequence></xmeml>`
  const fcpx = `<?xml version="1.0"?><fcpxml version="1.9"><resources><format id="r1" frameDuration="1/25s"/><asset id="a1" name="a" src="file:////evil/share/a.mp4" start="0s" duration="1s" format="r1"/></resources><library><event><project name="p"><sequence format="r1"><spine><asset-clip ref="a1" offset="0s" duration="1s"/></spine></sequence></project></event></library></fcpxml>`
  const otio = JSON.stringify({
    OTIO_SCHEMA: 'Timeline.1',
    name: 't',
    tracks: { OTIO_SCHEMA: 'Stack.1', children: [{ OTIO_SCHEMA: 'Track.1', kind: 'Video', children: [{ OTIO_SCHEMA: 'Clip.2', name: 'a', source_range: { OTIO_SCHEMA: 'TimeRange.1', start_time: { OTIO_SCHEMA: 'RationalTime.1', value: 0, rate: 25 }, duration: { OTIO_SCHEMA: 'RationalTime.1', value: 25, rate: 25 } }, media_references: { DEFAULT_MEDIA: { OTIO_SCHEMA: 'ExternalReference.1', target_url: '//evil/share/a.mp4' } }, active_media_reference_key: 'DEFAULT_MEDIA' }] }] }
  })
  const cases: Array<[string, () => { missingMedia: string[] }]> = [
    ['edl', () => parseEdl(edl, opts)],
    ['fcp7', () => parseFcp7(fcp7, opts)],
    ['fcpx', () => parseFcpx(fcpx, opts)],
    ['otio', () => parseOtio(otio, opts)]
  ]
  for (const [name, run] of cases) {
    const r = run()
    assert.equal(r.missingMedia.length > 0, true, `${name}: reported`)
    assert.match(r.missingMedia[0]!, /network path — relink manually/, name)
  }
  assert.deepEqual(calls, [], 'no existence check for network paths')
  assert.equal(isNetworkPath('\\\\?\\UNC\\evil\\share\\a.mp4'), true)
  assert.equal(isNetworkPath('file:///C:/clips/a.mp4'), false)
  assert.equal(isNetworkPath('C:\\clips\\a.mp4'), false)
  const local: string[] = []
  assert.equal(resolveMediaRef('C:\\clips\\a.mp4', local, opts), 'C:\\clips\\a.mp4')
  assert.deepEqual(calls, ['C:\\clips\\a.mp4'])
})

test('pathUnderRoot resolves . and .. before comparing (no escape from the media root)', () => {
  assert.equal(pathUnderRoot('C:\\media\\a.mp4', 'C:\\media'), true)
  assert.equal(pathUnderRoot('c:/MEDIA/sub/./b.mp4', 'C:\\media\\'), true)
  assert.equal(pathUnderRoot('C:\\media\\sub\\..\\a.mp4', 'C:\\media'), true)
  assert.equal(pathUnderRoot('C:\\media\\..\\secret\\a.mp4', 'C:\\media'), false)
  assert.equal(pathUnderRoot('C:\\media\\..\\media2\\a.mp4', 'C:\\media'), false)
  assert.equal(pathUnderRoot('C:\\media2\\a.mp4', 'C:\\media'), false)
  assert.equal(pathUnderRoot('C:\\..\\..\\media\\a.mp4', 'C:\\media'), false)
  assert.equal(pathUnderRoot('\\\\host\\share\\media\\a.mp4', '\\\\host\\share\\media'), true)
  assert.equal(pathUnderRoot('\\\\host\\share\\media\\..\\x', '\\\\host\\share\\media'), false)
  const missing: string[] = []
  assert.equal(resolveMediaRef('C:\\media\\..\\secret\\a.mp4', missing, { mediaRoot: 'C:\\media' }), null)
})

test('golden round-trip: OTIO export → parse → clip times/paths/speed', () => {
  const p = project()
  const text = buildInterchange(p, 'otio').text
  const { timeline, missingMedia } = parseOtio(text)
  assert.equal(missingMedia.length, 0)
  const v = timeline.video[0]!.clips
  assert.equal(v.length, 4) // filler omitted by writer placement; protected becomes MissingReference still present
  assert.equal(v[0]!.path, 'C:\\clips\\a b.mp4')
  assert.deepEqual([v[0]!.at, v[0]!.duration, v[0]!.sourceIn, v[0]!.speed], [0, 2, 1, 1])
  assert.equal(v[2]!.path, null) // protected
  assert.equal(v[3]!.speed, 2)
  assert.equal(timeline.markers[0]!.name, 'Drop & go')
})

test('golden round-trip: FCP 7 XML and EDL export → parse', () => {
  const p = project()
  const xml = buildInterchange(p, 'fcpxml').text
  const x = parseFcp7(xml)
  assert.ok(x.timeline.video[0]!.clips.length >= 2)
  assert.equal(x.timeline.video[0]!.clips[0]!.path, 'C:\\clips\\a b.mp4')
  assert.ok(x.timeline.video[0]!.clips.some((c) => c.speed === 2))

  const edl = buildInterchange(p, 'edl').text
  const e = parseEdl(edl, { fps: 25 })
  assert.ok(e.timeline.video[0]!.clips.length >= 2)
  assert.equal(e.timeline.video[0]!.clips[0]!.path, 'C:\\clips\\a b.mp4')
  assert.ok(e.timeline.video[0]!.clips.some((c) => Math.abs(c.speed - 2) < 0.01))
})

test('golden round-trip: FCPXML writer → parseFcpx', () => {
  const p = project()
  const text = buildInterchange(p, 'fcpx').text
  assert.ok(text.includes('<fcpxml version="1.11">'))
  const { timeline } = parseFcpx(text)
  assert.ok(timeline.video[0]!.clips.length >= 1)
  assert.equal(timeline.video[0]!.clips[0]!.path, 'C:\\clips\\a b.mp4')
})

test('apply + re-export: OTIO round-trip through project', () => {
  const p = project()
  const exported = buildInterchange(p, 'otio')
  const parsed = parseInterchange(exported.text, 'otio')
  const blank = project()
  blank.media = []
  blank.audio = []
  blank.arrangement = {
    ...blank.arrangement!,
    scenes: [],
    duration: 0,
    music: [],
    markers: []
  }
  const applied = applyInterchange(blank, parsed.timeline, parsed.missingMedia)
  assert.ok(applied.project.media.some((m) => m.path.includes('a b.mp4')))
  assert.ok(applied.project.arrangement?.scenes[0]?.panels.length)
  const again = buildInterchange(applied.project, 'otio')
  const re = parseOtio(again.text)
  assert.equal(re.timeline.video[0]!.clips[0]!.path, 'C:\\clips\\a b.mp4')
  assert.ok(Math.abs(re.timeline.video[0]!.clips[0]!.duration - 2) < 0.05)
})

test('parseInterchange auto format from file name', () => {
  const p = project()
  const otio = buildInterchange(p, 'otio').text
  assert.equal(parseInterchange(otio, 'auto', 'cut.otio').timeline.video.length, 1)
  const xml = buildInterchange(p, 'fcpxml').text
  assert.ok(parseInterchange(xml, 'auto', 'cut.xml').timeline.video.length >= 1)
})

test('fcp xml: a video file without sound declares no audio stream (round-trip finding)', () => {
  const p = project({ panelsSound: true })
  p.media[0] = { ...p.media[0], hasAudio: false }
  const x = buildInterchange(p, 'fcpxml').text
  const file1 = /<file id="file-1">.*?<\/file>/.exec(x)?.[0] ?? ''
  assert.ok(file1.includes('a%20b.mp4'), file1)
  assert.ok(!file1.includes('<audio>'), file1)
  // With sound (the default fixture) the stream is declared.
  const y = buildInterchange(project({ panelsSound: true }), 'fcpxml').text
  assert.ok((/<file id="file-1">.*?<\/file>/.exec(y)?.[0] ?? '').includes('<audio><channelcount>2</channelcount></audio>'))
})

test('send to: finds Resolve, the newest Premiere / Media Encoder and HandBrake in Program Files', () => {
  const PF = 'C:\\Program Files'
  const files = new Set([
    `${PF}\\Blackmagic Design\\DaVinci Resolve\\Resolve.exe`,
    `${PF}\\Adobe\\Adobe Premiere Pro 2024\\Adobe Premiere Pro.exe`,
    `${PF}\\Adobe\\Adobe Premiere Pro 2025\\Adobe Premiere Pro.exe`,
    `${PF}\\Adobe\\Adobe Media Encoder 2024\\Adobe Media Encoder.exe`,
    `${PF}\\HandBrake\\HandBrake.exe`
  ])
  const fs = {
    exists: (p: string) => files.has(p),
    list: (d: string) => (d === `${PF}\\Adobe` ? ['Adobe Photoshop 2023', 'Adobe Premiere Pro 2024', 'Adobe Premiere Pro 2025', 'Adobe Media Encoder 2024'] : [])
  }
  const apps = findSendApps({ ProgramFiles: PF }, fs)
  assert.deepEqual(apps.map((a) => [a.id, a.kind, a.format ?? null]), [
    ['resolve', 'editor', 'otio'],
    ['premiere', 'editor', 'fcpxml'],
    ['mediaEncoder', 'encoder', null],
    ['handbrake', 'encoder', null]
  ])
  assert.equal(apps[1].exe, `${PF}\\Adobe\\Adobe Premiere Pro 2025\\Adobe Premiere Pro.exe`)
  assert.deepEqual(findSendApps({ ProgramFiles: 'D:\\None' }, { exists: () => false, list: () => [] }), [])
  assert.ok(isSendAppId('resolve') && !isSendAppId('C:\\evil.exe'))
})

test('marker colours map to the nearest OTIO colour', () => {
  assert.equal(markerColour('#e53935'), 'RED')
  assert.equal(markerColour('#43a047'), 'GREEN')
  assert.equal(markerColour('bad'), 'RED')
})
