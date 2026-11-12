/**
 * Preferences → Security: "Lock open projects when the app locks".
 * Default ON: absent / undefined / true → lock; only explicit false turns it off.
 */
export function lockOpenProjectsWhenAppLocks(value: boolean | undefined): boolean {
  return value !== false
}
