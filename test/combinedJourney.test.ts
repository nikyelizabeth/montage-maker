// Pure A/V-sync helpers of the Music Video reference production harness (planning/app/checks/combined-e2e-journey.mjs),
// tested on canned ffmpeg stderr so the measuring logic is checked without the app or ffmpeg.
import test from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error plain .mjs helper
import { parseFps, parseFlashTimes, parseClickTimes, frameMs, pairFlashesClicks, inSync } from '../planning/app/checks/lib/avsync.mjs'

const banner30 = `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'x.mp4':
  Duration: 00:00:06.00, start: 0.000000, bitrate: 120 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 640x360, 60 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, mono, fltp, 69 kb/s (default)`

/** signalstats metadata print lines for frames at `fps`, bright at the given frame numbers. */
function signalstats(fps: number, frames: number, bright: number[]): string {
  const lines: string[] = [banner30.replace('30 fps', `${fps} fps`)]
  for (let n = 0; n < frames; n++) {
    lines.push(`[Parsed_metadata_1 @ 000001] frame:${n}    pts:${n * 512}    pts_time:${(n / fps).toFixed(6).replace(/0+$/, '').replace(/\.$/, '')}`)
    lines.push(`[Parsed_metadata_1 @ 000001] lavfi.signalstats.YAVG=${bright.includes(n) ? '235' : '16'}`)
  }
  return lines.join('\r\n')
}

test('parseFps reads the stream fps from the input banner', () => {
  assert.equal(parseFps(banner30), 30)
  assert.equal(parseFps(banner30.replace('30 fps', '29.97 fps')), 29.97)
  assert.ok(Number.isNaN(parseFps('no streams here')))
})

test('parseFlashTimes keeps bright frames and groups a flash smeared over two frames', () => {
  const r = parseFlashTimes(signalstats(30, 120, [30, 31, 60]))
  assert.equal(r.fps, 30)
  assert.deepEqual(r.times, [1, 2])
  const r25 = parseFlashTimes(signalstats(25, 100, [25, 50]))
  assert.equal(r25.fps, 25)
  assert.deepEqual(r25.times, [1, 2])
  assert.deepEqual(parseFlashTimes(signalstats(30, 30, [])).times, [])
})

test('parseClickTimes reads silencedetect silence_end values', () => {
  const t = `[silencedetect @ 0001] silence_start: 0\r\n[silencedetect @ 0001] silence_end: 1.000021 | silence_duration: 1.000021\r\n[silencedetect @ 0001] silence_start: 1.0335\r\n[silencedetect @ 0001] silence_end: 2.000021 | silence_duration: 0.966521\r\n[silencedetect @ 0001] silence_start: 2.0335`
  assert.deepEqual(parseClickTimes(t), [1.000021, 2.000021])
  assert.deepEqual(parseClickTimes(''), [])
})

test('frameMs: one frame per fps, 30 fps fallback', () => {
  assert.equal(frameMs(25), 40)
  assert.ok(Math.abs(frameMs(30) - 33.333) < 0.001)
  assert.ok(Math.abs(frameMs(NaN) - 33.333) < 0.001)
  assert.ok(Math.abs(frameMs(0) - 33.333) < 0.001)
})

test('pairFlashesClicks pairs in order and rounds the offset to 0.1 ms', () => {
  assert.deepEqual(pairFlashesClicks([1, 2, 3], [1.000021, 2.0123]), [
    { flash: 1, click: 1.000021, offsetMs: 0 },
    { flash: 2, click: 2.0123, offsetMs: 12.3 },
  ])
  assert.deepEqual(pairFlashesClicks([1, 2], [1.01]), [{ flash: 1, click: 1.01, offsetMs: 10 }, { flash: 2, click: null, offsetMs: null }])
})

test('inSync: within one frame passes, beyond one frame or a missing click fails', () => {
  assert.equal(inSync(pairFlashesClicks([1, 2], [1.02, 2.039]), 25), true) // 20 ms, 39 ms <= 40 ms
  assert.equal(inSync(pairFlashesClicks([1, 2], [1.02, 2.041]), 25), false) // 41 ms > 40 ms
  assert.equal(inSync(pairFlashesClicks([1, 2], [1.034, 2]), 30), false) // 34 ms > 33.3 ms
  assert.equal(inSync(pairFlashesClicks([1, 2], [0.98, 2]), 30), true) // click early by 20 ms
  assert.equal(inSync(pairFlashesClicks([1, 2], [1]), 30), false)
  assert.equal(inSync(pairFlashesClicks([1], [1]), 30), false)
})
