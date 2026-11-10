import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SPLASH_SIZE } from '../src/main/splashHtml'

const read = (rel: string): string =>
  readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

test('SPLASH_SIZE is 440×270; centre math matches createSplashWindow placement', () => {
  assert.equal(SPLASH_SIZE.width, 440)
  assert.equal(SPLASH_SIZE.height, 270)
  const wa = { x: 100, y: 40, width: 1920, height: 1040 }
  const x = Math.round(wa.x + (wa.width - SPLASH_SIZE.width) / 2)
  const y = Math.round(wa.y + (wa.height - SPLASH_SIZE.height) / 2)
  assert.equal(x, 840)
  assert.equal(y, 425)
  const g = read('../src/main/ipcGuard.ts')
  assert.match(g, /export const SPLASH_FADE_MS = 150/)
  assert.match(g, /workArea\.x \+ \(workArea\.width - size\.width\) \/ 2/)
  assert.match(g, /workArea\.y \+ \(workArea\.height - size\.height\) \/ 2/)
})

test('createSplashWindow uses SPLASH_SIZE and workArea placement; security prefs unchanged', () => {
  const g = read('../src/main/ipcGuard.ts')
  assert.match(g, /SPLASH_SIZE/)
  assert.match(g, /splashCenteredBounds/)
  assert.match(g, /getPrimaryDisplay\(\)\.workArea/)
  assert.match(g, /webPreferences:\s*\{\s*sandbox:\s*true,\s*contextIsolation:\s*true,\s*nodeIntegration:\s*false,\s*javascript:\s*false\s*\}/)
  assert.doesNotMatch(g, /width:\s*420/)
  assert.doesNotMatch(g, /height:\s*240/)
  assert.match(g, /export function closeSplashWindow/)
  assert.match(g, /setOpacity/)
})

test('start path wires splashHtml options and fades splash after editor show', () => {
  const ix = read('../src/main/index.ts')
  assert.match(ix, /splashHtml\(BRAND_NAME,\s*bg,\s*splashOpts\)/)
  assert.match(ix, /app\.getVersion\(\)/)
  assert.match(ix, /Development build/)
  assert.match(ix, /Starting…/)
  assert.match(ix, /getAnimationSettings\(\)/)
  assert.match(ix, /reducedMotion/)
  assert.match(ix, /editor\.show\(\)/)
  assert.match(ix, /closeSplashWindow\(splash\)/)
  assert.doesNotMatch(ix, /splash\.destroy\(\)/)
})
