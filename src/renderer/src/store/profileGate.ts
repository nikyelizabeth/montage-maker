export async function guestFromLockError(): Promise<string | null> {
  const r = await window.api.profiles.guestFromLock()
  return r.ok ? null : r.error
}
