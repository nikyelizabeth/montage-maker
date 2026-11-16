import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyMusicCommand, commandLabel, emptyMusicSection, MAX_GAIN_DB, MIN_GAIN_DB } from '../src/shared/music/model'
import { INSERT_PARAMS } from '../src/shared/audioInserts'
import {
  MATCH_EQ_ID,
  MATCH_LABEL,
  MATCH_WIDTH_ID,
  PcmAnalyser,
  REF_BAND_CENTRES_HZ,
  addLiveReading,
  analysePcm,
  captureProfile,
  compareProfiles,
  emptyCapture,
  matchCommand,
  suggestMoves,
  type ReferenceProfile
} from '../src/renderer/src/components/music/referenceMatch'

/** Stereo sum of sines; `side` = amplitude of an anti-phase (L - R) 700 Hz part. */
function tones(fs: number, seconds: number, parts: Array<[hz: number, amp: number]>, side = 0): Float32Array[] {
  const n = Math.round(fs * seconds)
  const l = new Float32Array(n), r = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let v = 0
    for (const [hz, a] of parts) v += a * Math.sin((2 * Math.PI * hz * i) / fs)
    const s = side * Math.sin((2 * Math.PI * 700 * i) / fs)
    l[i] = v + s
    r[i] = v - s
  }
  return [l, r]
}

const near = (a: number | null, b: number, tol: number, what: string): void => {
  assert.ok(a !== null && Math.abs(a - b) <= tol, `${what}: ${a} not within ${tol} of ${b}`)
}

test('BS.1770: stereo 1 kHz sine at -20 dBFS peak reads -20 LUFS at 44.1, 48 and 96 kHz', () => {
  for (const fs of [44100, 48000, 96000]) {
    const p = analysePcm(tones(fs, 4, [[1000, 0.1]]), fs)
    near(p.lufs, -20, 0.1, `lufs @${fs}`)
    near(p.peakDb, -20, 0.01, `peak @${fs}`)
    near(p.rmsDb, -23.01, 0.02, `rms @${fs}`)
    assert.equal(p.sideToMidDb, null, 'mono-compatible tone has no side')
    const b1k = REF_BAND_CENTRES_HZ.findIndex((c) => Math.abs(c - 1000) < 1)
    near(p.bands[b1k], -23.01, 0.3, `1 kHz band @${fs}`)
    near(p.seconds, 4, 0.001, 'seconds')
  }
})

test('BS.1770 gates: silence reads null, a quiet tail below the relative gate is ignored', () => {
  const fs = 48000
  assert.equal(analysePcm(tones(fs, 2, []), fs).lufs, null)
  const [l, r] = tones(fs, 4, [[1000, 0.1]])
  const ll = new Float32Array(l.length * 2), rr = new Float32Array(r.length * 2)
  ll.set(l); rr.set(r)
  for (let i = l.length; i < ll.length; i++) { ll[i] = 1e-4 * Math.sin(i); rr[i] = ll[i] } // -80 dB tail
  // ungated the mean would be ~-23 LUFS; the blocks straddling the end of the tone still pass the gates (about -0.16 LU)
  near(analysePcm([ll, rr], fs).lufs, -20, 0.25, 'gated lufs')
})

test('sliced feeding gives the same profile as one pass; short clip and mono still measure', () => {
  const fs = 48000, sig = tones(fs, 3, [[100, 0.2], [3000, 0.05]])
  const a = new PcmAnalyser(sig, fs)
  while (!a.done) a.feed(4096 + 17)
  assert.deepEqual(a.result('x'), analysePcm(sig, fs, 'x'))
  const short = analysePcm(tones(fs, 0.1, [[1000, 0.1]]), fs)
  assert.ok(short.bands.some((b) => b !== null))
  near(analysePcm([tones(fs, 2, [[1000, 0.1]])[0]], fs).lufs, -20, 0.1, 'mono as both channels')
})

/** Fixture: same material, the reference has +6 dB low end, -6 dB air and is louder and wider. */
function fixturePair(): { mix: ReferenceProfile; ref: ReferenceProfile } {
  const fs = 48000
  const flat: Array<[number, number]> = [[60, 0.05], [250, 0.05], [1000, 0.05], [2500, 0.05], [6000, 0.05], [12000, 0.05]]
  const mix = analysePcm(tones(fs, 3, flat, 0.005), fs, 'mix.wav')
  const refParts: Array<[number, number]> = [[60, 0.1], [250, 0.05], [1000, 0.05], [2500, 0.05], [6000, 0.05], [12000, 0.025]]
  const ref = analysePcm(tones(fs, 3, refParts.map(([h, a]) => [h, a * 1.6]), 0.03), fs, 'reference.wav')
  return { mix, ref }
}

test('fixture report: compare finds low end up, air down, louder, wider; suggested moves follow', (t) => {
  const { mix, ref } = fixturePair()
  const cmp = compareProfiles(mix, ref)
  const by = Object.fromEntries(cmp.regions.map((r) => [r.id, r.diffDb]))
  // low +6 dB, air -6 dB, the rest move by the change in total (same both ways): relative difference low - air = 12 dB
  assert.ok((by.low ?? 0) > 3, `low ${by.low}`)
  assert.ok((by.air ?? 0) < -6, `air ${by.air}`)
  near((by.low ?? 0) - (by.air ?? 0), 12, 0.6, 'low minus air')
  // (mids also hold the fixture's 700 Hz side tone, so compare two regions without it)
  near((by.uppermid ?? 0), (by.lowmid ?? 99), 0.3, 'untouched regions move together')
  assert.ok((cmp.loudnessDiff ?? 0) > 3, `loudness ${cmp.loudnessDiff}`)
  assert.ok((cmp.widthDiff ?? 0) > 10, `width ${cmp.widthDiff}`)
  const moves = suggestMoves(mix, cmp)
  const ids = moves.map((m) => m.id)
  for (const id of ['eq-low', 'eq-air', 'gain', 'width']) assert.ok(ids.includes(id), `missing ${id} in ${ids.join(',')}`)
  const low = moves.find((m) => m.id === 'eq-low')!, air = moves.find((m) => m.id === 'eq-air')!
  assert.ok(low.amount > 0 && low.amount <= 6 && air.amount < 0 && air.amount >= -6)
  assert.equal(moves.find((m) => m.id === 'width')!.amount, 150, 'width capped at 150 %')
  t.diagnostic(`fixture report: ${JSON.stringify({ regions: cmp.regions.map((r) => `${r.label} ${r.diffDb}`), loudness: cmp.loudnessDiff, width: cmp.widthDiff, crest: cmp.crestDiff, moves: moves.map((m) => m.label) })}`)
})

test('suggestions: strength, minimum difference and no move when the profiles match', () => {
  const { mix, ref } = fixturePair()
  const cmp = compareProfiles(mix, ref)
  const half = suggestMoves(mix, cmp, { strength: 0.35 }).find((m) => m.id === 'eq-low')!
  const full = suggestMoves(mix, cmp, { strength: 0.7 }).find((m) => m.id === 'eq-low')!
  assert.ok(half.amount < full.amount)
  assert.deepEqual(suggestMoves(mix, compareProfiles(mix, mix)), [])
  assert.ok(suggestMoves(mix, cmp, { minDiffDb: 50 }).every((m) => m.kind !== 'eq'))
})

test('loudness: gain limited to the peak ceiling, rest needs a limiter; no headroom = advice only; quieter = full cut', () => {
  const base: ReferenceProfile = { source: 'file', name: 'm', seconds: 10, lufs: -20, peakDb: -6, rmsDb: -22, bands: new Array(31).fill(-40), sideToMidDb: -20 }
  const cmpOf = (refLufs: number) => compareProfiles(base, { ...base, lufs: refLufs })
  const g = suggestMoves(base, cmpOf(-14)).find((m) => m.kind === 'gain')!
  assert.equal(g.amount, 5)
  assert.ok(g.applicable && /limiter/.test(g.detail))
  const none = suggestMoves({ ...base, peakDb: -1.2 }, cmpOf(-14)).find((m) => m.kind === 'gain')!
  assert.equal(none.applicable, false)
  assert.equal(suggestMoves(base, cmpOf(-24)).find((m) => m.kind === 'gain')!.amount, -4)
})

test('dynamics: crest difference is advice, never applied', () => {
  const base: ReferenceProfile = { source: 'file', name: 'm', seconds: 10, lufs: -14, peakDb: -1, rmsDb: -20, bands: new Array(31).fill(-40), sideToMidDb: -20 }
  const ref = { ...base, rmsDb: -10 } // crest 9 dB against the mix's 19 dB
  const d = suggestMoves(base, compareProfiles(base, ref)).find((m) => m.kind === 'dynamics')!
  assert.equal(d.applicable, false)
  assert.match(d.label, /more dynamic/)
  assert.equal(matchCommand({ gainDb: 0 }, [d], MIN_GAIN_DB, MAX_GAIN_DB), null)
})

test('apply: one batch step "Reference match" on master (EQ before limiter, width utility, gain); re-apply re-uses the inserts; undo restores', () => {
  const { mix, ref } = fixturePair()
  const moves = suggestMoves(mix, compareProfiles(mix, ref))
  let s = emptyMusicSection()
  const lim = applyMusicCommand(s, { op: 'setInserts', target: '@master', inserts: [{ id: 'lim1', type: 'limiter', bypass: false, mix: 1, params: INSERT_PARAMS.limiter.map((p) => p.def) }] })
  assert.ok(lim.ok)
  s = lim.section
  const before = structuredClone(s.master)
  const cmd = matchCommand(s.master, moves, MIN_GAIN_DB, MAX_GAIN_DB)!
  assert.equal(commandLabel(cmd), MATCH_LABEL)
  const r = applyMusicCommand(s, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  const ins = r.section.master.inserts ?? []
  assert.deepEqual(ins.map((i) => i.id), [MATCH_EQ_ID, MATCH_WIDTH_ID, 'lim1'], 'match inserts sit before the limiter')
  const eq = ins[0]
  const gainIdx = (n: number) => INSERT_PARAMS.parametricEq.findIndex((p) => p.key === `b${n}gain`)
  assert.equal(eq.params[gainIdx(1)], moves.find((m) => m.id === 'eq-low')!.amount)
  assert.equal(eq.params[gainIdx(6)], moves.find((m) => m.id === 'eq-air')!.amount)
  assert.equal(eq.params[gainIdx(3)], moves.find((m) => m.id === 'eq-mid')?.amount ?? 0)
  const wIdx = INSERT_PARAMS.utility.findIndex((p) => p.key === 'width')
  assert.equal(ins[1].params[wIdx], 150)
  assert.equal(r.section.master.gainDb, moves.find((m) => m.id === 'gain')!.amount)
  // re-apply with only the low move: same two inserts updated in place, nothing duplicated
  const again = applyMusicCommand(r.section, matchCommand(r.section.master, moves.filter((m) => m.id === 'eq-low'), MIN_GAIN_DB, MAX_GAIN_DB)!)
  assert.ok(again.ok)
  const ins2 = again.section.master.inserts ?? []
  assert.deepEqual(ins2.map((i) => i.id), [MATCH_EQ_ID, MATCH_WIDTH_ID, 'lim1'])
  assert.equal(ins2[0].params[gainIdx(6)], 0, 'air band back to flat')
  // the original master is untouched (undo restores the prior section as a whole)
  assert.deepEqual(s.master, before)
})

test('live capture: averages audible scopes readings, skips silence, needs enough readings', () => {
  const bands = new Array(31).fill(null).map((_, b) => (b === 17 ? -23 : b === 10 ? -30 : null))
  let c = emptyCapture(1000)
  c = addLiveReading(c, { integrated: null, scopes: { rmsL: null, rmsR: null, mid: null, side: null, peakL: null, peakR: null, bands: new Array(31).fill(null) } }, 1000)
  assert.equal(c.readings, 0)
  for (let i = 0; i < 12; i++) {
    c = addLiveReading(c, { integrated: -20 + i * 0.01, scopes: { rmsL: -23, rmsR: -23, mid: -23, side: -43, peakL: -20, peakR: i === 5 ? -18 : -20, bands } }, 2000 + i * 100)
  }
  assert.equal(captureProfile(c, 20), null)
  const p = captureProfile(c)!
  assert.equal(p.source, 'live')
  near(p.rmsDb, -23, 0.001, 'rms')
  near(p.bands[17], -23, 0.001, 'band')
  assert.equal(p.bands[0], null)
  near(p.sideToMidDb, -20, 0.001, 'side to mid')
  assert.equal(p.peakDb, -18)
  near(p.lufs, -19.89, 0.001, 'newest integrated')
  near(p.seconds, 1.1, 0.001, 'seconds')
})
