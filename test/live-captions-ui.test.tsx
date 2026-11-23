/** LP-captions-b / FIX-LP-captions-review: inspector gates, mute/hide, style, overlay, Stop clears. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { CaptionOverlay, CaptionsPanel, captionSttInstalled } from '../src/renderer/src/components/live/CaptionsPanel'
import { CaptionChunkFeeder, CaptionService } from '../src/main/live/captionService'
import { DEFAULT_CAPTION_PREFS, DEFAULT_CAPTION_STYLE, normalizeCaptionStyle, stopCaptions } from '../src/shared/live/captions'
import { WHISPER_MODEL_ID, WHISPER_RUNTIME_ID } from '../src/shared/models'
import type { ModelsStatus } from '../src/shared/ai'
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
  for (const id of ['live-captions-mute', 'live-captions-hide', 'live-captions-language', 'live-captions-undo', 'live-captions-size']) assert.ok(out.includes(id), id)
  assert.ok(out.includes('Unavailable'))
  assert.ok(out.includes('model is not installed'))
})

test('Ready when opted in with model installed and gates clear', () => {
  const out = html(<CaptionsPanel {...base} prefs={on} />)
  assert.ok(out.includes('Ready'))
  assert.equal(out.includes('Unavailable'), false)
  assert.equal(out.includes('live-captions-refusal'), false)
})

test('Unavailable when locked or protected (real gate values)', () => {
  const locked = html(<CaptionsPanel {...base} prefs={on} locked />)
  assert.ok(locked.includes('Unavailable'))
  assert.ok(locked.includes('locked'))
  const prot = html(<CaptionsPanel {...base} prefs={on} sourceProtected />)
  assert.ok(prot.includes('Unavailable'))
  assert.ok(prot.includes('Protected sources'))
})

test('muted badge reads Muted with neutral tone, not Unavailable', () => {
  const out = html(<CaptionsPanel {...base} prefs={{ ...on, muted: true }} />)
  assert.ok(out.includes('Muted'))
  assert.ok(out.includes('ui-tone-neutral'))
  assert.equal(out.includes('Unavailable'), false)
  assert.ok(out.includes('Captions are muted'))
})

test('captionSttInstalled requires both Whisper STT rows', () => {
  const row = (id: string, role: 'stt' | 'stt-runtime', state: 'installed' | 'missing'): ModelsStatus['models'][number] => ({
    id, role, state, size: 1, licence: 'MIT', licenceUrl: 'https://example.test'
  })
  const both: ModelsStatus = {
    available: true,
    canManage: true,
    freeBytes: null,
    models: [row(WHISPER_RUNTIME_ID, 'stt-runtime', 'installed'), row(WHISPER_MODEL_ID, 'stt', 'installed')]
  }
  assert.equal(captionSttInstalled(both), true)
  assert.equal(captionSttInstalled({ ...both, models: [row(WHISPER_RUNTIME_ID, 'stt-runtime', 'installed'), row(WHISPER_MODEL_ID, 'stt', 'missing')] }), false)
  assert.equal(captionSttInstalled(null), false)
  assert.equal(captionSttInstalled({ available: false, canManage: false, freeBytes: null, models: [] }), false)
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
