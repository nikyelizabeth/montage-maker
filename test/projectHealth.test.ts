import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { HOME_MODE_BADGES_ENABLED, projectHealth } from '../src/shared/projectHealth'

test('projectHealth: missing clips / unsaved stems / healthy from real snapshots only', () => {
  assert.deepEqual(
    projectHealth({ media: [{ id: 'm1', missing: true } as never] }),
    { status: 'missing-media', label: '1 missing clip', tone: 'warn' }
  )
  assert.deepEqual(
    projectHealth({
      music: {
        tracks: [{ id: 't1', name: 'Vox' }],
        takes: [{ id: 'tk1', sourceId: 's1', sourceStart: 0, start: 0, length: 1000 } as never],
        takeLanes: [{ id: 'lane', trackId: 't1', takeIds: ['tk1'] } as never],
        comps: []
      }
    }),
    { status: 'comp', label: 'unsaved Vox stems', tone: 'warn' }
  )
  assert.deepEqual(projectHealth({}), { status: 'healthy', label: 'healthy', tone: 'ok' })
})

test('healthFromNextStep: maps cached Today labels without inventing', async () => {
  const { healthFromNextStep } = await import('../src/shared/projectHealth')
  assert.deepEqual(healthFromNextStep('up-to-date', 'Up to date'), { status: 'healthy', label: 'healthy', tone: 'ok' })
  assert.deepEqual(healthFromNextStep('missing-media', '1 missing media'), {
    status: 'missing-media',
    label: '1 missing clip',
    tone: 'warn'
  })
  assert.deepEqual(healthFromNextStep('comp', 'finish Vox comp'), { status: 'comp', label: 'unsaved Vox stems', tone: 'warn' })
})

test('HOME_MODE_BADGES_ENABLED is false until modes ship; HubRecentCard has no mode badge', () => {
  assert.equal(HOME_MODE_BADGES_ENABLED, false)
  const card = readFileSync('src/renderer/src/components/HubRecentCard.tsx', 'utf8')
  assert.doesNotMatch(card, /data-hub="mode-badge"/)
  assert.doesNotMatch(card, /HOME_MODE_BADGES_ENABLED/)
})
