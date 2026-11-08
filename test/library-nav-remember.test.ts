import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = (p: string): string => readFileSync(p, 'utf8')

test('a studio tab leaves the open page for the editor (switchStudio sets the montage view)', () => {
  const app = src('src/renderer/src/App.tsx')
  const body = app.slice(app.indexOf('const switchStudio ='), app.indexOf('const studioView ='))
  assert.match(body, /setView\('montage'\)/)
})

test('page picker lists Home and Player besides the views; Home tabs list every page', () => {
  const header = src('src/renderer/src/components/Header.tsx')
  assert.match(header, /label: 'Home'[^\n]*onView\('home'\)/)
  assert.match(header, /label: 'Player'[^\n]*player\.open/)
  const home = src('src/renderer/src/components/HomeTopBar.tsx')
  for (const id of ['library', 'player', 'browser', 'split', 'convert', 'jobs']) assert.match(home, new RegExp(`id: '${id}'`))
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
