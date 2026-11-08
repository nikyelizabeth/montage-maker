import type { AssetView } from '../../../../shared/library'

/**
 * DAW-D13c cp4: the media references a drop from the sample browser adds to the sampler. Only audio Library items count; each
 * item contributes its `src` once (a protected item's src is its protected reference, so nothing is read or copied here).
 * Malformed drag data gives no references. Pure: no DOM, no IPC.
 */
export function sampleRefsFromIds(raw: unknown, assets: readonly Pick<AssetView, 'id' | 'kind' | 'src'>[]): string[] {
  if (!Array.isArray(raw)) return []
  const byId = new Map(assets.map((a) => [a.id, a]))
  const out: string[] = []
  for (const id of raw) {
    if (typeof id !== 'string') continue
    const a = byId.get(id)
    if (!a || a.kind !== 'audio' || !a.src || out.includes(a.src)) continue
    out.push(a.src)
  }
  return out
}
