// MIX-v3-pin-search-nav: channel search (name words / track number), overview navigator (one chip per strip on screen, pin
// marked, click selects), channel nav sidebar (off by default, remembered, bookmarks + recent picks, jump brings a filtered
// strip back), held commands registered without shortcuts and not exposed to automation.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'Node', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'Event', 'CustomEvent', 'getComputedStyle', 'MutationObserver', 'localStorage']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
const RO = class { observe(): void {} disconnect(): void {} }
;(dom.window as unknown as Record<string, unknown>).ResizeObserver = RO
Object.defineProperty(g, 'ResizeObserver', { value: RO, configurable: true, writable: true })
;(dom.window.HTMLElement.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {}
const bridgeStub: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (res: (v: unknown) => void) => Promise.resolve(res({ ok: false, available: false })) : bridgeStub),
  apply: () => bridgeStub,
})
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({ ops: {}, library: { op: async () => ({}), onChanged: () => () => {} } } as Record<string | symbol, unknown>,
  { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const { emptyMusicSection } = await import('../src/shared/music/model')
const { createRoot } = await import('react-dom/client')
const { Mixer } = await import('../src/renderer/src/components/music/Mixer')
const { channelMatches, pushHistory, toggleBookmark, pruneIds, parseNavOpen } = await import('../src/renderer/src/components/music/mixerNavModel')
const { setChannelQuery, setChannelNavOpen } = await import('../src/renderer/src/components/music/mixerNav')
const { pickStrip, pickedStrips, clearStripSelection } = await import('../src/renderer/src/store/mixerSelection')
const { getBinding } = await import('../src/renderer/src/store/commands')
const { COMMANDS } = await import('../src/shared/commands')
const doc = dom.window.document
const host = doc.createElement('div')
doc.body.appendChild(host)
const root = createRoot(host)
after(() => { act(() => root.unmount()); dom.window.close() })
const flush = async (): Promise<void> => { for (let i = 0; i < 3; i++) await act(async () => { await new Promise((r) => setTimeout(r, 0)) }) }

const base = { gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
const tracks = [
  { ...base, id: 'k', name: 'Kick', type: 'audio' },
  { ...base, id: 's', name: 'Snare', type: 'audio' },
  { ...base, id: 'v', name: 'Vox lead', type: 'audio' },
  { ...base, id: 'd', name: 'Vox double', type: 'audio' },
  { ...base, id: 'b', name: 'Vox bus', type: 'bus' },
]
const shown = (): string[] => [...doc.querySelectorAll<HTMLElement>('[data-testid="mixer-strip"]')].map((x) => x.dataset.trackId ?? '')
const chips = (): HTMLElement[] => [...doc.querySelectorAll<HTMLElement>('[data-testid="mixer-overview-chip"]')]
const render = async (): Promise<void> => {
  await act(async () => { root.render(h(Mixer, { section: { ...emptyMusicSection(48000), tracks } as never })) })
  await flush()
}

test('model: search words / number, history, bookmarks, prune, stored sidebar flag', () => {
  assert.equal(channelMatches('Vox lead', 3, ''), true)
  assert.equal(channelMatches('Vox lead', 3, 'VOX'), true)
  assert.equal(channelMatches('Vox lead', 3, 'lead vox'), true)
  assert.equal(channelMatches('Vox double', 4, 'lead'), false)
  assert.equal(channelMatches('Kick', 1, '1'), true)
  assert.equal(channelMatches('Kick', 1, '#1'), true)
  assert.equal(channelMatches('Snare', 2, '#1'), false)
  // FIX L2: a plain number also matches names; "#n" stays number only
  assert.equal(channelMatches('808 Kick', 2, '808'), true, '"808" finds a track named 808 Kick')
  assert.equal(channelMatches('Snare', 6, '6'), true, '"6" finds track 6')
  assert.equal(channelMatches('Snare', 5, '6'), false)
  assert.equal(channelMatches('Track 6 pad', 2, '#6'), false, '"#6" is number only')
  assert.equal(channelMatches('Snare', 6, '#6'), true)
  assert.deepEqual(pushHistory(['a', 'b', 'c', 'd'], 'c'), ['c', 'a', 'b', 'd'])
  assert.deepEqual(pushHistory(['a', 'b', 'c', 'd'], 'e'), ['e', 'a', 'b', 'c'])
  assert.deepEqual(toggleBookmark(['a'], 'b'), ['a', 'b'])
  assert.deepEqual(toggleBookmark(['a', 'b'], 'a'), ['b'])
  const same = ['a']
  assert.equal(pruneIds(same, ['a', 'b']), same, 'unchanged list keeps its identity (no re-render)')
  assert.deepEqual(pruneIds(['a', 'x'], ['a']), ['a'])
  assert.equal(parseNavOpen(true), true)
  for (const v of [null, 'yes', 1, {}]) assert.equal(parseNavOpen(v), false)
})

test('search filters strips by name words or number; no match says so', async () => {
  await render()
  assert.deepEqual(shown(), ['k', 's', 'v', 'd', 'b'])
  assert.ok(doc.querySelector('[data-testid="mixer-search"]'), 'search field in the sub-bar')
  await act(async () => { setChannelQuery('vox') })
  assert.deepEqual(shown(), ['v', 'd', 'b'])
  await act(async () => { setChannelQuery('#2') })
  assert.deepEqual(shown(), ['s'])
  await act(async () => { setChannelQuery('zzz') })
  assert.deepEqual(shown(), [])
  assert.match(doc.querySelector('[data-testid="mixer-search-empty"]')?.textContent ?? '', /No channel matches/)
  await act(async () => { setChannelQuery('') })
  assert.equal(doc.querySelector('[data-testid="mixer-search-empty"]'), null)
})

test('type filter and search combine', async () => {
  await act(async () => { setChannelQuery('vox') })
  await act(async () => { (doc.querySelector('[data-testid="mixer-filter-tracks"]') as HTMLElement).click() })
  assert.deepEqual(shown(), ['v', 'd'])
  await act(async () => { (doc.querySelector('[data-testid="mixer-filter-all"]') as HTMLElement).click() })
  await act(async () => { setChannelQuery('') })
})

test('overview: one chip per strip on screen, pinned marked, click selects', async () => {
  assert.equal(chips().length, 5)
  assert.match(chips()[2].getAttribute('aria-label') ?? '', /Go to 3 Vox lead/)
  await act(async () => { setChannelQuery('vox') })
  assert.equal(chips().length, 3, 'overview follows the search')
  await act(async () => { setChannelQuery('') })
  await act(async () => { pickStrip('k', false); pickStrip('v', true) })
  await act(async () => { getBinding('music.mixerPinSelected')?.run() })
  const pinned = chips().filter((c) => c.dataset.pinned).map((c) => c.dataset.trackId)
  assert.deepEqual(pinned, ['k', 'v'])
  assert.equal(doc.querySelector('[data-testid="mixer-strip"][data-track-id="v"]')?.getAttribute('data-pinned'), 'true')
  await act(async () => { getBinding('music.mixerPinSelected')?.run() })
  assert.equal(chips().filter((c) => c.dataset.pinned).length, 0, 'all selected pinned -> unpin')
  await act(async () => { chips()[1].click() })
  assert.deepEqual([...pickedStrips()], ['s'])
  assert.equal(chips()[1].dataset.selected, 'true')
})

test('channel list: off by default; toggle remembered; bookmarks, history, jump clears the search', async () => {
  assert.equal(doc.querySelector('[data-testid="mixer-nav"]'), null, 'off by default (clean beginner Mixing)')
  await act(async () => { (doc.querySelector('[data-testid="mixer-nav-toggle"]') as HTMLElement).click() })
  assert.ok(doc.querySelector('[data-testid="mixer-nav"]'))
  assert.equal(dom.window.localStorage.getItem('mm.mixerChannelNav'), 'true')
  const items = [...doc.querySelectorAll<HTMLElement>('[data-testid="mixer-nav-item"]')]
  assert.deepEqual(items.map((x) => x.dataset.trackId), ['k', 's', 'v', 'd', 'b'])
  assert.equal(items[1].getAttribute('aria-pressed'), 'true', 'selected strip marked in the list')
  // history: the picked strip (Snare) is listed
  assert.deepEqual([...doc.querySelectorAll<HTMLElement>('[data-testid="mixer-nav-recent"]')].map((x) => x.dataset.trackId), ['s'])
  // bookmark Vox double
  const marks = [...doc.querySelectorAll<HTMLElement>('[data-testid="mixer-nav-bookmark"]')]
  await act(async () => { marks[3].click() })
  assert.deepEqual([...doc.querySelectorAll<HTMLElement>('[data-testid="mixer-nav-bookmarked"]')].map((x) => x.dataset.trackId), ['d'])
  // jump to Kick while the search hides it: the search clears, Kick is selected
  await act(async () => { setChannelQuery('vox') })
  assert.equal(shown().includes('k'), false)
  await act(async () => { (doc.querySelector('[data-testid="mixer-nav-item"][data-track-id="k"]') as HTMLElement).click() })
  await flush()
  assert.equal(shown().includes('k'), true)
  assert.equal((doc.querySelector('[data-testid="mixer-search"]') as HTMLInputElement).value, '')
  assert.deepEqual([...pickedStrips()], ['k'])
  assert.deepEqual([...doc.querySelectorAll<HTMLElement>('[data-testid="mixer-nav-recent"]')].map((x) => x.dataset.trackId), ['k', 's'])
  await act(async () => { getBinding('music.mixerChannelNav')?.run() })
  assert.equal(doc.querySelector('[data-testid="mixer-nav"]'), null, 'Ctrl K command toggles it off')
  assert.equal(dom.window.localStorage.getItem('mm.mixerChannelNav'), 'false')
  await act(async () => { setChannelNavOpen(false); clearStripSelection() })
})

test('history records picks while the channel list is closed', async () => {
  assert.equal(doc.querySelector('[data-testid="mixer-nav"]'), null, 'list closed')
  await act(async () => { (chips().find((c) => c.dataset.trackId === 'b') as HTMLElement).click() })
  await flush()
  assert.deepEqual([...pickedStrips()], ['b'])
  await act(async () => { setChannelNavOpen(true) })
  assert.equal([...doc.querySelectorAll<HTMLElement>('[data-testid="mixer-nav-recent"]')][0]?.dataset.trackId, 'b', 'pick made with the list closed is under History')
  await act(async () => { setChannelNavOpen(false); clearStripSelection() })
})

test('docked mixer: no search, overview or channel list', async () => {
  await act(async () => { setChannelNavOpen(true) })
  await act(async () => { root.render(h(Mixer, { section: { ...emptyMusicSection(48000), tracks } as never, docked: true })) })
  await flush()
  for (const id of ['mixer-search', 'mixer-overview', 'mixer-nav']) assert.equal(doc.querySelector(`[data-testid="${id}"]`), null, id)
  await act(async () => { setChannelNavOpen(false) })
})

test('held commands: registered, no shortcut, not exposed to automation', async () => {
  const ids = ['music.mixerFindChannel', 'music.mixerChannelNav', 'music.mixerPinSelected']
  for (const id of ids) {
    const c = COMMANDS.find((x) => x.id === id)
    assert.ok(c, id)
    assert.equal(c.shortcut ?? null, null)
  }
  const { readFileSync } = await import('node:fs')
  const exposed = readFileSync('docs/automation/exposed-commands.json', 'utf8')
  for (const id of ids) assert.equal(exposed.includes(`"${id}"`), false, id)
})
