import test from 'node:test'
import assert from 'node:assert/strict'
import { angleGapReason, projectAngleState } from '../src/renderer/src/store/multicamNav'
import type { Project } from '../src/shared/types'

const project = (media: { id: string; missing?: boolean }[]): Project => ({ media }) as unknown as Project

test('ready angle has no gap reason', () => {
  const p = project([{ id: 'm1' }])
  assert.equal(projectAngleState(p, { sourceId: 'm1' }), 'ready')
  assert.equal(angleGapReason(p, { id: 'a1', sourceId: 'm1', offset: 0 }, 0), null)
})

test('offline and absent angles are named and refused', () => {
  const p = project([{ id: 'm1', missing: true }])
  assert.equal(projectAngleState(p, { sourceId: 'm1' }), 'offline')
  assert.equal(projectAngleState(p, { sourceId: 'gone' }), 'absent')
  assert.match(angleGapReason(p, { id: 'a1', sourceId: 'm1', offset: 0, label: 'Wide' }, 0) ?? '', /Wide is offline/)
  assert.match(angleGapReason(p, { id: 'a2', sourceId: 'gone', offset: 0 }, 1) ?? '', /angle 2 has no source/)
})
