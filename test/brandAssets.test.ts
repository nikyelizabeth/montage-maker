import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('app icon is the A4 tile, not the old play button', () => {
  const svg = read('build/icon.svg')
  assert.match(svg, /#FF4F9A/)
  assert.match(svg, /M11 37 L22 13 L32 30 L42 13 L53 37/)
  assert.doesNotMatch(svg, /polygon|play/i)
  const micro = read('build/icon-micro.svg')
  assert.match(micro, /M9 47 L21 17 L32 36 L43 17 L55 47/)
})

test('ico has the 16..256 frames', () => {
  const ico = readFileSync(new URL('../build/icon.ico', import.meta.url))
  assert.equal(ico.readUInt16LE(4), 7)
})

test('brand mark picks optical size by pixel size', () => {
  const src = read('src/renderer/src/components/BrandMark.tsx')
  assert.match(src, /size <= 16 \? 'micro' : size <= 48 \? 'simple' : 'full'/)
  assert.match(src, /M5 36 L19 6 L32 27 L45 6 L59 36/)
})

test('Header, Home and Lock screens use the lockup, not plain text', () => {
  for (const f of ['Header', 'HomePage', 'LockScreen']) {
    const src = read(`src/renderer/src/components/${f}.tsx`)
    assert.match(src, /<BrandLockup/, f)
    assert.doesNotMatch(src, /<div className="brand[^"]*">\{BRAND_NAME\}/, f)
  }
  assert.doesNotMatch(read('src/renderer/src/components/Header.tsx'), /name="logo"/)
})
