import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyPatches, enablePatches, produce } from 'immer'
import { generateArrangement } from '../src/shared/montage/generate'
import { attrGroupIds, findAttrItem, planPaste, presentGroups, rebaseKeys, registerAttrGroup } from '../src/shared/montage/pasteAttributes'
import { applyProjectBatch, planBatch } from '../src/shared/oplayer/plan'
import type { Batch, OpsContext } from '../src/shared/oplayer/types'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

enablePatches()

const k = (t: number, v: number) => ({ t, v, e: { k: 'linear' as const } })
const item = (i: number, kind: 'image' | 'video' = 'image'): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}.jpg`, name: `${i}`, kind, naturalDuration: kind === 'video' ? 20 : null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
const ctx: OpsContext = { allowProtected: true, mediaItem: () => null, lib: () => null, folderExists: () => false, folderProtected: () => false, collection: () => null }

/** One panel with `n` copies of the first clip (ids c0..), all images except those in `videos`. */
function project(n = 6, videos: number[] = []): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const media = [item(0), item(1), item(2), item(3)]
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  const p = { version: 4, ...r, arrangement: generateArrangement(r) } as Project
  return produce(p, (d) => {
    const panel = d.arrangement.scenes[0].panels[0]
    const base = panel.clips[0]
    panel.clips = Array.from({ length: n }, (_, i) => ({ ...base, id: `c${i}`, sourceId: videos.includes(i) ? 'v' : 'm0', start: i * 2 }))
    if (videos.length) d.media.push({ ...item(9, 'video'), id: 'v' })
  })
}
const key = (p: Project, i: number): string => `${p.arrangement.scenes[0].id}/${p.arrangement.scenes[0].panels[0].id}/c${i}`
const clip = (p: Project, i: number) => p.arrangement.scenes[0].panels[0].clips[i]
const styled = (p: Project): Project =>
  produce(p, (d) => {
    const c = d.arrangement.scenes[0].panels[0].clips[0]
    c.crop = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 }
    c.gain = -6
    c.kf = { opacity: [k(0, 0), k(1, 1)], scale: [k(0, 1), k(1.5, 2)] }
  })
const batch = (kind: string, p: Project, targets: string[], groups: string[]): Batch => ({ v: 1, label: 'Paste', ops: [{ id: 'o', op: 'attributes.paste', args: { kind, source: key(p, 0), targets, groups } }] })
const env = (p: Project) => ({ arrangement: p.arrangement, media: p.media, fps: 30 })

test('only the groups the source has are offered', () => {
  const p = styled(project())
  const ids = presentGroups(findAttrItem(p.arrangement, 'clip', key(p, 0))!.item, 'clip').map((g) => g.id)
  assert.deepEqual(ids, ['transform', 'opacity', 'audio', 'keyframes'])
  const plain = project()
  assert.deepEqual(presentGroups(findAttrItem(plain.arrangement, 'clip', key(plain, 0))!.item, 'clip'), [])
})

test('choosing nothing is a no-op; unchosen groups are untouched', () => {
  const p = styled(project())
  const targets = [1, 2].map((i) => key(p, i))
  const none = planPaste(env(p), 'clip', key(p, 0), targets, [])
  assert.ok(!('error' in none) && none.targets.length === 0 && none.skipped.length === 2)
  assert.equal(planBatch(p, batch('clip', p, targets, []), 'user', ctx).ok, false)
  const q = produce(p, (d) => applyProjectBatch(d, batch('clip', p, targets, ['transform']), ctx))
  assert.deepEqual(clip(q, 1).crop, { x: 0.1, y: 0.1, w: 0.8, h: 0.8 })
  assert.equal(clip(q, 1).gain, undefined)
  assert.equal(clip(q, 1).kf?.opacity, undefined)
  assert.ok(clip(q, 1).kf?.scale, 'transform brings its own keyframes')
})

test('compatibility: source, missing, fixed and no-sound targets are skipped and never changed', () => {
  const base = styled(project(4, [3]))
  const p = produce(base, (d) => {
    d.arrangement.scenes[0].panels[0].clips[2].sourceId = 'm0'
  })
  const targets = [key(p, 0), key(p, 1), key(p, 3), key(p, 2) + 'x', 'nope']
  const plan = planPaste(env(p), 'clip', key(p, 0), targets, ['audio'])
  assert.ok(!('error' in plan))
  if ('error' in plan) return
  assert.deepEqual(plan.targets.map((t) => t.key), [key(p, 3)])
  assert.equal(plan.skipped.length, 4)
  // An image is skipped for audio; a panel key is not a clip.
  const q = produce(p, (d) => applyProjectBatch(d, batch('clip', p, targets, ['audio']), ctx))
  assert.equal(clip(q, 1).gain, undefined)
  assert.equal(clip(q, 3).gain, -6)
  const fixed = produce(p, (d) => {
    d.arrangement.scenes[0].card = { color: '#000000', owner: { by: 'app', entitlement: 'x', lock: ['edit'] } }
  })
  const fp = planPaste(env(fixed), 'clip', key(p, 0), [key(p, 1)], ['transform'])
  assert.ok(!('error' in fp) && fp.targets.length === 0 && /fixed/.test(fp.skipped[0].why))
})

test('keyframes keep their place from each target start and are cut at its end', () => {
  const cut = rebaseKeys([k(0, 0), k(1, 1), k(3, 3)], 2)
  assert.deepEqual(cut.map((x) => [x.t, x.v]), [[0, 0], [1, 1], [2, 2]])
  assert.deepEqual(rebaseKeys([k(0, 0), k(1, 1)], 5).map((x) => x.t), [0, 1])
  const p = produce(styled(project()), (d) => {
    d.arrangement.scenes[0].panels[0].clips[1].duration = 1
    d.arrangement.scenes[0].panels[0].clips[2].kf = { rotation: [k(0, 5)], opacity: [k(0, 0.3)] }
  })
  const q = produce(p, (d) => applyProjectBatch(d, batch('clip', p, [key(p, 1), key(p, 2)], ['keyframes']), ctx))
  assert.deepEqual(clip(q, 1).kf!.scale!.map((x) => [x.t, x.v]), [[0, 1], [1, 1 + 1 / 1.5]].map(([t, v]) => [t, v]))
  // The target's own animation of a pasted property is replaced; other properties stay only when not chosen.
  assert.equal(clip(q, 2).kf!.rotation, undefined)
  assert.equal(clip(q, 2).kf!.opacity!.length, 2)
})

test('op: five targets, one undo step restores the project exactly; old data unaffected', () => {
  const p = styled(project())
  const targets = [1, 2, 3, 4, 5].map((i) => key(p, i))
  const b = batch('clip', p, targets, ['transform', 'opacity', 'audio'])
  assert.equal(planBatch(p, b, 'user', ctx).ok, true)
  let inverse: Parameters<typeof applyPatches>[1] = []
  const after = produce(p, (d) => applyProjectBatch(d, b, ctx), (_x, inv) => { inverse = inv })
  for (let i = 1; i <= 5; i++) {
    assert.equal(clip(after, i).gain, undefined, 'images have no sound of their own: audio is not applied')
    assert.deepEqual(clip(after, i).crop, { x: 0.1, y: 0.1, w: 0.8, h: 0.8 })
    assert.equal(clip(after, i).kf!.opacity!.length, 2)
  }
  assert.deepEqual(clip(after, 0), clip(p, 0))
  assert.equal(JSON.stringify(applyPatches(after, inverse)), JSON.stringify(p))
  // A project without any attributes pasted from stays byte for byte the same.
  const plain = project()
  assert.equal(planBatch(plain, batch('clip', plain, targets, ['transform']), 'user', ctx).ok, false)
})

test('speed goes to videos only and settles the length; panels and texts work too', () => {
  const p = produce(project(3, [0, 1, 2]), (d) => {
    d.arrangement.scenes[0].panels[0].clips[0].speed = 2
    d.arrangement.scenes[0].panels[0].clips[0].duration = 2
    d.arrangement.scenes[0].panels[0].clips[1].duration = 4
    d.arrangement.scenes[0].panels[0].opacity = 0.5
    d.arrangement.scenes[0].panels[1].opacity = 1
    d.arrangement.texts = [
      { id: 't1', name: 'A', kind: 'title', target: 'frame', start: 0, x: 0, y: 0, w: 1, h: 1, blocks: [], perBlock: 2, gap: 0, style: { size: 70 } as never },
      { id: 't2', name: 'B', kind: 'title', target: 'frame', start: 0, x: 0, y: 0, w: 1, h: 1, blocks: [], perBlock: 2, gap: 0, style: { size: 20 } as never }
    ]
  })
  const q = produce(p, (d) => applyProjectBatch(d, batch('clip', p, [key(p, 1)], ['speed']), ctx))
  assert.equal(clip(q, 1).speed, 2)
  assert.equal(clip(q, 1).duration, 2)
  const s = p.arrangement.scenes[0]
  const pb: Batch = { v: 1, label: 'p', ops: [{ id: 'o', op: 'attributes.paste', args: { kind: 'panel', source: `${s.id}/${s.panels[0].id}`, targets: [`${s.id}/${s.panels[1].id}`], groups: ['opacity'] } }] }
  assert.equal(produce(p, (d) => applyProjectBatch(d, pb, ctx)).arrangement.scenes[0].panels[1].opacity, 0.5)
  const tb: Batch = { v: 1, label: 't', ops: [{ id: 'o', op: 'attributes.paste', args: { kind: 'text', source: 't1', targets: ['t2'], groups: ['textStyle'] } }] }
  assert.equal(produce(p, (d) => applyProjectBatch(d, tb, ctx)).arrangement.texts![1].style.size, 70)
})

test('registry: a new group can be registered once', () => {
  assert.equal(registerAttrGroup({ id: 'testGroup', label: 'T', hint: '', kinds: ['clip'] }), true)
  assert.equal(registerAttrGroup({ id: 'testGroup', label: 'T', hint: '', kinds: ['clip'] }), false)
  const ids = attrGroupIds()
  assert.equal(ids[ids.length - 1], 'keyframes')
})
