import { placeSfx, SfxSpottingError } from '../../../shared/music/sfxSpotting'
import type { AssetView, LibrarySnapshot } from '../../../shared/library'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { applyProjectOps } from './ops'
import { getState } from './project'

/**
 * POST-SFXb: spot a Library sound at a marker. `placeSfx` runs first with the real Library facts (provenance, sealed, whether the
 * area is unlocked) so every refusal reads the same as in the model; the `sfx.place` op then writes the link as one undo step.
 * Placement is data only: the sound file is never read, copied or changed here.
 */
export const assetAreaUnlocked = (a: Pick<AssetView, 'domain'>, snap: Pick<LibrarySnapshot, 'locked'> | null): boolean => !a.domain || !snap?.locked.some((l) => l.id === a.domain)

export function placeSfxFromLibrary(markerId: string, asset: AssetView | undefined, areaUnlocked: boolean, t?: number): string | null {
  const arrangement = getState().project.arrangement
  const sealed = !!asset && (!!asset.domain || (asset.storage.type === 'object' && asset.storage.encrypted))
  let license: string
  try {
    const edit = placeSfx(arrangement.sfxLinks ?? [], { markers: arrangement.markers ?? [], asset: asset ? { id: asset.id, provenance: asset.sfx, sealed } : undefined, areaUnlocked }, markerId, t)
    license = edit.links[edit.links.length - 1].license
  } catch (e) {
    return e instanceof SfxSpottingError ? e.message : 'The sound cannot be placed.'
  }
  const r = applyProjectOps({ v: OPS_VERSION, label: 'Spot sound effect', ops: [{ id: 'o1', op: 'sfx.place', args: { markerId, assetId: asset!.id, license, ...(asset!.sfx?.attribution ? { attribution: asset!.sfx.attribution } : {}), ...(t !== undefined ? { t } : {}) } }] }, 'user')
  return r.ok ? null : r.error || 'The sound cannot be placed.'
}

/** Records (or, with an empty licence, clears) the licence on a Library item through the existing Library op. Returns an error text or null. */
export async function saveSfxLicense(asset: Pick<AssetView, 'id' | 'sfx'>, license: string, attribution: string): Promise<string | null> {
  const r = await window.api.library.op({ op: 'setSfx', ids: [asset.id], license, attribution, ...(asset.sfx?.sourceUrl ? { sourceUrl: asset.sfx.sourceUrl } : {}) })
  return r.error ?? null
}

export function removeSfxPlacement(id: string): string | null {
  const r = applyProjectOps({ v: OPS_VERSION, label: 'Remove spotted sound', ops: [{ id: 'o1', op: 'sfx.remove', args: { id } }] }, 'user')
  return r.ok ? null : r.error || 'That placement is not there.'
}
