/** LP-captions-b: inspector opt-in off by default, mute/hide, style round-trip, overlay text-only, Stop clears. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { CaptionOverlay, CaptionsPanel } from '../src/renderer/src/components/live/CaptionsPanel'
import { CaptionChunkFeeder, CaptionService } from '../src/main/live/captionService'
import { DEFAULT_CAPTION_PREFS, DEFAULT_CAPTION_STYLE, normalizeCaptionStyle, stopCaptions } from '../src/shared/live/captions'
import type { Transcriber } from '../src/shared/mediaIndex'

const base = { style: DEFAULT_CAPTION_STYLE, modelInstalled: true, sourceProtected: false, locked: false, onPrefs: () => undefined, onStyle: () => undefined }
const on = { ...DEFAULT_CAPTION_PREFS, optedIn: true }

test('opt-in is off by default and hides the controls', () => {
  const out = html(<CaptionsPanel {...base} prefs={DEFAULT_CAPTION_PREFS} />)
  assert.ok(out.includes('live-captions-optin'))
  assert.equal(out.includes('live-captions-mute'), false)
})

test('opted in shows mute, hide, language and an honest refusal when the model is missing', () => {
  const out = html(<CaptionsPanel {...base} prefs={on} modelInstalled={false} />)
  for (const id of ['live-captions-mute', 'live-captions-hide', 'live-captions-language', 'live-captions-undo']) assert.ok(out.includes(id), id)
  assert.ok(out.includes('model is not installed'))
})

test('style round-trips through normalize', () => {
  const s = normalizeCaptionStyle({ ...DEFAULT_CAPTION_STYLE, size: 72, valign: 'top' })
  assert.deepEqual(normalizeCaptionStyle(JSON.parse(JSON.stringify(s))), s)
})

test('overlay: text node only, hidden wins, inactive draws nothing', () => {
  const state = { active: true, cues: [{ tStartMs: 0, tEndMs: 1000, text: 'hi there' }] }
  const o = { state, prefs: on, style: DEFAULT_CAPTION_STYLE, nowMs: 500 }
  assert.ok(html(<CaptionOverlay {...o} />).includes('hi there'))
  assert.equal(html(<CaptionOverlay {...o} prefs={{ ...on, hidden: true }} />), '')
  assert.equal(html(<CaptionOverlay {...o} state={stopCaptions()} />), '')
})

test('fixture: Stop clears the overlay and later chunks are ignored; busy chunks drop', async () => {
  let now = 0
  let release: () => void = () => undefined
  const tr: Transcriber = {
    id: 'l',
    transcribe: () => new Promise((res) => { release = () => res({ lang: 'en', segments: [{ start: 0, end: 1, text: 'caption one' }] }) })
  }
  const svc = new CaptionService({ prefs: () => on, modelInstalled: () => true, sourceProtected: () => false, locked: () => false, transcriber: () => tr, now: () => now })
  await svc.start()
  const feeder = new CaptionChunkFeeder(svc)
  const first = feeder.push('a.wav', 0)
  assert.equal(await feeder.push('b.wav', 1000), false)
  release()
  assert.equal(await first, true)
  now = 500
  assert.equal(svc.visible().length, 1)
  feeder.stop()
  assert.deepEqual(svc.visible(), [])
  assert.equal(await feeder.push('c.wav', 2000), false)
})
