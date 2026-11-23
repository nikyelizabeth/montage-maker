/** View state for Mixer › Tools (recorder / monitor / meters / mastering / metronome / tuner). Never project data. */
export type MixerToolsMode = 'docked' | 'undocked' | 'closed'

/** Floating panel box in window pixels (left/top/width/height). */
export type FloatRect = { x: number; y: number; w: number; h: number }

export type MixerToolsState = { mode: MixerToolsMode; float?: FloatRect }

export const DEFAULT_MIXER_TOOLS: MixerToolsState = { mode: 'docked' }

export const FLOAT_MIN = { w: 280, h: 200 } as const

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

export function parseMixerTools(raw: unknown): MixerToolsState {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_MIXER_TOOLS
  const o = raw as Record<string, unknown>
  const mode = o['mode']
  if (mode !== 'docked' && mode !== 'undocked' && mode !== 'closed') return DEFAULT_MIXER_TOOLS
  const f = o['float'] as Record<string, unknown> | undefined
  if (f && finite(f['x']) && finite(f['y']) && finite(f['w']) && finite(f['h'])) {
    return { mode, float: { x: f['x'], y: f['y'], w: f['w'], h: f['h'] } }
  }
  return { mode }
}

/** Keep size within [min, window] and the box fully inside the window. */
export function clampFloat(r: FloatRect, winW: number, winH: number): FloatRect {
  const w = Math.round(Math.min(Math.max(r.w, Math.min(FLOAT_MIN.w, winW)), winW))
  const h = Math.round(Math.min(Math.max(r.h, Math.min(FLOAT_MIN.h, winH)), winH))
  const x = Math.round(Math.min(Math.max(r.x, 0), winW - w))
  const y = Math.round(Math.min(Math.max(r.y, 0), winH - h))
  return { x, y, w, h }
}

export const moveFloat = (r: FloatRect, dx: number, dy: number, winW: number, winH: number): FloatRect =>
  clampFloat({ ...r, x: r.x + dx, y: r.y + dy }, winW, winH)

export const resizeFloat = (r: FloatRect, dw: number, dh: number, winW: number, winH: number): FloatRect =>
  clampFloat({ ...r, w: r.w + dw, h: r.h + dh }, winW, winH)

/** Arrow-key step: 10px, 40px with Shift. */
export const keyStep = (shift: boolean): number => (shift ? 40 : 10)

export const undockMixerTools = (s: MixerToolsState): MixerToolsState => ({ ...s, mode: 'undocked' })
export const dockMixerTools = (s: MixerToolsState): MixerToolsState => ({ ...s, mode: 'docked' })
export const closeMixerTools = (s: MixerToolsState): MixerToolsState => ({ ...s, mode: 'closed' })
export const openMixerTools = (s: MixerToolsState): MixerToolsState =>
  s.mode === 'closed' ? { ...s, mode: 'docked' } : s
export const setMixerToolsFloat = (s: MixerToolsState, float: FloatRect): MixerToolsState => ({ ...s, float })
export const resetMixerToolsFloat = (s: MixerToolsState): MixerToolsState => {
  const { float: _f, ...rest } = s
  return rest
}
