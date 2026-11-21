import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = (p: string): string => readFileSync(p, 'utf8')

test('a studio tab leaves the open page for the editor (switchStudio goes through the navigation store)', () => {
  const app = src('src/renderer/src/App.tsx')
  const body = app.slice(app.indexOf('const switchStudio ='), app.indexOf('const studioView ='))
  assert.match(body, /nav\.openStudio\(want\)/)
  // The store's openStudio shows the editor (every page -> studio transition: test/navigationStore.test.ts).
  assert.match(src('src/renderer/src/navigation/navState.ts'), /case 'openStudio': \{\s*const n = withPage\(s, 'montage'\)/)
})

test('page pill and Home tabs both read the one shared page list', () => {
  assert.match(src('src/renderer/src/components/HeaderStudioBars.tsx'), /pageDestinationsFor\(/)
  assert.match(src('src/renderer/src/components/HomeTopBar.tsx'), /const TABS = pageDestinationsFor\(/)
})

test('library calls wait for the settings (the remembered folder) before resolving the folder', () => {
  const main = src('src/main/index.ts')
  assert.match(main, /channel\.startsWith\('library:'\)\) return ensureSettings\(\)\.then/)
  assert.match(src('src/main/settings.ts'), /typeof saved\.libraryDir === 'string' && saved\.libraryDir \? \{ libraryDir: saved\.libraryDir \}/)
})

test('a missing remembered folder is reported, not forgotten', () => {
  assert.match(src('src/main/library/service.ts'), /rootMissing: remembered && !existsSync\(root\)/)
  assert.match(src('src/main/library/service.ts'), /closed-library-placeholder/)
  assert.match(src('src/renderer/src/components/LibraryView.tsx'), /Library folder not found: \{lib\.root\}/)
  assert.match(src('src/renderer/src/components/LibraryView.tsx'), /libraryNonePhase/)
})
