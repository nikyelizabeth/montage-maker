/**
 * Live browser-source picture adapter (null-device / dry-run + crash fallback).
 * Produces RGBA frames the Live compositor can paint. Never claims a live webview when unavailable.
 */
import type { LivePictureFrame } from './compositor'
import {
  DEFAULT_LIVE_BROWSER_LIMITS,
  type LiveBrowserRuntimeState,
  liveBrowserAfterFault
} from './browserPolicy'

export type LiveBrowserFrameKind = 'authorized-placeholder' | 'fallback' | 'fixture-benign'

/** Opaque slate used when the webview crashes or overloads — program recording keeps going. */
export function liveBrowserFallbackRgba(width: number, height: number): Uint8ClampedArray {
  const w = Math.max(1, Math.floor(width))
  const h = Math.max(1, Math.floor(height))
  const out = new Uint8ClampedArray(w * h * 4)
  // Dark slate (not black): honest “fallback”, not a blank/fake live frame.
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    out[o] = 32
    out[o + 1] = 36
    out[o + 2] = 44
    out[o + 3] = 255
  }
  return out
}

/** Soft blue placeholder while authorized but no captured webview frame yet (dry-run / CI). */
export function liveBrowserPlaceholderRgba(width: number, height: number): Uint8ClampedArray {
  const w = Math.max(1, Math.floor(width))
  const h = Math.max(1, Math.floor(height))
  const out = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    out[o] = 40
    out[o + 1] = 72
    out[o + 2] = 120
    out[o + 3] = 255
  }
  return out
}

/** Benign animated fixture: moving bar so dry-run compose is visibly not static black. */
export function liveBrowserBenignFixtureRgba(width: number, height: number, tMs: number): Uint8ClampedArray {
  const w = Math.max(1, Math.floor(width))
  const h = Math.max(1, Math.floor(height))
  const out = new Uint8ClampedArray(w * h * 4)
  const barX = Math.floor(((tMs / 16) % w + w) % w)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4
      const onBar = Math.abs(x - barX) < Math.max(2, Math.floor(w / 40))
      out[o] = onBar ? 80 : 24
      out[o + 1] = onBar ? 200 : 48
      out[o + 2] = onBar ? 120 : 64
      out[o + 3] = 255
    }
  }
  return out
}

export function liveBrowserPictureFrame(
  sourceId: string,
  kind: LiveBrowserFrameKind,
  opts?: { width?: number; height?: number; tMs?: number }
): LivePictureFrame {
  const width = opts?.width ?? DEFAULT_LIVE_BROWSER_LIMITS.width
  const height = opts?.height ?? DEFAULT_LIVE_BROWSER_LIMITS.height
  const rgba =
    kind === 'fallback'
      ? liveBrowserFallbackRgba(width, height)
      : kind === 'fixture-benign'
        ? liveBrowserBenignFixtureRgba(width, height, opts?.tMs ?? 0)
        : liveBrowserPlaceholderRgba(width, height)
  return { sourceId, rgba, width, height }
}

/** Map runtime state → which picture to paint (honest labels for harness). */
export function liveBrowserFrameForState(
  sourceId: string,
  state: LiveBrowserRuntimeState,
  opts?: { width?: number; height?: number; tMs?: number; useBenignFixture?: boolean }
): { frame: LivePictureFrame | null; label: string } {
  if (state === 'idle' || state === 'revoked') return { frame: null, label: state }
  if (state === 'fallback') {
    return { frame: liveBrowserPictureFrame(sourceId, 'fallback', opts), label: 'fallback' }
  }
  if (opts?.useBenignFixture) {
    return { frame: liveBrowserPictureFrame(sourceId, 'fixture-benign', opts), label: 'fixture-benign' }
  }
  return { frame: liveBrowserPictureFrame(sourceId, 'authorized-placeholder', opts), label: 'authorized-placeholder' }
}

/** Apply a fault: returns next state and whether local recording should continue (always true). */
export function applyLiveBrowserFault(
  state: LiveBrowserRuntimeState,
  reason: 'crash' | 'overload' | 'navigation-blocked' | 'revoke'
): ReturnType<typeof liveBrowserAfterFault> {
  return liveBrowserAfterFault(state, reason)
}
