import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { JobSummary } from '../src/shared/jobs'
import {
  isMusicActivityJob,
  musicActivityFilterList,
  musicActivityNotificationsQuiet,
  musicActivityView,
  musicJobActions,
  musicJobPriorityLabel,
  musicJobProgressFraction,
  privacySafeMusicJob
} from '../src/renderer/src/components/music/musicActivity'

function job(partial: Partial<JobSummary> & Pick<JobSummary, 'id' | 'type' | 'status'>): JobSummary {
  return {
    title: partial.title ?? 'Mix',
    createdAt: partial.createdAt ?? 1,
    total: partial.total ?? 1,
    done: partial.done ?? 0,
    failed: partial.failed ?? 0,
    skipped: partial.skipped ?? 0,
    running: partial.running ?? 0,
    eta: partial.eta ?? null,
    outputs: partial.outputs ?? [],
    ...partial
  }
}

test('isMusicActivityJob is true only for audio-render', () => {
  assert.equal(isMusicActivityJob({ type: 'audio-render' }), true)
  assert.equal(isMusicActivityJob({ type: 'render' }), false)
  assert.equal(isMusicActivityJob({ type: 'convert' }), false)
})

test('musicActivityView splits active queue order and history newest-first; skips archive and video jobs', () => {
  const view = musicActivityView([
    job({ id: 'v1', type: 'render', status: 'running', createdAt: 1 }),
    job({ id: 'a2', type: 'audio-render', status: 'queued', createdAt: 20, title: 'Stems' }),
    job({ id: 'a1', type: 'audio-render', status: 'running', createdAt: 10, title: 'Mix', stages: 'Rendering the mix: 40%' }),
    job({ id: 'h1', type: 'audio-render', status: 'done', createdAt: 5, finishedAt: 50, done: 1 }),
    job({ id: 'h0', type: 'audio-render', status: 'failed', createdAt: 4, finishedAt: 40, failed: 1, error: 'engine not ready' }),
    job({ id: 'arch', type: 'audio-render', status: 'done', createdAt: 3, finishedAt: 30, done: 1, archivedAt: 99 })
  ])
  assert.deepEqual(
    view.active.map((j) => j.id),
    ['a1', 'a2']
  )
  assert.deepEqual(
    view.history.map((j) => j.id),
    ['h1', 'h0']
  )
  assert.equal(musicActivityFilterList(view, 'active').length, 2)
  assert.equal(musicActivityFilterList(view, 'history').length, 2)
})

test('musicJobActions: audio-render cancel/retry only; never pause/resume', () => {
  assert.deepEqual(musicJobActions({ type: 'audio-render', status: 'running' }), {
    pause: false,
    resume: false,
    cancel: true,
    retry: false
  })
  assert.deepEqual(musicJobActions({ type: 'audio-render', status: 'queued' }), {
    pause: false,
    resume: false,
    cancel: true,
    retry: false
  })
  assert.deepEqual(musicJobActions({ type: 'audio-render', status: 'failed' }), {
    pause: false,
    resume: false,
    cancel: false,
    retry: true
  })
  assert.deepEqual(musicJobActions({ type: 'audio-render', status: 'cancelled' }), {
    pause: false,
    resume: false,
    cancel: false,
    retry: true
  })
  assert.deepEqual(musicJobActions({ type: 'render', status: 'running' }), {
    pause: false,
    resume: false,
    cancel: false,
    retry: false
  })
})

test('priority label and progress from stages percent', () => {
  const active = [{ id: 'a' }, { id: 'b' }]
  assert.equal(musicJobPriorityLabel('a', active), 'Queue 1 of 2')
  assert.equal(musicJobPriorityLabel('b', active), 'Queue 2 of 2')
  assert.equal(musicJobPriorityLabel('a', [{ id: 'a' }]), 'Only music job in the queue')
  assert.equal(musicJobPriorityLabel('x', active), null)
  assert.equal(
    musicJobProgressFraction({
      type: 'audio-render',
      status: 'running',
      total: 1,
      done: 0,
      skipped: 0,
      stages: 'Rendering the mix: 40%'
    }),
    0.4
  )
  assert.equal(
    musicJobProgressFraction({ type: 'audio-render', status: 'done', total: 1, done: 1, skipped: 0 }),
    1
  )
})

test('privacySafeMusicJob hides paths when locked; quiet while recording', () => {
  const locked = privacySafeMusicJob(
    job({ id: '1', type: 'audio-render', status: 'failed', title: 'Mix', error: 'disk full', projectLocked: true })
  )
  assert.equal(locked.title, 'Locked job')
  assert.equal(locked.error, 'Failed')
  assert.equal(locked.detail, null)

  const open = privacySafeMusicJob(
    job({
      id: '2',
      type: 'audio-render',
      status: 'done',
      title: 'Mix as WAV',
      stages: '24-bit WAV',
      library: { folderId: null, domain: 'enc', keepFile: false, delivered: 1 }
    })
  )
  assert.equal(open.title, 'Mix as WAV')
  assert.match(open.detail ?? '', /encrypt/i)

  assert.equal(
    musicActivityNotificationsQuiet({ now: 1000, dndUntil: null, playing: false, recording: true }),
    true
  )
  assert.equal(
    musicActivityNotificationsQuiet({ now: 1000, dndUntil: null, playing: false, recording: false }),
    false
  )
})
