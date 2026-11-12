// FIX-seamless-handoff-review: the picker's chooser and hand-over page are drawn with the app's own stylesheet and the
// lock screen's classes, so the swap to the keypad changes nothing but the keypad.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { inlineLoginCss, LOGIN_FONT_FILE } from '../src/main/loginLook'
import { handingOverHtml, pickerHtml, PRE_UNLOCK_HTML_ATTRS } from '../src/main/pickerPage'
import { DEFAULT_APPEARANCE } from '../src/shared/appearance'

const src = (f: string): string => fs.readFileSync(path.join('src', f), 'utf8')

test('the built stylesheet keeps the login fonts as data: URLs and drops every other url()', () => {
  const css = "@font-face{src:url(./inter-latin-600-normal-LgqL8muc.woff2) format('woff2')}@font-face{src:url(./courier-prime-latin-400-normal-Bb.woff2)}.x{background:url(./bg-123.png)}.y{background:url(data:image/png;base64,AAA=)}.z::after{content:'</style>'}"
  const out = inlineLoginCss(css, (n) => (n.startsWith('inter-') ? Buffer.from('FONT') : null))
  assert.ok(out.includes(`url(data:font/woff2;base64,${Buffer.from('FONT').toString('base64')})`))
  assert.ok(!out.includes('courier-prime') && !out.includes('bg-123.png'))
  assert.ok(out.includes('url(data:image/png;base64,AAA=)'), 'inline data: URLs stay')
  assert.ok(!out.includes('</style>'), 'the text can never close the <style> element')
  assert.ok(LOGIN_FONT_FILE.test('space-grotesk-latin-ext-700-normal-BQnZhY3m.woff2') && !LOGIN_FONT_FILE.test('inter-latin-500-normal-x.woff2'))
})

test('picker and hand-over pages: pre-unlock appearance, app stylesheet, lock-screen classes, fonts allowed only as data:', () => {
  const look = '.login-screen{color:red}'
  const p = pickerHtml([], { offerAuto: false, look })
  const h = handingOverHtml({ displayName: 'Nicole' }, '1.6.8', look)
  for (const html of [p, h]) {
    assert.ok(html.includes(`<html ${PRE_UNLOCK_HTML_ATTRS}>`))
    assert.ok(html.includes(look))
    assert.ok(html.includes("font-src data:") && html.includes("default-src 'none'") && !html.includes('<script'))
    assert.ok(html.includes('Theme: Mirage'))
  }
  assert.ok(PRE_UNLOCK_HTML_ATTRS.includes(`data-accent="${DEFAULT_APPEARANCE.accent}"`))
  assert.match(p, /class="lock-screen login-screen login-stage-tiles"/)
  // The hand-over page is the keypad stage without the keypad: same compact lockup, avatar, name with lock icon, reserve, footer.
  for (const cls of ['lock-screen login-screen login-stage-pad', 'login-brand login-brand-compact', 'brand-lockup brand-lockup-inline', 'lock-box login-card login-bare', 'login-card-head login-who', 'profile-avatar large gradient', 'login-card-title', 'login-lock-icon', 'login-card-kind', 'login-pad-body', 'login-footer']) {
    assert.ok(h.includes(`class="${cls}"`), cls)
  }
  const lock = src('renderer/src/components/LockScreen.tsx')
  for (const cls of ['lock-screen login-screen login-stage-pad', 'login-brand login-brand-compact', 'lock-box login-card login-bare', 'login-card-head login-who', 'login-card-title', 'login-lock-icon', 'login-card-kind', 'login-pad-body']) {
    assert.ok(lock.includes(cls), `LockScreen.tsx still uses ${cls}`)
  }
  assert.ok(lock.includes('<BrandLockup size={32} variant="inline" />'), 'compact lockup size the hand-over page copies')
})

test('the keypad reserve uses the same clamps as the PIN keypad', () => {
  const css = src('renderer/src/styles.css')
  const keySize = /--key-size: (clamp\([^;]+\));/.exec(css)?.[1]
  assert.ok(keySize && css.includes(`calc(4 * ${keySize}`), 'reserve uses the key size clamp')
  const pinGap = /\n\s*gap: (clamp\(6px, 1\.5vh, 14px\)) var\(--space-7\);/.exec(css)?.[1]
  assert.ok(pinGap && css.includes(`3 * ${pinGap}`), 'reserve uses the key row gap clamp')
})
