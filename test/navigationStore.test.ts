import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  HISTORY_MAX,
  VIEWS,
  canGoBack,
  initialNav,
  inEditor,
  launchPage,
  launchStudio,
  musicShown,
  navReduce,
  shownStudio,
  studioSwitch,
  type NavState,
  type View
} from '../src/renderer/src/navigation/navState'
import { WORKSPACE_MODES } from '../src/shared/workspaceMode'
import { currentPage } from '../src/shared/pageDestinations'

const PAGES = VIEWS.filter((v) => v !== 'montage')
const at = (page: View, studioAsk: NavState['studioAsk'] = null): NavState => ({ page, studioAsk, history: [] })
const ON = { musicStudio: true }
const OFF = { musicStudio: false }

test('initial state: the editor with the saved studio, no history', () => {
  assert.deepEqual(initialNav, { page: 'montage', studioAsk: null, history: [] })
  for (const m of WORKSPACE_MODES) assert.equal(shownStudio(initialNav, m), m)
})

test('every page -> every studio: the studio tab leaves the page for that studio editor', () => {
  for (const page of PAGES)
    for (const studio of WORKSPACE_MODES)
      for (const ask of [null, ...WORKSPACE_MODES]) {
        const n = navReduce(at(page, ask), { type: 'openStudio', studio })
        assert.equal(n.page, 'montage', `${page} -> ${studio}`)
        assert.equal(shownStudio(n, 'video'), studio)
        assert.ok(inEditor(n))
        assert.deepEqual(n.history, [page])
        assert.equal(currentPage(n.page), null, 'no page named by the pill in a studio')
      }
})

test('studio -> every studio: switches the studio; no history entry (same page)', () => {
  for (const from of WORKSPACE_MODES)
    for (const studio of WORKSPACE_MODES) {
      const n = navReduce(at('montage', from), { type: 'openStudio', studio })
      assert.equal(n.page, 'montage')
      assert.equal(n.studioAsk, studio)
      assert.deepEqual(n.history, [])
    }
})

test('studio -> every page: the page opens, the studio is kept', () => {
  for (const studio of WORKSPACE_MODES)
    for (const page of PAGES) {
      const n = navReduce(at('montage', studio), { type: 'openPage', page })
      assert.equal(n.page, page)
      assert.equal(n.studioAsk, studio, `${studio} kept on ${page}`)
      assert.deepEqual(n.history, ['montage'])
      assert.equal(currentPage(n.page), page)
    }
})

test('page -> every page (incl. itself and the editor): studio untouched; same page is a no-op', () => {
  for (const from of VIEWS)
    for (const to of VIEWS) {
      const s = at(from, 'combined')
      const n = navReduce(s, { type: 'openPage', page: to })
      assert.equal(n.page, to)
      assert.equal(n.studioAsk, 'combined')
      if (from === to) assert.equal(n, s)
      else assert.deepEqual(n.history, [from])
    }
})

test('enterEditor: Home gives way to the editor; any other page stays', () => {
  for (const v of VIEWS) {
    const n = navReduce(at(v, 'music'), { type: 'enterEditor' })
    assert.equal(n.page, v === 'home' ? 'montage' : v)
    assert.equal(n.studioAsk, 'music')
  }
})

test('launch: Home, the chosen page, or the editor for Music; history cleared; music is remembered', () => {
  const opts: (View | 'music')[] = ['montage', 'music', 'library', 'convert', 'split', 'jobs', 'browser']
  for (const view of opts) {
    const busy: NavState = { page: 'jobs', studioAsk: null, history: ['library', 'montage'] }
    assert.deepEqual(navReduce(busy, { type: 'launch', hub: true, view }), { page: 'home', studioAsk: null, history: [] })
    const n = navReduce(busy, { type: 'launch', hub: false, view })
    assert.equal(n.page, view === 'music' ? 'montage' : view)
    assert.deepEqual(n.history, [])
    assert.equal(launchPage(false, view), n.page)
    assert.equal(launchStudio(false, view), view === 'music' ? 'music' : null)
    assert.equal(launchStudio(true, view), null)
  }
})

test('back: returns through earlier pages, never changes the studio; empty history = no change', () => {
  let s = initialNav
  assert.equal(canGoBack(s), false)
  assert.equal(navReduce(s, { type: 'back' }), s)
  s = navReduce(s, { type: 'openPage', page: 'library' })
  s = navReduce(s, { type: 'openPage', page: 'browser' })
  s = navReduce(s, { type: 'openStudio', studio: 'music' })
  assert.deepEqual(s.history, ['montage', 'library', 'browser'])
  s = navReduce(s, { type: 'back' })
  assert.equal(s.page, 'browser')
  assert.equal(s.studioAsk, 'music')
  s = navReduce(navReduce(s, { type: 'back' }), { type: 'back' })
  assert.equal(s.page, 'montage')
  assert.equal(canGoBack(s), false)
})

test('history is bounded', () => {
  let s = initialNav
  for (let i = 0; i < HISTORY_MAX * 3; i++) s = navReduce(s, { type: 'openPage', page: i % 2 ? 'library' : 'jobs' })
  assert.equal(s.history.length, HISTORY_MAX)
})

test('feature flag: Music and Music Video are remembered only with musicStudio; Video always', () => {
  assert.deepEqual(studioSwitch('video', OFF), { remember: true })
  assert.deepEqual(studioSwitch('music', OFF), { remember: false })
  assert.deepEqual(studioSwitch('combined', OFF), { remember: false })
  for (const m of WORKSPACE_MODES) assert.deepEqual(studioSwitch(m, ON), { remember: true })
  // The session still shows the asked studio (a notice explains it), but the Music area is drawn only with the flag.
  const n = navReduce(initialNav, { type: 'openStudio', studio: 'music' })
  assert.equal(shownStudio(n, 'video'), 'music')
  assert.equal(musicShown('music', OFF), false)
  assert.equal(musicShown('music', ON), true)
  assert.equal(musicShown('combined', ON), false)
})

test('OP-2: the Player is a real page: every page/studio opens it, the studio is kept, the pill says Player', () => {
  assert.ok(VIEWS.includes('player'))
  for (const from of VIEWS)
    for (const ask of [null, ...WORKSPACE_MODES]) {
      const n = navReduce(at(from, ask), { type: 'openPage', page: 'player' })
      assert.equal(n.page, 'player')
      assert.equal(n.studioAsk, ask, `${from}: studio kept`)
      assert.equal(currentPage(n.page), 'player')
      assert.ok(!inEditor(n))
    }
  // Back leaves the Player page for where the user came from.
  const s = navReduce(navReduce(initialNav, { type: 'openPage', page: 'library' }), { type: 'openPage', page: 'player' })
  assert.equal(navReduce(s, { type: 'back' }).page, 'library')
})

test('OP-2: player.open and the Play actions open the Player page (no launcher overlay); the float is only for queue actions', () => {
  const app = readFileSync(new URL('../src/renderer/src/App.tsx', import.meta.url), 'utf8')
  assert.match(app, /'player\.open': \{ run: \(\) => openPage\('player'\) \}/)
  assert.match(app, /if \(playerPageAsk\) openPage\('player'\)/)
  assert.match(app, /view === 'player' && unlocked && \(\s*<PlayerPage/)
  const store = readFileSync(new URL('../src/renderer/src/store/player.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(store, /openLauncher|launcher = true/, 'no floating launcher any more')
  const dock = readFileSync(new URL('../src/renderer/src/components/PlayerDock.tsx', import.meta.url), 'utf8')
  assert.match(dock, /floatShown\(float, view, true\)/)
})

test('App.tsx sets view/studio state only through the navigation store', () => {
  const src = readFileSync(new URL('../src/renderer/src/App.tsx', import.meta.url), 'utf8')
  assert.doesNotMatch(src, /\bsetView\(/, 'no setView in App')
  assert.doesNotMatch(src, /setStudioAsk/, 'no setStudioAsk in App')
  assert.doesNotMatch(src, /useState<View>/, 'no local view state in App')
  assert.match(src, /useNavigation\(/)
})
