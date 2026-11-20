/**
 * Safe Iridas/Adobe `.cube` parser (COLOUR-K6).
 * Untrusted text only: size caps, no INCLUDE/path directives, no code exec.
 * Supports LUT_1D_SIZE and LUT_3D_SIZE up to 65 (blue-major 3D order).
 */

/** Hard cap on .cube lattice edge (task + FFmpeg lut3d practical limit). */
export const CUBE_MAX_SIZE = 65 as const

/** Reject files larger than this (65³ × ~48 bytes ≈ 13 MB; headroom for headers). */
export const CUBE_MAX_BYTES = 20 * 1024 * 1024

/** Keywords that would pull external data — always rejected. */
const FORBIDDEN = /^(INCLUDE|FILE_IN|FILE_OUT|LUT_IN|LUT_OUT)\b/i

export type CubeKind = '1d' | '3d'

export interface ParsedCube {
  title: string
  kind: CubeKind
  size: number
  /** DOMAIN_MIN (default 0 0 0). */
  domainMin: [number, number, number]
  /** DOMAIN_MAX (default 1 1 1). */
  domainMax: [number, number, number]
  /**
   * Flat RGB floats.
   * 3D: blue-major Iridas order, length size³ × 3.
   * 1D: size × 3 (one RGB triplet per input sample).
   */
  data: Float32Array
}

export class CubeParseError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.name = 'CubeParseError'
    this.code = code
  }
}

const isFiniteNum = (n: number): boolean => Number.isFinite(n)

function parseTriple(parts: string[], start: number): [number, number, number] | null {
  const a = Number(parts[start])
  const b = Number(parts[start + 1])
  const c = Number(parts[start + 2])
  if (!isFiniteNum(a) || !isFiniteNum(b) || !isFiniteNum(c)) return null
  return [a, b, c]
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

/**
 * Parse a `.cube` string. Throws `CubeParseError` with a clear `code` + message on failure.
 * Accepts Buffer/Uint8Array (decoded as UTF-8; rejects if over CUBE_MAX_BYTES).
 */
export function parseCube(input: string | Uint8Array | Buffer): ParsedCube {
  let text: string
  if (typeof input === 'string') {
    if (input.length > CUBE_MAX_BYTES) {
      throw new CubeParseError('too_large', `LUT file is too large (max ${CUBE_MAX_BYTES} bytes of text).`)
    }
    text = stripBom(input)
  } else {
    if (input.byteLength > CUBE_MAX_BYTES) {
      throw new CubeParseError('too_large', `LUT file is too large (max ${CUBE_MAX_BYTES} bytes).`)
    }
    text = stripBom(Buffer.from(input.buffer, input.byteOffset, input.byteLength).toString('utf8'))
  }

  let title = ''
  let kind: CubeKind | null = null
  let size = 0
  let domainMin: [number, number, number] = [0, 0, 0]
  let domainMax: [number, number, number] = [1, 1, 1]
  const values: number[] = []

  const lines = text.split(/\r?\n/)
  for (let li = 0; li < lines.length; li++) {
    const raw = lines[li]!
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue

    if (FORBIDDEN.test(line)) {
      throw new CubeParseError('forbidden_directive', `LUT uses a forbidden directive (line ${li + 1}): external files are not allowed.`)
    }

    // TITLE "name" or TITLE name
    if (/^TITLE\b/i.test(line)) {
      const m = line.match(/^TITLE\s+"([^"]*)"/i) || line.match(/^TITLE\s+(.+)$/i)
      title = (m?.[1] ?? '').trim()
      continue
    }

    if (/^LUT_3D_SIZE\b/i.test(line)) {
      if (kind != null) throw new CubeParseError('duplicate_size', 'LUT declares more than one size.')
      const n = Number(line.split(/\s+/)[1])
      if (!Number.isInteger(n) || n < 2 || n > CUBE_MAX_SIZE) {
        throw new CubeParseError('bad_size', `LUT_3D_SIZE must be an integer from 2 to ${CUBE_MAX_SIZE} (got ${line.split(/\s+/)[1] ?? '?'}).`)
      }
      kind = '3d'
      size = n
      continue
    }

    if (/^LUT_1D_SIZE\b/i.test(line)) {
      if (kind != null) throw new CubeParseError('duplicate_size', 'LUT declares more than one size.')
      const n = Number(line.split(/\s+/)[1])
      if (!Number.isInteger(n) || n < 2 || n > CUBE_MAX_SIZE) {
        throw new CubeParseError('bad_size', `LUT_1D_SIZE must be an integer from 2 to ${CUBE_MAX_SIZE} (got ${line.split(/\s+/)[1] ?? '?'}).`)
      }
      kind = '1d'
      size = n
      continue
    }

    if (/^DOMAIN_MIN\b/i.test(line)) {
      const parts = line.split(/\s+/)
      const t = parseTriple(parts, 1)
      if (!t) throw new CubeParseError('bad_domain', `DOMAIN_MIN needs three numbers (line ${li + 1}).`)
      domainMin = t
      continue
    }

    if (/^DOMAIN_MAX\b/i.test(line)) {
      const parts = line.split(/\s+/)
      const t = parseTriple(parts, 1)
      if (!t) throw new CubeParseError('bad_domain', `DOMAIN_MAX needs three numbers (line ${li + 1}).`)
      domainMax = t
      continue
    }

    // Data line: three floats (optionally more columns ignored after 3)
    const parts = line.split(/\s+/)
    if (parts.length < 3) {
      throw new CubeParseError('bad_data', `Expected an RGB triple (line ${li + 1}).`)
    }
    const t = parseTriple(parts, 0)
    if (!t) {
      // Non-numeric keyword we do not recognise
      if (/^[A-Za-z_]/.test(parts[0]!)) {
        throw new CubeParseError('unknown_keyword', `Unknown .cube keyword "${parts[0]}" (line ${li + 1}).`)
      }
      throw new CubeParseError('bad_data', `Invalid RGB numbers (line ${li + 1}).`)
    }
    if (kind == null) {
      throw new CubeParseError('data_before_size', 'LUT data appears before LUT_1D_SIZE / LUT_3D_SIZE.')
    }
    values.push(t[0], t[1], t[2])
  }

  if (kind == null || size < 2) {
    throw new CubeParseError('missing_size', 'LUT is missing LUT_1D_SIZE or LUT_3D_SIZE.')
  }

  const expected = kind === '3d' ? size * size * size : size
  const got = (values.length / 3) | 0
  if (got !== expected) {
    throw new CubeParseError(
      'count_mismatch',
      `LUT declares size ${size} (${kind.toUpperCase()}) needing ${expected} RGB triples, but found ${got}.`
    )
  }

  for (let i = 0; i < 3; i++) {
    if (!(domainMax[i]! > domainMin[i]!)) {
      throw new CubeParseError('bad_domain', 'DOMAIN_MAX must be greater than DOMAIN_MIN on every channel.')
    }
  }

  return {
    title,
    kind,
    size,
    domainMin,
    domainMax,
    data: Float32Array.from(values)
  }
}

/** True when every lattice point maps to itself within `eps` (after domain normalisation to 0..1). */
export function isIdentityCube(cube: ParsedCube, eps = 1e-5): boolean {
  const { size, kind, data, domainMin, domainMax } = cube
  const span: [number, number, number] = [
    domainMax[0]! - domainMin[0]!,
    domainMax[1]! - domainMin[1]!,
    domainMax[2]! - domainMin[2]!
  ]
  if (kind === '1d') {
    const max = size - 1
    for (let i = 0; i < size; i++) {
      const t = i / max
      const expect = [
        domainMin[0]! + span[0]! * t,
        domainMin[1]! + span[1]! * t,
        domainMin[2]! + span[2]! * t
      ]
      const o = i * 3
      for (let c = 0; c < 3; c++) {
        if (Math.abs(data[o + c]! - expect[c]!) > eps) return false
      }
    }
    return true
  }
  const max = size - 1
  let p = 0
  for (let bi = 0; bi < size; bi++) {
    const b = domainMin[2]! + (span[2]! * bi) / max
    for (let gi = 0; gi < size; gi++) {
      const g = domainMin[1]! + (span[1]! * gi) / max
      for (let ri = 0; ri < size; ri++) {
        const r = domainMin[0]! + (span[0]! * ri) / max
        if (Math.abs(data[p]! - r) > eps || Math.abs(data[p + 1]! - g) > eps || Math.abs(data[p + 2]! - b) > eps) {
          return false
        }
        p += 3
      }
    }
  }
  return true
}

/** Serialise a parsed cube back to Iridas text (for cache / FFmpeg). */
export function cubeToText(cube: ParsedCube): string {
  const lines: string[] = []
  if (cube.title) lines.push(`TITLE "${cube.title.replace(/"/g, '')}"`)
  lines.push(`DOMAIN_MIN ${cube.domainMin.join(' ')}`)
  lines.push(`DOMAIN_MAX ${cube.domainMax.join(' ')}`)
  lines.push(cube.kind === '3d' ? `LUT_3D_SIZE ${cube.size}` : `LUT_1D_SIZE ${cube.size}`)
  for (let i = 0; i < cube.data.length; i += 3) {
    lines.push(`${cube.data[i]!.toFixed(6)} ${cube.data[i + 1]!.toFixed(6)} ${cube.data[i + 2]!.toFixed(6)}`)
  }
  return lines.join('\n') + '\n'
}

/** Expand a 1D cube to a 3D lattice (same mapping on the diagonal grey axis / per-channel). */
export function expand1dTo3d(cube: ParsedCube): ParsedCube {
  if (cube.kind === '3d') return cube
  const s = cube.size
  const max = s - 1
  const data = new Float32Array(s * s * s * 3)
  const sample1d = (t: number, ch: number): number => {
    const x = Math.max(0, Math.min(max, t * max))
    const i0 = Math.floor(x)
    const i1 = Math.min(max, i0 + 1)
    const f = x - i0
    const a = cube.data[i0 * 3 + ch]!
    const b = cube.data[i1 * 3 + ch]!
    return a + (b - a) * f
  }
  let p = 0
  for (let bi = 0; bi < s; bi++) {
    const b = bi / max
    for (let gi = 0; gi < s; gi++) {
      const g = gi / max
      for (let ri = 0; ri < s; ri++) {
        const r = ri / max
        data[p++] = sample1d(r, 0)
        data[p++] = sample1d(g, 1)
        data[p++] = sample1d(b, 2)
      }
    }
  }
  return {
    title: cube.title,
    kind: '3d',
    size: s,
    domainMin: [...cube.domainMin] as [number, number, number],
    domainMax: [...cube.domainMax] as [number, number, number],
    data
  }
}
