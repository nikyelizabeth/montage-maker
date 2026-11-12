/** What covers the app before the editor is shown: home, unlock, name prompt, or loading. */
export type AppGate = 'home' | 'unlock' | 'name' | 'wait' | null

export function resolveAppGate(unlocked: boolean, atHome: boolean | null, needName: boolean): AppGate {
  if (!unlocked) {
    if (atHome === false) return 'unlock'
    if (atHome) return 'home'
    return 'wait'
  }
  if (needName) return 'name'
  if (atHome === false) return null
  if (atHome) return 'home'
  return 'wait'
}
