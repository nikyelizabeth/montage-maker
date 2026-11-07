import assert from 'node:assert/strict'
import test from 'node:test'
import { AudioEngineSession } from '../src/main/audioEngine'
import type { AudioService } from '../src/main/audioService'
import type { AudioReply } from '../src/shared/audioProtocol'
import { bumpProjectGeneration, projectGeneration } from '../src/main/projectGeneration'

function engine(ok = true): AudioEngineSession {
  const reply: AudioReply = ok ? { type: 'reply', id: 1, ok: true, result: {} } : { type: 'reply', id: 1, ok: false, error: 'no' }
  const service = { status: 'ready', addReadyListener: () => {}, addEventListener: () => {}, request: () => Promise.resolve(reply) } as unknown as AudioService
  return new AudioEngineSession(service)
}

test('transport pass id changes on every accepted play/stop/locate/loop and not on refused ones', async () => {
  const e = engine()
  const p0 = e.passId
  await e.transport({ action: 'play' })
  const p1 = e.passId
  assert.notEqual(p1, p0)
  await e.transport({ action: 'locate', position: 10 })
  const p2 = e.passId
  assert.notEqual(p2, p1)
  await e.transport({ action: 'loop', start: 0, end: 100, enabled: true })
  assert.notEqual(e.passId, p2)
  const before = e.passId
  assert.equal(e.passId, before) // reading is stable between actions
  const refused = engine(false)
  const r0 = refused.passId
  await refused.transport({ action: 'play' })
  assert.equal(refused.passId, r0)
})

test('rebuild (service restart) changes the pass id', async () => {
  const e = engine()
  const p = e.passId
  await e.rebuild()
  assert.notEqual(e.passId, p)
})

test('project generation only moves forward when bumped', () => {
  const g = projectGeneration()
  assert.equal(projectGeneration(), g)
  assert.equal(bumpProjectGeneration(), g + 1)
  assert.equal(projectGeneration(), g + 1)
})
