// MIX-v3-folders-groups: folder create / ungroup as one batch (one undo step) through the real model, combined folder meter from
// engine reports (loudest member, never a sum), group badges (bus + VCAs), the Groups overview (nested VCAs, view-only actions,
// no unfinished group-level controls) and the three held commands.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createElement as h, act } from 'react'

const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true })
const g = globalThis as Record<string, unknown>
for (const k of ['window', 'document', 'HTMLElement', 'Node', 'Event', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle', 'localStorage', 'requestAnimationFrame']) {
  Object.defineProperty(g, k, { value: (dom.window as unknown as Record<string, unknown>)[k], configurable: true, writable: true })
}
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true })
g.IS_REACT_ACT_ENVIRONMENT = true
const bridgeStub: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (res: (v: unknown) => void) => Promise.resolve(res({ ok: false })) : bridgeStub),
  apply: () => bridgeStub,
})
;(dom.window as unknown as Record<string, unknown>).api = new Proxy({} as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : bridgeStub) })

const fm = await import('../src/renderer/src/components/music/folderGroupsModel')
const ui = await import('../src/renderer/src/components/music/mixerFolders')
const sel = await import('../src/renderer/src/store/mixerSelection')
const routing = await import('../src/renderer/src/components/music/mixerRouting')
const { applyMusicCommand } = await import('../src/shared/music/model')
const { isAudibleInMix } = await import('../src/shared/music/mixer')
const { COMMANDS } = await import('../src/shared/commands')
const { hiddenReasonFor } = await import('../src/shared/automation/commandMeta')
const { createRoot } = await import('react-dom/client')

type Section = Parameters<typeof fm.createFolderCommand>[0]
function build(): Section {
  const add = (id: string, type: string): never => ({ op: 'addTrack', id, name: id[0]!.toUpperCase() + id.slice(1), type }) as never
  const r = applyMusicCommand(undefined, { op: 'batch', label: 'setup', commands: [add('kick', 'audio'), add('snare', 'audio'), add('vox', 'audio'), add('dbus', 'bus')] })
  assert.ok(r.ok, JSON.stringify(r))
  return (r as { section: Section }).section
}
const apply = (s: Section, cmd: unknown): Section => {
  const reason = (cmd as { reason?: string }).reason
  assert.ok(!reason, reason ?? 'refused')
  const r = applyMusicCommand(s, cmd as never)
  assert.ok(r.ok, JSON.stringify(r))
  return (r as { section: Section }).section
}

test('folder from selected: one batch, folder at the first member, members parented; ungroup restores; refusals', () => {
  const s0 = build()
  const cmd = fm.createFolderCommand(s0, new Set(['snare', 'kick', 'nothere']), 'f1', 'Folder 1')
  assert.equal((cmd as { op: string }).op, 'batch', 'one command = one undo step')
  assert.equal((cmd as { label: string }).label, 'Create folder')
  const s1 = apply(s0, cmd)
  assert.deepEqual(s1.tracks.map((t) => t.id), ['f1', 'kick', 'snare', 'vox', 'dbus'])
  assert.deepEqual(s1.tracks.filter((t) => t.parent === 'f1').map((t) => t.id), ['kick', 'snare'])
  assert.deepEqual(fm.folderMeterIds(s1.tracks, 'f1'), ['kick', 'snare'])
  // folder mute / solo reach the members (the engine reads the same rule)
  const muted = apply(s1, { op: 'setTrack', id: 'f1', mute: true })
  assert.equal(isAudibleInMix(muted, 'kick'), false)
  assert.equal(isAudibleInMix(muted, 'vox'), true)
  const soloed = apply(s1, { op: 'setTrack', id: 'f1', solo: true })
  assert.equal(isAudibleInMix(soloed, 'snare'), true)
  assert.equal(isAudibleInMix(soloed, 'vox'), false)
  // ungroup refused while it would change what plays
  assert.match((fm.ungroupFolderCommand(muted, 'f1') as { reason: string }).reason, /Unmute and unsolo/)
  const un = fm.ungroupFolderCommand(s1, 'f1')
  assert.equal((un as { label: string }).label, 'Ungroup folder')
  const s2 = apply(s1, un)
  assert.deepEqual(s2.tracks.map((t) => t.id), ['kick', 'snare', 'vox', 'dbus'])
  assert.ok(s2.tracks.every((t) => (t.parent ?? null) === null))
  // refusals: nothing eligible; mixed parents; not a folder
  assert.match((fm.createFolderCommand(s0, new Set(), 'f2', 'F') as { reason: string }).reason, /Select one or more/)
  const nested = apply(s0, { op: 'setParent', id: 'kick', parent: 'dbus' })
  assert.match((fm.createFolderCommand(nested, new Set(['kick', 'vox']), 'f2', 'F') as { reason: string }).reason, /different folders or groups/)
  assert.match((fm.ungroupFolderCommand(s0, 'kick') as { reason: string }).reason, /Select a folder/)
})

test('nested: a folder inside a group keeps the parent; ungroup moves members up one level only', () => {
  const s0 = apply(apply(build(), { op: 'setParent', id: 'kick', parent: 'dbus' }), { op: 'setParent', id: 'snare', parent: 'dbus' })
  const s1 = apply(s0, fm.createFolderCommand(s0, new Set(['kick', 'snare']), 'f1', 'Kit'))
  assert.equal(s1.tracks.find((t) => t.id === 'f1')?.parent, 'dbus')
  const s2 = apply(s1, fm.createFolderCommand(s1, new Set(['f1']), 'f2', 'Outer'))
  assert.deepEqual(fm.folderDescendants(s2.tracks, 'f2').sort(), ['f1', 'kick', 'snare'])
  assert.deepEqual(fm.folderMeterIds(s2.tracks, 'f2'), ['kick', 'snare'], 'nested folders are not metered themselves')
  const s3 = apply(s2, fm.ungroupFolderCommand(s2, 'f2'))
  assert.equal(s3.tracks.find((t) => t.id === 'f1')?.parent, 'dbus')
})

test('combinedPeakDb: loudest member L/R peak of the report; others ignored; none = -Infinity', () => {
  const rep = [
    { id: 'kick', peakL: 0.5, peakR: 0.25, rmsL: 0.1, rmsR: 0.1 },
    { id: 'snare', peakL: 0.1, peakR: 0.7, rmsL: 0.1, rmsR: 0.1 },
    { id: 'vox', peakL: 1, peakR: 1, rmsL: 0.5, rmsR: 0.5 },
  ]
  assert.equal(fm.combinedPeakDb(rep, ['kick', 'snare']).toFixed(2), (20 * Math.log10(0.7)).toFixed(2))
  assert.equal(fm.combinedPeakDb(rep, ['missing']), -Infinity)
  assert.equal(fm.combinedPeakDb([{ id: 'kick', peakL: 0, peakR: 0, rmsL: 0, rmsR: 0 }], ['kick']), -Infinity)
})

const TR = (id: string, type: string, o: Record<string, unknown> = {}): never => ({ id, type, name: id[0]!.toUpperCase() + id.slice(1), gainDb: 0, pan: 0, mute: false, solo: false, ...o }) as never
const TRACKS = [
  TR('drums', 'folder'),
  TR('kick', 'audio', { parent: 'drums', output: { to: 'dbus', matrix: [] } }),
  TR('snare', 'audio', { parent: 'drums', output: { to: 'dbus', matrix: [] } }),
  TR('vox', 'audio'),
  TR('dbus', 'bus', { color: '#aa66ff' }),
]
const VCAS = [
  { id: 'v1', name: 'music', gainDb: 0, mute: false, solo: false, members: ['vox'] },
  { id: 'v2', name: 'Vocals', gainDb: 0, mute: false, solo: false, members: ['kick'], parent: 'v1' },
]

test('groupBadges + groupOverview: bus then VCAs (parents included); nested VCA indented; folders listed', () => {
  assert.deepEqual(fm.groupBadges(TRACKS, VCAS, 'kick').map((b) => `${b.kind}:${b.letter}`), ['bus:D', 'vca:V', 'vca:M'])
  assert.deepEqual(fm.groupBadges(TRACKS, VCAS, 'drums'), [])
  assert.equal(fm.groupLetter('  9 lives'), '9')
  const rows = fm.groupOverview(TRACKS, VCAS)
  assert.deepEqual(rows.map((r) => `${r.kind}:${r.id}:${r.depth}:${r.members.join('+')}`), [
    'bus:dbus:0:kick+snare', 'vca:v1:0:kick+vox', 'vca:v2:1:kick', 'folder:drums:0:kick+snare',
  ])
})

test('FolderStrip, GroupBadges, GroupsPanel render; overview actions are view-only; no group-level edit controls', async () => {
  const host = dom.window.document.createElement('div')
  dom.window.document.body.appendChild(host)
  const root = createRoot(host)
  after(() => { act(() => root.unmount()); dom.window.close() })
  const section = { tracks: TRACKS, master: { inserts: [] }, vcas: VCAS } as never
  await act(async () => {
    root.render(h('div', { className: 'mixer' },
      h(ui.FolderStrip, { section, track: TRACKS[0], number: 1, selected: false, collapsed: false }),
      h(ui.GroupBadges, { section, vcas: VCAS as never, trackId: 'kick' }),
      h(ui.GroupsPanel, { section }),
    ))
  })
  const strip = host.querySelector('[data-testid="mixer-folder-strip"]') as HTMLElement
  assert.equal(strip.getAttribute('aria-label'), 'Folder Drums, 2 tracks')
  assert.ok(strip.querySelector('[data-testid="mixer-folder-meter"] [role="meter"]'), 'combined meter')
  assert.equal(strip.querySelector('[data-testid="mixer-folder-peak"]')?.textContent, '-inf dB', 'silent until a report arrives')
  assert.ok(strip.querySelector('[data-testid="mixer-folder-mute"]') && strip.querySelector('[data-testid="mixer-folder-solo"]'))
  assert.equal(strip.querySelector('input[type="range"], [data-testid="mixer-fader"]'), null, 'no folder fader: folder volume is not built')
  assert.ok(strip.querySelector('[data-testid="mixer-folder-ungroup"]'))
  const badges = [...host.querySelectorAll('[data-testid="mixer-group-badge"]')].map((b) => b.textContent)
  assert.deepEqual(badges, ['D', 'V'])
  assert.equal(host.querySelector('[data-testid="mixer-group-more"]')?.textContent, '+1')
  const rows = [...host.querySelectorAll('[data-testid="mixer-groups-row"]')] as HTMLElement[]
  assert.deepEqual(rows.map((r) => r.dataset.kind), ['bus', 'vca', 'vca', 'folder'])
  assert.equal(rows[2]!.dataset.depth, '1')
  // only Select (all) and Highlight (buses / folders) — nothing that edits group-level inserts, sends, pan links or nesting
  const labels = [...host.querySelectorAll('.mixer-groups-panel button')].map((b) => b.textContent).filter((t) => t && !/^\?|^i$/i.test(t))
  assert.ok(labels.every((t) => t === 'Select' || t === 'Highlight' || (t ?? '').length <= 1), labels.join(','))
  assert.equal(rows[1]!.querySelector('[data-testid="mixer-groups-hl"]'), null, 'VCAs have no highlight')
  await act(async () => { (rows[0]!.querySelector('[data-testid="mixer-groups-select"]') as HTMLButtonElement).click() })
  assert.deepEqual([...sel.pickedStrips()].sort(), ['kick', 'snare'])
  await act(async () => { (rows[3]!.querySelector('[data-testid="mixer-groups-hl"]') as HTMLButtonElement).click() })
  assert.equal(routing.routingHighlightNow(), 'drums')
  await act(async () => { routing.setRoutingHighlight(null) })
})

test('held commands: Tools, no shortcut, not exposed to automation; Add row button runs the registry command', () => {
  for (const id of ['music.mixerFolderFromSelection', 'music.mixerUngroupFolder', 'music.mixerGroupOverview']) {
    const def = COMMANDS.find((c) => c.id === id)
    assert.ok(def, id)
    assert.equal(def!.shortcut ?? null, null)
    assert.match(hiddenReasonFor(def!) ?? '', /until reviewed/)
    assert.equal(readFileSync('docs/automation/exposed-commands.json', 'utf8').includes(`"${id}"`), false)
  }
  const mixer = readFileSync('src/renderer/src/components/music/Mixer.tsx', 'utf8')
  assert.match(mixer, /runCommand\('music\.mixerFolderFromSelection'\)/)
})
