import { test } from 'node:test'
import assert from 'node:assert/strict'

// R13-record-video-monitor: the window-level recording state that survives a workspace switch, and the Music Video
// link guard (a scrub of the video monitor never locates the recording transport).
type Listener = (raw: unknown) => void
const statusListeners = new Set<Listener>()
const calls: unknown[] = []
;(globalThis as unknown as { window: unknown }).window = {
  api: {
    audio: {
      rec: { onStatus: (cb: Listener) => (statusListeners.add(cb), () => void statusListeners.delete(cb)) },
      playback: {
        transport: async (a: unknown) => (calls.push(a), { ok: true }),
        onTransportState: () => () => undefined
      }
    }
  }
}
const emit = (raw: unknown): void => { for (const l of statusListeners) l(raw) }

const rec = await import('../src/renderer/src/store/monitorRecord')
const link = await import('../src/renderer/src/store/combinedPlayheadLink')
const transport = await import('../src/renderer/src/store/musicTransport')

const track = (armed: boolean, recordedFrames: number) => ({ armed, gain: 1, monitor: 'off', peak: 0, clipped: false, clippedSamples: 0, recordedFrames, lostFrames: 0 })
const status = (recording: boolean, frames = 0) => ({ recording, deviceInputs: 2, samplePosition: 0, startPosition: 0, sinkDroppedFrames: 0, tracks: [track(true, frames), track(false, 0)] })

test('indicator text: minutes and seconds, hours when long, never negative', () => {
  assert.equal(rec.recordIndicatorText(7.9), 'REC 0:07')
  assert.equal(rec.recordIndicatorText(62), 'REC 1:02')
  assert.equal(rec.recordIndicatorText(3723), 'REC 1:02:03')
  assert.equal(rec.recordIndicatorText(-5), 'REC 0:00')
})

test('elapsed: recorded frames at the device rate, else the wall clock since the take started; 0 when idle', () => {
  assert.equal(rec.recordElapsedSeconds({ recording: true, tracks: [track(true, 96000)] as never }, 48000, 0, 0), 2)
  assert.equal(rec.recordElapsedSeconds({ recording: true, tracks: [track(true, 96000)] as never }, null, 1000, 4000), 3)
  assert.equal(rec.recordElapsedSeconds({ recording: false, tracks: [track(true, 96000)] as never }, 48000, 0, 0), 0)
})

test('recording state lives outside the recorder panel: a workspace switch (panel unmount) does not lose it', () => {
  const stop = rec.startRecordMonitor()
  emit(status(true))
  assert.equal(rec.recordMonitorState().recording, true)
  assert.equal(rec.recordMonitorState().armed, 1)
  // The Music Studio recorder panel unmounting removes only its own listener; this window-level one keeps receiving.
  emit(status(true, 48000))
  assert.equal(rec.recordMonitorState().recording, true)
  emit({ recording: 'yes' }) // malformed reports are ignored
  assert.equal(rec.recordMonitorState().recording, true)
  emit(status(false))
  assert.equal(rec.recordMonitorState().recording, false)
  assert.equal(rec.recordMonitorState().elapsedSec, 0)
  stop()
  assert.equal(statusListeners.size, 0)
})

test('Music Video monitor scrub while recording moves only the picture, never the recording transport', async () => {
  const stop = rec.startRecordMonitor()
  link.setLinkSampleRate(48000)
  let video = 0
  const off = link.registerCombinedLink({ seekVideo: (s) => (video = s), fps: 30, duration: 60 })
  transport.setMusicPlayhead(48000 * 4)
  emit(status(true))
  assert.equal(rec.linkLocateAllowed(), false)
  calls.length = 0
  link.scrubCombined(10)
  await Promise.resolve()
  assert.equal(video, 10, 'the video monitor still scrubs')
  assert.equal(transport.musicPlayhead(), 48000 * 4, 'the music playhead stays on the take')
  assert.deepEqual(calls, [], 'no locate reaches the engine during a take')
  // After the take the link is two-way again.
  emit(status(false))
  link.scrubCombined(12)
  await Promise.resolve()
  assert.equal(transport.musicPlayhead(), 48000 * 12)
  assert.deepEqual(calls.at(-1), { action: 'locate', position: 48000 * 12 })
  off()
  stop()
})

test('M2: the service stops or dies mid-take: the idle report main sends clears REC and unblocks locates', async () => {
  const stop = rec.startRecordMonitor()
  const mid = status(true, 48000)
  emit(mid)
  assert.equal(rec.recordMonitorState().recording, true)
  assert.equal(rec.linkLocateAllowed(), false)
  // What audioIpc broadcasts on restarting/unavailable/stopped after a recording report: the last report, recording false.
  emit({ ...mid, recording: false })
  assert.equal(rec.linkLocateAllowed(), true)
  assert.equal(rec.recordMonitorState().recording, false)
  assert.equal(rec.recordMonitorState().elapsedSec, 0)
  stop()
  // Main wires it on the service status (structure, not text hash).
  const { readFileSync } = await import('node:fs')
  const src = readFileSync(new URL('../src/main/audioIpc.ts', import.meta.url), 'utf8')
  const hook = src.slice(src.indexOf('onStatus: (status)'), src.indexOf('onEvent: (e)'))
  for (const s of ["'restarting'", "'unavailable'", "'stopped'", "broadcast('audio:rec:status', { ...last, recording: false })"]) assert.ok(hook.includes(s), s)
})

test('no recorder bridge: start is a no-op and the link stays two-way', () => {
  const w = (globalThis as unknown as { window: { api: { audio: { rec?: unknown } } } }).window
  const saved = w.api.audio.rec
  delete w.api.audio.rec
  const stop = rec.startRecordMonitor()
  assert.equal(rec.linkLocateAllowed(), true)
  stop()
  w.api.audio.rec = saved
})
