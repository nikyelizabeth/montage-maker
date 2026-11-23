import test from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_CAPTION_PREFS,
  DEFAULT_CAPTION_STYLE,
  captionStartRefusal,
  normalizeCaptionPrefs,
  normalizeCaptionStyle,
  sanitizeCaptionText
} from '../src/shared/live/captions'
import { CaptionService } from '../src/main/live/captionService'
import type { Transcriber } from '../src/shared/mediaIndex'

const on = { ...DEFAULT_CAPTION_PREFS, optedIn: true }

test('opt-in refuse: default prefs never start; no transcriber call', async () => {
  let calls = 0
  const tr: Transcriber = { id: 't', transcribe: async () => (calls++, null) }
  const s = new CaptionService({ prefs: () => DEFAULT_CAPTION_PREFS, modelInstalled: () => true, sourceProtected: () => false, locked: () => false, transcriber: () => tr })
  assert.deepEqual(await s.start(), { ok: false, reason: 'not-opted-in' })
  await s.feed('x.wav', 0)
  assert.equal(calls, 0)
})

test('model missing is honest unavailable; protected and locked refuse first', () => {
  const g = { prefs: on, modelInstalled: false, sourceProtected: false, locked: false }
  assert.equal(captionStartRefusal(g), 'model-missing')
  assert.equal(captionStartRefusal({ ...g, modelInstalled: true, sourceProtected: true }), 'protected')
  assert.equal(captionStartRefusal({ ...g, prefs: DEFAULT_CAPTION_PREFS, locked: true }), 'locked')
  assert.equal(captionStartRefusal({ ...g, modelInstalled: true, prefs: { ...on, muted: true } }), 'muted')
  assert.equal(captionStartRefusal({ ...g, modelInstalled: true }), null)
})

function svc(over: { protectedNow?: () => boolean; prefs?: () => typeof on } = {}) {
  let now = 0
  const tr: Transcriber = {
    id: 'local',
    transcribe: async () => ({ lang: 'en', segments: [{ start: 0, end: 1, text: 'hello world' }, { start: 1, end: 2, text: 'rtmp://live.example/app/key' }] })
  }
  const shown: string[][] = []
  const s = new CaptionService({
    prefs: over.prefs ?? (() => on),
    modelInstalled: () => true,
    sourceProtected: over.protectedNow ?? (() => false),
    locked: () => false,
    transcriber: () => tr,
    now: () => now,
    onChange: (v) => shown.push(v.map((c) => c.text))
  })
  return { s, shown, setNow: (n: number) => (now = n) }
}

test('offline local path: segments become cues, key-like text is dropped, Stop clears', async () => {
  const { s, shown, setNow } = svc()
  assert.deepEqual(await s.start(), { ok: true })
  await s.feed('c.wav', 0)
  setNow(500)
  assert.deepEqual(s.visible().map((c) => c.text), ['hello world'])
  s.stop()
  assert.deepEqual(s.visible(), [])
  assert.deepEqual(shown.at(-1), [])
  assert.equal(s.active, false)
})

test('protected source appearing mid-session stops and clears', async () => {
  let prot = false
  const { s } = svc({ protectedNow: () => prot })
  await s.start()
  await s.feed('c.wav', 0)
  prot = true
  await s.feed('c2.wav', 2000)
  assert.equal(s.active, false)
  assert.deepEqual(s.visible(), [])
})

test('manual mute/hide always win', async () => {
  let p = on
  const { s, setNow } = svc({ prefs: () => p })
  await s.start()
  p = { ...on, muted: true }
  await s.feed('c.wav', 0)
  setNow(500)
  assert.deepEqual(s.visible(), [])
  p = on
  await s.feed('c.wav', 0)
  assert.equal(s.visible().length, 1)
  p = { ...on, hidden: true }
  assert.deepEqual(s.visible(), [])
})

test('style round-trip and defensive normalization', () => {
  const custom = normalizeCaptionStyle({ ...DEFAULT_CAPTION_STYLE, size: 64, color: '#FFCC00', align: 'left', box: null, uppercase: true })
  assert.deepEqual(normalizeCaptionStyle(JSON.parse(JSON.stringify(custom))), custom)
  assert.deepEqual(normalizeCaptionStyle(JSON.parse(JSON.stringify(DEFAULT_CAPTION_STYLE))), DEFAULT_CAPTION_STYLE)
  assert.deepEqual(normalizeCaptionStyle(null), DEFAULT_CAPTION_STYLE)
  assert.equal(normalizeCaptionStyle({ size: 99999, color: 'red' }).size, 200)
  assert.equal(normalizeCaptionStyle({ color: 'red' }).color, '#ffffff')
})

test('prefs never infer opt-in; text sanitizer is plain and key-safe', () => {
  assert.equal(normalizeCaptionPrefs({ optedIn: 'yes' }).optedIn, false)
  assert.equal(normalizeCaptionPrefs({ modelId: '../x' }).modelId, undefined)
  assert.equal(sanitizeCaptionText('<b>hi</b> there'), 'hi there')
  assert.equal(sanitizeCaptionText('my stream key is abc'), '')
  assert.equal(sanitizeCaptionText('live_12345678_abcdefghijkl'), '')
})
