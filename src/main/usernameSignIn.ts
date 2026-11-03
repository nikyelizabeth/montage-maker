// Username sign-in of the picker (plan task P10), kept free of Electron so it can be tested.
import type { ProfileRegistry } from './profileRegistry'

export const NO_MATCH = 'No profile matches that username and password.'

/**
 * The hidden lookup always runs (one key derivation whatever the answer); a visible profile that is off the list is
 * reached by its username alone, and its own process then asks for its PIN or password. Hidden profiles are started
 * by id only: the process finds `<registry root>\<id>` itself, so no location travels. Every failure gives the same text.
 * Returns that text, or null when a profile was started.
 */
export async function signInByName(
  reg: ProfileRegistry,
  username: string,
  password: string,
  start: (t: { id: string; location?: string }) => Promise<void>
): Promise<string | null> {
  const h = await reg.openHidden(username, password).catch(() => null)
  const v = h ? null : await reg.findVisibleByUsername(username).catch(() => null)
  const target = h ? { id: h.entry.id } : v ? { id: v.id, location: v.location } : null
  h?.zero()
  if (!target) return NO_MATCH
  await start(target)
  return null
}
