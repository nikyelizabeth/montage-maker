/**
 * Private / unlisted test-stream affordance (BC-markers-schedule / LV-13b). Pure.
 *
 * Custom RTMP/RTMPS has no platform visibility API — report honest unavailable, never default to public.
 * Named platforms that need app registration / OAuth secrets stay unavailable (interface kept; see deferred).
 * A supported mode is only returned when the product can actually request private/unlisted without going public first.
 */
export type LiveStreamVisibility = 'private' | 'unlisted' | 'public'

export type PrivateTestCapability =
  | { supported: true; mode: 'private' | 'unlisted'; label: string }
  | { supported: false; reason: string }

/** Known destination kinds the UI may ask about. `custom-rtmp` is what Go Live uses today. */
export type LiveDestinationKind = 'custom-rtmp' | 'twitch' | 'youtube' | 'unknown'

export function privateTestCapability(kind: LiveDestinationKind | string): PrivateTestCapability {
  switch (kind) {
    case 'custom-rtmp':
      return {
        supported: false,
        reason: 'A custom RTMP server has no private or unlisted mode. Use your server’s own privacy settings, or pick a platform that supports a private test.'
      }
    case 'twitch':
      return {
        supported: false,
        reason: 'Twitch private test needs your own connected account (not available in this build).'
      }
    case 'youtube':
      return {
        supported: false,
        reason: 'YouTube unlisted/private test needs your own connected account (not available in this build).'
      }
    default:
      return {
        supported: false,
        reason: 'Private or unlisted test is not available for this destination.'
      }
  }
}

/**
 * Resolves a one-click private test request.
 * Never returns public. Unsupported → unavailable notice. Supported → mode + still requires explicit start.
 */
export function resolvePrivateTestRequest(
  kind: LiveDestinationKind | string,
  userInitiated: boolean
): { ok: true; mode: 'private' | 'unlisted'; label: string } | { ok: false; error: string } {
  if (userInitiated !== true) return { ok: false, error: 'Choose Private test to start.' }
  const cap = privateTestCapability(kind)
  if (!cap.supported) return { ok: false, error: cap.reason }
  return { ok: true, mode: cap.mode, label: cap.label }
}

/** Public is never an allowed default for the private-test control. */
export function assertNeverPublicDefault(visibility: LiveStreamVisibility | null | undefined): boolean {
  return visibility !== 'public'
}
