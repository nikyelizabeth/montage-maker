import test from 'node:test'
import assert from 'node:assert/strict'
import { buildTempoMapFromMarkers } from '../src/shared/music/beatMap'
import { emptyMusicSection, readMusic } from '../src/shared/music/model'
import { applyReplaceTempoMap } from '../src/renderer/src/store/musicEdits'
import {
  analysisHasEvents,
  beatMapSuggestDisabledReason,
  clearDecodedBeatAnalysis,
  putDecodedBeatAnalysis,
  resolveBeatMapAnalysis
} from '../src/renderer/src/components/music/BeatMapPanel'

const SR = 48000
const SIG = { num: 4, den: 4 } as const

function samplesForBars(bars: number, bpm: number): number {
  const quarters = bars * 4
  return Math.round((quarters * 60 * SR) / bpm)
}

test('applyReplaceTempoMap clears orphan tempo ticks in one step', () => {
  const base = emptyMusicSection(SR)
  const withOrphans = {
    ...base,
    tempoMap: [
      { tick: 0, bpm: 120 },
      { tick: 960, bpm: 90 },
      { tick: 1920, bpm: 100 }
    ]
  }
  const s4 = samplesForBars(4, 110)
  const built = buildTempoMapFromMarkers(
    [
      { id: 'a', sample: 0, bar: 1 },
      { id: 'b', sample: s4, bar: 5 }
    ],
    SR,
    SIG
  )
  assert.equal(built.ok, true)
  if (!built.ok) return
  const r = applyReplaceTempoMap(withOrphans, built.tempo)
  assert.equal(r.ok, true)
  if (!r.ok) return
  assert.equal(r.section.tempoMap.length, built.tempo.length)
  assert.deepEqual(
    r.section.tempoMap.map((e) => ({ tick: e.tick, bpm: e.bpm })),
    built.tempo.map((e) => ({ tick: e.tick, bpm: e.bpm }))
  )
  assert.equal(r.section.tempoMap.some((e) => e.tick === 960), false)
})

test('applyReplaceTempoMap refuses maps without tick 0', () => {
  const s = emptyMusicSection(SR)
  const r = applyReplaceTempoMap(s, [{ tick: 480, bpm: 100 }])
  assert.equal(r.ok, false)
  if (r.ok) return
  assert.match(r.reason, /tick 0/)
})

test('replaced tempo map survives JSON reopen (readMusic)', () => {
  const s4 = samplesForBars(4, 90)
  const built = buildTempoMapFromMarkers(
    [
      { id: 'a', sample: 0, bar: 1 },
      { id: 'b', sample: s4, bar: 5 }
    ],
    SR,
    SIG
  )
  assert.equal(built.ok, true)
  if (!built.ok) return
  const applied = applyReplaceTempoMap(emptyMusicSection(SR), built.tempo)
  assert.equal(applied.ok, true)
  if (!applied.ok) return
  const round = JSON.parse(JSON.stringify(applied.section)) as unknown
  const read = readMusic(round)
  assert.equal(read.status, 'ok')
  if (read.status !== 'ok') return
  assert.equal(read.section.tempoMap.length, built.tempo.length)
  assert.ok(Math.abs(read.section.tempoMap[0]!.bpm - built.tempo[0]!.bpm) < 1e-9)
})

test('Suggest disabled without analysis; enabled with fixture decoded analysis', () => {
  clearDecodedBeatAnalysis()
  assert.equal(analysisHasEvents(null), false)
  assert.equal(beatMapSuggestDisabledReason(null), 'No analysis')
  assert.equal(beatMapSuggestDisabledReason(null, { hasClip: false }), 'Select an audio clip with analysis')
  assert.equal(beatMapSuggestDisabledReason(null, { hasClip: true, hasAnalysisRef: true }), 'No analysis loaded in memory')
  assert.equal(beatMapSuggestDisabledReason({ beats: [] }), 'No analysis beats or onsets')
  assert.equal(beatMapSuggestDisabledReason({ beats: [0, 48000] }), null)

  const mediaId = 'src-beat-1'
  const clipId = 'clip-beat-1'
  const section = {
    ...emptyMusicSection(SR),
    tracks: [
      {
        id: 't1',
        type: 'audio' as const,
        name: 'Audio',
        gainDb: 0,
        pan: 0,
        mute: false,
        solo: false,
        clips: [
          {
            id: clipId,
            media: { kind: 'music' as const, id: mediaId },
            sourceStart: 0,
            length: SR * 4,
            start: 0,
            fadeIn: 0,
            fadeOut: 0,
            gainDb: 0,
            anchor: 'absolute' as const
          }
        ]
      }
    ],
    analysis: [
      {
        id: 'an1',
        media: { kind: 'music' as const, id: mediaId },
        contentHash: 'a'.repeat(64),
        analyser: { id: 'beats', version: 1 },
        sampleRate: SR,
        hopSize: 512,
        protected: false
      }
    ]
  }

  const empty = resolveBeatMapAnalysis(section, [clipId])
  assert.equal(empty.hasClip, true)
  assert.equal(empty.hasAnalysisRef, true)
  assert.equal(empty.analysis, null)
  assert.equal(empty.disabledReason, 'No analysis loaded in memory')

  putDecodedBeatAnalysis(mediaId, { beats: [0, SR, SR * 2] })
  const ready = resolveBeatMapAnalysis(section, [clipId])
  assert.ok(ready.analysis)
  assert.equal(ready.disabledReason, null)
  assert.deepEqual(ready.analysis!.beats, [0, SR, SR * 2])

  const noSel = resolveBeatMapAnalysis(section, [])
  assert.equal(noSel.hasClip, false)
  assert.equal(noSel.disabledReason, 'Select an audio clip with analysis')

  clearDecodedBeatAnalysis()
})
