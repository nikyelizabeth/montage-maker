/**
 * A decoy session shows a blank workspace. Everything is refused unless listed here (default deny): the lock
 * engine keeps the real key out of memory, and this list keeps every other message from reaching real data.
 * Channels in DECOY_REPLIES answer with neutral blank data instead of the real thing.
 */
export const DECOY_PASS = new Set<string>(['security:get', 'security:lock', 'security:activity', 'profile:get', 'window:info', 'window:fullscreen', 'window:zoom'])

/** Neutral answers served in place of the real handler. `settings:get` is supplied by the caller (it needs the defaults). */
export const DECOY_REPLIES: Record<string, (args: unknown[]) => unknown> = {
  'settings:set': (args) => args[0],
  'session:get': () => null,  'session:set': () => undefined,
  'library:snapshot': () => null,  'jobs:list': () => [],
  'perf:status': () => null,
  'updates:get': () => null,
  'updates:reportUnsaved': () => undefined,
  // updates:installPrevious is intentionally absent: default deny (safer than a growing allowlist).
  // Models (AI plan 2.5): a decoy session sees no models and cannot start anything.
  // live:* is intentionally absent: a decoy session must not reach Live at all (default deny).
  'models:status': () => ({ available: false, canManage: false, models: [], freeBytes: null }),
  'models:download': () => ({ ok: false, error: 'Models are not available.' }),
  'models:cancel': () => ({ ok: false, error: 'Models are not available.' }),
  'models:remove': () => ({ ok: false, error: 'Models are not available.' }),
  // soundPacks:* stay default-deny in decoy (not listed): handlers never run; keeps the allowlist small.
  // Assistant (AI plan L3): neutral replies; main never starts the server in a decoy session.
  'assistant:status': () => ({ state: 'unavailable', allowProtected: false, canManage: false }),
  // The chats:* channels are not listed: a decoy session is refused them (default deny), and the panel is unavailable anyway.
  'assistant:suggest': () => ({ ok: false, code: 'unavailable', message: 'The assistant is not available.' }),
  'assistant:repair': () => ({ ok: false, code: 'unavailable', message: 'The assistant is not available.' }),
  'assistant:guidedStyle': () => ({ ok: false, code: 'unavailable', message: 'The assistant is not available.' }),
  'assistant:finish': () => undefined,
  'assistant:cancel': () => undefined,
  'assistant:clear': () => undefined
}

export const decoyAllows = (channel: string): boolean => DECOY_PASS.has(channel) || channel === 'settings:get' || channel in DECOY_REPLIES
