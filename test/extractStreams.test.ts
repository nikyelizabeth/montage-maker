import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatClock, parseClock, parseHls, parseOptions, pickStream, rangeProblem, selectRange } from '../src/shared/extract'
import { FAILURE_CODES, describeFailure } from '../src/shared/extractCompat'
import { fillTemplate, isMpd, isoDuration, parseMpd, parseXml } from '../src/shared/extractDash'

const BASE = 'https://cdn.example.com/v/stream.mpd?token=SECRET'
const mpd = (body: string, attrs = 'type="static" mediaPresentationDuration="PT30S"'): string =>
  `<?xml version="1.0"?><MPD xmlns="urn:mpeg:dash:schema:mpd:2011" ${attrs}><Period>${body}</Period></MPD>`

test('DASH: SegmentTemplate with duration, one video and one audio track, best quality picked', () => {
  const p = parseMpd(
    mpd(`<AdaptationSet contentType="video" mimeType="video/mp4">
      <SegmentTemplate timescale="1000" duration="10000" startNumber="1" initialization="init-$RepresentationID$.mp4" media="seg-$RepresentationID$-$Number%05d$.m4s"/>
      <Representation id="v1" bandwidth="500000" height="360"/><Representation id="v2" bandwidth="2000000" height="720"/></AdaptationSet>
      <AdaptationSet contentType="audio" lang="en"><Role value="main"/><SegmentTemplate timescale="48000" duration="480000" initialization="a-init.mp4" media="a-$Number$.m4s"/>
      <Representation id="a1" bandwidth="64000" mimeType="audio/mp4" codecs="mp4a.40.2"/><Representation id="a2" bandwidth="128000" mimeType="audio/mp4"/></AdaptationSet>`),
    BASE
  )
  assert.equal(p.type, 'mpd')
  if (p.type !== 'mpd') return
  assert.equal(p.video?.id, 'v2')
  assert.equal(p.video?.segments.length, 3)
  assert.equal(p.video?.segments[0]?.url, 'https://cdn.example.com/v/seg-v2-00001.m4s')
  assert.equal(p.video?.segments[2]?.url, 'https://cdn.example.com/v/seg-v2-00003.m4s')
  assert.equal(p.video?.segments[0]?.map, 'https://cdn.example.com/v/init-v2.mp4')
  assert.equal(p.video?.segments[0]?.duration, 10)
  assert.equal(p.audio?.id, 'a2')
  assert.equal(p.audio?.segments.length, 3)
  assert.equal(p.audio?.segments[1]?.url, 'https://cdn.example.com/v/a-2.m4s')
})

test('DASH: SegmentTimeline with repeats and $Time$, last part shorter in duration mode', () => {
  const p = parseMpd(
    mpd(`<AdaptationSet mimeType="video/mp4"><SegmentTemplate timescale="90000" media="t-$Time$.m4s" initialization="i.mp4">
      <SegmentTimeline><S t="0" d="180000" r="2"/><S d="90000"/></SegmentTimeline></SegmentTemplate><Representation id="x" bandwidth="1" height="480"/></AdaptationSet>`),
    BASE
  )
  assert.ok(p.type === 'mpd' && p.video)
  if (p.type !== 'mpd') return
  assert.deepEqual(p.video?.segments.map((s) => s.url.split('/').pop()), ['t-0.m4s', 't-180000.m4s', 't-360000.m4s', 't-540000.m4s'])
  assert.deepEqual(p.video?.segments.map((s) => s.duration), [2, 2, 2, 1])
  const q = parseMpd(mpd(`<AdaptationSet mimeType="video/mp4"><SegmentTemplate timescale="1" duration="12" media="s$Number$.m4s"/><Representation id="x" bandwidth="1"/></AdaptationSet>`, 'type="static" mediaPresentationDuration="PT30S"'), BASE)
  assert.ok(q.type === 'mpd')
  if (q.type === 'mpd') assert.deepEqual(q.video?.segments.map((s) => s.duration), [12, 12, 6])
})

test('DASH: SegmentList with byte ranges, SegmentBase / BaseURL as a whole file, BaseURL chain', () => {
  const p = parseMpd(
    `<MPD type="static" mediaPresentationDuration="PT20S"><BaseURL>https://other.example.org/base/</BaseURL><Period><AdaptationSet mimeType="video/mp4">
     <Representation id="r" bandwidth="9" height="1080"><BaseURL>vid.mp4</BaseURL><SegmentList duration="10"><Initialization sourceURL="vid.mp4" range="0-99"/><SegmentURL media="vid.mp4" mediaRange="100-999"/><SegmentURL media="vid.mp4" mediaRange="1000-1999"/></SegmentList></Representation></AdaptationSet>
     <AdaptationSet mimeType="audio/mp4"><Representation id="a" bandwidth="1"><BaseURL>aud.m4a</BaseURL><SegmentBase indexRange="0-50"><Initialization range="0-30"/></SegmentBase></Representation></AdaptationSet></Period></MPD>`,
    BASE
  )
  assert.ok(p.type === 'mpd')
  if (p.type !== 'mpd') return
  assert.equal(p.video?.segments.length, 2)
  assert.deepEqual(p.video?.segments[1]?.range, { start: 1000, end: 1999 })
  assert.deepEqual(p.video?.segments[0]?.mapRange, { start: 0, end: 99 })
  assert.equal(p.video?.segments[0]?.url, 'https://other.example.org/base/vid.mp4')
  assert.equal(p.audio?.whole, true)
  assert.equal(p.audio?.segments[0]?.url, 'https://other.example.org/base/aud.m4a')
})

test('DASH: live, DRM, several periods, DOCTYPE and unsupported addressing are refused with a code', () => {
  const t = (xml: string, code: string): void => {
    const p = parseMpd(xml, BASE)
    assert.equal(p.type, 'refused')
    if (p.type === 'refused') assert.equal(p.code, code, xml.slice(0, 80))
  }
  t(mpd('<AdaptationSet mimeType="video/mp4"><Representation id="a" bandwidth="1"><BaseURL>a.mp4</BaseURL></Representation></AdaptationSet>', 'type="dynamic"'), 'live')
  t(mpd('<AdaptationSet mimeType="video/mp4"><ContentProtection schemeIdUri="urn:mpeg:dash:mp4protection:2011" value="cenc"/><Representation id="a" bandwidth="1"><BaseURL>a.mp4</BaseURL></Representation></AdaptationSet>'), 'drm')
  t(mpd('<AdaptationSet mimeType="video/mp4"><Representation id="a" bandwidth="1"><ContentProtection schemeIdUri="urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed"/><BaseURL>a.mp4</BaseURL></Representation></AdaptationSet>'), 'drm')
  t(`<MPD type="static"><Period duration="PT5S"/><Period duration="PT5S"/></MPD>`, 'dash-periods')
  t(`<!DOCTYPE MPD [<!ENTITY a "b">]><MPD type="static"><Period/></MPD>`, 'dash')
  t('<html></html>', 'dash')
  t(mpd('<AdaptationSet mimeType="video/mp4"><SegmentTemplate media="s-$SubNumber$.m4s" duration="2"/><Representation id="a" bandwidth="1"/></AdaptationSet>'), 'dash-unsupported')
  t(mpd('<AdaptationSet mimeType="video/mp4"><SegmentTemplate media="s-$Number$.m4s"/><Representation id="a" bandwidth="1"/></AdaptationSet>'), 'dash-unsupported')
  t(mpd('<AdaptationSet mimeType="text/vtt"><Representation id="a" bandwidth="1"><BaseURL>a.vtt</BaseURL></Representation></AdaptationSet>'), 'hls-empty')
  t(mpd('<AdaptationSet mimeType="video/mp4"><SegmentTemplate timescale="1" duration="1" media="s$Number$.m4s"/><Representation id="a" bandwidth="1"/></AdaptationSet>', 'type="static" mediaPresentationDuration="PT10H"'), 'hls-too-many')
})

test('XML reader: bounded, no entity expansion, no declarations, mismatched tags fail', () => {
  assert.equal(parseXml('<a><b x="1&amp;2">t&lt;</b></a>')?.children[0]?.attrs['x'], '1&2')
  assert.equal(parseXml('<a><b></a>'), null)
  assert.equal(parseXml('<!DOCTYPE a><a/>'), null)
  assert.equal(parseXml('<!ENTITY x "y"><a/>'), null)
  assert.equal(parseXml('<a>&custom;</a>')?.text, '&custom;')
  assert.equal(parseXml('<a>' + '<b>'.repeat(60) + '</b>'.repeat(60) + '</a>'), null)
  assert.equal(parseXml('<a>' + '<b/>'.repeat(100_001) + '</a>'), null)
  assert.equal(parseXml('x'.repeat(2 * 1024 * 1024 + 1)), null)
  assert.equal(isMpd('<?xml version="1.0"?>\n<MPD type="static">'), true)
  assert.equal(isMpd('#EXTM3U'), false)
  assert.equal(isoDuration('PT1H2M3.5S'), 3723.5)
  assert.equal(isoDuration('P'), null)
  assert.equal(fillTemplate('a-$Number%03d$-$$-$Bandwidth$', { id: 'x', number: 7, bandwidth: 9 }), 'a-007-$-9')
  assert.equal(fillTemplate('a-$Time$', { id: 'x', bandwidth: 1 }), null)
})

const MASTER = `#EXTM3U
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="English",LANGUAGE="en",DEFAULT=YES,AUTOSELECT=YES,URI="audio/en.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="aud",NAME="Deutsch",LANGUAGE="de",AUTOSELECT=YES,URI="audio/de.m3u8"
#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="mux",NAME="Inline",DEFAULT=YES
#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="s",NAME="x",URI="s.m3u8"
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360,AUDIO="aud"
low/v.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2400000,RESOLUTION=1280x720,AUDIO="aud"
high/v.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1280x720,AUDIO="mux"
muxed/v.m3u8
`

test('HLS: separate audio renditions are read and the default is picked for the best version', () => {
  const p = parseHls(MASTER, 'https://cdn.example.com/m/master.m3u8')
  assert.equal(p.type, 'master')
  if (p.type !== 'master') return
  assert.equal(p.audios.length, 2) // no URI (inline) and subtitles are not renditions
  assert.equal(p.variants[0]?.audio, 'aud')
  const pick = pickStream(p.variants.slice(0, 2), p.audios)
  assert.deepEqual(pick, { url: 'https://cdn.example.com/m/high/v.m3u8', audio: 'https://cdn.example.com/m/audio/en.m3u8' })
  // the best version here has its sound inside: nothing separate to fetch
  assert.equal(pickStream(p.variants, p.audios)?.audio, null)
  // no default: auto-select, then first
  const noDefault = p.audios.map((a) => ({ ...a, isDefault: false }))
  assert.equal(pickStream(p.variants.slice(0, 2), noDefault)?.audio, 'https://cdn.example.com/m/audio/en.m3u8')
  assert.equal(pickStream(p.variants.slice(0, 2), noDefault.map((a) => ({ ...a, autoselect: false })))?.audio, 'https://cdn.example.com/m/audio/en.m3u8')
  assert.equal(pickStream(p.variants.slice(0, 2), [])?.audio, null)
})

test('HLS: part lengths are read from EXTINF', () => {
  const p = parseHls('#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:6.006,\na.ts\n#EXTINF:4,t\nb.ts\n#EXT-X-ENDLIST\n', 'https://a.com/p.m3u8')
  assert.equal(p.type, 'media')
  if (p.type === 'media') assert.deepEqual(p.segments.map((s) => s.duration), [6.006, 4])
})

test('range maths: parts covering From/To, lead-in, unknown lengths and outside', () => {
  const d = [6, 6, 6, 6, 6]
  assert.deepEqual(selectRange(d, 0, null), { first: 0, end: 5, start: 0 })
  assert.deepEqual(selectRange(d, 7, 20), { first: 1, end: 4, start: 6 }) // 7..20 needs parts 1 (6-12), 2, 3 (18-24)
  assert.deepEqual(selectRange(d, 12, 18), { first: 2, end: 3, start: 12 }) // exact boundaries: just part 2
  assert.deepEqual(selectRange(d, 29.9, null), { first: 4, end: 5, start: 24 })
  assert.equal(selectRange(d, 30, null), 'outside')
  assert.equal(selectRange([6, 0, 6], 1, 5), null)
  assert.equal(selectRange([], 0, 1), null)
})

test('From/To options and clock text', () => {
  assert.equal(parseClock('90'), 90)
  assert.equal(parseClock('1:30'), 90)
  assert.equal(parseClock('1:02:03.5'), 3723.5)
  assert.equal(parseClock(''), null)
  for (const bad of ['1:75', 'abc', '-5', '1:2:3:4', '99999999']) assert.equal(parseClock(bad), 'bad', bad)
  assert.equal(formatClock(90), '1:30')
  assert.equal(formatClock(3723.5), '1:02:03.5')
  const o = parseOptions({ from: 10, to: 20, precise: false }, 'download')
  assert.deepEqual([o.from, o.to, o.precise], [10, 20, false])
  const d = parseOptions({ from: -1, to: 'x' }, 'download')
  assert.deepEqual([d.from, d.to, d.precise], [null, null, true])
  assert.equal(rangeProblem({ from: 20, to: 10 }) !== null, true)
  assert.equal(rangeProblem({ from: null, to: 0 }) !== null, true)
  assert.equal(rangeProblem({ from: 5, to: null }), null)
})

test('failure mapping: every new case has its own wording and Enhanced never claims to help', () => {
  for (const c of ['dash', 'dash-periods', 'dash-unsupported', 'cut-outside', 'cut-failed'] as const) {
    assert.ok(FAILURE_CODES.includes(c))
    const d = describeFailure(c, 'standard')
    assert.equal(d.enhancedMayHelp, false)
    assert.ok(d.message.length > 30 && !/not supported yet/.test(d.message))
  }
  assert.match(describeFailure('dash-periods', 'standard').message, /periods/)
  assert.match(describeFailure('cut-outside', 'enhanced').message, /outside/)
})

test('DASH: thousands of versions cannot make the app build thousands of part lists', () => {
  const reps = Array.from({ length: 5000 }, (_v, i) => `<Representation id="r${i}" bandwidth="${i + 1}" height="${i % 900}"/>`).join('')
  const xml = mpd(`<AdaptationSet mimeType="video/mp4"><SegmentTemplate timescale="1" duration="1" media="s$Number$.m4s"/>${reps}</AdaptationSet>`, 'type="static" mediaPresentationDuration="PT8H"')
  const t = Date.now()
  const p = parseMpd(xml, BASE)
  assert.equal(p.type, 'refused')
  assert.ok(Date.now() - t < 2000)
  const few = parseMpd(mpd(`<AdaptationSet mimeType="video/mp4"><SegmentTemplate timescale="1" duration="1" media="s$Number$.m4s"/>${reps.split("/>").slice(0, 150).join("/>") + "/>"}</AdaptationSet>`, 'type="static" mediaPresentationDuration="PT8H"'), BASE)
  assert.ok(Date.now() - t < 4000)
  assert.equal(few.type, 'mpd')
})
