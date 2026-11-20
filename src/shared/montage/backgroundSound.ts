// Leaf (no imports) so exportFormats can ask "does any background play sound" without importing audio.ts,
// which would tie the export formats to the whole project model (dependency cycle). Types are structural
// on purpose: the real RenderSettings / Arrangement values satisfy them.
interface SoundRule {
  mode: string
  value?: { sound?: boolean } | null
}
interface HasBackgroundRule {
  effects?: { background?: SoundRule | null } | null
}

/** Whether any background rule (project or scene) plays its sound. */
export function backgroundSoundOn(s: HasBackgroundRule, a: { scenes: readonly HasBackgroundRule[] }): boolean {
  const on = (r: SoundRule | undefined | null): boolean => !!r && r.mode !== 'off' && !!r.value?.sound
  return on(s.effects?.background) || a.scenes.some((sc) => on(sc.effects?.background))
}
