import assert from 'node:assert/strict'
import { test } from 'node:test'
import { layerList } from '../src/shared/montage/bgLayers'
import { opByName } from '../src/shared/oplayer/defs'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

;(globalThis as unknown as { window: unknown }).window = {
  api: {
    ops: {
      audit: async () => undefined,
      policy: async () => ({ allowProtected: false }),
      approve: async () => '',
      redeem: async () => true
    },
    library: { op: async () => ({}) }
  }
}

const store = await import('../src/renderer/src/store/project')
const { applyProjectOps, planOps } = await import('../src/renderer/src/store/ops')

const items = (n: number): MediaItem[] => Array.from({ length: n }, (_, i) => ({ id: `m${i}`, path: `C:/x/${i}.jpg`, name: `${i}.jpg`, kind: 'image' as const, naturalDuration: null, width: 10, height: 10, durationOverride: null, filter: 'inherit' as const, panels: [] }))

function load(): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 2 })
  store.load({ ...p, media: items(4), layerMedia: [{ ...items(1)[0], id: 'bgm', path: 'C:/bg/a.jpg' }] }, 'C:/p.montage.json')
}
const op = (name: string, args: Record<string, unknown>, label = name): unknown => ({ v: 1, label, ops: [{ id: 'a', op: name, args }] })
const stack = (scope = 'project'): ReturnType<typeof layerList> => {
  const p = store.getState().project
  return layerList(scope === 'project' ? p.render.effects?.background : p.arrangement.scenes.find((s) => s.id === scope)?.effects?.background)
}

test('background layer operations declare their flags; removing is the destructive one', () => {
  assert.equal(opByName('background.addLayer')!.destructive, false)
  assert.equal(opByName('background.moveLayer')!.destructive, false)
  assert.equal(opByName('background.setLayer')!.destructive, false)
  assert.equal(opByName('background.removeLayer')!.destructive, true)
})

test('add, set, move and remove a layer: each one undo step, and undo restores the stack', () => {
  load()
  const steps: [string, Record<string, unknown>][] = [
    ['background.addLayer', { scope: 'project', color: '#112233' }],
    ['background.addLayer', { scope: 'project', source: 'bgm', opacity: 0.4, blend: 'screen' }],
    ['background.setLayer', { scope: 'project', index: 1, opacity: 0.25, enabled: true }],
    ['background.moveLayer', { scope: 'project', from: 1, to: 0 }],
    ['background.removeLayer', { scope: 'project', index: 0 }]
  ]
  const seen: string[] = []
  for (const [name, args] of steps) {
    const r = applyProjectOps(op(name, args, `L:${name}`), 'user')
    assert.equal(r.ok, true, name)
    seen.push(JSON.stringify(stack()))
  }
  // Removal is destructive, but the person's own action needs no approval: it applies like other edits.
  assert.equal(stack().length, 1)
  assert.deepEqual(stack()[0].options, [{ kind: 'color', color: '#112233' }])
  assert.equal(stack()[0].opacity, undefined)
  // Walk back: every step is exactly one undo.
  for (let i = steps.length - 2; i >= 0; i--) {
    assert.equal(store.getState().undoLabel, `L:${steps[i + 1][0]}`)
    store.undo()
    assert.equal(JSON.stringify(stack()), seen[i])
  }
  store.undo()
  assert.equal(stack().length, 0)
  assert.equal(store.getState().project.render.effects?.background, undefined)
  store.redo()
  assert.equal(stack().length, 1)
})

test('checks: bad scope, colour, file, index and the layer limit are refused without changing anything', () => {
  load()
  const bad = (name: string, args: Record<string, unknown>): void => assert.equal(planOps(op(name, args)).ok, false, `${name} ${JSON.stringify(args)}`)
  bad('background.addLayer', { scope: 'nope', color: '#112233' })
  bad('background.addLayer', { scope: 'project' })
  bad('background.addLayer', { scope: 'project', color: '#112233', source: 'bgm' })
  bad('background.addLayer', { scope: 'project', color: 'red' })
  bad('background.addLayer', { scope: 'project', source: 'missing' })
  bad('background.addLayer', { scope: 'project', color: '#112233', opacity: 2 })
  bad('background.addLayer', { scope: 'project', color: '#112233', blend: 'dodge' })
  bad('background.removeLayer', { scope: 'project', index: 0 })
  bad('background.setLayer', { scope: 'project', index: 0, opacity: 0.5 })
  bad('background.moveLayer', { scope: 'project', from: 0, to: 1 })
  for (let i = 0; i < 8; i++) assert.equal(applyProjectOps(op('background.addLayer', { scope: 'project', color: '#112233' }), 'user').ok, true)
  bad('background.addLayer', { scope: 'project', color: '#445566' })
  bad('background.setLayer', { scope: 'project', index: 0 })
  assert.equal(stack().length, 8)
})

test('a layer can be named and locked; a locked layer refuses changes, moves and removal until unlocked', () => {
  load()
  const ok = (name: string, args: Record<string, unknown>): boolean => applyProjectOps(op(name, args), 'user').ok
  assert.equal(ok('background.addLayer', { scope: 'project', color: '#112233' }), true)
  assert.equal(ok('background.addLayer', { scope: 'project', color: '#445566' }), true)
  assert.equal(ok('background.setLayer', { scope: 'project', index: 1, name: 'Tint' }), true)
  assert.equal(stack()[1].name, 'Tint')
  assert.equal(ok('background.setLayer', { scope: 'project', index: 1, name: ' ' }), true)
  assert.equal(stack()[1].name, undefined)
  assert.equal(ok('background.setLayer', { scope: 'project', index: 1, locked: true }), true)
  assert.equal(stack()[1].locked, true)
  assert.equal(ok('background.setLayer', { scope: 'project', index: 1, opacity: 0.5 }), false)
  assert.equal(ok('background.moveLayer', { scope: 'project', from: 1, to: 0 }), false)
  assert.equal(ok('background.removeLayer', { scope: 'project', index: 1 }), false)
  assert.equal(stack().length, 2)
  assert.equal(ok('background.setLayer', { scope: 'project', index: 1, locked: false }), true)
  assert.equal(stack()[1].locked, undefined)
  assert.equal(ok('background.removeLayer', { scope: 'project', index: 1 }), true)
})

test('a scene starts from the project stack it inherits, then owns its own', () => {
  load()
  applyProjectOps(op('background.addLayer', { scope: 'project', color: '#112233' }), 'user')
  assert.equal(applyProjectOps(op('scene.add', { duration: 2, color: '#000000' }), 'user').ok, true)
  const scene = store.getState().project.arrangement.scenes[0]
  assert.ok(scene)
  assert.equal(applyProjectOps(op('background.addLayer', { scope: scene.id, color: '#aabbcc', opacity: 0.5 }), 'user').ok, true)
  assert.equal(stack(scene.id).length, 2)
  assert.equal(stack().length, 1)
  // Removing every layer of the scene switches its background off (not back to inheriting).
  applyProjectOps(op('background.removeLayer', { scope: scene.id, index: 1 }), 'user')
  applyProjectOps(op('background.removeLayer', { scope: scene.id, index: 0 }), 'user')
  assert.equal(store.getState().project.arrangement.scenes[0].effects?.background?.mode, 'off')
})
