/**
 * Capture platform parity labels (CAP-trim-parity-budget / G9-CAP-3). Pure and Electron-free.
 *
 * Manager decision: this cut ships notes and capability labels only. Full macOS ScreenCaptureKit and Linux
 * PipeWire portal product adapters stay deferred (90-DEFERRED). Never claim an adapter is shipped or tested
 * without evidence; "unverified" and "deferred" are honest product labels, not silent no-ops presented as working.
 */

export type CaptureParityStatus = 'tested' | 'unverified' | 'deferred'

export type CaptureParityPlatform = 'win32' | 'darwin' | 'linux' | 'other'

export interface CaptureParityRow {
  platform: CaptureParityPlatform
  /** Short API id (stable for help/matrix matching). */
  api: string
  /** User-facing API name. */
  label: string
  status: CaptureParityStatus
  note: string
}

/**
 * Capability matrix for capture backends. Windows Chromium/WGC paths are the only ones exercised in CI
 * (null-device / stub). Real-device Windows evidence still needs owner-present runs. macOS/Linux rows are
 * labelled — no fake controls and no product adapter claim.
 */
export const CAPTURE_PARITY_MATRIX: readonly CaptureParityRow[] = [
  {
    platform: 'win32',
    api: 'chromium-display-media',
    label: 'Chromium display-media (monitor / window / region)',
    status: 'tested',
    note: 'Path-B recorder + null-device CI; real screen grant needs owner-present evidence.'
  },
  {
    platform: 'win32',
    api: 'wgc',
    label: 'Windows Graphics Capture (game)',
    status: 'tested',
    note: 'Stub probes in CI; real-title run not claimed without owner-present evidence.'
  },
  {
    platform: 'win32',
    api: 'dxgi-duplication',
    label: 'DXGI desktop duplication (game fallback)',
    status: 'tested',
    note: 'Stub probes in CI; same owner-present rule as WGC.'
  },
  {
    platform: 'darwin',
    api: 'screencapturekit',
    label: 'ScreenCaptureKit',
    status: 'deferred',
    note: 'Full native adapter deferred. No product control claims it works.'
  },
  {
    platform: 'darwin',
    api: 'chromium-display-media',
    label: 'Chromium display-media on macOS',
    status: 'unverified',
    note: 'Not run in this worktree; treat as unverified until a labelled run exists.'
  },
  {
    platform: 'linux',
    api: 'pipewire-portal',
    label: 'PipeWire portal',
    status: 'deferred',
    note: 'Full native adapter deferred. No product control claims it works.'
  },
  {
    platform: 'linux',
    api: 'chromium-display-media',
    label: 'Chromium display-media on Linux',
    status: 'unverified',
    note: 'Not run in this worktree; treat as unverified until a labelled run exists.'
  }
]

export function normalizeCapturePlatform(platform: string): CaptureParityPlatform {
  if (platform === 'win32' || platform === 'darwin' || platform === 'linux') return platform
  return 'other'
}

export function captureParityRows(platform: string): CaptureParityRow[] {
  const p = normalizeCapturePlatform(platform)
  if (p === 'other') return []
  return CAPTURE_PARITY_MATRIX.filter((r) => r.platform === p)
}

/** One-line label for UI/help chips: "ScreenCaptureKit — deferred", never "supported" without tested. */
export function captureParityLabel(row: CaptureParityRow): string {
  return `${row.label} — ${row.status}`
}

/**
 * Honest notice when the current platform has no tested capture API. Returns null on Windows (tested path exists).
 * Never invents a working control for deferred/unverified APIs.
 */
export function captureParityNotice(platform: string): string | null {
  const rows = captureParityRows(platform)
  if (!rows.length) return 'Capture has not been labelled for this system.'
  if (rows.some((r) => r.status === 'tested')) return null
  if (rows.every((r) => r.status === 'deferred' || r.status === 'unverified')) {
    return 'Capture on this system is unverified or deferred. Use a tested Windows build for recording features, or treat results as experimental.'
  }
  return null
}

/** Hardware-register shaped rows (capability labels) for docs / future hardware.ts surfacing. */
export function captureCapabilityRegister(): ReadonlyArray<{ id: string; platform: string; status: CaptureParityStatus; label: string; note: string }> {
  return CAPTURE_PARITY_MATRIX.map((r) => ({
    id: `capture:${r.platform}:${r.api}`,
    platform: r.platform,
    status: r.status,
    label: captureParityLabel(r),
    note: r.note
  }))
}
