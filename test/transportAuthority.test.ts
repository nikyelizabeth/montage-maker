import assert from 'node:assert/strict'
import test from 'node:test'
import type { TransportState } from '../src/shared/audioProtocol'
import {
  NOTICE_DEVICE_LOST, NOTICE_NO_DEVICE, NOTICE_NO_SERVICE, RESEEK_THRESHOLD_SAMPLES, decideAuthority, deviceHealthFrom, driftSamples, followerFrame,
  type PlaybackKind, type ServiceHealth
} from '../src/shared/music/transportAuthority'
import { FPS, defaultSync } from '../src/shared/music/timebase'

const st: TransportState = {
  samplePosition: 96000, hostTimeNs: 5_000_000_000, outputLatencySamples: 480, inputLatencySamples: 0, sampleRate: 48000, playing: true,
  xruns: 0, seq: 1, clockSource: 'device', master: 'audio', syncState: 'locked'
}

test('video-only and silent video: preview clock, the service is never started, whatever its state', () => {
  const services: ServiceHealth[] = ['idle', 'starting', 'ready', 'restarting', 'unavailable', 'stopped']
  for (const kind of ['video-only', 'silent-video'] as PlaybackKind[]) {
    for (const service of services) {
      for (const device of ['ok', 'lost', 'none'] as const) {
        const a = decideAuthority({ kind, service, device })
        assert.equal(a.master, 'preview-clock')
        assert.equal(a.startService, false, `${kind}/${service}`)
        assert.equal(a.notice, null)
      }
    }
  }
})

test('music/combined with a working device: the service clock is master', () => {
  for (const kind of ['music', 'combined'] as PlaybackKind[]) {
    const a = decideAuthority({ kind, service: 'ready', device: 'ok' })
    assert.deepEqual(a, { master: 'audio-service', clockSource: 'device', startService: false, silent: false, notice: null })
  }
})

test('device lost or absent: the service stays master on its null clock, with a notice', () => {
  const lost = decideAuthority({ kind: 'combined', service: 'ready', device: 'lost' })
  assert.equal(lost.master, 'audio-service')
  assert.equal(lost.clockSource, 'null')
  assert.equal(lost.notice, NOTICE_DEVICE_LOST)
  assert.equal(decideAuthority({ kind: 'music', service: 'ready', device: 'none' }).notice, NOTICE_NO_DEVICE)
})

test('service not available: the preview clock takes over with a notice; idle asks to start; starting stays quiet', () => {
  assert.equal(decideAuthority({ kind: 'music', service: 'idle', device: 'none' }).startService, true)
  assert.equal(decideAuthority({ kind: 'music', service: 'starting', device: 'none' }).notice, null)
  for (const service of ['unavailable', 'stopped'] as ServiceHealth[]) {
    const a = decideAuthority({ kind: 'combined', service, device: 'ok' })
    assert.equal(a.master, 'preview-clock')
    assert.equal(a.notice, NOTICE_NO_SERVICE)
    assert.equal(a.startService, false)
  }
})

test('device health from a report', () => {
  assert.equal(deviceHealthFrom({ clockSource: 'device' }, false), 'ok')
  assert.equal(deviceHealthFrom({ clockSource: 'null' }, true), 'lost')
  assert.equal(deviceHealthFrom({ clockSource: 'null' }, false), 'none')
})

test('follower frame: latency-compensated position through the sync offset', () => {
  // at hostTime: heard position = 96000 - 480 = 95520 samples = 1.99 s -> frame 49 at 25 fps
  assert.equal(followerFrame(st, st.hostTimeNs, defaultSync(), FPS['25']), 49)
  // half a second later: +24000 samples
  assert.equal(followerFrame(st, st.hostTimeNs + 500_000_000, defaultSync(), FPS['25']), Math.floor((95520 + 24000) / 1920))
  // video starts 1 s into the music: before that the follower shows frame 0
  assert.equal(followerFrame({ ...st, samplePosition: 24000 }, st.hostTimeNs, { ...defaultSync(), videoOffsetSamples: 48000 }, FPS['25']), 0)
  // stopped: position does not run on
  assert.equal(followerFrame({ ...st, playing: false }, st.hostTimeNs + 9e9, defaultSync(), FPS['25']), 49)
})

test('drift and re-seek threshold', () => {
  assert.equal(driftSamples(95520, st, st.hostTimeNs), 0)
  assert.equal(driftSamples(95520 + 960, st, st.hostTimeNs), 960)
  assert.equal(driftSamples(95520 - 960, st, st.hostTimeNs), -960)
  assert.equal(RESEEK_THRESHOLD_SAMPLES(48000), 3840)
})
