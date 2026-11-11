// Run: node --import ./test/ts-hooks.mjs --test planning/app/checks/render-proto/planner.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canRemux, planRender, sharedMemMB } from './planner.mjs'

const P1080 = 1920 * 1080
const d = (pictureKey, audioKey = 'a1', container = 'mp4', pixels = P1080) => ({ pictureKey, audioKey, container, pixels })
const machine = { freeMemMB: 16000, freeDiskBytes: 1e11, protectedMedia: false }
const priors = { fullSeconds: () => 4, remuxSeconds: 0.05 }
const cached = (pictureKey, audioKey = 'a1', container = 'mp4') => new Map([[pictureKey, { pictureKey, audioKey, container, file: 'x.mp4' }]])

test('unchanged request copies', () => {
  const r = planRender({ deliverables: [d('p1')], cache: cached('p1'), machine, priors })
  assert.equal(r.plans[0].strategy, 'copy')
  assert.equal(r.seconds, 0)
})

test('audio-only change remuxes with a plain reason', () => {
  const r = planRender({ deliverables: [d('p1', 'a2')], cache: cached('p1'), machine, priors })
  assert.equal(r.plans[0].strategy, 'remux')
  assert.match(r.plans[0].reason, /Only the sound changed/)
})

test('container change across families renders in full', () => {
  assert.equal(canRemux('mp4', 'mov'), true)
  assert.equal(canRemux('mp4', 'mkv'), false)
  const r = planRender({ deliverables: [d('p1', 'a1', 'mkv')], cache: cached('p1'), machine, priors })
  assert.equal(r.plans[0].strategy, 'full')
})

test('picture change renders in full', () => {
  const r = planRender({ deliverables: [d('p2')], cache: cached('p1'), machine, priors })
  assert.equal(r.plans[0].strategy, 'full')
  assert.equal(r.seconds, 4)
})

test('several deliverables share one compose when memory allows', () => {
  const r = planRender({ deliverables: [d('p1'), d('p2'), d('p3'), d('p4')], cache: new Map(), machine, priors })
  assert.ok(r.plans.every((p) => p.strategy === 'shared'))
  assert.ok(r.seconds < 16)
})

test('low memory falls back to one after another (today)', () => {
  const r = planRender({ deliverables: [d('p1'), d('p2'), d('p3'), d('p4')], cache: new Map(), machine: { ...machine, freeMemMB: 2000 }, priors })
  assert.ok(r.plans.every((p) => p.strategy === 'full'))
  assert.match(r.plans[0].reason, /not enough free memory/)
})

test('memory model matches the measured 1 and 4 output rows', () => {
  assert.equal(sharedMemMB(1, P1080), 1110)
  assert.equal(sharedMemMB(4, P1080), 2205)
})

test('protected media marks reuse as private-folder only', () => {
  const r = planRender({ deliverables: [d('p1', 'a2')], cache: cached('p1'), machine: { ...machine, protectedMedia: true }, priors })
  assert.equal(r.plans[0].private, true)
})
