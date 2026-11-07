import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'

const MIN_FONT_PX = 11
const MIN_HIT_PX = 24
const files = ['styles.css', 'components/music/pianoRoll.css', 'components/music/insertStrip.css']
const MUSIC = /^(\.mx-|\.mixer|\.arr-|\.mu-|\.music-|\.piano|\.midi-|\.ins-)/

function musicRules(): { sel: string; body: string }[] {
  const out: { sel: string; body: string }[] = []
  for (const f of files) {
    const css = readSource(new URL(`../src/renderer/src/${f}`, import.meta.url))
    for (const m of css.matchAll(/(?:^|\n)([^{}\n@][^{}]*?)\s*\{([^{}]*)\}/g)) {
      const sel = m[1].trim()
      if (MUSIC.test(sel) && !sel.includes('::')) out.push({ sel, body: m[2] })
    }
  }
  return out
}

test('music workspace text is never smaller than the minimum font size', () => {
  const rules = musicRules()
  assert.ok(rules.length > 40)
  for (const r of rules) for (const m of r.body.matchAll(/font-size:\s*([\d.]+)px/g)) {
    assert.ok(Number(m[1]) >= MIN_FONT_PX, `${r.sel} font-size ${m[1]}px < ${MIN_FONT_PX}px`)
  }
})

test('music toggle and header buttons meet the minimum hit target', () => {
  const rules = musicRules()
  const get = (sel: string) => rules.find((r) => r.sel === sel)?.body ?? ''
  for (const sel of ['.mu-toggle', '.arr-head button', '.ins-item .mu-toggle']) {
    const m = get(sel).match(/min-width:\s*(\d+)px/)
    assert.ok(m && Number(m[1]) >= MIN_HIT_PX, `${sel} min-width`)
  }
  assert.match(get('.mu-toggle'), /height:\s*24px/)
})
