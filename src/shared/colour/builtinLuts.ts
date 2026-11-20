/**
 * Built-in neutral sample LUTs generated in code (COLOUR-K6).
 * No third-party files — tiny lattices for Library seeding and tests.
 */

import { cubeToText, type ParsedCube } from './cubeParse'

export type BuiltinLutId = 'identity' | 'soft-contrast' | 'cool-shadows'

export interface BuiltinLut {
  id: BuiltinLutId
  title: string
  /** Human label for the picker. */
  label: string
  cube: ParsedCube
  /** Iridas text (same as cube). */
  text: string
}

function cube3d(
  title: string,
  size: number,
  map: (r: number, g: number, b: number) => [number, number, number]
): ParsedCube {
  const data = new Float32Array(size * size * size * 3)
  const max = size - 1
  let p = 0
  for (let bi = 0; bi < size; bi++) {
    const b = bi / max
    for (let gi = 0; gi < size; gi++) {
      const g = gi / max
      for (let ri = 0; ri < size; ri++) {
        const r = ri / max
        const [ro, go, bo] = map(r, g, b)
        data[p++] = ro
        data[p++] = go
        data[p++] = bo
      }
    }
  }
  return {
    title,
    kind: '3d',
    size,
    domainMin: [0, 0, 0],
    domainMax: [1, 1, 1],
    data
  }
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

/** Soft S-curve contrast around mid grey (subtle, neutral). */
function softContrast(v: number): number {
  const x = v * 2 - 1
  const y = x + 0.08 * x * (1 - x * x)
  return clamp01(y * 0.5 + 0.5)
}

function makeBuiltin(id: BuiltinLutId, title: string, label: string, cube: ParsedCube): BuiltinLut {
  return { id, title, label, cube, text: cubeToText({ ...cube, title }) }
}

const IDENTITY = makeBuiltin(
  'identity',
  'Identity',
  'Identity (no change)',
  cube3d('Identity', 2, (r, g, b) => [r, g, b])
)

const SOFT = makeBuiltin(
  'soft-contrast',
  'Soft contrast',
  'Soft contrast',
  cube3d('Soft contrast', 5, (r, g, b) => [softContrast(r), softContrast(g), softContrast(b)])
)

const COOL = makeBuiltin(
  'cool-shadows',
  'Cool shadows',
  'Cool shadows',
  cube3d('Cool shadows', 5, (r, g, b) => {
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b
    const shadow = 1 - luma
    return [clamp01(r - 0.04 * shadow), clamp01(g - 0.01 * shadow), clamp01(b + 0.05 * shadow)]
  })
)

const ALL: readonly BuiltinLut[] = Object.freeze([IDENTITY, SOFT, COOL])

/** All built-in sample LUTs (code-generated). */
export function builtinLuts(): readonly BuiltinLut[] {
  return ALL
}

export function builtinLut(id: BuiltinLutId): BuiltinLut {
  const hit = ALL.find((b) => b.id === id)
  if (!hit) throw new Error(`unknown builtin LUT: ${id}`)
  return hit
}
