/**
 * Live stream / program markers (BC-markers-schedule / LV-12). Pure helpers for the IPC broker.
 *
 * Local marks reuse the shared Capture/Marker model (CaptureController.addMarker). Platform marks are opt-in and
 * fail safe when no token is available — never invent a network call, never put a key in the mark payload or logs.
 */
export type LiveLocalMarkResult =
  | { ok: true; markerId: string; name: string; t: number; notice: string | null }
  | { ok: false; error: string }

export interface LivePlatformMarkRequest {
  /** Must be true — platform marks never fire from automation. */
  userInitiated: boolean
  /** Opt-in: person explicitly asked for a platform mark (not only a local mark). */
  platformMark: boolean
  /** True when a sealed platform mark token exists for this destination. */
  hasToken: boolean
  name?: string
}

export type LivePlatformMarkResult =
  | { ok: true; sent: false; localOnly: true; notice: string }
  | { ok: true; sent: true; notice: string }
  | { ok: false; error: string }

/**
 * Decides the platform-mark side only. Local mark is handled by CaptureController.
 * Missing token / not opted in → fail safe (no send). Never returns a token or key.
 */
export function resolvePlatformMark(req: LivePlatformMarkRequest): LivePlatformMarkResult {
  if (req.userInitiated !== true) return { ok: false, error: 'Press Marker to add a mark.' }
  if (!req.platformMark) {
    return { ok: true, sent: false, localOnly: true, notice: 'Local mark only.' }
  }
  if (!req.hasToken) {
    return { ok: false, error: 'Platform mark needs a saved mark token. Local mark was not sent to the platform.' }
  }
  // No real platform adapter in this slice — keep the interface; report that the opt-in path is ready but unused.
  return {
    ok: true,
    sent: false,
    localOnly: true,
    notice: 'Platform mark is enabled, but no platform mark service is connected in this build. The local mark is kept.'
  }
}

/** Redacts anything that looks like a stream key / token from marker notices before UI/log. */
export function redactMarkerNotice(text: string): string {
  return text
    .replace(/rtmps?:\/\/[^\s]+/gi, 'rtmp://…')
    .replace(/\b[A-Za-z0-9_-]{20,}\b/g, (m) => (m.startsWith('Marker') ? m : '…'))
}
