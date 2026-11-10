/** UX-undo-in-studio-bars (F9): Undo/Redo on studio bars only; removed from page bars. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { rightItems, studioBarLayout } from '../src/shared/headerLayout'

test('F9 rightItems: Undo reserved only for montage (Video Quick workspace bar)', () => {
  assert.ok(rightItems('montage', false).includes('undo'))
  for (const w of ['library', 'browser', 'jobs', 'split', 'convert'] as const) {
    assert.ok(!rightItems(w, false).includes('undo'), w)
  }
})

test('F9 studioBarLayout: Undo width is always counted (Primary)', () => {
  for (const studio of ['video', 'music', 'combined'] as const) {
    const l = studioBarLayout({ width: 1366, studio, assistant: true, nameWidth: 120 })
    assert.equal(l.exportBtn, true, studio)
    // Undo never overflows — mode/assistant may; export stays.
    assert.ok(!l.overflow.includes('undo' as never))
  }
})

test('F9 HeaderUndoRedo runs edit.undo / edit.redo via registry', () => {
  const src = readFileSync('src/renderer/src/components/HeaderStudioBars.tsx', 'utf8')
  assert.match(src, /export function HeaderUndoRedo/)
  assert.match(src, /runCommand\('edit\.undo'\)/)
  assert.match(src, /runCommand\('edit\.redo'\)/)
  assert.match(src, /HeaderMontageStudioBar[\s\S]*HeaderUndoRedo/)
  assert.match(src, /HeaderMusicStudioBar[\s\S]*HeaderUndoRedo/)
  assert.match(src, /showUndo(?: !== false)? && <HeaderUndoRedo/)
})
