// MX-8 mix templates of this profile (main: mixerSnapshotTemplateStore.ts). Replies are `{ ok, reason }`; no path crosses.
import { useCallback, useState } from 'react'
import type { MixTemplate } from '../../../shared/music/mixerSnapshotTemplates'

type Reply = { ok: true; templates?: MixTemplate[]; state?: string } | { ok: false; reason: string; exists?: true }
type Bridge = { list(): Promise<unknown>; save(t: unknown, overwrite: boolean, protectedProject: boolean): Promise<unknown>; remove(id: string): Promise<unknown> }
const bridge = (): Bridge => (window.api.audio as unknown as { mixTemplates: Bridge }).mixTemplates

/** The saved templates and the store state ('locked' / 'damaged' are shown by the menu); `reload` asks main again. */
export function useMixTemplates(): { templates: MixTemplate[]; state: string; reload: () => void } {
  const [data, setData] = useState<{ templates: MixTemplate[]; state: string }>({ templates: [], state: 'new' })
  const reload = useCallback(() => {
    void bridge().list().then((r) => {
      const x = r as Reply
      if (x.ok) setData({ templates: x.templates ?? [], state: x.state ?? 'ok' })
    }).catch(() => {})
  }, [])
  return { ...data, reload }
}

/** Null on success, otherwise the reason (`exists`: a same-name template is there and was not replaced). */
export async function saveMixTemplate(t: MixTemplate, overwrite: boolean, protectedProject: boolean): Promise<null | { reason: string; exists?: true }> {
  const r = (await bridge().save(t, overwrite, protectedProject)) as Reply
  return r.ok ? null : { reason: r.reason, ...(r.exists ? { exists: true as const } : {}) }
}

export async function deleteMixTemplate(id: string): Promise<string | null> {
  const r = (await bridge().remove(id)) as Reply
  return r.ok ? null : r.reason
}
