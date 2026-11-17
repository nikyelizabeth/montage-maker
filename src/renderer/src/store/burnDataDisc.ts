/**
 * Data disc dialog services (R12b-burn-data-disc-b): thin wrappers over `window.api.dataDisc` so the view never calls
 * IPC. Main (`burnDataDiscIpc.ts`) runs every file dialog and hands back opaque tokens; replies are `{ ok, ... }`.
 */
const dd = (): typeof window.api.dataDisc => window.api.dataDisc

export const dataDisc = {
  add: (kind: 'files' | 'folder'): Promise<unknown> => dd().add(kind),
  plan: (req: { tokens: string[]; label: string }): Promise<unknown> => dd().plan(req),
  drives: (): Promise<unknown> => dd().drives(),
  saveIso: (req: { tokens: string[]; label: string }): Promise<unknown> => dd().saveIso(req),
  burn: (req: { tokens: string[]; label: string; recorderId: string }): Promise<unknown> => dd().burn(req),
  cancel: (): Promise<unknown> => dd().cancel(),
  onBurnEvent: (cb: (e: unknown) => void): (() => void) => dd().onBurnEvent(cb)
}
