import { test } from 'node:test'
import assert from 'node:assert/strict'
import { secondsToSamples } from '../src/shared/music/timebase'

const calls: unknown[] = []
;(globalThis as unknown as { window: unknown }).window = {
  api: { audio: { playback: { transport: async (a: unknown) => (calls.push(a), { ok: true }) } } }
}

const link = await import('../src/renderer/src/store/combinedPlayheadLink')
const transport = await import('../src/renderer/src/store/musicTransport')

test('conversions: timebase seconds→samples; Combined clamps non-positive; samples→frame-snapped video seconds', () => {
  assert.equal(secondsToSamples(2, 48000), 96000)
  // Linked scrub uses timebase for positive times; non-positive stays at sample 0 (UI clamp).
  link.setLinkSampleRate(48000)
  link.videoSeekedLinked(-1)
  assert.equal(transport.musicPlayhead(), 0)
  assert.equal(link.samplesToVideoSeconds(48000 * 1.51, 48000, 30, 10), Math.round(1.51 * 30) / 30)
  assert.equal(link.samplesToVideoSeconds(48000 * 99, 48000, 30, 10), 10 - 1 / 30)
})

test('video scrub moves the music playhead to the same time', async () => {
  link.setLinkSampleRate(48000)
  link.videoSeekedLinked(3)
  assert.equal(transport.musicPlayhead(), 144000)
  await Promise.resolve()
  assert.deepEqual(calls.at(-1), { action: 'locate', position: 144000 })
})

test('music scrub moves the video playhead; both equal after a scrub from either side', () => {
  let video = 0
  const off = link.registerCombinedLink({ seekVideo: (s) => (video = s), fps: 30, duration: 20 })
  link.setLinkSampleRate(48000)
  transport.setMusicPlayhead(48000 * 5)
  assert.equal(link.musicSeekedLinked(48000 * 5), 5)
  assert.equal(video, 5)
  assert.equal(transport.musicPlayhead() / 48000, video)
  link.videoSeekedLinked(7)
  assert.equal(transport.musicPlayhead() / 48000, 7)
  off()
  assert.equal(link.musicSeekedLinked(1), null)
})
