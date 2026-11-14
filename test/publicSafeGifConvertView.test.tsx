/**
 * Convert view's conversion picker in a public-safe build: GIF is listed but disabled with the build reason, and saved
 * settings naming GIF fall back to WebM with a notice. Private builds are unchanged. (The whole view reads the library
 * store, which can't server-render, so the picker is rendered with the same fallback the view applies.)
 */
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { ConvertOpPicker } from '../src/renderer/src/components/ConvertView'
import { convertSettingsForBuild, DEFAULT_CONVERT, GIF_NOT_IN_BUILD, type ConvertSettings } from '../src/shared/convert'

const before = process.env['MM_BUILD_PROFILE']
afterEach(() => {
  if (before === undefined) delete process.env['MM_BUILD_PROFILE']
  else process.env['MM_BUILD_PROFILE'] = before
})

const render = (saved: ConvertSettings): string => {
  const fit = convertSettingsForBuild(saved)
  return html(<ConvertOpPicker op={fit.settings.op} notice={fit.notice} onChange={() => {}} />)
}
const gifOption = (out: string): string => out.match(/<option[^>]*value="videoToGif"[^>]*>[^<]*<\/option>/)?.[0] ?? ''
const escaped = (s: string): string => s.replace(/'/g, '&#x27;')

test('private: GIF conversion is an enabled choice and saved GIF settings stay GIF', () => {
  process.env['MM_BUILD_PROFILE'] = 'private'
  const out = render({ ...DEFAULT_CONVERT, op: 'videoToGif' })
  const opt = gifOption(out)
  assert.ok(opt, 'GIF option listed')
  assert.doesNotMatch(opt, /disabled/)
  assert.match(opt, /selected/)
  assert.doesNotMatch(out, /data-testid="convert-op-fallback"/)
})

test('public-safe: no enabled GIF choice; the reason is on the option', () => {
  process.env['MM_BUILD_PROFILE'] = 'public-safe'
  const out = render(DEFAULT_CONVERT)
  const opt = gifOption(out)
  assert.match(opt, /disabled/)
  assert.match(opt, /not in this build/)
  assert.ok(opt.includes(escaped(GIF_NOT_IN_BUILD)), opt)
  // Every other op stays enabled.
  assert.equal(out.match(/<option[^>]*disabled/g)?.length, 1)
})

test('public-safe: saved GIF settings fall back to WebM with a notice, never crash', () => {
  process.env['MM_BUILD_PROFILE'] = 'public-safe'
  const out = render({ ...DEFAULT_CONVERT, op: 'videoToGif' })
  assert.match(out, /<option[^>]*value="videoToWebm"[^>]*selected/)
  assert.doesNotMatch(gifOption(out), /selected/)
  assert.match(out, /data-testid="convert-op-fallback"/)
})
