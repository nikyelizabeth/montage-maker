/**
 * Capture 4K60 performance budget + admission (CAP-trim-parity-budget / G9-CAP-4). Pure and Electron-free.
 *
 * Admission follows F06-style refuse / fallback: never silently accept a request the machine cannot hold.
 * Numbers marked `estimated` are synthetic clamps for CI and planning — not measured 4K60 soaks. When a
 * real measurement lands, update docs/benchmarks/budgets.json (capture profile) and keep these field names.
 */

export type CaptureBudgetEvidence = 'measured' | 'estimated' | 'unmeasured'

export interface CaptureBudgetFields {
  /** Target capture width. */
  maxWidth: number
  maxHeight: number
  maxFps: number
  /** Soft ceiling for encoded output rate (mebibytes per second). */
  maxDiskMBps: number
  /** Rough CPU share of one core the session may plan for (percent). */
  maxCpuOneCorePercent: number
  /** Whether a verified hardware encoder may be preferred. */
  preferHwEncoder: boolean
  evidence: CaptureBudgetEvidence
  /** Why the evidence is not measured, when applicable. */
  evidenceNote: string
}

/**
 * Synthetic 4K60 planning caps (estimated). Refuse above these; fallback steps down resolution/fps
 * before refusing. Not a claim that 4K60 was measured on the reference machine.
 */
export const CAPTURE_4K60_BUDGET: CaptureBudgetFields = {
  maxWidth: 3840,
  maxHeight: 2160,
  maxFps: 60,
  maxDiskMBps: 40,
  maxCpuOneCorePercent: 85,
  preferHwEncoder: true,
  evidence: 'estimated',
  evidenceNote: 'No owner-present 4K60 capture soak yet; synthetic CI clamps only. See docs/benchmarks/capture-budget.md.'
}

/** Safer default when the person asks for more than the machine (or estimates) allow. */
export const CAPTURE_FALLBACK_1080P30: Pick<CaptureWant, 'width' | 'height' | 'fps'> = {
  width: 1920,
  height: 1080,
  fps: 30
}

export interface CaptureWant {
  width: number
  height: number
  fps: number
  /** Estimated encoded mebibytes per second for this request (caller-supplied; 0 = derive a coarse estimate). */
  diskMBps?: number
  /** Estimated CPU one-core percent for this request (caller-supplied). */
  cpuOneCorePercent?: number
}

export interface CaptureCaps extends CaptureBudgetFields {
  /** Verified hardware encoder available for capture encode. */
  hwEncoderOk: boolean
  /** Free disk headroom in mebibytes (optional; when set, very low free space refuses). */
  freeDiskMiB?: number
}

export type CaptureAdmission =
  | {
      decision: 'admit'
      width: number
      height: number
      fps: number
      encoder: 'hw' | 'sw'
      notice: null
    }
  | {
      decision: 'fallback'
      width: number
      height: number
      fps: number
      encoder: 'hw' | 'sw'
      notice: string
      /** What was requested before the honest step-down. */
      requested: { width: number; height: number; fps: number }
    }
  | { decision: 'refuse'; notice: string }

function estimateDiskMBps(width: number, height: number, fps: number): number {
  // Coarse H.264-class mebibytes/s from megapixels × fps (tuned so 4K60 ≈ 6 MiB/s, 1080p30 ≈ 1 MiB/s).
  const megapixels = (width * height) / 1_000_000
  return (megapixels * fps) / 80
}

function estimateCpu(width: number, height: number, fps: number, hw: boolean): number {
  const mp = (width * height) / (1920 * 1080)
  // Hardware encode stays under the 4K60 one-core ceiling; software is heavier and may force fallback.
  const base = hw ? 10 : 40
  return Math.round(base * mp * (fps / 30))
}

function pickEncoder(caps: CaptureCaps): 'hw' | 'sw' {
  return caps.preferHwEncoder && caps.hwEncoderOk ? 'hw' : 'sw'
}

function fits(want: CaptureWant, caps: CaptureCaps, encoder: 'hw' | 'sw'): string | null {
  if (!(want.width >= 16 && want.height >= 16 && want.fps >= 1)) return 'Choose a capture size and frame rate.'
  if (want.width > caps.maxWidth || want.height > caps.maxHeight) {
    return `Capture above ${caps.maxWidth}×${caps.maxHeight} is outside the current budget (${caps.evidence}).`
  }
  if (want.fps > caps.maxFps) return `Above ${caps.maxFps} fps is outside the current budget (${caps.evidence}).`
  const disk = want.diskMBps ?? estimateDiskMBps(want.width, want.height, want.fps)
  if (disk > caps.maxDiskMBps) {
    return `Estimated disk rate ${disk.toFixed(1)} MiB/s exceeds the ${caps.maxDiskMBps} MiB/s budget (${caps.evidence}).`
  }
  const cpu = want.cpuOneCorePercent ?? estimateCpu(want.width, want.height, want.fps, encoder === 'hw')
  if (cpu > caps.maxCpuOneCorePercent) {
    return `Estimated CPU load ${cpu}% of one core exceeds the ${caps.maxCpuOneCorePercent}% budget (${caps.evidence}).`
  }
  if (caps.freeDiskMiB !== undefined && caps.freeDiskMiB < 512) {
    return 'Not enough free disk space to start this capture safely.'
  }
  return null
}

/**
 * Admit, step down, or refuse a capture session request. Fallback never pretends the original quality was kept.
 */
export function admitCaptureSession(want: CaptureWant, caps: CaptureCaps = { ...CAPTURE_4K60_BUDGET, hwEncoderOk: false }): CaptureAdmission {
  const encoder = pickEncoder(caps)
  const primary = fits(want, caps, encoder)
  if (!primary) {
    return { decision: 'admit', width: want.width, height: want.height, fps: want.fps, encoder, notice: null }
  }

  // Honest fallback ladder: 1440p60 → 1080p60 → 1080p30 → 720p30, then refuse.
  const ladder: Array<Pick<CaptureWant, 'width' | 'height' | 'fps'>> = [
    { width: 2560, height: 1440, fps: Math.min(60, want.fps) },
    { width: 1920, height: 1080, fps: Math.min(60, want.fps) },
    { ...CAPTURE_FALLBACK_1080P30 },
    { width: 1280, height: 720, fps: 30 }
  ]
  for (const step of ladder) {
    if (step.width >= want.width && step.height >= want.height && step.fps >= want.fps) continue
    const trial: CaptureWant = { ...want, ...step, diskMBps: undefined, cpuOneCorePercent: undefined }
    if (!fits(trial, caps, encoder)) {
      return {
        decision: 'fallback',
        width: step.width,
        height: step.height,
        fps: step.fps,
        encoder,
        requested: { width: want.width, height: want.height, fps: want.fps },
        notice: `Requested ${want.width}×${want.height}@${want.fps} is outside the capture budget (${caps.evidence}); using ${step.width}×${step.height}@${step.fps} instead. ${caps.evidenceNote}`
      }
    }
  }
  return { decision: 'refuse', notice: `${primary} ${caps.evidenceNote}` }
}

/** Register rows for docs/benchmarks (field names stable for budgets.json capture profile). */
export function captureBudgetRegister(fields: CaptureBudgetFields = CAPTURE_4K60_BUDGET): ReadonlyArray<{
  id: string
  status: CaptureBudgetEvidence
  value: number | null
  unit: string
  note: string
}> {
  return [
    { id: 'capture.4k60.maxWidth', status: fields.evidence, value: fields.maxWidth, unit: 'px', note: fields.evidenceNote },
    { id: 'capture.4k60.maxHeight', status: fields.evidence, value: fields.maxHeight, unit: 'px', note: fields.evidenceNote },
    { id: 'capture.4k60.maxFps', status: fields.evidence, value: fields.maxFps, unit: 'fps', note: fields.evidenceNote },
    { id: 'capture.4k60.maxDiskMBps', status: fields.evidence, value: fields.maxDiskMBps, unit: 'MiB/s', note: fields.evidenceNote },
    { id: 'capture.4k60.maxCpuOneCorePercent', status: fields.evidence, value: fields.maxCpuOneCorePercent, unit: '% of one core', note: fields.evidenceNote }
  ]
}
