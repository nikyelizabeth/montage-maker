import test from 'node:test'
import assert from 'node:assert/strict'
import { seedBuiltinCloudProviders } from '../src/shared/assistant/providers'
import {
  acceptReview,
  emptyRouteTable,
  resolveRoute,
  setRoute,
  validateRouteTable,
  LOCAL_ONLY_TASKS
} from '../src/shared/assistant/routing'

const registry = seedBuiltinCloudProviders()
const cloudTable = (taskId: string, extra = {}) =>
  validateRouteTable({ routes: [{ taskId, prefer: 'cloud', providerId: 'anthropic', ...extra }] }).table

test('default and local preference resolve local', () => {
  assert.deepEqual(resolveRoute({ taskId: 'assistant-chat', table: emptyRouteTable(), registry }), { ok: true, target: 'local' })
})

test('cloud route needs review until accepted', () => {
  const t = cloudTable('assistant-chat', { modelId: 'claude-x' })
  const d = resolveRoute({ taskId: 'assistant-chat', table: t, registry })
  assert.deepEqual(d, { ok: true, target: 'cloud', providerId: 'anthropic', modelId: 'claude-x', needsReview: true })
  const d2 = resolveRoute({ taskId: 'assistant-chat', table: acceptReview(t, 'assistant-chat'), registry })
  assert.equal(d2.ok && d2.target === 'cloud' && d2.needsReview, false)
})

test('local-only tasks never accept cloud and never get reviewed', () => {
  for (const id of LOCAL_ONLY_TASKS) {
    const { table, errors } = validateRouteTable({ routes: [{ taskId: id, prefer: 'cloud', providerId: 'anthropic' }], reviewed: [id] })
    assert.equal(errors.length, 1)
    assert.deepEqual(table, { routes: [], reviewed: [] })
    assert.equal(setRoute(emptyRouteTable(), { taskId: id, prefer: 'auto' }).error !== undefined, true)
    assert.equal(acceptReview(emptyRouteTable(), id).reviewed.length, 0)
    assert.deepEqual(resolveRoute({ taskId: id, table: emptyRouteTable(), registry }), { ok: true, target: 'local' })
  }
})

test('refuses without silent failover', () => {
  const none = validateRouteTable({ routes: [{ taskId: 'assistant-chat', prefer: 'cloud' }] }).table
  const r1 = resolveRoute({ taskId: 'assistant-chat', table: none, registry })
  assert.equal(!r1.ok && r1.code, 'no-provider')
  const unk = validateRouteTable({ routes: [{ taskId: 'assistant-chat', prefer: 'cloud', providerId: 'nope' }] }).table
  const r2 = resolveRoute({ taskId: 'assistant-chat', table: unk, registry })
  assert.equal(!r2.ok && r2.code, 'unknown-provider')
  const r3 = resolveRoute({ taskId: 'bogus', table: emptyRouteTable(), registry })
  assert.equal(!r3.ok && r3.code, 'unknown-task')
})

test('allowsProtected fails closed for cloud, not for local', () => {
  const t = cloudTable('assistant-chat')
  const r = resolveRoute({ taskId: 'assistant-chat', table: t, registry, allowsProtected: true })
  assert.equal(!r.ok && r.code, 'protected-content')
  const local = resolveRoute({ taskId: 'assistant-chat', table: emptyRouteTable(), registry, allowsProtected: true })
  assert.equal(local.ok, true)
})

test('validation drops bad entries and stores ids only', () => {
  const { table, errors } = validateRouteTable({
    routes: [
      { taskId: 'assistant-chat', prefer: 'auto', providerId: 'openai-compatible', apiKey: 'sk-secret', prompt: 'hi' },
      { taskId: 'assistant-chat', prefer: 'local' },
      { taskId: 'x', prefer: 'local' },
      { taskId: 'assistant-chat', prefer: 'cloud', providerId: 'bad id!' }
    ]
  })
  assert.equal(errors.length, 3)
  assert.deepEqual(table.routes, [{ taskId: 'assistant-chat', prefer: 'auto', providerId: 'openai-compatible' }])
  assert.equal(JSON.stringify(table).includes('sk-secret'), false)
})

test('auto without a provider stays local', () => {
  const t = validateRouteTable({ routes: [{ taskId: 'assistant-chat', prefer: 'auto' }] }).table
  assert.deepEqual(resolveRoute({ taskId: 'assistant-chat', table: t, registry }), { ok: true, target: 'local' })
})
