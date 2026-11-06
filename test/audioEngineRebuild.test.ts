import assert from 'node:assert/strict'
import test from 'node:test'
import { AudioEngineSession } from '../src/main/audioEngine'
import type { AudioService } from '../src/main/audioService'
import type { AudioReply } from '../src/shared/audioProtocol'

test('engine rebuild completion waits for loop and position, and excludes failed restoration', async () => {
  let restoring = false
  const pending: { type: string; resolve: (reply: AudioReply) => void }[] = []
  const ok: AudioReply = { type: 'reply', id: 1, ok: true, result: {} }
  const service = {
    status: 'ready',
    addReadyListener: () => {},
    addEventListener: () => {},
    request: (request: { type: string; action?: string }) => restoring
      ? new Promise<AudioReply>((resolve) => pending.push({ type: request.action ?? request.type, resolve }))
      : Promise.resolve(ok)
  } as unknown as AudioService
  const engine = new AudioEngineSession(service)
  await engine.setGraph({ tracks: [] })
  await engine.transport({ action: 'loop', start: 0, end: 9000, enabled: true })
  await engine.transport({ action: 'locate', position: 5000 })
  restoring = true
  async function complete(type: string, reply = ok): Promise<void> {
    assert.equal(engine.state.rebuilds, 0)
    const next = pending.shift()!
    assert.equal(next.type, type)
    next.resolve(reply)
    await Promise.resolve()
  }
  const rebuild = engine.rebuild()
  await complete('setGraph')
  await complete('loop')
  await complete('locate')
  await rebuild
  assert.equal(engine.state.rebuilds, 1)
  assert.equal(engine.state.position, 5000)
  const failed = engine.rebuild()
  pending.shift()!.resolve(ok)
  await Promise.resolve()
  pending.shift()!.resolve(ok)
  await Promise.resolve()
  pending.shift()!.resolve({ type: 'reply', id: 1, ok: false, error: 'restore refused' })
  await failed
  assert.equal(engine.state.rebuilds, 1)
  assert.equal(engine.state.lastRebuildError, 'position: restore refused')
})
