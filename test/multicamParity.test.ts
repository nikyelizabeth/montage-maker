import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { expandMulticam } from '../src/shared/oplayer/multicamExpand'
import { cutToAngle } from '../src/shared/oplayer/multicamSwitch'
import { addAngle, addGroup } from '../src/shared/oplayer/multicam'
import { FPS } from '../src/shared/music/timebase'
import type { Arrangement, ClipInstance } from '../src/shared/montage/model'

// Preview and export both read expandMulticam output (via flattenCompounds). At every angle cut the first frame of
// the new span must be the frame the angle itself shows at (timeline time - angle offset), decoded by real FFmpeg.

const FFMPEG = join(process.cwd(), 'vendor', 'ffmpeg', 'ffmpeg.exe')

function frameMd5(color: string, seconds: number, fps: number): string {
  // One distinct, time-varying source per angle (testsrc2 + hue shift per angle colour) so a wrong angle or time differs.
  const r = spawnSync(FFMPEG, ['-hide_banner', '-nostats', '-f', 'lavfi', '-i', `testsrc2=size=64x48:rate=${fps}:duration=10,hue=h=${color}`, '-ss', seconds.toFixed(6), '-frames:v', '1', '-f', 'md5', '-'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr.slice(-300))
  return r.stdout.trim()
}

for (const [label, fps, rate] of [['25', FPS['25'], 25], ['29.97', FPS['29.97'], 30000 / 1001]] as const) {
  test(`multicam cuts at ${label} fps: first frame of each span equals the angle's own frame`, { skip: !existsSync(FFMPEG) }, () => {
    let g = addGroup(undefined, 'Show')!.groups
    g = addAngle(g, 'mc1', 'srcA', { offset: 0 })!.groups
    g = addAngle(g, 'mc1', 'srcB', { offset: 1 })!.groups
    g = cutToAngle(g, 'mc1', 2, 'a2', fps)!.groups
    g = cutToAngle(g, 'mc1', 4, 'a1', fps)!.groups
    const host = { id: 'h', sourceId: null, start: 10, duration: 6, hold: 0, filter: 'none', in: 0, multicamRef: 'mc1' } as unknown as ClipInstance
    const arr = { scenes: [{ id: 's', panels: [{ id: 'p', index: 0, mirrorOf: null, clips: [host] }] }], multicam: g } as unknown as Arrangement
    const clips = expandMulticam(arr, { fps }).scenes[0]!.panels[0]!.clips
    assert.ok(clips.length >= 3, 'at least three spans (A, B, A)')
    const hue: Record<string, string> = { srcA: '0', srcB: '120' }
    const offset: Record<string, number> = { srcA: 0, srcB: 1 }
    for (const c of clips) {
      const planT = c.start - 10 // group time of this span's first frame
      const expected = frameMd5(hue[c.sourceId!], planT + offset[c.sourceId!], rate)
      assert.equal(frameMd5(hue[c.sourceId!], c.in ?? 0, rate), expected, `span at ${c.start} (${c.sourceId})`)
    }
    // A cut to another angle must not show the same frame as the previous angle at the same instant.
    const [first, second] = clips
    const at = second!.start - 10
    assert.notEqual(frameMd5(hue[first!.sourceId!], at + offset[first!.sourceId!], rate), frameMd5(hue[second!.sourceId!], at + offset[second!.sourceId!], rate))
  })
}
