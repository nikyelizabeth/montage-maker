import assert from 'node:assert/strict'
import { test } from 'node:test'
import { batchSpace, emptyClasses, exportStrategy, fileSize, priorStages, type BatchWorkload, type MachineInfo } from '../src/shared/estimate'

/** PERF-export-picture-stream-cache-remux (3514na) cp4: planner strategy + reason, picture stream in the space check. */
const machine: MachineInfo = { cores: 16, segmentWorkers: 4, threadsPerSegment: 4, composeThreads: 16 }

function workload(patch: Partial<BatchWorkload> = {}): BatchWorkload {
  const fresh = emptyClasses()
  fresh.image = { count: 20, outMpf: 20 * 30 * 0.92, srcMpf: 20 * 12 }
  const all = { video: 0, gif: 0, image: fresh.image.outMpf, imagePipe: 0, black: 0, join: 0 }
  return {
    label: 'Video',
    W: 1920,
    H: 1080,
    fps: 30,
    outFrames: 1800,
    montageFrames: 1800,
    format: 'mp4-h264',
    container: 'mp4',
    video: 'h264',
    audioCodec: 'aac',
    quality: 'standard',
    segEncoder: 'x264',
    finalEncoder: 'x264',
    scenes: 1,
    multiScene: false,
    panels: 2,
    streams: 2,
    segments: { total: 20, cached: 0, shared: 0, fresh, blurred: 0, filtered: 0, codecs: {}, allMpf: all },
    lanes: { files: 2, entries: 20, mpfByKind: all, maxSegments: 10, maxMpf: all.image / 2 },
    compose: { composites: 1, cached: 0, layoutMpf: 1800 * 2.07, inMpf: 1800 * 2.07, encodeMpf: 1800 * 2.07, panelFrames: 1800 * 2, passes: 1 },
    final: 'single',
    joinedMpf: 0,
    overlays: { layers: 0, moving: 0, textImages: 0, mpf: 0 },
    audio: { mode: 'mix', inputs: 1, events: 1, partials: 1, sums: 0, trackSeconds: 0 },
    ...patch
  }
}
const noFresh = (w: BatchWorkload): BatchWorkload['segments'] => ({ ...w.segments, cached: w.segments.total, fresh: emptyClasses() })
const none = { composites: 0, cached: 0, layoutMpf: 0, inMpf: 0, encodeMpf: 0, panelFrames: 0, passes: 0 }

test('full: the picture is new or changed (first export, or a picture edit)', () => {
  const s = exportStrategy(workload({ picture: 'new' }))
  assert.equal(s.strategy, 'full')
  assert.equal(s.reason, 'The picture is new or changed, so the video is rendered.')
  // Formats without a picture stream (MKV/WebM, equal parts) are rendered in full too.
  assert.equal(exportStrategy(workload()).strategy, 'full')
})

test('remux: the picture stream is cached (sound-only or same-family container change)', () => {
  const w = workload({ picture: 'cached', segments: noFresh(workload()), final: 'copy', compose: none, joinedMpf: 1800 * 2.07, lanes: { ...workload().lanes, files: 0, entries: 0 } })
  const s = exportStrategy(w)
  assert.equal(s.strategy, 'remux')
  assert.match(s.reason, /^The picture is unchanged: it is reused and only the sound is added, nothing is re-encoded\.$/)
  const stages = priorStages(w, machine)
  const full = priorStages(workload({ picture: 'new' }), machine)
  const at = (list: typeof stages, id: string): number => list.find((x) => x.stage === id)!.seconds
  assert.equal(at(stages, 'compose'), 0, 'nothing composed or encoded')
  assert.match(stages.find((x) => x.stage === 'compose')!.detail, /reused from the cache/)
  assert.ok(at(stages, 'finalize') > 0 && at(stages, 'finalize') < at(full, 'compose'), `a stream copy (${at(stages, 'finalize').toFixed(2)} s) is cheaper than the encode (${at(full, 'compose').toFixed(2)} s)`)
  assert.match(stages.find((x) => x.stage === 'finalize')!.detail, /cached picture without re-encoding/)
})

test('copy: every scene composite cached, joined scenes copied (no overlays, no range)', () => {
  const base = workload()
  const w = workload({ multiScene: true, scenes: 3, final: 'copy', segments: noFresh(base), compose: { ...none, composites: 3, cached: 3 }, joinedMpf: 1800 * 2.07 })
  const s = exportStrategy(w)
  assert.equal(s.strategy, 'copy')
  assert.equal(s.reason, 'Every scene is already rendered: they are joined and copied, nothing is re-encoded.')
  // One scene still to compose, a clip still to prepare, or equal parts: not a copy.
  assert.equal(exportStrategy({ ...w, compose: { ...w.compose, cached: 2 } }).strategy, 'full')
  assert.equal(exportStrategy({ ...w, segments: base.segments }).strategy, 'full')
  assert.equal(exportStrategy({ ...w, parts: 3 }).strategy, 'full')
  assert.equal(exportStrategy({ ...w, final: 'reencode' }).strategy, 'full')
})

test('space: a new picture stream is counted in the render cache, a cached one is not', () => {
  const kept = workload({ picture: 'new' })
  const size = fileSize(kept, null)
  const item = batchSpace(kept, size, null, null).find((i) => i.label.startsWith('Picture stream'))
  assert.ok(item, 'listed')
  assert.equal(item!.role, 'cache')
  assert.deepEqual(item!.bytes, size.videoBytes, 'about the size of the video')
  assert.equal(batchSpace(workload({ picture: 'cached' }), size, null, null).some((i) => i.label.startsWith('Picture stream')), false)
  assert.equal(batchSpace(workload(), size, null, null).some((i) => i.label.startsWith('Picture stream')), false)
  // Making the picture stream adds the copy into the file to the finishing step.
  const fin = (w: BatchWorkload): number => priorStages(w, machine).find((x) => x.stage === 'finalize')!.seconds
  assert.ok(fin(kept) > fin(workload()))
})
