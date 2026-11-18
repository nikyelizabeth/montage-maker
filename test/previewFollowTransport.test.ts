import assert from 'node:assert/strict'
import test from 'node:test'

// The wiring reads window.api.audio.playback.onTransportState and the window flag; a stub stands in for the preload.
let push: ((raw: unknown) => void) | null = null
const win = { api: { audio: { playback: { onTransportState: (cb: (raw: unknown) => void) => ((push = cb), () => void (push = null)) } } } } as Record<string, unknown>
;(globalThis as { window?: unknown }).window = win

const { attachTransportFollow } = await import('../src/renderer/src/preview/followTransport')
const { setActivePreview } = await import('../src/renderer/src/preview/active')
const { registerCombinedLink } = await import('../src/renderer/src/store/combinedPlayheadLink')
const { starterMusicSection } = await import('../src/shared/music/starter')

const music = starterMusicSection({}) as { sampleRate: number; tracks: unknown[] }
const project = { render: { fps: 30 }, music } as never
const sr = music.sampleRate

function target() {
  const log: string[] = []
  let t = 0, playing = false, rate = 1
  return {
    log,
    now: () => t,
    playing: () => playing,
    rate: () => rate,
    durationSec: () => 60,
    followSeek: (s: number) => { t = s; log.push(`seek ${s.toFixed(3)}`) },
    followPlay: () => { playing = true; log.push('play') },
    followPause: () => { playing = false; log.push('pause') },
    followRate: (r: number) => { rate = r; log.push(`rate ${r.toFixed(3)}`) },
    set: (s: number) => { t = s },
  }
}
const rep = (samplePosition: number, seq: number, playing = true) => ({
  samplePosition, hostTimeNs: 1e9, reportTimeNs: 1e9, outputLatencySamples: 0, inputLatencySamples: 0, sampleRate: sr, playing, xruns: 0, seq,
  clockSource: 'null', master: 'audio', syncState: 'fallback',
})

test('flag off: nothing; video-only (no linked Music Video timeline) never follows; combined + flag follows the master', () => {
  assert.equal(music.tracks.length > 0, true, 'starter section has tracks')
  const tg = target()
  const engine = {}
  const f = attachTransportFollow(engine, tg, () => project)!
  setActivePreview(engine as never)
  win['__mmTransportFollow'] = false
  const off0 = registerCombinedLink({ seekVideo: () => {}, fps: 30, duration: 60 })
  push!(rep(sr * 2, 1))
  f.tick(performance.now())
  assert.deepEqual(tg.log, [], 'flag off: nothing')
  off0()
  win['__mmTransportFollow'] = true
  f.tick(performance.now())
  assert.deepEqual(tg.log, [], 'no linked combined timeline (video-only): nothing')
  const off = registerCombinedLink({ seekVideo: () => {}, fps: 30, duration: 60 })
  f.tick(performance.now())
  assert.equal(tg.log[1], 'play', `master playing: picture starts (${tg.log.join(', ')})`)
  assert.ok(/^seek 2\.0/.test(tg.log[0]!), tg.log[0])
  // The picture is 30 ms ahead: a speed trim below 1.
  tg.set(2.03)
  push!(rep(sr * 2, 2))
  f.tick(performance.now())
  assert.ok(/^rate 0\.9[5-9]/.test(tg.log.at(-1)!), tg.log.at(-1))
  // Leaving the Music Video studio: back to normal speed, nothing more.
  off()
  f.tick(performance.now())
  assert.equal(tg.log.at(-1), 'rate 1.000')
  const n = tg.log.length
  push!(rep(sr * 9, 3))
  f.tick(performance.now())
  assert.equal(tg.log.length, n)
  f.dispose()
  assert.equal(push, null, 'unsubscribed')
  setActivePreview(null)
  delete win['__mmTransportFollow']
})

test('L2: while the person shuttles (speed other than 1 or reverse) the follower yields, then follows again', () => {
  let shuttle = false
  const tg = { ...target(), userSpeed: () => shuttle }
  const engine = {}
  const f = attachTransportFollow(engine, tg, () => project)!
  setActivePreview(engine as never)
  win['__mmTransportFollow'] = true
  const off = registerCombinedLink({ seekVideo: () => {}, fps: 30, duration: 60 })
  shuttle = true
  push!(rep(sr * 2, 1))
  for (let i = 0; i < 5; i++) f.tick(performance.now())
  assert.deepEqual(tg.log, [], 'no seek or start during a shuttle')
  shuttle = false
  f.tick(performance.now())
  assert.deepEqual(tg.log.slice(-1), ['play'], tg.log.join(', '))
  off()
  f.dispose()
  setActivePreview(null)
  delete win['__mmTransportFollow']
})

test('a malformed report is ignored; another engine than the active preview never follows', () => {
  const tg = target()
  const engine = {}
  const f = attachTransportFollow(engine, tg, () => project)!
  win['__mmTransportFollow'] = true
  const off = registerCombinedLink({ seekVideo: () => {}, fps: 30, duration: 60 })
  setActivePreview({} as never)
  push!({ samplePosition: 'x' })
  push!(rep(sr, 1))
  f.tick(performance.now())
  assert.deepEqual(tg.log, [])
  setActivePreview(tg as never)
  f.tick(performance.now())
  assert.deepEqual(tg.log, [], 'the adapter object is not the engine')
  setActivePreview(engine as never)
  push!({ bad: true })
  f.tick(performance.now())
  assert.deepEqual(tg.log.slice(-1), ['play'])
  off()
  f.dispose()
  setActivePreview(null)
  delete win['__mmTransportFollow']
})
