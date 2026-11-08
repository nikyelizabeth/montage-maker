import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACK_COLORS, TRACK_COLORS_CB, trackPalette } from '../src/shared/musicUi'
import { cleanAppearance } from '../src/shared/appearance'

// Machado et al. 2009 severity 1.0 matrices (linear RGB).
const PROTAN = [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]
const DEUTAN = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]]

const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
const rgb = (hex: string): number[] => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255))
const sim = (hex: string, m: number[][]): number[] => {
  const c = rgb(hex)
  // Back to gamma-encoded values so distances follow what the eye sees, not raw light energy.
  return m.map((r) => {
    const v = Math.min(1, Math.max(0, r[0]! * c[0]! + r[1]! * c[1]! + r[2]! * c[2]!))
    return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055
  })
}
const dist = (a: number[], b: number[]): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!)
let worst = ''
const minDist =(pal: readonly { hex: string; name: string }[], m: number[][]): number => {
  let best = Infinity
  for (let i = 0; i < pal.length; i++) for (let j = i + 1; j < pal.length; j++) {
    const d = dist(sim(pal[i]!.hex, m), sim(pal[j]!.hex, m))
    if (d < best) { best = d; worst = `${pal[i]!.name}/${pal[j]!.name}` }
  }
  return best
}

test('colour-blind palette keeps every colour distinct under protanopia and deuteranopia', () => {
  assert.equal(TRACK_COLORS_CB.length, TRACK_COLORS.length)
  for (const [name, m] of [['protan', PROTAN], ['deutan', DEUTAN]] as const) {
    const safe = minDist(TRACK_COLORS_CB, m)
    assert.ok(safe > 0.1, `${name}: safe palette min distance ${safe} (${worst})`)
  }
})

test('trackPalette and the appearance flag', () => {
  assert.equal(trackPalette(true), TRACK_COLORS_CB)
  assert.equal(trackPalette(undefined), TRACK_COLORS)
  assert.equal(cleanAppearance({ colorBlindTracks: true }).colorBlindTracks, true)
  assert.equal(cleanAppearance({ colorBlindTracks: 'x' }).colorBlindTracks, undefined)
})
