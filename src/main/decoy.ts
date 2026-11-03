/**
 * A decoy session shows a blank workspace. Everything is refused unless listed here (default deny): the lock
 * engine keeps the real key out of memory, and this list keeps every other message from reaching real data.
 * Channels in DECOY_REPLIES answer with neutral blank data instead of the real thing.
 */
export const DECOY_PASS = new Set<string>(['security:get', 'security:lock', 'security:activity', 'profile:get'])

/** Neutral answers served in place of the real handler. `settings:get` is supplied by the caller (it needs the defaults). */
export const DECOY_REPLIES: Record<string, (args: unknown[]) => unknown> = {
  'settings:set': (args) => args[0],
  'session:get': () => null,
  'session:set': () => undefined,
  'library:snapshot': () => null,
  'jobs:list': () => [],
  'ops:audit': () => undefined,
  'ops:auditList': () => [],
  'library:setIndexing': () => undefined,
  'library:analyseNow': () => undefined,
  'library:clearAnalysis': () => undefined,
  'perf:status': () => null,
  'updates:get': () => null
}

export const decoyAllows = (channel: string): boolean => DECOY_PASS.has(channel) || channel === 'settings:get' || channel in DECOY_REPLIES
