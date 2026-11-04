import assert from 'node:assert/strict'
import { test } from 'node:test'
import { locate, sceneIndexOf, type ClipRef } from '../src/shared/montage/edit'
import type { Arrangement } from '../src/shared/montage/model'

const make = (n: number): Arrangement =>
  ({
    scenes: Array.from({ length: n }, (_, i) => ({ id: `s${i}`, panels: [{ id: `p${i}`, mirrorOf: null, clips: [{ id: `c${i}` }] }] }))
  }) as unknown as Arrangement
const ref = (i: number): ClipRef => ({ scene: `s${i}`, panel: `p${i}`, clip: `c${i}` })

test('locate finds every clip and stays right after scenes are removed, reordered or added', () => {
  const a = make(50)
  for (let i = 0; i < 50; i++) assert.equal(locate(a, ref(i))?.sceneIndex, i)
  a.scenes.splice(3, 1) // later scenes move up one place
  assert.equal(locate(a, ref(3)), null)
  assert.equal(locate(a, ref(10))?.sceneIndex, 9)
  a.scenes.reverse()
  assert.equal(locate(a, ref(10))?.sceneIndex, a.scenes.findIndex((s) => s.id === 's10'))
  a.scenes.push({ id: 'sNew', panels: [] } as never)
  assert.equal(sceneIndexOf(a, 'sNew'), a.scenes.length - 1)
  assert.equal(sceneIndexOf(a, 'missing'), -1)
})
