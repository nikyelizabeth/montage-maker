import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { createLiveHandlers } from '../src/main/liveIpc'
import { CaptureController } from '../src/main/captureController'
import { CaptureStore } from '../src/main/captureStore'
import {
  createLiveNotificationSuppressAdapter,
  restoreLiveNotificationsAfterCrash
} from '../src/main/liveNotifications'
import {
  createMemoryNotificationSuppressAdapter,
  createNullNotificationSuppressAdapter,
  NOTIFICATION_SUPPRESS_UNAVAILABLE
} from '../src/shared/live/notificationsSuppress'
import {
  LIVE_PRIVACY_CURTAIN_LATENCY_BUDGET_MS,
  LIVE_PRIVACY_SAFE_SCENE_ID,
  LIVE_PRIVACY_SAFE_SLATE_RGB,
  LIVE_PRIVACY_SLATE_SUBTITLE,
  LIVE_PRIVACY_SLATE_TITLE,
  activatePrivacyCurtain,
  authorizeLiveOutput,
  composeAuthorizedLiveProgram,
  deactivatePrivacyCurtain,
  ensurePrivacySafeScene,
  failClosedPrivacyCurtain,
  idlePrivacyCurtain,
  isPrivacySafeSlate,
  isPrivacySystemScene,
  livePrivacySafeSlateFrame,
  LiveOutputFrameQueue,
  privacyCurtainActivationMessage
} from '../src/shared/live/privacyCurtain'
import type { LiveSceneSet } from '../src/shared/live/scene'
import { commandById } from '../src/shared/commands'

const sensitiveFrame = (id: string, fill = 200) => {
  const rgba = new Uint8ClampedArray(4 * 8 * 8)
  rgba.fill(fill)
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255
  return { sourceId: id, rgba, width: 8, height: 8 }
}

const withCam = (): LiveSceneSet => ({
  sources: [{ id: 'cam', kind: 'camera', label: 'Cam' }],
  scenes: [{ id: 'main', name: 'Main', layout: { id: 'single' }, sources: ['cam'] }]
})

test('cp1: command registry has live.privacyCurtain behind live-studio; not a bare stub', () => {
  const c = commandById('live.privacyCurtain')
  assert.ok(c)
  assert.equal(c!.shortcut, 'Mod+Shift+H')
  assert.ok(c!.needs?.includes('live-studio'))
  assert.match(c!.label, /Privacy curtain/i)
})

test('safe scene: ensurePrivacySafeScene adds BRB-style placeholder once', () => {
  const a = ensurePrivacySafeScene(withCam())
  assert.equal(a.created, true)
  assert.ok(a.set.scenes.some((s) => s.id === a.safeSceneId))
  const safe = a.set.scenes.find((s) => s.id === a.safeSceneId)!
  assert.equal(safe.templateId, 'be-right-back')
  assert.equal(safe.name, LIVE_PRIVACY_SLATE_TITLE)
  assert.equal(a.safeSceneId, LIVE_PRIVACY_SAFE_SCENE_ID)
  assert.ok(isPrivacySystemScene(safe, a.safeSceneId))
  assert.equal(a.set.sources.find((s) => s.id === `${a.safeSceneId}-text`)?.text, LIVE_PRIVACY_SLATE_SUBTITLE)
  const b = ensurePrivacySafeScene(a.set)
  assert.equal(b.created, false)
  assert.equal(b.safeSceneId, a.safeSceneId)
  assert.equal(a.set.sources.filter((s) => s.id === 'cam').length, 1)
})

test('activation note names safe scene and restore target; system scene flagged', () => {
  assert.equal(
    privacyCurtainActivationMessage('Privacy', 'Main'),
    'Showing “Privacy”. Lift restores “Main”.'
  )
  assert.match(privacyCurtainActivationMessage('Privacy', null), /previous scene/)
  assert.equal(isPrivacySystemScene({ id: 'other', templateId: 'starting-soon' }, null), false)
  assert.equal(isPrivacySystemScene({ id: LIVE_PRIVACY_SAFE_SCENE_ID }, null), true)
})

test('cp2: live.privacyCurtain shortcut is Mod+Shift+H (Button title discovers it)', () => {
  const c = commandById('live.privacyCurtain')
  assert.equal(c!.shortcut, 'Mod+Shift+H')
  // Shared Button tipText pattern: title + shortcut → "Privacy curtain (Mod+Shift+H)".
  const tip = `${c!.label} (${c!.shortcut})`
  assert.match(tip, /Mod\+Shift\+H/)
})

test('leak: queued sensitive frames never authorize after curtain; latency within budget', () => {
  const q = new LiveOutputFrameQueue()
  q.push(sensitiveFrame('cam', 255))
  q.push(sensitiveFrame('cam', 254))
  let curtain = idlePrivacyCurtain()
  const ensured = ensurePrivacySafeScene(withCam())
  curtain = activatePrivacyCurtain(curtain, {
    nowMs: 1000,
    currentSceneId: 'main',
    safeSceneId: ensured.safeSceneId,
    reason: 'hotkey'
  })
  const auth = authorizeLiveOutput(curtain, q, [sensitiveFrame('cam', 253)], {
    nowMs: 1005,
    safeSourceId: ensured.safeSceneId,
    width: 8,
    height: 8
  })
  assert.equal(auth.curtain, true)
  assert.equal(auth.dropped, 3)
  assert.equal(q.size(), 0)
  assert.equal(auth.frames.length, 1)
  assert.ok(isPrivacySafeSlate(auth.frames[0]!.rgba))
  assert.equal(auth.latencyMs, 5)
  assert.equal(auth.withinBudget, true)
  assert.ok(LIVE_PRIVACY_CURTAIN_LATENCY_BUDGET_MS >= 5)
  // Sensitive fill must not appear in authorized output.
  assert.notEqual(auth.frames[0]!.rgba[0], 255)
  assert.deepEqual(
    [auth.frames[0]!.rgba[0], auth.frames[0]!.rgba[1], auth.frames[0]!.rgba[2]],
    [...LIVE_PRIVACY_SAFE_SLATE_RGB]
  )
})

test('compose: curtain paints safe slate; inactive paints capture; Stop path independent of curtain', () => {
  const set = withCam()
  const scene = set.scenes[0]!
  const frames = [sensitiveFrame('cam', 220)]
  const off = composeAuthorizedLiveProgram(idlePrivacyCurtain(), scene, set.sources, frames, 8, 8, {
    nowMs: 0
  })
  assert.equal(off.auth.curtain, false)
  assert.ok(off.painted.includes('cam'))
  assert.equal(off.rgba[0], 220)

  const onState = activatePrivacyCurtain(idlePrivacyCurtain(), {
    nowMs: 10,
    currentSceneId: 'main',
    safeSceneId: 'live-privacy-safe',
    reason: 'command'
  })
  const on = composeAuthorizedLiveProgram(onState, scene, set.sources, frames, 8, 8, { nowMs: 12 })
  assert.equal(on.auth.curtain, true)
  assert.ok(isPrivacySafeSlate(on.rgba))
  assert.ok(on.painted.includes('privacy-curtain'))
  // Deactivate restores ability to show capture (Stop does not require curtain off).
  const lifted = deactivatePrivacyCurtain(onState)
  assert.equal(lifted.active, false)
  assert.equal(lifted.previousSceneId, 'main')
})

test('fail-closed on lock keeps curtain active', () => {
  const s = failClosedPrivacyCurtain(idlePrivacyCurtain(), {
    nowMs: 50,
    safeSceneId: 'live-privacy-safe'
  })
  assert.equal(s.active, true)
  assert.equal(s.reason, 'fail-closed')
})

test('notification null adapter warns; memory adapter suppress/restore; crash journal clears', async () => {
  const nullAd = createNullNotificationSuppressAdapter()
  const w = await nullAd.suppress()
  assert.equal(w.ok, false)
  assert.equal(w.warning, NOTIFICATION_SUPPRESS_UNAVAILABLE)
  const r0 = await nullAd.restore()
  assert.equal(r0.ok, true)
  assert.equal(r0.restoredPrior, true)

  const mem = createMemoryNotificationSuppressAdapter()
  assert.equal((await mem.suppress()).ok, true)
  assert.equal((await mem.restore()).ok, true)

  const dir = await mkdtemp(path.join(tmpdir(), 'mm-live-notify-'))
  const ad = createLiveNotificationSuppressAdapter({ journalDir: () => dir, platform: 'win32' })
  const s = await ad.suppress()
  assert.equal(s.ok, false)
  assert.match(s.warning ?? '', /not available/i)
  const journal = await readFile(path.join(dir, 'live-notification-suppress.json'), 'utf8')
  assert.match(journal, /"active":true/)
  const crashed = await restoreLiveNotificationsAfterCrash(ad, dir)
  assert.ok(crashed)
  assert.equal(crashed!.restoredPrior, true)
  await assert.rejects(readFile(path.join(dir, 'live-notification-suppress.json')), /ENOENT/)
})

test('IPC: privacy-set + program-start returns notification warning; Stop still works with curtain on', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mm-live-priv-'))
  const controller = new CaptureController(new CaptureStore(dir, () => ({ protected: false })))
  let stored: unknown = withCam()
  const notifications = createNullNotificationSuppressAdapter()
  const h = createLiveHandlers({
    controller,
    enabled: () => true,
    load: async () => stored,
    save: async (s) => {
      stored = s
    },
    notifications,
    nowMs: () => 2000
  })
  const set = ensurePrivacySafeScene(withCam())
  const priv = (await h['live:privacy-set'](null, true, true, {
    safeSceneId: set.safeSceneId,
    currentSceneId: 'main',
    reason: 'hotkey'
  })) as { privacy: { active: boolean; activatedAtMs: number | null } }
  assert.equal(priv.privacy.active, true)
  assert.equal(priv.privacy.activatedAtMs, 2000)

  const start = (await h['live:program-start'](null, set.set, set.safeSceneId, true)) as {
    error: string | null
    notificationWarning?: string
    indicator: { visible: boolean }
  }
  assert.equal(start.error, null)
  assert.equal(start.notificationWarning, NOTIFICATION_SUPPRESS_UNAVAILABLE)
  assert.equal(start.indicator.visible, true)

  // Curtain stays on; Stop must still complete.
  const stop = (await h['live:program-stop'](null)) as {
    journal: unknown
    notificationRestore: { ok: boolean }
  }
  assert.ok(stop.journal !== undefined)
  assert.equal(stop.notificationRestore.ok, true)

  const slate = livePrivacySafeSlateFrame('x', { width: 4, height: 4 })
  assert.ok(isPrivacySafeSlate(slate.rgba))
})
