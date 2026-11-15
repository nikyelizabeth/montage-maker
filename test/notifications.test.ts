import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  canMarkAllRead,
  demoNotifications,
  dndActive,
  dndUntilFromNow,
  filterNotifications,
  markAllRead,
  notificationFromJob,
  notificationFromToast,
  notificationFromUpdate,
  notificationPanelTop,
  relativeAge,
  shouldSuppressToast,
  unreadCount,
  upsertNotifications
} from '../src/shared/notifications'

describe('notifications (UQ-8)', () => {
  it('filters by tab', () => {
    const items = demoNotifications(1_000_000)
    assert.equal(filterNotifications(items, 'all').length, 5)
    assert.equal(filterNotifications(items, 'exports').length, 2)
    assert.equal(filterNotifications(items, 'updates').length, 1)
    assert.equal(filterNotifications(items, 'agents').length, 0)
  })

  it('unread count and mark all read', () => {
    const items = demoNotifications(1_000_000)
    assert.equal(unreadCount(items), 2)
    assert.equal(unreadCount(markAllRead(items)), 0)
  })

  it('suppresses toasts while DND, playing or recording', () => {
    const now = 10_000
    assert.equal(shouldSuppressToast({ now, dndUntil: null, playing: false, recording: false }), false)
    assert.equal(shouldSuppressToast({ now, dndUntil: now + 1000, playing: false, recording: false }), true)
    assert.equal(shouldSuppressToast({ now, dndUntil: null, playing: true, recording: false }), true)
    assert.equal(shouldSuppressToast({ now, dndUntil: null, playing: false, recording: true }), true)
    assert.equal(dndActive(now, dndUntilFromNow(now, 1000)), true)
    assert.equal(dndActive(now + 2000, dndUntilFromNow(now, 1000)), false)
  })

  it('maps finished and failed jobs', () => {
    const ok = notificationFromJob({
      id: 'j1',
      type: 'render',
      title: 'Coast',
      status: 'done',
      finishedAt: 50,
      destRoot: 'C:\\out',
      outputs: ['C:\\out\\a.mp4']
    })
    assert.ok(ok)
    assert.equal(ok.kind, 'export')
    assert.equal(ok.tone, 'ok')
    assert.equal(ok.title, 'Export finished')
    assert.ok(ok.actions.some((a) => a.id === 'open-folder'))
    assert.ok(ok.actions.some((a) => a.id === 'play'))

    const bad = notificationFromJob({
      id: 'j2',
      type: 'render',
      title: 'Night',
      status: 'failed',
      error: 'disk full',
      destRoot: 'C:\\out'
    })
    assert.ok(bad)
    assert.equal(bad.tone, 'error')
    assert.ok(bad.actions.some((a) => a.id === 'retry'))

    assert.equal(notificationFromJob({ id: 'j3', type: 'render', title: 'x', status: 'running' }), null)
  })

  it('J2K sequence finished card: Open folder, no Play; MXF and mp4 keep Play (3514mb1c N2)', () => {
    const seq = notificationFromJob({
      id: 'j2k-seq',
      type: 'render',
      title: 'Film',
      status: 'done',
      destRoot: 'C:\\out',
      outputs: ['C:\\out\\Film_j2k']
    })
    assert.ok(seq)
    assert.ok(seq.actions.some((a) => a.id === 'open-folder'))
    assert.ok(!seq.actions.some((a) => a.id === 'play'))

    const mxf = notificationFromJob({
      id: 'j2k-mxf',
      type: 'render',
      title: 'Film',
      status: 'done',
      destRoot: 'C:\\out',
      outputs: ['C:\\out\\Film.mxf']
    })
    assert.ok(mxf)
    assert.ok(mxf.actions.some((a) => a.id === 'play'))

    const mp4 = notificationFromJob({
      id: 'j-mp4',
      type: 'render',
      title: 'Coast',
      status: 'done',
      destRoot: 'C:\\out',
      outputs: ['C:\\out\\a.mp4']
    })
    assert.ok(mp4)
    assert.ok(mp4.actions.some((a) => a.id === 'play'))
  })

  it('maps update ready', () => {
    const n = notificationFromUpdate({ version: '1.6.8', state: 'downloaded' })
    assert.ok(n)
    assert.equal(n.kind, 'update')
    assert.ok(n.actions.some((a) => a.id === 'restart-update' && a.primary))
  })

  it('upserts without duplicating ids and keeps prior read state', () => {
    const a = { ...notificationFromToast('hello', 100), read: true }
    const b = { ...a, body: 'hello again', read: false }
    const merged = upsertNotifications([a], [b])
    assert.equal(merged.length, 1)
    assert.equal(merged[0].read, true)
    assert.equal(merged[0].body, 'hello again')
  })

  it('action labels say what they do: no "Change folder" or "Details" that only open Jobs', () => {
    const bad = notificationFromJob({ id: 'j4', type: 'render', title: 'Night', status: 'failed', destRoot: 'C:\\out' })
    assert.ok(bad)
    const all = [...demoNotifications(1_000_000), bad].flatMap((n) => n.actions)
    for (const a of all) {
      assert.notEqual(a.label, 'Change folder')
      assert.notEqual(a.label, 'Details')
      assert.notEqual(a.id, 'change-folder')
      assert.notEqual(a.id, 'details')
    }
    assert.ok(bad.actions.some((a) => a.id === 'open-jobs' && a.label === 'Open Jobs'))
    const plugin = demoNotifications(1_000_000).find((n) => n.id === 'demo:plugin')
    assert.deepEqual(plugin?.actions.map((a) => a.label), ['Open Jobs'])
  })

  it('mark all read does not depend on Do not disturb', () => {
    const items = demoNotifications(1_000_000)
    assert.equal(canMarkAllRead(items), true)
    assert.equal(canMarkAllRead(markAllRead(items)), false)
    assert.equal(canMarkAllRead.length, 1, 'takes only the items, no DND input')
  })

  it('panel starts just below the measured top bar', () => {
    assert.equal(notificationPanelTop(null), 48)
    assert.equal(notificationPanelTop(0), 48)
    assert.equal(notificationPanelTop(Number.NaN), 48)
    assert.equal(notificationPanelTop(92), 94)
    assert.equal(notificationPanelTop(71.4), 74)
  })

  it('relative age labels', () => {
    const now = 10_000_000
    assert.equal(relativeAge(now - 10_000, now), 'just now')
    assert.equal(relativeAge(now - 120_000, now), '2 min')
    assert.equal(relativeAge(now - 3_600_000, now), '1 h')
  })
})
