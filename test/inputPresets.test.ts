import assert from 'node:assert/strict'
import test from 'node:test'
import {
  checkInputPreset,
  checkInputPresetRow,
  bandSetupDoneNote,
  defaultMultiInputGrid,
  friendlyInterfaceLabel,
  INPUT_ROW_COLORS,
  inputColorName,
  inputPairBlockedReason,
  inputPairingLabels,
  makeInputPreset,
  MULTI_INPUT_UI_MAX,
  pairGridRow,
  parseInputPresets,
  planCreateTracksFromInputs,
  presetConfigureChannels,
  presetsForInterface,
  removeInputPreset,
  serializeInputPresets,
  unpairGridRow,
  upsertInputPreset,
  INPUT_PRESETS_LABS_ID
} from '../src/shared/music/inputPresets'
import { applyMusicCommand, emptyMusicSection } from '../src/shared/music/model'
import { LABS_FLAGS } from '../src/shared/flags'

test('labs flag id is registered and defaults off', () => {
  assert.equal(INPUT_PRESETS_LABS_ID, 'labs.inputPresets')
  const flag = LABS_FLAGS.find((f) => f.id === INPUT_PRESETS_LABS_ID)
  assert.ok(flag, 'labs.inputPresets must be listed in LABS_FLAGS')
  assert.equal(flag!.defaultEnabled, false)
})

test('default multi-input grid is mono rows capped at MULTI_INPUT_UI_MAX', () => {
  const g = defaultMultiInputGrid(24)
  assert.equal(g.length, MULTI_INPUT_UI_MAX)
  assert.deepEqual(g[0]!.channels, [0])
  assert.equal(g[0]!.pairing, 'mono')
  assert.equal(g[0]!.armed, true)
  assert.equal(defaultMultiInputGrid(0).length, 0)
  assert.equal(defaultMultiInputGrid(4).length, 4)
})

test('row and preset validation reuse InputAssignment rules', () => {
  assert.equal(checkInputPresetRow({ name: 'Vox', color: '#e5484d', pairing: 'mono', channels: [0], monitor: 'off', armed: true }, 8), null)
  assert.match(checkInputPresetRow({ name: 'Vox', color: null, pairing: 'stereo', channels: [0], monitor: 'off', armed: true }, 8) ?? '', /two input/)
  assert.match(checkInputPresetRow({ name: 'Vox', color: 'red', pairing: 'mono', channels: [0], monitor: 'off', armed: true }, 8) ?? '', /#rrggbb/)

  const preset = makeInputPreset({
    id: 'p1',
    name: 'Scarlett: Vox on 1, Guitar on 2',
    interfaceId: 'asio:scarlett',
    interfaceLabel: 'Scarlett Solo',
    nowMs: 1,
    rows: [
      { name: 'Vox', color: '#e5484d', pairing: 'mono', channels: [0], monitor: 'software', armed: true },
      { name: 'Guitar', color: '#0090ff', pairing: 'mono', channels: [1], monitor: 'off', armed: true }
    ]
  })
  assert.equal(checkInputPreset(preset, 2), null)
  assert.match(checkInputPreset({ ...preset, rows: [...preset.rows, { name: 'Dup', color: null, pairing: 'mono', channels: [0], monitor: 'off', armed: true }] }, 2) ?? '', /more than one/)
})

test('colour names map every palette colour (never raw hex)', () => {
  assert.deepEqual(INPUT_ROW_COLORS.map(inputColorName), ['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink'])
  assert.equal(inputColorName(null), 'Default')
  assert.equal(inputColorName('#E5484D'), 'Red')
  assert.equal(inputColorName('#123456'), 'Custom')
})

test('pairing shows state and action; disabled last row has a reason', () => {
  assert.deepEqual(inputPairingLabels('mono', [2]), { state: 'Mono', action: 'Pair with next' })
  assert.deepEqual(inputPairingLabels('stereo', [0, 1]), { state: 'Stereo 1+2', action: 'Split' })
  const grid = defaultMultiInputGrid(3)
  assert.equal(inputPairBlockedReason(grid, 0), null)
  assert.match(inputPairBlockedReason(grid, 2) ?? '', /no next input/)
  const paired = pairGridRow(grid, 1)!
  assert.match(inputPairBlockedReason(paired, 0) ?? '', /already part of a stereo pair/)
})

test('heading label falls back for raw ids; done note says renamed or created', () => {
  assert.equal(friendlyInterfaceLabel('unknown'), 'this audio input')
  assert.equal(friendlyInterfaceLabel(''), 'this audio input')
  assert.equal(friendlyInterfaceLabel('Scarlett Solo USB'), 'Scarlett Solo USB')
  assert.equal(bandSetupDoneNote(3), 'Set up 3 tracks (renamed or created).')
  assert.equal(bandSetupDoneNote(1), 'Set up 1 track (renamed or created).')
})

test('pair and unpair consecutive mono inputs', () => {
  const grid = defaultMultiInputGrid(4)
  const paired = pairGridRow(grid, 0)
  assert.ok(paired)
  assert.equal(paired!.length, 3)
  assert.equal(paired![0]!.pairing, 'stereo')
  assert.deepEqual(paired![0]!.channels, [0, 1])
  assert.equal(pairGridRow(grid, 3), null)

  const split = unpairGridRow(paired!, 0)
  assert.ok(split)
  assert.equal(split!.length, 4)
  assert.deepEqual(split![0]!.channels, [0])
  assert.deepEqual(split![1]!.channels, [1])
})

test('serialize / parse round-trip and upsert / filter by interface', () => {
  const a = makeInputPreset({
    id: 'a',
    name: 'Band A',
    interfaceId: 'wasapi:scarlett',
    interfaceLabel: 'Scarlett',
    nowMs: 10,
    rows: [{ name: 'Kick', color: null, pairing: 'mono', channels: [0], monitor: 'off', armed: true }]
  })
  const b = makeInputPreset({
    id: 'b',
    name: 'Other box',
    interfaceId: 'wasapi:other',
    interfaceLabel: 'Other',
    nowMs: 20,
    rows: [{ name: 'Mic', color: '#30a46c', pairing: 'mono', channels: [0], monitor: 'auto', armed: false }]
  })
  const list = upsertInputPreset(upsertInputPreset([], a), b)
  const round = parseInputPresets(serializeInputPresets(list))
  assert.equal(round.length, 2)
  assert.deepEqual(round[0]!.rows[0]!.channels, [0])
  assert.equal(presetsForInterface(round, 'wasapi:scarlett').length, 1)
  assert.equal(presetsForInterface(round, 'wasapi:scarlett')[0]!.id, 'a')
  assert.equal(removeInputPreset(round, 'a').length, 1)
  assert.equal(parseInputPresets([{ id: 'x' }, null, 'nope']).length, 0)
})

test('planCreateTracksFromInputs adds named coloured tracks in one batch plan', () => {
  let n = 0
  const newId = (): string => `id-${++n}`
  const rows = [
    { name: 'Vox', color: '#e5484d', pairing: 'mono' as const, channels: [0], monitor: 'software' as const, armed: true },
    { name: 'Guitar', color: '#0090ff', pairing: 'stereo' as const, channels: [1, 2], monitor: 'off' as const, armed: true }
  ]
  const plan = planCreateTracksFromInputs(null, rows, 8, newId)
  assert.equal(plan.problems.length, 0)
  assert.deepEqual(plan.configureChannels, [[0], [1, 2]])
  assert.equal(plan.trackOptions[0]!.monitor, 'software')
  assert.ok(plan.commands.some((c) => c.op === 'addTrack' && c.name === 'Vox'))
  assert.ok(plan.commands.some((c) => c.op === 'setTrack' && c.color === '#e5484d'))

  const batch = { op: 'batch' as const, label: plan.label, commands: plan.commands }
  const result = applyMusicCommand(null, batch)
  assert.equal(result.ok, true)
  if (result.ok) {
    const audio = result.section.tracks.filter((t) => t.type === 'audio')
    assert.equal(audio.length, 2)
    assert.equal(audio[0]!.name, 'Vox')
    assert.equal(audio[0]!.color, '#e5484d')
    assert.equal(audio[1]!.name, 'Guitar')
  }
})

test('planCreateTracksFromInputs renames existing audio tracks without duplicating', () => {
  let section = emptyMusicSection()
  const add = applyMusicCommand(section, { op: 'addTrack', id: 't1', name: 'Audio 1', type: 'audio' })
  assert.equal(add.ok, true)
  if (add.ok) section = add.section
  const plan = planCreateTracksFromInputs(
    section,
    [{ name: 'Kick', color: '#30a46c', pairing: 'mono', channels: [0], monitor: 'off', armed: true }],
    2,
    () => 'new'
  )
  assert.equal(plan.problems.length, 0)
  assert.ok(plan.commands.some((c) => c.op === 'renameTrack' && c.id === 't1' && c.name === 'Kick'))
  assert.ok(!plan.commands.some((c) => c.op === 'addTrack'))
})

test('presetConfigureChannels rejects bad device width', () => {
  const preset = makeInputPreset({
    id: 'p',
    name: 'Wide',
    interfaceId: 'dev',
    interfaceLabel: 'Dev',
    nowMs: 1,
    rows: [{ name: 'A', color: null, pairing: 'stereo', channels: [0, 1], monitor: 'off', armed: true }]
  })
  assert.equal(presetConfigureChannels(preset, 2).error, null)
  assert.ok(presetConfigureChannels(preset, 1).error)
})
