/**
 * Capture engine core (CAP-record-core): source model and recording session state machine. Pure and Electron-free.
 *
 * Rules enforced here (CC-6): a session starts only from an explicit user action on a source the OS has granted; a revoked or
 * disconnected source pauses the session with a notice (it never keeps recording a different area); the indicator is derived from
 * the state, so a session that is recording always shows one, and Stop is accepted in every live state.
 */

export type CaptureSourceKind = 'monitor' | 'window' | 'region' | 'game' | 'null'

export type CaptureGrant = 'granted' | 'revoked' | 'disconnected'

export interface CaptureRect { x: number; y: number; width: number; height: number }

export interface CaptureSource {
  /** Stable id given by the OS grant (or `null:<n>` for the dry-run device). */
  id: string
  kind: CaptureSourceKind
  label: string
  /** Region sources record this rect of `parent`; it must lie inside the parent's bounds. */
  rect?: CaptureRect
  parent?: string
  grant: CaptureGrant
}

export type CaptureState = 'idle' | 'recording' | 'paused' | 'stopped'

export interface CaptureSession {
  state: CaptureState
  source: CaptureSource | null
  /** Plain-language notice shown with the indicator, e.g. why a session paused. */
  notice: string | null
  /** Whether the source can pause (OS/Chromium recorders differ); `pause` is refused when false. */
  canPause: boolean
}

export interface CaptureIndicator {
  visible: boolean
  label: string
  /** Stop is available the whole time the session is live. */
  stopEnabled: boolean
  paused: boolean
}

export const newSession = (canPause = true): CaptureSession => ({ state: 'idle', source: null, notice: null, canPause })

export function validateSource(s: CaptureSource, parentBounds?: CaptureRect): string | null {
  if (!s.id || !s.label) return 'The capture source is incomplete.'
  if (s.kind === 'region') {
    const r = s.rect
    if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.y) || !(r.width >= 1) || !(r.height >= 1)) return 'Choose a region with a size.'
    if (!s.parent) return 'A region must name the screen or window it belongs to.'
    if (parentBounds && (r.x < parentBounds.x || r.y < parentBounds.y || r.x + r.width > parentBounds.x + parentBounds.width || r.y + r.height > parentBounds.y + parentBounds.height)) {
      return 'The region is outside the source.'
    }
  }
  return null
}

export type CaptureAction =
  | { type: 'start'; source: CaptureSource; userInitiated: boolean }
  | { type: 'pause' }
  | { type: 'resume'; source: CaptureSource }
  | { type: 'stop' }
  | { type: 'grant'; grant: CaptureGrant }

/** Pure transition. An invalid action returns the session unchanged with `notice` explaining why (never throws, never starts silently). */
export function reduceCapture(s: CaptureSession, a: CaptureAction): CaptureSession {
  switch (a.type) {
    case 'start': {
      if (!a.userInitiated) return { ...s, notice: 'Recording starts only when you choose it.' }
      if (s.state === 'recording' || s.state === 'paused') return { ...s, notice: 'A recording is already running.' }
      if (a.source.grant !== 'granted') return { ...s, notice: 'The system has not allowed this source.' }
      const bad = validateSource(a.source)
      if (bad) return { ...s, notice: bad }
      return { ...s, state: 'recording', source: a.source, notice: null }
    }
    case 'pause':
      if (s.state !== 'recording') return s
      if (!s.canPause) return { ...s, notice: 'This source cannot be paused. Stop and start a new recording.' }
      return { ...s, state: 'paused', notice: null }
    case 'resume': {
      if (s.state !== 'paused' || !s.source) return s
      // Never resume onto a different or no-longer-granted source.
      if (a.source.id !== s.source.id || a.source.grant !== 'granted') return { ...s, notice: 'The source changed. Stop and start a new recording.' }
      return { ...s, state: 'recording', source: a.source, notice: null }
    }
    case 'stop':
      if (s.state !== 'recording' && s.state !== 'paused') return s
      return { ...s, state: 'stopped', notice: null }
    case 'grant': {
      if (!s.source || (s.state !== 'recording' && s.state !== 'paused')) return s
      const source = { ...s.source, grant: a.grant }
      if (a.grant === 'granted') return { ...s, source }
      const why = a.grant === 'revoked' ? 'The system took back permission for this source.' : 'The source was disconnected.'
      // Paused (not stopped): already written segments stay recoverable and the user decides.
      return { ...s, state: 'paused', source, notice: `${why} Recording is paused.` }
    }
  }
}

export function indicatorFor(s: CaptureSession): CaptureIndicator {
  const live = s.state === 'recording' || s.state === 'paused'
  return {
    visible: live,
    label: s.state === 'recording' ? `Recording ${s.source?.label ?? ''}`.trim() : s.state === 'paused' ? 'Recording paused' : '',
    stopEnabled: live,
    paused: s.state === 'paused'
  }
}
