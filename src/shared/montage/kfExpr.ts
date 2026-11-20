/**
 * Keyframes -> FFmpeg expressions (K1b). Pure; used by the export graph builders.
 *
 * Choice (see planning/REPORT.md): ONE piecewise expression per animated property, evaluated per frame by the
 * filter's own `t`/`eval=frame` support, instead of one filter per segment (which multiplies graph nodes and
 * re-encodes at every join) or sendcmd/zmq (which needs a side channel and a second process). The expression
 * is the same function `sampleKeys` computes for the Preview: linear/in/out/in-out/hold are exact; a cubic
 * bezier segment is flattened into BEZIER_STEPS linear pieces (error well under 1% of the segment's range; see test/kfExport.test.ts).
 */
import { ease, KF_PROPS, type Keyframe } from './keyframes'

/** Linear pieces a bezier segment becomes. */
export const BEZIER_STEPS = 24

const n = (v: number): string => {
  const s = v.toFixed(5)
  return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s
}

/** Keys with bezier segments replaced by linear sub-keys (same curve to within BEZIER_STEPS). */
export function flattenBezier(keys: readonly Keyframe[]): Keyframe[] {
  const out: Keyframe[] = []
  keys.forEach((k, i) => {
    const next = keys[i + 1]
    if (k.e.k !== 'bezier' || !next) {
      out.push(k)
      return
    }
    for (let s = 0; s < BEZIER_STEPS; s++) {
      const u = s / BEZIER_STEPS
      out.push({ t: k.t + (next.t - k.t) * u, v: k.v + (next.v - k.v) * ease(k.e, u), e: { k: 'linear' } })
    }
  })
  return out
}

/** The eased progress of segment progress `u` (an expression) for the non-bezier kinds. */
function easeExpr(kind: Keyframe['e']['k'], u: string): string {
  switch (kind) {
    case 'in':
      return `${u}*${u}`
    case 'out':
      return `(1-(1-${u})*(1-${u}))`
    case 'inOut':
      return `if(lt(${u},0.5),2*${u}*${u},1-2*(1-${u})*(1-${u}))`
    default:
      return u
  }
}

export type KfExprClamp = { min: number; max: number }

/**
 * The expression of a property over `tvar` (FFmpeg's `t`, or a shifted time such as `(t-1.5)`): before the first key the
 * first value, after the last key the last value, between them the eased value. Constant when one key (or all equal).
 * Commas are plain: put the result in a single-quoted option value.
 * Optional `clamp` wraps the result in min/max so export matches SF-2 overshoot-clamped `sampleProp` (same clock).
 */
export function kfExpr(keys: readonly Keyframe[], tvar = 't', clamp?: KfExprClamp): string {
  const ks = flattenBezier(keys)
  const wrap = (expr: string): string => {
    if (!clamp || !(clamp.max > clamp.min) || !Number.isFinite(clamp.min) || !Number.isFinite(clamp.max)) return expr
    return `min(max(${expr},${n(clamp.min)}),${n(clamp.max)})`
  }
  if (ks.length === 0) return wrap('0')
  if (ks.length === 1 || ks.every((k) => k.v === ks[0].v)) return wrap(n(ks[0].v))
  const last = ks[ks.length - 1]
  const segment = (i: number): string => {
    const a = ks[i]
    const b = ks[i + 1]
    const span = b.t - a.t
    if (a.v === b.v || a.e.k === 'hold' || span <= 0) return n(a.v)
    const u = `((${tvar}-${n(a.t)})/${n(span)})`
    return `${n(a.v)}+(${n(b.v - a.v)})*${easeExpr(a.e.k, u)}`
  }
  // Segments [lo, hi) as a balanced tree: FFmpeg's expression parser nests at most ~100 deep, and a linear if() chain of a
  // long property (100+ keys, or a few bezier segments of 24 pieces each) is refused. Depth here is log2(segments).
  const tree = (lo: number, hi: number): string => {
    if (hi - lo === 1) return segment(lo)
    const mid = (lo + hi) >> 1
    return `if(lt(${tvar},${n(ks[mid].t)}),${tree(lo, mid)},${tree(mid, hi)})`
  }
  return wrap(`if(lt(${tvar},${n(ks[0].t)}),${n(ks[0].v)},if(lt(${tvar},${n(last.t)}),${tree(0, ks.length - 1)},${n(last.v)}))`)
}

/** The `volume` filter of a dB envelope on top of a static gain already applied (eval per frame), or ''. */
export function volumeEnvelopeFilter(keysDb: readonly Keyframe[] | undefined): string {
  if (!keysDb?.length) return ''
  // Clamp to KF volume range so export agrees with sampleProp overshoot clamp.
  return `volume=volume='pow(10,(${kfExpr(keysDb, 't', KF_PROPS.volume)})/20)':eval=frame:precision=float`
}
