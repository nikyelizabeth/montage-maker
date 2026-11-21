import { useCallback, useEffect, useState } from 'react'
import {
  BUILTIN_CAPTURE_PROFILES,
  applyCaptureProfile,
  emptyCaptureProfileStore,
  type CaptureProfile,
  type CaptureProfileApply
} from '../../../shared/captureProfiles'
import { Button, Notice, Select, TextField } from '../ui'
import { onCaptureProfileApplyRequest, takePendingCaptureProfileApply } from '../store/captureProfileActions'

interface Bridge {
  list: () => Promise<unknown>
  save: (preset: unknown) => Promise<unknown>
  remove: (id: string) => Promise<unknown>
  setActive: (id: string | null) => Promise<unknown>
}

type ListReply = {
  ok?: boolean
  reason?: string
  profiles?: CaptureProfile[]
  activeId?: string | null
  startsCapture?: boolean
}

function bridge(): Bridge | null {
  const api = (window as Window & { api?: { captureProfiles?: Bridge } }).api
  return api?.captureProfiles ?? null
}

/**
 * Capture profiles (CAP-profiles / CP-9). Lists builtins + customs, Apply loads the setup into this panel only —
 * it never calls Record / capture:start. Builtins always show from shared code; customs need the main-process store.
 */
export function CaptureProfilesPanel(): React.JSX.Element {
  const [profiles, setProfiles] = useState<CaptureProfile[]>(() => [...BUILTIN_CAPTURE_PROFILES])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [selected, setSelected] = useState(BUILTIN_CAPTURE_PROFILES[0]?.id ?? '')
  const [applied, setApplied] = useState<CaptureProfileApply | null>(null)
  const [error, setError] = useState('')
  const [saveName, setSaveName] = useState('')
  const [locked, setLocked] = useState(false)
  const [storeReady, setStoreReady] = useState(false)

  const refresh = useCallback(async () => {
    const api = bridge()
    if (!api) {
      // Builtins still work offline; save/remove stay disabled until the bridge is present.
      setProfiles([...BUILTIN_CAPTURE_PROFILES])
      setStoreReady(false)
      setError('')
      return
    }
    setError('')
    try {
      const r = (await api.list()) as ListReply
      if (r?.ok === false) {
        setLocked(/locked/i.test(r.reason ?? ''))
        setError(r.reason || 'Could not load capture profiles.')
        setProfiles([...BUILTIN_CAPTURE_PROFILES])
        setStoreReady(false)
        return
      }
      setLocked(false)
      setStoreReady(true)
      const list = Array.isArray(r.profiles) && r.profiles.length ? r.profiles : [...BUILTIN_CAPTURE_PROFILES]
      setProfiles(list)
      setActiveId(typeof r.activeId === 'string' ? r.activeId : null)
      setSelected((prev) => (prev && list.some((p) => p.id === prev) ? prev : list[0]?.id ?? ''))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load capture profiles.')
      setProfiles([...BUILTIN_CAPTURE_PROFILES])
      setStoreReady(false)
    }
  }, [])

  const applyId = useCallback(
    async (id: string) => {
      if (!id) return
      setError('')
      const withCustoms = {
        ...emptyCaptureProfileStore(),
        profiles: profiles.filter((p) => !p.builtin),
        activeId
      }
      const result = applyCaptureProfile(withCustoms, id)
      if (!result.ok) {
        setError(result.error)
        setApplied(null)
        return
      }
      if (result.startsCapture !== false) {
        setError('Applying a profile must never start recording.')
        return
      }
      setApplied(result)
      setSelected(id)
      const api = bridge()
      if (!api) return // applied locally; remembering the choice needs the store
      try {
        const r = (await api.setActive(id)) as ListReply
        if (r?.ok === false) {
          setError(r.reason || 'Could not remember the profile.')
          return
        }
        if (r.startsCapture === true) {
          setError('Applying a profile must never start recording.')
          return
        }
        if (Array.isArray(r.profiles) && r.profiles.length) setProfiles(r.profiles)
        setActiveId(typeof r.activeId === 'string' ? r.activeId : id)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not remember the profile.')
      }
    },
    [activeId, profiles]
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const run = (): void => {
      const id = takePendingCaptureProfileApply()
      if (id) void applyId(id)
    }
    run()
    return onCaptureProfileApplyRequest(run)
  }, [applyId])

  const saveCustom = async (): Promise<void> => {
    const api = bridge()
    if (!api || locked) {
      setError('Unlock Montage Mirage to save capture profiles.')
      return
    }
    const base = applied?.settings ?? profiles.find((p) => p.id === selected)
    if (!base) {
      setError('Apply a profile first, or choose one to copy.')
      return
    }
    const name = saveName.trim()
    if (!name) {
      setError('Give the custom profile a name.')
      return
    }
    const id = `custom-${Date.now().toString(36)}`
    const source = 'source' in base && base.source ? base.source : { kind: 'monitor' as const }
    const quality = 'quality' in base && base.quality ? base.quality : {}
    const audioTracks = 'audioTracks' in base && Array.isArray(base.audioTracks) ? base.audioTracks : []
    const cursor = 'cursor' in base && base.cursor ? base.cursor : 'show'
    const hotkeys = 'hotkeys' in base && base.hotkeys ? base.hotkeys : {}
    const destination = 'destination' in base && base.destination ? base.destination : 'library'
    try {
      const r = (await api.save({
        id,
        name,
        source,
        quality,
        audioTracks,
        cursor,
        hotkeys,
        destination
      })) as ListReply
      if (r?.ok === false) {
        setError(r.reason || 'Could not save the profile.')
        return
      }
      setSaveName('')
      if (Array.isArray(r.profiles) && r.profiles.length) {
        setProfiles(r.profiles)
        setSelected(id)
      } else await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the profile.')
    }
  }

  const removeSelected = async (): Promise<void> => {
    const api = bridge()
    const p = profiles.find((x) => x.id === selected)
    if (!api || !p || p.builtin || locked) return
    try {
      const r = (await api.remove(p.id)) as ListReply
      if (r?.ok === false) {
        setError(r.reason || 'Could not remove the profile.')
        return
      }
      setApplied(null)
      if (Array.isArray(r.profiles) && r.profiles.length) {
        setProfiles(r.profiles)
        setSelected(r.profiles[0]?.id ?? '')
        setActiveId(typeof r.activeId === 'string' ? r.activeId : null)
      } else await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove the profile.')
    }
  }

  const selectedProfile = profiles.find((p) => p.id === selected) ?? null

  return (
    <section className="capture-profiles" data-testid="capture-profiles" data-setting="capture-profiles" aria-label="Capture profiles">
      <h3 className="settings-subhead">Capture profiles</h3>
      <p className="hint">Apply loads a setup only — Record starts separately.</p>
      {error ? <Notice tone="warn">{error}</Notice> : null}
      {locked ? <Notice tone="warn">Unlock Montage Mirage to load or save capture profiles.</Notice> : null}
      <Select
        label="Profile"
        value={selected}
        options={profiles.map((p) => ({
          value: p.id,
          label: p.builtin ? p.name : `${p.name} (custom)`
        }))}
        onChange={setSelected}
        disabled={profiles.length === 0}
      />
      {selectedProfile ? (
        <p className="muted" data-testid="capture-profile-summary">
          {selectedProfile.source.kind}
          {selectedProfile.quality.fps ? ` · ${selectedProfile.quality.fps} fps` : ''}
          {` · cursor ${selectedProfile.cursor}`}
          {` · ${selectedProfile.destination}`}
          {selectedProfile.audioTracks.length
            ? ` · ${selectedProfile.audioTracks.length} audio track${selectedProfile.audioTracks.length === 1 ? '' : 's'}`
            : ''}
        </p>
      ) : null}
      <div className="row wrap" style={{ gap: 8 }}>
        <Button type="button" kind="primary" data-testid="capture-profile-apply" disabled={!selected} onClick={() => void applyId(selected)}>
          Apply
        </Button>
        <Button type="button" disabled={!selectedProfile || selectedProfile.builtin || locked || !storeReady} onClick={() => void removeSelected()}>
          Remove custom
        </Button>
      </div>
      {applied ? (
        <Notice tone="accent" testId="capture-profile-applied">
          Applied {applied.profile.name}. {applied.notice} Recording has not started.
        </Notice>
      ) : null}
      <div className="row wrap" style={{ gap: 8, alignItems: 'end' }}>
        <TextField label="Save as custom" value={saveName} onChange={setSaveName} placeholder="Name" disabled={locked || !storeReady} />
        <Button type="button" data-testid="capture-profile-save" disabled={locked || !storeReady || !saveName.trim()} onClick={() => void saveCustom()}>
          Save
        </Button>
      </div>
    </section>
  )
}
