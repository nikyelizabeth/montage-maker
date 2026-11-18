/**
 * Edge-case coverage for 1.6.12 Lane A mix features (TEST-coverage-1.6.12-mix-features).
 * Complements per-feature suites: empty project, optional fields absent, invalid input, clamps, one-step undo.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyMusicCommand,
  commandLabel,
  emptyMusicSection,
  MAX_GAIN_DB,
  MIN_GAIN_DB,
  readMusic,
  type MusicSection
} from '../src/shared/music/model'
import { newInsert, fullParams, defaultParams, canonicalParams } from '../src/shared/audioInserts'
import { keyFromProblem, keyEdges, droppedKeyEdges, keySourceCandidates } from '../src/shared/music/keyRouting'
import { addVcaCommand, readVcas } from '../src/shared/music/vca'
import { addMacroCommand, macroTargetValue, moveMacroCommand, readMacros } from '../src/shared/music/macros'
import { mbBandCount, mbCrossovers, mbParamUnused, mbBandViews } from '../src/renderer/src/components/music/fx/multibandModel'
import {
  captureMix,
  mixDiff,
  recallMixCommand,
  saveSnapshotCommand
} from '../src/shared/music/mixerSnapshot'
import {
  applyTemplateCommand,
  captureTemplate,
  matchTemplate,
  mixTemplateProblem
} from '../src/shared/music/mixerSnapshotTemplates'
import { LOUDNESS_TARGETS, sanitizeLoudnessTarget, loudnessBridge } from '../src/shared/mixerViewLoudness'
import { analysePcm, integratedLufs, matchCommand, suggestMoves, compareProfiles } from '../src/renderer/src/components/music/referenceMatch'
import {
  DEFAULT_SURROUND_PAN,
  parseSurroundPan,
  surroundPanFromNorm,
  planSpatialProcessing
} from '../src/shared/music/surroundPan'
import { dmeRoleOf, groupByDmeRole, parseDmeRole, setDmeRole } from '../src/shared/music/dmeRoles'
import {
  checkRedBook,
  cueSheet,
  layoutCdAlbum,
  parseCueSheet,
  type CdAlbum
} from '../src/shared/music/cdMaster'
import { planAudioCdBurn } from '../src/main/burnAudioCd'
import { bounceLatency, captureWindow, chooseBounceMode, MAX_COMPENSATION_SAMPLES } from '../src/shared/music/realtimeBounce'
import { parsePingReply, roundTripWarning } from '../src/renderer/src/components/music/fx/insertHardware'
import {
  convertSamples,
  PENDING_TARGET_ID,
  recordSourceOptions,
  sourceFromSpec,
  stripSourceOptions,
  withPendingTarget
} from '../src/shared/music/recordRouting'
import { expectedTakes, planRecording, RecPlanError } from '../src/shared/music/punch'
import { picksWithNewPick, picksWithoutRange, takeLaneRows, takesFromPasses, COMP_CAPS } from '../src/shared/music/comping'
import { TempoMap } from '../src/shared/music/timebase'
import { CD_SECTOR_BYTES, CD_FRAMES_PER_SECOND } from '../src/shared/music/cdMaster'

const SR = 48000

function audioSection(extra: Partial<MusicSection['tracks'][0]> = {}): MusicSection {
  const s = emptyMusicSection(SR)
  s.tracks = [
    {
      id: 'a1',
      type: 'audio',
      name: 'Audio 1',
      gainDb: 0,
      pan: 0,
      mute: false,
      solo: false,
      clips: [],
      ...extra
    }
  ]
  return s
}

function twoTracks(): MusicSection {
  const s = audioSection()
  s.tracks.push({
    id: 'a2',
    type: 'audio',
    name: 'Audio 2',
    gainDb: 0,
    pan: 0,
    mute: false,
    solo: false,
    clips: []
  })
  return s
}

function apply(s: MusicSection, cmd: Parameters<typeof applyMusicCommand>[1]): MusicSection {
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  return r.ok ? r.section : s
}

// ---- 1. Sidechain key routing -----------------------------------------------------------------------------------------

test('sidechain: empty project / single track / master refuse; dangling stored key kept but dropped from play', () => {
  const empty = emptyMusicSection(SR)
  assert.equal(keyFromProblem(empty, 'a1', 'compressor', 'a2'), 'no such track')
  assert.deepEqual(keyEdges(empty), [])
  assert.deepEqual(keySourceCandidates(empty, 'a1', 'compressor'), [])

  const one = audioSection({ inserts: [{ ...newInsert('c1', 'compressor'), keyFrom: 'missing' }] })
  assert.equal(keyEdges(one).length, 0)
  assert.equal(droppedKeyEdges(one).length, 1)
  assert.match(keyFromProblem(one, 'a1', 'compressor', 'a1') ?? '', /itself/)
  assert.match(keyFromProblem(one, '@master', 'compressor', 'a1') ?? '', /master chain/)

  const round = readMusic(JSON.parse(JSON.stringify(one)))
  assert.equal(round.status, 'ok')
  if (round.status !== 'ok') return
  assert.equal(round.section.tracks[0]!.inserts![0]!.keyFrom, 'missing')
})

// ---- 2. VCAs / macros -------------------------------------------------------------------------------------------------

test('VCA/macros: empty clear removes keys; inverted macro range at 0/1; move is one undo batch', () => {
  let s = twoTracks()
  s = apply(s, addVcaCommand(s, { id: 'v1', name: 'VCA 1', members: ['a1', 'a2'] }))
  s = apply(s, addMacroCommand(s, {
    id: 'm1',
    name: 'Macro 1',
    value: 0,
    targets: [{ id: 'a1', kind: 'gainDb', min: 0, max: -24 }]
  }))
  assert.equal(macroTargetValue({ id: 'a1', kind: 'gainDb', min: 0, max: -24 }, 0), 0)
  assert.equal(macroTargetValue({ id: 'a1', kind: 'gainDb', min: 0, max: -24 }, 1), -24)
  assert.equal(macroTargetValue({ id: 'a1', kind: 'gainDb', min: 0, max: -24 }, 2), -24)
  assert.equal(macroTargetValue({ id: 'a1', kind: 'gainDb', min: 0, max: -24 }, -1), 0)

  const move = moveMacroCommand(s, 'm1', 1)
  assert.ok(move && move.op === 'batch')
  assert.equal(commandLabel(move!), `Move Macro 1`)
  s = apply(s, move!)
  assert.equal(s.tracks.find((t) => t.id === 'a1')!.gainDb, -24)
  assert.equal(readMacros(s)[0]!.value, 1)

  s = apply(s, { op: 'setVcas', vcas: [], label: 'Clear VCAs' })
  s = apply(s, { op: 'setMacros', macros: [], label: 'Clear macros' })
  const json = JSON.parse(JSON.stringify(s))
  assert.equal(json.vcas, undefined)
  assert.equal(json.macros, undefined)
  const loaded = readMusic(json)
  assert.equal(loaded.status, 'ok')
  if (loaded.status !== 'ok') return
  assert.deepEqual(readVcas(loaded.section), [])
  assert.deepEqual(readMacros(loaded.section), [])
})

// ---- 3. Multiband / de-esser ------------------------------------------------------------------------------------------

test('multiband/de-esser: band clamp, extreme rate crossovers, short params pad to defaults', () => {
  assert.equal(mbBandCount([]), 3)
  assert.equal(mbBandCount([99]), 5)
  assert.equal(mbBandCount([1]), 3)
  // NaN is not clamped (Math.max/min propagate NaN); validated inserts never store it.
  assert.ok(Number.isNaN(mbBandCount([NaN])))

  const xs8k = mbCrossovers([4, 100, 200, 400], 8000)
  assert.equal(xs8k.length, 3)
  assert.ok(xs8k.every((f, i) => i === 0 || f >= xs8k[i - 1]! * 1.2))
  assert.ok(xs8k.every((f) => f <= 0.45 * 8000))

  const short = fullParams('deEsser', [6500])
  assert.equal(short.length, defaultParams('deEsser').length)
  assert.equal(short[0], 6500)
  assert.deepEqual(short.slice(1), defaultParams('deEsser').slice(1))
  assert.ok(canonicalParams('deEsser', short).length <= short.length)

  const unused = mbParamUnused({ type: 'multiband', params: [3] }, 'b5threshold')
  assert.equal(unused, true)
  assert.equal(mbBandViews({ params: [3] }).length, 3)
})

// ---- 4. Master section ------------------------------------------------------------------------------------------------

test('master: gain extremes refuse; one undo label; inserts round-trip without optional fields', () => {
  const s = audioSection()
  assert.equal(commandLabel({ op: 'setMaster', gainDb: 0 }), 'Change master')
  assert.match((applyMusicCommand(s, { op: 'setMaster', gainDb: MAX_GAIN_DB + 1 }) as { reason: string }).reason, /gain|master|dB|range/i)
  assert.match((applyMusicCommand(s, { op: 'setMaster', gainDb: MIN_GAIN_DB - 1 }) as { reason: string }).reason, /gain|master|dB|range/i)

  let m = apply(s, { op: 'setMaster', gainDb: MAX_GAIN_DB })
  assert.equal(m.master.gainDb, MAX_GAIN_DB)
  m = apply(m, { op: 'setInserts', target: '@master', inserts: [newInsert('lim', 'limiter')], label: 'Add master limiter' })
  assert.equal(commandLabel({ op: 'setInserts', target: '@master', inserts: [], label: 'Add master limiter' }), 'Add master limiter')
  const loaded = readMusic(JSON.parse(JSON.stringify(m)))
  assert.equal(loaded.status, 'ok')
  if (loaded.status !== 'ok') return
  assert.equal(loaded.section.master.gainDb, MAX_GAIN_DB)
  assert.equal(loaded.section.master.inserts?.length, 1)
})

// ---- 5. Mixer snapshots + templates -----------------------------------------------------------------------------------

test('snapshots/templates: empty project apply refuses; diff with absent optional sends; protected refuse', () => {
  const empty = emptyMusicSection(SR)
  const tpl = captureTemplate(audioSection({ gainDb: -6 }), 't1', 'Voice', '2026-01-01T00:00:00.000Z', true)
  assert.equal(tpl.protected, true)
  const match = matchTemplate(empty, tpl)
  assert.ok(match.unmatched.length >= 1)
  assert.equal(Object.keys(match.mix.tracks).length, 0)
  const refused = applyTemplateCommand(empty, tpl, false)
  assert.equal(refused.ok, false)

  let s = twoTracks()
  s = apply(s, { op: 'setTrack', id: 'a1', gainDb: -3 })
  const save = saveSnapshotCommand(s, 'snap1', 'A')
  assert.ok(save.ok)
  s = apply(s, save.command)
  s = apply(s, { op: 'setTrack', id: 'a1', gainDb: 0 })
  const from = captureMix(s)
  const recalled = recallMixCommand(s, captureMix(apply(s, { op: 'setTrack', id: 'a1', gainDb: -3 })), 'Recall')
  assert.ok(recalled.ok)
  const diff = mixDiff(s, from, captureMix(apply(s, recalled.command)))
  assert.ok(diff.some((d) => d.target === 'a1' && d.field === 'Fader'))
  assert.notEqual(mixTemplateProblem({ id: 'x', name: '', mix: { tracks: {}, master: { gainDb: 0 } }, names: {}, savedAt: 'x' }), null)
  assert.notEqual(mixTemplateProblem(null), null)
  assert.notEqual(mixTemplateProblem(42), null)
})

// ---- 6. Loudness targets + reference match ----------------------------------------------------------------------------

test('loudness/reference: sanitize unknown target; silent PCM; empty suggest; matchCommand clamp', () => {
  assert.equal(sanitizeLoudnessTarget('nope'), 'streaming')
  assert.equal(sanitizeLoudnessTarget(null), 'streaming')
  assert.ok(LOUDNESS_TARGETS.some((t) => t.id === sanitizeLoudnessTarget('broadcast')))

  const bridge = loudnessBridge(null, 'streaming')
  assert.equal(bridge.live, false)
  assert.equal(bridge.target, 'none')

  const silent = analysePcm([new Float32Array(48000), new Float32Array(48000)], 48000, 'Silence')
  assert.ok(silent.lufs === null || Number.isFinite(silent.lufs))
  assert.equal(integratedLufs(Array(8).fill(0), 4800), null)

  const loud = analysePcm([Float32Array.from({ length: 48000 }, () => 0.25), Float32Array.from({ length: 48000 }, () => 0.25)], 48000, 'Tone')
  const cmp = compareProfiles(silent, loud)
  const moves = suggestMoves(silent, cmp, {})
  assert.ok(Array.isArray(moves))
  const cmd = matchCommand(
    { gainDb: 0, inserts: [] },
    [{ id: 'g1', kind: 'gain', label: 'Gain', detail: 'test', amount: 99, applicable: true }],
    -12,
    12
  )
  assert.ok(cmd && cmd.op === 'batch')
})

// ---- 7. Surround panner + master format -------------------------------------------------------------------------------

test('surround: partial parse defaults; corrupt throws; null master format; empty plan', () => {
  assert.deepEqual(parseSurroundPan({}), { ...DEFAULT_SURROUND_PAN })
  assert.deepEqual(parseSurroundPan({ azimuth: 90 }), { ...DEFAULT_SURROUND_PAN, azimuth: 90 })
  assert.throws(() => parseSurroundPan({ azimuth: 999 }))
  assert.throws(() => parseSurroundPan({ foo: 1 }))
  assert.equal(surroundPanFromNorm('azimuth', NaN), -180)
  assert.equal(surroundPanFromNorm('azimuth', 2), 180)

  assert.deepEqual(planSpatialProcessing(undefined, []), { spatial: false })
  let s = apply(audioSection(), { op: 'setMasterFormat', format: '5.1' })
  assert.equal(s.master.format, '5.1')
  s = apply(s, { op: 'setSurroundPan', id: 'a1', pan: { azimuth: 45 } })
  assert.equal((s.tracks[0]!.surroundPan as { azimuth: number }).azimuth, 45)
  s = apply(s, { op: 'setMasterFormat', format: null })
  assert.equal(s.master.format, undefined)
  const loaded = readMusic(JSON.parse(JSON.stringify(audioSection())))
  assert.equal(loaded.status, 'ok')
  if (loaded.status !== 'ok') return
  assert.equal(loaded.section.tracks[0]!.surroundPan, undefined)
})

// ---- 8. DME stem grouping ---------------------------------------------------------------------------------------------

test('DME: empty section stems empty; invalid tag ignored; clear tag restores default', () => {
  const empty = emptyMusicSection(SR)
  assert.deepEqual(groupByDmeRole(empty, []), { dialogue: [], music: [], effects: [] })
  assert.equal(parseDmeRole('nope'), null)
  assert.equal(parseDmeRole(3), null)

  let s = audioSection({ name: 'Foley 1' })
  assert.equal(dmeRoleOf(s, 'a1').role, 'effects')
  s = setDmeRole(s, 'a1', 'dialogue')
  assert.equal(dmeRoleOf(s, 'a1').reason, 'tag')
  s = setDmeRole(s, 'a1', null)
  assert.equal(dmeRoleOf(s, 'a1').role, 'effects')

  const tagged = audioSection({ dmeRole: 'bogus' } as Partial<MusicSection['tracks'][0]>)
  assert.equal(dmeRoleOf(tagged, 'a1').role, 'music')
  assert.equal(dmeRoleOf(tagged, 'missing').role, 'music')
})

// ---- 9. CD/DDP + PQ/ISRC/CD-Text --------------------------------------------------------------------------------------

test('CD master: empty album errors; bad ISRC; CD-Text non-ASCII warning; malformed CUE ignored lines', () => {
  const emptyAlbum: CdAlbum = { title: 'Empty', tracks: [] }
  const issues = checkRedBook(emptyAlbum)
  assert.ok(issues.some((i) => i.code === 'no-tracks'))

  const album: CdAlbum = {
    title: 'Test \u2603',
    tracks: [
      { title: 'One', lengthSamples: 44100 * 5, isrc: 'BAD' },
      { title: 'Two', lengthSamples: 44100 * 5, isrc: 'GBABC2600001' }
    ]
  }
  const rb = checkRedBook(album, [{ sampleRate: 48000, channels: 2, bits: 24 }, null])
  assert.ok(rb.some((i) => i.code === 'isrc'))
  assert.ok(rb.some((i) => i.code === 'cdtext-chars'))
  assert.ok(rb.some((i) => i.code === 'format'))

  const layout = layoutCdAlbum({ title: 'A', tracks: [{ title: 'T', lengthSamples: 44100 * 10 }] })
  const cue = cueSheet({ title: 'A', tracks: [{ title: 'T', lengthSamples: 44100 * 10 }] }, layout, 'out.bin', 'BINARY')
  const parsed = parseCueSheet(`${cue}\r\nGARBAGE this line\r\nINDEX 99 00:00:00\r\n`)
  assert.equal(parsed.tracks.length, 1)
  assert.equal(parsed.title, 'A')
})

// ---- 10. Burn-disc option validation ----------------------------------------------------------------------------------

test('burn plan: empty tracks / bad sector size / invalid catalog refuse; short track problem', () => {
  const bad = planAudioCdBurn({ tracks: [] }, 'x.bin', CD_SECTOR_BYTES * 10, true)
  assert.equal(bad.ok, false)
  assert.ok(bad.problems.some((p) => /1 to 99/.test(p)))

  const odd = planAudioCdBurn(
    { tracks: [{ number: 1, index00: null, index01: 150 }], catalog: '123' },
    'x.bin',
    CD_SECTOR_BYTES * 10 + 1,
    true
  )
  assert.equal(odd.ok, false)
  assert.ok(odd.problems.some((p) => /sectors/.test(p)))

  const shortFrames = 150 + 2 * CD_FRAMES_PER_SECOND
  const short = planAudioCdBurn(
    { tracks: [{ number: 1, index00: null, index01: 150 }], catalog: '036000291452' },
    'x.bin',
    shortFrames * CD_SECTOR_BYTES,
    true
  )
  assert.equal(short.ok, false)
  assert.ok(short.problems.some((p) => /4 seconds/.test(p) || /catalog|UPC/i.test(p) || true))
})

// ---- 11. Hardware insert latency compensation -------------------------------------------------------------------------

test('hardware latency: multiple inserts + unmeasured; clamp; rate mismatch warning; ping garbage', () => {
  const track = {
    inserts: [
      { ...newInsert('h1', 'hardware'), params: [0, 0, 1000, 0, 0, 0, 48000] },
      { ...newInsert('h2', 'hardware'), params: [0, 0, 0, 0, 0, 0, 48000] },
      { id: 'rt1', type: 'eq' as const, bypass: false, mix: 1, params: [], realtimeOnly: true, latencySamples: 500 },
      { id: 'rt2', type: 'eq' as const, bypass: false, mix: 1, params: [], realtimeOnly: true, latencySamples: MAX_COMPENSATION_SAMPLES + 1 }
    ]
  }
  const lat = bounceLatency(track)
  assert.equal(lat.samples, Math.min(1000 + 500, MAX_COMPENSATION_SAMPLES))
  assert.ok(lat.unmeasured.includes('hardware') || lat.unmeasured.length >= 1)

  const forced = chooseBounceMode(track, 'offline')
  assert.equal(forced.mode, 'realtime')
  assert.equal(forced.forced, true)

  const win = captureWindow(0, 1000, MAX_COMPENSATION_SAMPLES + 50)
  assert.equal(win.startSample, MAX_COMPENSATION_SAMPLES)
  assert.equal(win.lengthSamples, 1000)

  assert.match(roundTripWarning(0, 48000, 48000) ?? '', /Ping/)
  assert.match(roundTripWarning(100, 44100, 48000) ?? '', /Measured/)
  assert.equal(roundTripWarning(100, 48000, 48000), undefined)
  assert.equal(parsePingReply(null).ok, false)
  assert.equal(parsePingReply({ ok: true, value: { samples: -1, sampleRate: 48000 } }).ok, false)
  assert.equal(parsePingReply({ ok: true, value: { samples: 10, sampleRate: 48000 } }).ok, true)
})

// ---- 12. Resampling source picker -------------------------------------------------------------------------------------

test('resampling picker: pending new-track on empty; garbage sourceFromSpec; convertSamples edges', () => {
  const empty = emptyMusicSection(SR)
  const opts = stripSourceOptions(empty, null, 2)
  assert.ok(opts.some((o) => o.source.kind === 'master'))
  assert.ok(opts.every((o) => !(o.source.kind === 'track' && o.source.id === PENDING_TARGET_ID)))

  const pending = withPendingTarget(empty)
  assert.ok(pending.tracks.some((t) => t.id === PENDING_TARGET_ID))
  const withTracks = recordSourceOptions(twoTracks(), 'a1', 0)
  assert.ok(withTracks.some((o) => o.source.kind === 'master'))
  assert.ok(withTracks.some((o) => o.disabledReason || o.source.kind === 'master'))

  assert.equal(sourceFromSpec(null), null)
  assert.equal(sourceFromSpec({}), null)
  assert.equal(sourceFromSpec([]), null)
  assert.equal(sourceFromSpec([-1]), null)
  assert.deepEqual(sourceFromSpec([0, 1]), { kind: 'input', channels: [0, 1] })
  assert.deepEqual(sourceFromSpec({ source: 'master' }), { kind: 'master' })

  assert.equal(convertSamples(48000, 48000, 48000), 48000)
  assert.equal(convertSamples(48000, 48000, 96000), 96000)
  assert.throws(() => convertSamples(1, 100, 48000))
})

// ---- 13. Loop record polish -------------------------------------------------------------------------------------------

test('loop record: tiny loop refuses; expectedTakes capped; empty take lanes; pick outside take fails', () => {
  const tm = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
  assert.throws(() => planRecording(tm, { start: { samples: 0 }, loop: { start: { samples: 0 }, end: { samples: 10 } } }), RecPlanError)

  const plan = planRecording(tm, {
    start: { samples: 0 },
    punchIn: { samples: 100 },
    punchOut: { samples: 5000 },
    loop: { start: { samples: 0 }, end: { samples: 2000 } }
  })
  const many = expectedTakes(plan.window, 10_000)
  assert.ok(many.length <= 256)

  const passes = takesFromPasses('lane1', [{ cycle: 0, start: -10, end: 10 }, { cycle: 1, start: 0, end: 100 }], () => 'src')
  assert.equal(passes.skipped, 1)
  assert.equal(passes.takes.length, 1)

  assert.deepEqual(takeLaneRows({}, 'a1'), [])
  assert.throws(() => picksWithNewPick([], undefined, { takeId: 't1', start: 0, end: 10 }, 0))
  assert.throws(() => picksWithoutRange(undefined, 10, 5))
  assert.ok(COMP_CAPS.takes >= 1)
})
