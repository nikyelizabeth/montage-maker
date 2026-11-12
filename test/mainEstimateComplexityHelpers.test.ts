import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  estimateNotes,
  mergeDriveRole,
  peakAndExtra,
  projectInputPaths,
  snapshotBatchLabel,
  sumBatchRanges,
  type DriveInfoLike
} from '../src/main/estimateComplexityHelpers'
import { emptyClasses, type BatchEstimate, type BatchWorkload, type Range, type Volume } from '../src/shared/estimate'
const range = (n: number): Range => ({ low: n, mid: n, high: n })

function stubWorkload(patch: Partial<BatchWorkload> = {}): BatchWorkload {
  const fresh = emptyClasses()
  return {
    label: 'Video',
    W: 1920,
    H: 1080,
    fps: 30,
    outFrames: 900,
    montageFrames: 900,
    format: 'mp4-h264',
    container: 'mp4',
    video: 'h264',
    audioCodec: 'aac',
    quality: 'standard',
    segEncoder: 'x264',
    finalEncoder: 'nvenc',
    scenes: 1,
    multiScene: false,
    panels: 1,
    streams: 1,
    segments: { total: 1, cached: 0, shared: 0, fresh, blurred: 0, filtered: 0, codecs: {}, allMpf: { video: 0, gif: 0, image: 0, imagePipe: 0, black: 0, join: 0 } },
    lanes: { files: 0, entries: 0, mpfByKind: { video: 0, gif: 0, image: 0, imagePipe: 0, black: 0, join: 0 }, maxSegments: 0, maxMpf: 0 },
    compose: { composites: 1, cached: 0, layoutMpf: 0, inMpf: 0, encodeMpf: 0, panelFrames: 0, passes: 1 },
    final: 'single',
    joinedMpf: 0,
    overlays: { layers: 0, moving: 0, textImages: 0, mpf: 0 },
    audio: { mode: 'tracks', inputs: 0, events: 0, partials: 0, sums: 0, trackSeconds: 0 },
    ...patch
  }
}

test('projectInputPaths collects media, audio and overlay sources without duplicates from empty overlays', () => {
  const p = {
    media: [
      { id: 'm0', path: 'C:\\v\\a.mp4', kind: 'video' as const },
      { id: 'm1', path: 'C:\\v\\b.mp4', kind: 'video' as const }
    ],
    audio: [{ id: 'a0', path: 'C:\\a\\x.wav' }],
    arrangement: { scenes: [] },
    render: { resolution: '1920x1080', fps: 30, format: 'mp4-h264' }
  }
  assert.deepEqual(projectInputPaths(p as never), ['C:\\v\\a.mp4', 'C:\\v\\b.mp4', 'C:\\a\\x.wav'])
})

test('snapshotBatchLabel covers panel, parts, multi-video and single', () => {
  assert.equal(snapshotBatchLabel({ panel: { panel: 0 } as never }, 0, 1), 'Panel 1')
  assert.equal(snapshotBatchLabel({ parts: [{}, {}] as never }, 0, 1), '2 parts')
  assert.equal(snapshotBatchLabel({}, 0, 2), 'Video 1')
  assert.equal(snapshotBatchLabel({}, 1, 2), 'Video 2')
  assert.equal(snapshotBatchLabel({}, 0, 1), 'Video')
})

test('mergeDriveRole collapses same volume id and keeps distinct drives', () => {
  const volumes: Volume[] = []
  const roleVolume = {} as Record<'output' | 'work' | 'cache', string>
  const d1: DriveInfoLike = { id: 'dev:1', name: 'C:', free: 10 }
  const d2: DriveInfoLike = { id: 'dev:2', name: 'D:', free: 20 }
  mergeDriveRole(volumes, roleVolume, 'output', d1)
  mergeDriveRole(volumes, roleVolume, 'work', d1)
  mergeDriveRole(volumes, roleVolume, 'cache', d2)
  assert.equal(volumes.length, 2)
  assert.deepEqual(volumes[0].roles, ['output', 'work'])
  assert.deepEqual(volumes[1].roles, ['cache'])
  assert.equal(roleVolume.output, 'dev:1')
  assert.equal(roleVolume.cache, 'dev:2')
})

test('sumBatchRanges and peakAndExtra match prior inline arithmetic', () => {
  const batches = [
    { time: range(10), size: range(100) },
    { time: range(5), size: range(50) }
  ] as BatchEstimate[]
  assert.deepEqual(sumBatchRanges(batches, (b) => b.time), range(15))
  assert.deepEqual(sumBatchRanges(batches, (b) => b.size), range(150))
  const { peak, extra } = peakAndExtra([{ need: range(200) }, { need: range(25) }], range(150))
  assert.deepEqual(peak, range(225))
  assert.deepEqual(extra, range(75))
  assert.deepEqual(peakAndExtra([{ need: range(10) }], range(50)).extra, range(0))
})

test('estimateNotes: missing singular/plural, provisional, encoder error, encryption', () => {
  assert.deepEqual(
    estimateNotes({ missing: 1, provisional: false, encrypted: false, w0: undefined, compose: undefined, parts: undefined, sharedSegments: false, aheadRenders: 0 }),
    ["1 file couldn't be found; the export will list them first."]
  )
  const notes = estimateNotes({
    missing: 2,
    provisional: true,
    encoderError: 'encoder failed',
    encrypted: true,
    w0: undefined,
    compose: undefined,
    parts: undefined,
    sharedSegments: false,
    aheadRenders: 0
  })
  assert.equal(notes[0], "2 files couldn't be found; the export will list them first.")
  assert.match(notes[1], /format tests are still running/)
  assert.equal(notes[2], 'encoder failed')
  assert.match(notes[3], /Encryption is on/)
})

test('estimateNotes: GPU filter-bound compose, parts length, shared with/without ahead', () => {
  const w0 = stubWorkload({ panels: 2, outFrames: 900, fps: 30 })
  const compose = { stage: 'compose' as const, mid: 6, split: { bound: 'filter' as const } }
  const gpu = estimateNotes({
    missing: 0,
    provisional: false,
    encrypted: false,
    w0,
    compose: compose as BatchEstimate['stages'][number],
    parts: undefined,
    sharedSegments: false,
    aheadRenders: 0
  })
  assert.match(gpu[0], /2 panels/)

  const parts = estimateNotes({
    missing: 0,
    provisional: false,
    encrypted: false,
    w0: stubWorkload({ outFrames: 900, fps: 30 }),
    compose: undefined,
    parts: [{}, {}, {}] as never,
    sharedSegments: false,
    aheadRenders: 0
  })
  assert.match(parts[0], /3 parts of about 10\.0 s each/)

  const sharedAlone = estimateNotes({
    missing: 0, provisional: false, encrypted: false, w0: undefined, compose: undefined, parts: undefined, sharedSegments: true, aheadRenders: 0
  })
  assert.match(sharedAlone[0], /videos of this export/)

  const sharedAhead = estimateNotes({
    missing: 0, provisional: false, encrypted: false, w0: undefined, compose: undefined, parts: undefined, sharedSegments: true, aheadRenders: 2
  })
  assert.match(sharedAhead[0], /exports queued ahead/)
})
