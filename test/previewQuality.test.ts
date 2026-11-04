import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { autoFrame, autoStart, choiceScale, loadChoice, saveChoice, WINDOW_FRAMES, type AutoState } from '../src/renderer/src/preview/quality'

const feed = (s: AutoState, dt: number, n: number): AutoState => {
  for (let i = 0; i < n; i++) s = autoFrame(s, dt)
  return s
}

test('fixed choices map to scales and Auto starts at Full', () => {
  assert.equal(choiceScale('full'), 1)
  assert.equal(choiceScale('half'), 0.5)
  assert.equal(choiceScale('quarter'), 0.25)
  assert.equal(choiceScale('auto'), 1)
})

test('auto stays put while frames arrive on time', () => {
  assert.equal(feed(autoStart(), 16.7, WINDOW_FRAMES * 5).scale, 1)
})

test('auto drops one step per window of late frames and stops at Quarter', () => {
  let s = feed(autoStart(), 50, WINDOW_FRAMES)
  assert.equal(s.scale, 0.5)
  s = feed(s, 50, WINDOW_FRAMES)
  assert.equal(s.scale, 0.25)
  s = feed(s, 50, WINDOW_FRAMES * 2)
  assert.equal(s.scale, 0.25)
})

test('a few late frames do not drop the quality', () => {
  let s = autoStart()
  s = feed(s, 50, 3)
  s = feed(s, 16.7, WINDOW_FRAMES - 3)
  assert.equal(s.scale, 1)
})

test('quality never reaches the export or the project: main and shared code do not know it', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]))
  for (const f of [...walk('src/main'), ...walk('src/shared')].filter((p) => /\.tsx?$/.test(p))) {
    const text = readFileSync(f, 'utf8')
    assert.ok(!/preview\/quality|mm-preview-quality|QualityChoice/.test(text), `${f} must not use the preview quality`)
  }
})

test('the choice is remembered, and unknown values fall back', () => {
  const mem = new Map<string, string>()
  const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) }
  assert.equal(loadChoice('k', 'half', store), 'half')
  saveChoice('k', 'auto', store)
  assert.equal(loadChoice('k', 'half', store), 'auto')
  mem.set('k', 'bogus')
  assert.equal(loadChoice('k', 'half', store), 'half')
})
