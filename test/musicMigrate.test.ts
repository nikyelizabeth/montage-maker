/**
 * R14-ux-migrate-music: primary Music chrome must use shared ui/ controls (no raw
 * button/select/input/textarea in these source files). Matches qa:ui scanControls.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const CONTROL = /<(?:button|select|input|textarea)\b/g

const PRIMARY = [
  'src/renderer/src/components/music/TransportBar.tsx',
  'src/renderer/src/components/music/MusicInspector.tsx',
  'src/renderer/src/components/music/LowerPanel.tsx',
  'src/renderer/src/components/music/Strip.tsx',
  'src/renderer/src/components/music/Arrangement.tsx',
  'src/renderer/src/components/music/ArrangementUiParts.tsx',
  'src/renderer/src/components/music/NewMusicDialog.tsx',
] as const

function rawControlCount(path: string): number {
  let n = 0
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    if (line.includes('qa-ui-allow')) continue
    n += (line.match(CONTROL) ?? []).length
  }
  return n
}

test('primary Music surfaces have no raw native controls (catalogue migrate)', () => {
  const debt = PRIMARY.map((p) => ({ path: p, n: rawControlCount(p) })).filter((r) => r.n > 0)
  assert.deepEqual(debt, [], debt.map((d) => `${d.path}: ${d.n}`).join('; '))
})

test('primary Music surfaces import from shared ui/', () => {
  for (const p of PRIMARY) {
    const src = readFileSync(p, 'utf8')
    assert.match(src, /from ['"]\.\.\/\.\.\/ui(?:\/[^'"]*)?['"]/, `${p} must import shared ui/`)
  }
})
