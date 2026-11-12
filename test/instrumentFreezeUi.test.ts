// FIX-UX-DAW-D16b-review: Freeze / Bounce controls. Short mode labels with the explanation in the tooltip, the forced real-time
// hint (no real-time-only insert exists in the product yet, so the track is built here), shared Buttons only, and the three
// registry commands with their availability (Cancel only while a real-time bounce runs).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { BOUNCE_MODE_LABEL, BOUNCE_MODE_TITLE, forcedBounceHint } from '../src/shared/music/realtimeBounce'
import { commandById, commandState, type CommandContext } from '../src/shared/commands'
import { searchCommands } from '../src/shared/commandSearch'
import { newInsert } from '../src/shared/audioInserts'
import type { MusicTrack } from '../src/shared/music/model'
import { InstrumentFreeze } from '../src/renderer/src/components/music/InstrumentFreeze'
import { setBounceUi } from '../src/renderer/src/store/instrumentBounce'

const track = (extra: Partial<MusicTrack> = {}): MusicTrack => ({ id: 't1', name: 'Keys', type: 'midi', ...extra }) as MusicTrack

test('mode labels are short words; the explanation lives in the tooltip', () => {
  assert.deepEqual(BOUNCE_MODE_LABEL, { offline: 'Offline', realtime: 'Real-time' })
  assert.match(BOUNCE_MODE_TITLE, /cannot render offline/)
  const out = html(h(InstrumentFreeze, { track: track(), onError: () => {} }))
  assert.ok(out.includes('>Offline</option>') && out.includes('>Real-time</option>'))
  assert.ok(out.includes(`title="${BOUNCE_MODE_TITLE}"`), 'tooltip on the select')
  assert.ok(!/<select[^>]*disabled/.test(out), 'not forced: the list is enabled')
  assert.ok(!out.includes('required by'))
})

test('forced: an active real-time-only insert disables the list on Real-time and names the processor in a short hint', () => {
  const t = track({ inserts: [{ ...newInsert('p1', 'eq'), realtimeOnly: true, name: 'Tape Echo' }] } as Partial<MusicTrack>)
  const out = html(h(InstrumentFreeze, { track: t, onError: () => {} }))
  assert.equal(forcedBounceHint(['Tape Echo']), 'Real-time required by Tape Echo')
  assert.ok(out.includes('Real-time required by Tape Echo'))
  assert.match(out, /<select[^>]*disabled/)
  assert.match(out, /<option value="realtime" selected/)
})

test('Freeze / Bounce use the shared Button (no raw <button> in the component source)', () => {
  const src = readFileSync('src/renderer/src/components/music/InstrumentFreeze.tsx', 'utf8')
  assert.ok(!/<button\b/.test(src))
  const out = html(h(InstrumentFreeze, { track: track(), onError: () => {} }))
  assert.match(out, /class="ui-btn[^"]*"[^>]*data-testid="instrument-freeze-btn"/)
  assert.match(out, /class="ui-btn[^"]*"[^>]*data-testid="instrument-bounce-btn"/)
  assert.ok(src.includes("runCommand('music.freezeTrack')") && src.includes("runCommand('music.bounceTrack')") && src.includes("runCommand('music.cancelBounce')"))
})

test('N6: a pane mounted while a real-time bounce runs (clip/track switched and back) shows status + Cancel from the store', () => {
  setBounceUi({ trackOpen: true, busy: true, realtime: true, startedAt: Date.now() - 65_000 })
  try {
    const out = html(h(InstrumentFreeze, { track: track(), onError: () => {} }))
    assert.ok(out.includes('data-testid="instrument-bounce-cancel"'), 'Cancel shown after remount')
    assert.match(out, /Recording in real time… 1:0[5-6]/, 'elapsed time kept from the store')
    assert.match(out, /<button[^>]*disabled[^>]*data-testid="instrument-bounce-btn"/, 'no second bounce while one runs')
  } finally {
    setBounceUi({ trackOpen: false, busy: false, realtime: false, startedAt: 0 })
  }
  const idle = html(h(InstrumentFreeze, { track: track(), onError: () => {} }))
  assert.ok(!idle.includes('instrument-bounce-cancel'), 'no Cancel when idle')
})

const ctx = (ib?: CommandContext['instrumentBounce']): CommandContext => ({
  locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: false, workspace: 'montage',
  studio: 'music', musicStudio: true, capabilities: { assistant: true, aiModels: true }, ...(ib ? { instrumentBounce: ib } : {})
})

test('registry: the three commands exist with labels and the right availability', () => {
  for (const id of ['music.freezeTrack', 'music.bounceTrack', 'music.cancelBounce']) assert.ok(commandById(id)?.label, id)
  const st = (id: string, c: CommandContext): ReturnType<typeof commandState> => commandState(commandById(id)!, c)
  // nothing open
  assert.equal(st('music.freezeTrack', ctx()).enabled, false)
  assert.equal(st('music.cancelBounce', ctx()).enabled, false)
  // an unfrozen instrument track open, idle
  const open = ctx({ trackOpen: true, busy: false, realtime: false })
  assert.equal(st('music.freezeTrack', open).enabled, true)
  assert.equal(st('music.bounceTrack', open).enabled, true)
  assert.equal(st('music.cancelBounce', open).enabled, false)
  // an offline bounce running: no Cancel (it finishes quickly), no second bounce
  const offline = ctx({ trackOpen: true, busy: true, realtime: false })
  assert.equal(st('music.bounceTrack', offline).enabled, false)
  assert.equal(st('music.cancelBounce', offline).enabled, false)
  // a real-time bounce running: Cancel enabled and found by Ctrl K
  const rt = ctx({ trackOpen: true, busy: true, realtime: true })
  assert.equal(st('music.cancelBounce', rt).enabled, true)
  assert.equal(st('music.freezeTrack', rt).enabled, false)
  const hit = searchCommands('Cancel real-time bounce', rt, 'win32').find((r) => r.id === 'music.cancelBounce')
  assert.ok(hit?.enabled)
  // gated behind musicStudio
  assert.equal(st('music.cancelBounce', { ...rt, musicStudio: false }).visible, false)
  assert.equal(st('music.freezeTrack', { ...open, musicStudio: false }).visible, false)
})
