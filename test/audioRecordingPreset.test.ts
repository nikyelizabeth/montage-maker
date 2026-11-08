import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadRecordingPreset, saveRecordingPreset, type PresetStore } from '../src/main/audioRecordingPreset'

function memStore(initial?: unknown): PresetStore & { data: unknown; writes: number } {
  const s = {
    data: initial,
    writes: 0,
    read: async () => s.data,
    write: async (v: unknown) => {
      s.data = JSON.parse(JSON.stringify(v))
      s.writes++
    }
  }
  return s
}

test('preset: save/load round trip', async () => {
  const st = memStore()
  assert.deepEqual(await loadRecordingPreset(st), { enabled: false, frames: 128 })
  const r = await saveRecordingPreset(st, { enabled: true, frames: 64 })
  assert.deepEqual(r, { ok: true, value: { enabled: true, frames: 64 } })
  assert.deepEqual(await loadRecordingPreset(st), { enabled: true, frames: 64 })
})

test('preset: junk on disk or from the renderer becomes the default / is refused', async () => {
  for (const junk of ['junk', 42, null, [], { enabled: 'yes', frames: 'x' }, { enabled: true, frames: 4096 }, { enabled: true, frames: 7 }]) {
    const p = await loadRecordingPreset(memStore(junk))
    assert.equal(p.frames, 128)
    const wasOn = typeof junk === 'object' && junk !== null && !Array.isArray(junk) && (junk as { enabled?: unknown }).enabled === true
    assert.equal(p.enabled, wasOn)
  }
  const st = memStore()
  for (const bad of ['junk', null, 5, []]) assert.equal((await saveRecordingPreset(st, bad)).ok, false)
  assert.equal(st.writes, 0)
  const r = await saveRecordingPreset(st, { enabled: true, frames: 99999 })
  assert.deepEqual(r.ok && r.value, { enabled: true, frames: 128 })
})

test('preset: unreadable storage gives the default; a failed write is reported', async () => {
  const broken: PresetStore = { read: async () => { throw new Error('boom') }, write: async () => { throw new Error('disk') } }
  assert.deepEqual(await loadRecordingPreset(broken), { enabled: false, frames: 128 })
  assert.equal((await saveRecordingPreset(broken, { enabled: true, frames: 64 })).ok, false)
})
