import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = (p: string): string => readFileSync(p, 'utf8')

test('a studio tab leaves the open page for the editor (switchStudio sets the montage view)', () => {
  const app = src('src/renderer/src/App.tsx')
  const body = app.slice(app.indexOf('const switchStudio ='), app.indexOf('const studioView ='))
  assert.match(body, /setView\('montage'\)/)
})

test('page pill and Home tabs both read the one shared page list', () => {
  assert.match(src('src/renderer/src/components/Header.tsx'), /PAGE_DESTINATIONS\.map/)
  assert.match(src('src/renderer/src/components/HomeTopBar.tsx'), /const TABS = PAGE_DESTINATIONS/)
})

test('library calls wait for the settings (the remembered folder) before resolving the folder', () => {
  const main = src('src/main/index.ts')
  assert.match(main, /channel\.startsWith\('library:'\)\) return ensureSettings\(\)\.then/)
  assert.match(src('src/main/settings.ts'), /typeof saved\.libraryDir === 'string' && saved\.libraryDir \? \{ libraryDir: saved\.libraryDir \}/)
})

test('a missing remembered folder is reported, not forgotten', () => {
  assert.match(src('src/main/library/service.ts'), /rootMissing: !existsSync\(root\)/)
  assert.match(src('src/renderer/src/components/LibraryView.tsx'), /Library folder not found: \{lib\.root\}/)
})
