import test from 'node:test'
import assert from 'node:assert/strict'
import { append, cleanEntry, RATE_WINDOW_MS, type LogEntry } from '../src/main/securityLog'

test('AI log kinds are accepted and carry no free text', () => {
  for (const kind of ['model-download', 'model-verified', 'model-removed', 'index-worker-start', 'index-worker-kill', 'assistant-start', 'assistant-end', 'ops-assistant', 'ops-index', 'cloud-consent'] as const) {
    assert.deepEqual(cleanEntry({ t: 5, kind, detail: 'C:\\Videos\\a.mp4' }), { t: 5, kind })
  }
})

test('identical AI events within the window fold into one counted entry', () => {
  let list: LogEntry[] = []
  for (let i = 0; i < 50; i++) list = append(list, { t: 1000 + i, kind: 'index-worker-start' }, 1000 + i)
  assert.equal(list.length, 1)
  assert.equal(list[0]!.n, 50)
  list = append(list, { t: 1000 + 49 + RATE_WINDOW_MS, kind: 'index-worker-start' }, 1000 + 49 + RATE_WINDOW_MS)
  assert.equal(list.length, 2)
})

test('different kinds and security events are never folded', () => {
  let list: LogEntry[] = []
  list = append(list, { t: 1, kind: 'ops-assistant' }, 1)
  list = append(list, { t: 2, kind: 'ops-index' }, 2)
  list = append(list, { t: 3, kind: 'lock' }, 3)
  list = append(list, { t: 4, kind: 'lock' }, 4)
  assert.equal(list.length, 4)
})
