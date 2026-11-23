/** LP-replay: Live instant replay is a thin adapter on the one CaptureRing: parsing, gating, Stop clears preview, panel states. */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { ReplayPanel, type ReplayPanelProps } from '../src/renderer/src/components/live/ReplayPanel'
import { REPLAY_MAX_SECONDS, REPLAY_MIN_SECONDS, replayOff, type ReplayStatus } from '../src/shared/captureReplay'
import {
  applyReplaySave, applyReplayStatus, clearReplayOnStop, formatLiveReplayBudget, liveReplayBlock, liveReplayIdle,
  parseReplayPreview, parseReplayStatus, type LiveReplayState
} from '../src/shared/live/replay'

const on: ReplayStatus = { enabled: true, keepSeconds: 30, heldSeconds: 12, heldBytes: 3e6, maxBytes: 512e6, truncated: false, notice: null }
const noop = (): void => undefined
const base: ReplayPanelProps = {
  state: liveReplayIdle(), wanted: false, seconds: 30, recording: false, curtainActive: false, busy: false,
  onToggle: noop, onSeconds: noop, onPreview: noop, onSave: noop
}

test('parse: unknown shapes become off; seconds are clamped to the shared CAP limits', () => {
  assert.deepEqual(parseReplayStatus(null).enabled, false)
  assert.equal(parseReplayStatus({ enabled: true, keepSeconds: 99999 }).keepSeconds, REPLAY_MAX_SECONDS)
  assert.equal(parseReplayStatus({ enabled: true, keepSeconds: 1 }).keepSeconds, REPLAY_MIN_SECONDS)
  assert.equal(parseReplayStatus({ heldBytes: -5, heldSeconds: NaN }).heldBytes, 0)
  assert.equal(parseReplayPreview({ seconds: 'x' }), null)
  assert.deepEqual(parseReplayPreview({ seconds: 9, chunks: 2.7, bytes: 5 }), { seconds: 9, chunks: 2, bytes: 5 })
})

test('block reasons: curtain, off, not recording, empty buffer, allowed', () => {
  assert.equal(liveReplayBlock({ status: on, recording: true, curtainActive: true }), 'locked')
  assert.equal(liveReplayBlock({ status: replayOff(), recording: true, curtainActive: false }), 'off')
  assert.equal(liveReplayBlock({ status: on, recording: false, curtainActive: false }), 'not-recording')
  assert.equal(liveReplayBlock({ status: { ...on, heldSeconds: 0 }, recording: true, curtainActive: false }), 'empty')
  assert.equal(liveReplayBlock({ status: on, recording: true, curtainActive: false }), null)
})

test('save: keeps the id (never a path) and says the recording continues; null journal saves nothing', () => {
  const st: LiveReplayState = { ...liveReplayIdle(), status: on }
  const ok = applyReplaySave(st, { journal: { id: 'a'.repeat(32), path: 'C:\\secret' }, status: on })
  assert.equal(ok.savedId, 'a'.repeat(32))
  assert.equal(JSON.stringify(ok).includes('secret'), false)
  assert.match(ok.notice ?? '', /keeps going/)
  const none = applyReplaySave(st, { journal: null, status: on })
  assert.equal(none.savedId, null)
  assert.match(none.notice ?? '', /Nothing was saved/)
})

test('Live Stop clears preview, saved id and held counters but keeps the chosen length', () => {
  const st: LiveReplayState = { status: { ...on, keepSeconds: 60 }, preview: { seconds: 12, chunks: 3, bytes: 9 }, savedId: 'x', notice: 'n' }
  const out = clearReplayOnStop(st)
  assert.equal(out.preview, null)
  assert.equal(out.savedId, null)
  assert.equal(out.status.heldSeconds, 0)
  assert.equal(out.status.enabled, false)
  assert.equal(out.status.keepSeconds, 60)
  assert.equal(applyReplayStatus({ ...st }, replayOff()).preview, null, 'turning the buffer off drops the preview')
})

test('budget line follows CAP wording and flags the disk limit', () => {
  assert.equal(formatLiveReplayBudget(replayOff()), 'Replay: off')
  assert.match(formatLiveReplayBudget(on), /Holding 12s of 30s/)
  assert.match(formatLiveReplayBudget({ ...on, truncated: true }), /disk limit/)
})

test('panel: off state disables Save and Preview with the reason', () => {
  const out = html(<ReplayPanel {...base} />)
  assert.match(out, /live-replay-save[^>]*disabled|disabled[^>]*live-replay-save/)
  assert.ok(out.includes('Turn on Save last'))
})

test('panel: buffering shows the badge, preview summary, enabled Save; curtain disables with a locked note', () => {
  const live = <ReplayPanel {...base} wanted recording state={{ ...liveReplayIdle(), status: on, preview: { seconds: 12, chunks: 3, bytes: 9 } }} />
  const out = html(live)
  assert.ok(out.includes('BUFFERING'))
  assert.ok(out.includes('Would keep 12 s'))
  assert.equal(/live-replay-save[^>]*disabled|disabled[^>]*live-replay-save/.test(out), false)
  const locked = html(<ReplayPanel {...base} wanted recording curtainActive state={{ ...liveReplayIdle(), status: on }} />)
  assert.match(locked, /live-replay-save[^>]*disabled|disabled[^>]*live-replay-save/)
})

test('no second ring: only the capture controller constructs a CaptureRing; Live files never import it', () => {
  const liveDirs = ['src/shared/live', 'src/main/live', 'src/renderer/src/components/live']
  for (const d of liveDirs) {
    for (const f of readdirSync(d)) {
      const text = readFileSync(path.join(d, f), 'utf8')
      assert.equal(/captureRing|new CaptureRing/.test(text), false, `${d}/${f}`)
    }
  }
  const ctl = readFileSync('src/main/captureController.ts', 'utf8')
  assert.equal((ctl.match(/new CaptureRing/g) ?? []).length, 1)
})
