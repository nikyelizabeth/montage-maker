import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { FADER_HEIGHT_DEFAULT, FADER_HEIGHT_MAX, FADER_HEIGHT_MIN, clampFaderHeight, setFaderHeight, toggleFolded, DEFAULT_MIXER_VIEW, ancestorsOf, pruneView, showAll, stripHiddenReason, toggleCollapsed, toggleHidden, visibleStripIds, wholeStripsWidth } from '../src/shared/mixerView'
import { stripArm } from '../src/shared/music/recording'
import { TRACK_ICONS, trackIconGlyph, parseDbInput, parsePanInput, panLabel } from '../src/shared/musicUi'

// MX-1c cp1: strip name, colour and icon are single commands on the track model (one history entry each).
function run(s: MusicSection, cmd: MusicCommand): MusicSection {
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.section as MusicSection
}
const base = (): MusicSection => run(emptyMusicSection(), { op: 'addTrack', id: 'a', name: 'Kick' })

test('colour and icon are set and cleared by setTrack and keep unknown fields', () => {
  let s = run(base(), { op: 'setTrack', id: 'a', color: '#e5484d', icon: 'drums' })
  assert.equal(s.tracks[0].color, '#e5484d')
  assert.equal(s.tracks[0].icon, 'drums')
  s = run(s, { op: 'setTrack', id: 'a', gainDb: -3 })
  assert.equal(s.tracks[0].color, '#e5484d')
  s = run(s, { op: 'setTrack', id: 'a', color: null, icon: null })
  assert.ok(!('color' in s.tracks[0]) && !('icon' in s.tracks[0]))
})

test('a bad colour or an unknown icon is refused and changes nothing', () => {
  const s = base()
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 'a', color: 'red' }).ok, false)
  assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 'a', icon: 'nope' }).ok, false)
})

test('cp2: strip arm follows the recorder status and a disabled arm shows its reason', () => {
  assert.equal(stripArm(0, null), null, 'recording unavailable: no record controls')
  assert.equal(stripArm(0, { available: false, deviceInputs: 2, tracks: [] }), null)
  const noDevice = stripArm(0, { available: true, deviceInputs: 0, tracks: [] })
  assert.equal(noDevice?.enabled, false)
  assert.match(noDevice?.reason ?? '', /No audio input is open/)
  const noInput = stripArm(1, { available: true, deviceInputs: 2, tracks: [{ armed: false }] })
  assert.equal(noInput?.enabled, false)
  assert.match(noInput?.reason ?? '', /Set up inputs/)
  const ok = stripArm(1, { available: true, deviceInputs: 2, tracks: [{ armed: false }, { armed: true }] })
  assert.deepEqual(ok, { inputLabel: 'Input 2', armed: true, enabled: true, reason: null })
})

test('rename is one command and every offered icon is accepted by the model', () => {
  const s = run(base(), { op: 'renameTrack', id: 'a', name: 'Kick In' })
  assert.equal(s.tracks[0].name, 'Kick In')
  for (const i of TRACK_ICONS) assert.equal(applyMusicCommand(s, { op: 'setTrack', id: 'a', icon: i.id }).ok, true, i.id)
  assert.equal(trackIconGlyph('nope'), '')
})

test('cp4: hide and folder collapse are view state; hidden tracks stay in the section and reappear on show', () => {
  const tracks = [{ id: 'f' }, { id: 'a', parent: 'f' }, { id: 'b', parent: 'a' }, { id: 'c' }]
  let v = DEFAULT_MIXER_VIEW
  assert.deepEqual(visibleStripIds(tracks, v), ['f', 'a', 'b', 'c'])
  v = toggleCollapsed(v, 'f')
  assert.deepEqual(visibleStripIds(tracks, v), ['f', 'c'], 'nested members are hidden too')
  assert.equal(stripHiddenReason(tracks, v, 'b'), 'collapsed')
  v = toggleHidden(toggleCollapsed(v, 'f'), 'c')
  assert.equal(stripHiddenReason(tracks, v, 'c'), 'hidden')
  assert.equal(tracks.length, 4, 'the tracks themselves are untouched')
  assert.deepEqual(visibleStripIds(tracks, showAll(v)), ['f', 'a', 'b', 'c'])
  assert.deepEqual(pruneView(toggleHidden(v, 'gone'), ['a', 'c']).hidden, ['c'])
  assert.deepEqual(ancestorsOf([{ id: 'x', parent: 'y' }, { id: 'y', parent: 'x' }], 'x'), ['y', 'x'], 'a loop cannot hang')
})

test('DAW-UI-polish cp2: fader height is clamped, folding is per strip view state and pruned with the tracks', () => {
  assert.equal(clampFaderHeight(10), FADER_HEIGHT_MIN)
  assert.equal(clampFaderHeight(9999), FADER_HEIGHT_MAX)
  assert.equal(clampFaderHeight(Number.NaN), FADER_HEIGHT_DEFAULT)
  assert.equal(setFaderHeight(DEFAULT_MIXER_VIEW, 200).faderHeight, 200)
  let v = toggleFolded(DEFAULT_MIXER_VIEW, 'a')
  v = toggleFolded(v, 'b')
  assert.deepEqual(v.folded, ['a', 'b'])
  assert.deepEqual(pruneView(v, ['b']).folded, ['b'])
  assert.deepEqual(toggleFolded(v, 'a').folded, ['b'])
  assert.deepEqual(DEFAULT_MIXER_VIEW.folded, [], 'every strip starts expanded')
})

test('FIX music review H2: the docked mixer shows only whole strips', () => {
  assert.equal(wholeStripsWidth(400, 60, 4), 380, '6 strips (6*60 + 5*4) fit in 400 px, the 7th would be sliced')
  assert.equal(wholeStripsWidth(380, 60, 4), 380, 'exact fit')
  assert.equal(wholeStripsWidth(379, 60, 4), 316, 'one px short drops a whole strip')
  assert.equal(wholeStripsWidth(10, 60, 4), 60, 'always at least one strip')
  assert.equal(wholeStripsWidth(-5, 60, 4), 60)
  assert.equal(wholeStripsWidth(400, 0, 4), 0, 'no strip width yet')
})

test('cp3: typed values parse exactly and reject text that is not a number', () => {
  assert.equal(parseDbInput('-6'), -6)
  assert.equal(parseDbInput(' +3.5 dB '), 3.5)
  assert.equal(parseDbInput('-2,5'), -2.5)
  assert.equal(parseDbInput('-inf'), -Infinity)
  assert.equal(parseDbInput('abc'), null)
  assert.equal(parseDbInput(''), null)
  assert.equal(parseDbInput('1e3'), null)
  assert.equal(parsePanInput('C'), 0)
  assert.equal(parsePanInput('L40'), -0.4)
  assert.equal(parsePanInput('r12'), 0.12)
  assert.equal(parsePanInput('-30'), -0.3)
  assert.equal(parsePanInput('250'), 1, 'clamped')
  assert.equal(parsePanInput('left'), null)
  assert.equal(panLabel(parsePanInput('L40') ?? 9), 'L40', 'round-trips the shown label')
})
