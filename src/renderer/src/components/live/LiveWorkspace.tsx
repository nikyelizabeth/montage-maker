import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Badge, Button, ErrorNotice, ListRow, Section, Select, SegmentedControl, Slider, TextField } from '../../ui'
import { CaptureRecordIndicator } from '../CaptureRecordIndicator'
import { liveService } from '../../store/liveService'
import { isMicRunning, liveInputs, startMic, stopAllMics, stopMic } from '../../store/liveAudioCapture'
import { refreshCaptureUiSession, useCaptureUiSession } from '../../store/captureUiSession'
import { LIVE_LAYOUTS, liveSceneRects, type LiveLayoutId, type LiveSceneSet, type LiveSourceKind } from '../../../../shared/live/scene'
import { addScene, addSource, removeScene, renameScene, setSceneLayout, setSourceAudio, toggleSceneSource } from '../../../../shared/live/sceneEdit'

/**
 * Live workspace (LIVE-scenes-sources-ui cp2, dark behind the `liveStudio` flag): scene list, layout picker,
 * source rows (mute / gain / sync) and a program preview of the layout geometry. Start/Stop go through the gated
 * live IPC over the shared capture controller; the shared CaptureRecordIndicator shows the one-click Stop. The
 * preview shows layout boxes only: there is no compositor stream yet, so no fake picture is drawn.
 */
const PREVIEW_W = 320
const PREVIEW_H = 180
const KINDS: { value: LiveSourceKind; label: string }[] = [
  { value: 'camera', label: 'Camera' },
  { value: 'display', label: 'Display' },
  { value: 'window', label: 'Window' },
  { value: 'image', label: 'Image' },
  { value: 'text', label: 'Text' }
]

const api = (): typeof liveService => liveService

export function LiveWorkspace(): React.JSX.Element {
  const rec = useCaptureUiSession()
  const [set, setSet] = useState<LiveSceneSet | null>(null)
  const [sceneId, setSceneId] = useState<string | null>(null)
  const [newKind, setNewKind] = useState<LiveSourceKind>('camera')
  const [newLabel, setNewLabel] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(true)
  const [, setTick] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 100)
    return () => clearInterval(t)
  }, [])
  useEffect(() => () => stopAllMics(), [])

  useEffect(() => {
    api().scenesLoad().then((s) => {
      const loaded = s as LiveSceneSet
      setSet(loaded)
      setSceneId(loaded.scenes[0]?.id ?? null)
    }).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Live Studio is not available.'))
  }, [])

  const scene = useMemo(() => set?.scenes.find((s) => s.id === sceneId) ?? null, [set, sceneId])
  const rects = useMemo(() => (scene ? liveSceneRects(scene, PREVIEW_W, PREVIEW_H) : []), [scene])

  const apply = useCallback((r: { set: LiveSceneSet; error: string | null }) => {
    setError(r.error)
    if (r.error === null) { setSet(r.set); setSaved(false) }
  }, [])
  const edit = (next: LiveSceneSet): void => { setSet(next); setSaved(false); setError(null) }

  const save = async (): Promise<void> => {
    if (!set) return
    const r = (await api().scenesSave(set, true)) as { ok: boolean; error?: string }
    if (r.ok) { setSaved(true); setError(null) } else setError(r.error ?? 'Could not save the scenes.')
  }
  const start = async (): Promise<void> => {
    if (!set) return
    const r = (await api().programStart(set, sceneId ?? undefined, true)) as { error?: string }
    setError(r.error ?? null)
    await refreshCaptureUiSession()
  }
  const stop = async (): Promise<void> => {
    await api().programStop()
    await refreshCaptureUiSession()
  }

  if (!set) return <div className="ui-hint" role="status">{error ?? 'Loading Live…'}</div>

  return (
    <div data-testid="live-workspace" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 200px) minmax(0, 1fr) minmax(0, 340px)', overflow: 'auto', boxSizing: 'border-box', gap: 'var(--space-3, 12px)', padding: 'var(--space-3, 12px)', height: '100%' }}>
      <Section title="Scenes" actions={<Button data-testid="live-add-scene" onClick={() => { const r = addScene(set, ''); apply(r); if (!r.error) setSceneId(r.set.scenes[r.set.scenes.length - 1]!.id) }}>Add scene</Button>}>
        <div role="list" aria-label="Scenes">
          {set.scenes.length === 0 ? <div className="ui-hint">No scenes yet. Add one to start.</div> : null}
          {set.scenes.map((s) => (
            <ListRow key={s.id} selected={s.id === sceneId} current={s.id === sceneId} onClick={() => setSceneId(s.id)}>
              {s.name}
            </ListRow>
          ))}
        </div>
        {scene ? (
          <>
            <TextField label="Scene name" value={scene.name} onChange={(v) => edit(renameScene(set, scene.id, v))} />
            <Button kind="danger" onClick={() => { edit(removeScene(set, scene.id)); setSceneId(set.scenes.find((s) => s.id !== scene.id)?.id ?? null) }}>Delete scene</Button>
          </>
        ) : null}
      </Section>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3, 12px)' }}>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <Badge tone={rec.recording ? 'error' : 'neutral'}>{rec.recording ? '● Recording program' : 'Not recording'}</Badge>
          <CaptureRecordIndicator />
          {rec.recording ? (
            <Button kind="primary" data-testid="live-stop" onClick={() => void stop()}>Stop</Button>
          ) : (
            <Button kind="primary" data-testid="live-record" disabled={!scene} onClick={() => void start()}>Record program</Button>
          )}
          <Button data-testid="live-save" disabled={saved} onClick={() => void save()}>{saved ? 'Saved' : 'Save scenes'}</Button>
        </div>
        {error ? <ErrorNotice>{error}</ErrorNotice> : null}
        <div
          data-testid="live-preview"
          role="img"
          aria-label={scene ? `Program layout: ${LIVE_LAYOUTS.find((l) => l.id === scene.layout.id)?.label}, ${scene.sources.length} sources` : 'No scene selected'}
          style={{ position: 'relative', width: PREVIEW_W, height: PREVIEW_H, background: 'var(--panel-2)', border: 'var(--border-thin) solid var(--border)' }}
        >
          {rects.map((r, i) => (
            <div
              key={i}
              style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, boxSizing: 'border-box', border: 'var(--border-thin) solid var(--accent)', background: 'var(--surface-raised)', color: 'var(--text)', fontSize: 11, overflow: 'hidden' }}
            >
              {set.sources.find((s) => s.id === scene?.sources[i])?.label}
            </div>
          ))}
        </div>
        {scene ? (
          <SegmentedControl
            label="Layout"
            value={scene.layout.id}
            items={LIVE_LAYOUTS}
            onChange={(v: LiveLayoutId) => apply(setSceneLayout(set, scene.id, v))}
          />
        ) : null}
      </div>

      <Section title="Sources">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
          <Select label="Kind" value={newKind} onChange={(v) => setNewKind(v as LiveSourceKind)} options={KINDS} />
          <TextField label="Name" value={newLabel} onChange={setNewLabel} />
          <Button data-testid="live-add-source" onClick={() => { apply(addSource(set, newKind, newLabel)); setNewLabel('') }}>Add</Button>
        </div>
        {set.sources.length === 0 ? <div className="ui-hint">No sources yet.</div> : null}
        {set.sources.map((s) => (
          <div key={s.id} data-testid={`live-source-${s.id}`} style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingBlock: 6 }}>
            <div className="row" style={{ gap: 8, alignItems: 'center' }}>
              <strong>{s.label}</strong> <span className="ui-hint">{s.kind}</span>
              {scene ? (
                <Button selected={scene.sources.includes(s.id)} onClick={() => apply(toggleSceneSource(set, scene.id, s.id))}>
                  {scene.sources.includes(s.id) ? 'In scene' : 'Add to scene'}
                </Button>
              ) : null}
            </div>
            {s.kind === 'camera' || s.kind === 'display' || s.kind === 'window' ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <Button selected={s.muted === true} tone="warn" onClick={() => edit(setSourceAudio(set, s.id, { muted: !s.muted }))}>Mute</Button>
                <Slider label="Gain (dB)" min={-60} max={12} step={1} value={s.gainDb ?? 0} onChange={(v) => edit(setSourceAudio(set, s.id, { gainDb: v }))} />
                <Slider label="Sync (ms)" min={-500} max={500} step={5} value={s.syncMs ?? 0} onChange={(v) => edit(setSourceAudio(set, s.id, { syncMs: v }))} />
                <Button
                  data-testid={`live-mic-${s.id}`}
                  selected={isMicRunning(s.id)}
                  onClick={() => {
                    if (isMicRunning(s.id)) { stopMic(s.id); setTick((t) => t + 1); return }
                    void startMic(s.id, { muted: s.muted === true, gainDb: s.gainDb ?? 0, syncMs: s.syncMs ?? 0 }).then((err) => { setError(err); setTick((t) => t + 1) })
                  }}
                >{isMicRunning(s.id) ? 'Mic on' : 'Use microphone'}</Button>
                {isMicRunning(s.id) ? (
                  <div data-testid={`live-meter-${s.id}`} role="meter" aria-label={`${s.label} level`} aria-valuemin={0} aria-valuemax={1} aria-valuenow={Math.min(1, liveInputs.meter(s.id).peak)} style={{ width: 120, height: 8, background: 'var(--panel-2)', border: 'var(--border-thin) solid var(--border)' }}>
                    <div style={{ width: `${Math.min(1, liveInputs.meter(s.id).held) * 100}%`, height: '100%', background: 'var(--accent)' }} />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ))}
      </Section>
    </div>
  )
}

export function mountLiveWorkspace(): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <LiveWorkspace />
    </StrictMode>
  )
}
