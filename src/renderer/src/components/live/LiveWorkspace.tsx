import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Badge, Button, Checkbox, ErrorNotice, ListRow, Notice, Popover, Section, Select, SegmentedControl, Slider, TextField } from '../../ui'
import { CaptureRecordIndicator } from '../CaptureRecordIndicator'
import { liveService } from '../../store/liveService'
import { useFaceModel } from './useFaceModel'
import { registerCommands } from '../../store/commands'
import { isMicRunning, liveInputs, startMic, stopAllMics, stopMic } from '../../store/liveAudioCapture'
import { refreshCaptureUiSession, useCaptureUiSession } from '../../store/captureUiSession'
import type { LivePictureFrame } from '../../../../shared/live/compositor'
import { LIVE_FILTER_CATALOGUE, cloneSceneSet, popLiveUndo, pushLiveUndo, type LiveFilterOpId } from '../../../../shared/live/filters'
import { createRendererLiveTracker } from '../../store/liveTracker'
import { LiveEffectsHost, setSourceBackground, setSourceFraming } from '../../../../shared/live/effects'
import { cleanLiveBackground } from '../../../../shared/live/background'
import { cleanLiveFraming } from '../../../../shared/live/framing'
import {
  composeAuthorizedLiveProgram,
  ensurePrivacySafeScene,
  idlePrivacyCurtain,
  isPrivacySafeSlate,
  isPrivacySystemScene,
  LIVE_PRIVACY_SAFE_SLATE_RGB,
  LIVE_PRIVACY_SLATE_FG,
  LIVE_PRIVACY_SLATE_SUBTITLE,
  LIVE_PRIVACY_SLATE_TITLE,
  LiveOutputFrameQueue,
  privacyCurtainActivationMessage,
  type LivePrivacyCurtainState
} from '../../../../shared/live/privacyCurtain'
import { LIVE_LAYOUTS, liveSceneRects, type LiveLayoutId, type LiveSceneSet, type LiveSourceKind } from '../../../../shared/live/scene'
import {
  addScene,
  addSource,
  addSourceFilter,
  bypassSourceFilter,
  removeScene,
  removeSourceFilter,
  renameScene,
  reorderSourceFilter,
  resetSourceFilters,
  setSceneLayout,
  setSourceAudio,
  setSourceFilterParam,
  toggleSceneSource
} from '../../../../shared/live/sceneEdit'
import {
  LIVE_TEMPLATE_LIST,
  applyLiveTemplate,
  defaultLiveBrandStyle,
  type LiveTemplateId
} from '../../../../shared/live/templates'
import { ObsImportPanel } from './ObsImportPanel'
import { BroadcastPanel } from './BroadcastPanel'
import { ChatPanel } from './ChatPanel'
import { GuestsSection } from './GuestsPanel'
import { ReplaySection, saveLiveReplayFromPad } from './ReplayPanel'
import { LiveCaptionsSection } from './CaptionsPanel'
import { StreamHealthPanel } from './StreamHealthPanel'
import { LiveSetupWizard } from './LiveSetupWizard'
import { SchedulePanel } from './SchedulePanel'
import { SwitchRulesPanel } from './SwitchRulesPanel'
import { applyOperatorSceneTake } from './operatorSceneTake'
import { GraphicsPanel } from './GraphicsPanel'
import { SoundboardPanel } from './SoundboardPanel'
import { createFacadePlayer, createMediaElementFacade, type PadAudioElement } from '../../../../shared/live/soundboardRuntime'
import { mediaUrl } from '../../util'
import {
  defaultSwitchConfig, disarmSwitch, initialSwitchState, manualOverride, rearmSwitch,
  type LiveSwitchConfig, type LiveSwitchState
} from '../../../../shared/live/switchRules'
import { runSwitchTick } from '../../../../shared/live/switchLoop'

type LiveFrameHook = {
  __mmLiveSetFrames?: (frames: LivePictureFrame[]) => void
  __mmLiveLastCompose?: { painted: string[]; skipped: string[]; meanSample: number; curtain?: boolean; safeSlate?: boolean }
  __mmLiveAddSource?: (kind: LiveSourceKind, label?: string) => void
  __mmLiveAuthorizeBrowser?: (sourceId: string, url: string) => Promise<string | null>
  __mmLiveDebugSet?: () => LiveSceneSet | null
  __mmLiveToggleCurtain?: () => Promise<boolean>
  __mmLiveCurtainActive?: () => boolean
}

/**
 * Live workspace (dark behind `liveStudio`): scenes, sources, layout preview, per-source filter Inspector
 * (LIVE-filters), sandboxed browser sources (LIVE-browser), and privacy curtain (LIVE-privacy / LV-7).
 * Start/Stop use gated live IPC over the shared CaptureController; the curtain hides capture frames before
 * preview/program output and never disables Stop.
 */
const PREVIEW_W = 320
const PREVIEW_H = 180
const KINDS: { value: LiveSourceKind; label: string }[] = [
  { value: 'camera', label: 'Camera' },
  { value: 'display', label: 'Display' },
  { value: 'window', label: 'Window' },
  { value: 'image', label: 'Image' },
  { value: 'text', label: 'Text' },
  { value: 'browser', label: 'Browser' }
]

const api = (): typeof liveService => liveService

function CountdownSlider({ active, value, onChange }: { active: boolean; value: number; onChange: (v: number) => void }): React.JSX.Element | null {
  return active ? <Slider label="Countdown (sec)" min={1} max={3600} step={1} value={value} onChange={onChange} /> : null
}

function TemplateNote({ text }: { text: string | null }): React.JSX.Element | null {
  return text ? <ErrorNotice>{text}</ErrorNotice> : null
}

/** The program preview: composed canvas (when frames exist or the privacy curtain is on), the curtain slate label, or the layout boxes. */
function LivePreview({ curtainActive, scene, set, frames, rects, canvasRef }: {
  curtainActive: boolean
  scene: LiveSceneSet['scenes'][number] | null
  set: LiveSceneSet
  frames: LivePictureFrame[]
  rects: ReturnType<typeof liveSceneRects>
  canvasRef: React.RefObject<HTMLCanvasElement | null>
}): React.JSX.Element {
  return (
    <div
      data-testid="live-preview"
      role="img"
      aria-label={curtainActive ? `${LIVE_PRIVACY_SLATE_TITLE}. ${LIVE_PRIVACY_SLATE_SUBTITLE}` : scene ? `Program layout: ${LIVE_LAYOUTS.find((l) => l.id === scene.layout.id)?.label}, ${scene.sources.length} sources` : 'No scene selected'}
      style={{ position: 'relative', width: PREVIEW_W, height: PREVIEW_H, background: curtainActive ? `rgb(${LIVE_PRIVACY_SAFE_SLATE_RGB.join(',')})` : 'var(--panel-2)', border: 'var(--border-thin) solid var(--border)' }} /* design-check-allow: privacy slate RGB from shared contract */
    >
      {frames.length > 0 || curtainActive ? (
        <canvas
          ref={canvasRef}
          data-testid="live-preview-canvas"
          width={PREVIEW_W}
          height={PREVIEW_H}
          style={{ position: 'absolute', inset: 0, width: PREVIEW_W, height: PREVIEW_H }}
        />
      ) : null}
      {curtainActive ? (
        <div
          data-testid="live-privacy-slate-label"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            color: LIVE_PRIVACY_SLATE_FG,
            textAlign: 'center',
            pointerEvents: 'none',
            zIndex: 1
          }}
        >
          <div style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.1 }}>{LIVE_PRIVACY_SLATE_TITLE}</div>{/* design-check-allow: privacy slate display size */}
          <div style={{ fontSize: 16, fontWeight: 400, lineHeight: 1.2, opacity: 0.92 }}>{LIVE_PRIVACY_SLATE_SUBTITLE}</div>{/* design-check-allow: privacy slate subtitle size */}
        </div>
      ) : (
        rects.map((r, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: r.x,
              top: r.y,
              width: r.w,
              height: r.h,
              boxSizing: 'border-box',
              border: 'var(--border-thin) solid var(--accent)',
              background: frames.length > 0 ? 'transparent' : 'var(--surface-raised)',
              color: 'var(--text)',
              fontSize: 'var(--font-xs)',
              overflow: 'hidden',
              pointerEvents: 'none'
            }}
          >
            {set.sources.find((s) => s.id === scene?.sources[i])?.label}
          </div>
        ))
      )}
    </div>
  )
}

/**
 * Auto-switch evaluator (LV-8): only while armed. Reads existing mic meters; the privacy curtain counts as locked.
 * No OS focused-app API exists in this build, so app rules see '' and never fire. Never starts Go Live or any network.
 */
function useAutoSwitch({ switchCfg, switchState, setSwitchState, setSceneId, setRef, curtainRef }: {
  switchCfg: LiveSwitchConfig
  switchState: LiveSwitchState
  setSwitchState: (s: LiveSwitchState) => void
  setSceneId: (id: string) => void
  setRef: React.MutableRefObject<LiveSceneSet | null>
  curtainRef: React.MutableRefObject<LivePrivacyCurtainState>
}): void {
  const switchRef = useRef({ cfg: switchCfg, state: switchState })
  switchRef.current = { cfg: switchCfg, state: switchState }
  const activityRef = useRef(false)
  useEffect(() => {
    if (!switchState.armed) return
    const mark = (): void => { activityRef.current = true }
    window.addEventListener('pointerdown', mark)
    window.addEventListener('keydown', mark)
    const t = setInterval(() => {
      const cur = switchRef.current
      const sources = setRef.current?.sources ?? []
      const peaks: Record<string, number> = {}
      for (const s of sources) if (isMicRunning(s.id)) peaks[s.id] = liveInputs.meter(s.id).peak
      const activity = activityRef.current
      activityRef.current = false
      const r = runSwitchTick({
        nowMs: Date.now(), cfg: cur.cfg, state: cur.state,
        sceneIds: (setRef.current?.scenes ?? []).map((s) => s.id),
        peaks, focusedApp: '', activity, locked: curtainRef.current.active,
        takeScene: (id) => { setSceneId(id); return true }
      })
      switchRef.current = { cfg: cur.cfg, state: r.state }
      setSwitchState(r.state)
    }, 250)
    return () => {
      clearInterval(t)
      window.removeEventListener('pointerdown', mark)
      window.removeEventListener('keydown', mark)
    }
  }, [switchState.armed])
}

export function LiveWorkspace(): React.JSX.Element {
  const rec = useCaptureUiSession()
  const [set, setSet] = useState<LiveSceneSet | null>(null)
  const [sceneId, setSceneId] = useState<string | null>(null)
  const [newKind, setNewKind] = useState<LiveSourceKind>('camera')
  const [newLabel, setNewLabel] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(true)
  const [sourceId, setSourceId] = useState<string | null>(null)
  const [undoStack, setUndoStack] = useState<LiveSceneSet[]>([])
  // Auto-switch rules (LV-8): config + armed state. Manual scene picks disarm automation until Re-arm.
  const [switchCfg, setSwitchCfg] = useState<LiveSwitchConfig>(defaultSwitchConfig)
  const [switchCfgUndo, setSwitchCfgUndo] = useState<LiveSwitchConfig[]>([])
  const [switchState, setSwitchState] = useState<LiveSwitchState>(() => initialSwitchState(Date.now(), false))
  const [addFilterOp, setAddFilterOp] = useState<LiveFilterOpId>('geometry.crop')
  const [templateId, setTemplateId] = useState<LiveTemplateId>('starting-soon')
  const [countdownSec, setCountdownSec] = useState(300)
  const [templateNote, setTemplateNote] = useState<string | null>(null)
  const { faceModel, downloadFaceModel } = useFaceModel(setError)
  const [browserUrlDraft, setBrowserUrlDraft] = useState('')
  const [curtain, setCurtain] = useState<LivePrivacyCurtainState>(() => idlePrivacyCurtain())
  const [curtainNote, setCurtainNote] = useState<string | null>(null)
  const [notifyWarn, setNotifyWarn] = useState<string | null>(null)
  const [obsImportOpen, setObsImportOpen] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  /** Live program record (CaptureController via live IPC). Kept local so Stop stays one-click even if the screen-capture UI session lags. */
  const [programRecording, setProgramRecording] = useState(false)
  const [, setTick] = useState(0)
  const [frames, setFrames] = useState<LivePictureFrame[]>([])
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  // Segmentation stays deferred. The face tracker exists only when the verified face model is installed; otherwise enabling
  // Auto-framing shows an honest notice. Frames go to the local tracker worker only.
  const liveTracker = useMemo(
    () => (faceModel === 'installed' ? createRendererLiveTracker({ track: (f) => api().track(f) }) : null),
    [faceModel]
  )
  // Pad playback: media elements (browser pipeline, off the RT audio thread; never starts the audio service).
  const padPlayer = useMemo(() => createFacadePlayer(createMediaElementFacade(() => new Audio() as PadAudioElement, mediaUrl)), [])
  const effectsHost = useMemo(() => new LiveEffectsHost({ segmenter: null, tracker: liveTracker }), [liveTracker])
  const sourceKindsRef = useRef<Map<string, string>>(new Map())
  // A Library image source is never sent to the tracker (protected media never leaves the protected paths).
  const effectsForCompose = useMemo(
    () => ({
      apply: (id: string, rgba: Uint8ClampedArray | Uint8Array, w: number, h: number): void => {
        liveTracker?.setBlocked(sourceKindsRef.current.get(id) === 'image')
        effectsHost.apply(id, rgba, w, h)
      }
    }),
    [effectsHost, liveTracker]
  )
  useEffect(() => () => { liveTracker?.reset(); void api().trackStop().catch(() => {}) }, [liveTracker])
  const outputQueue = useMemo(() => new LiveOutputFrameQueue(), [])
  const setRef = useRef<LiveSceneSet | null>(null)
  const sceneIdRef = useRef<string | null>(null)
  const curtainRef = useRef(curtain)
  setRef.current = set
  sceneIdRef.current = sceneId
  curtainRef.current = curtain

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 100)
    return () => clearInterval(t)
  }, [])
  useEffect(() => () => stopAllMics(), [])

  // Auto-switch evaluator (LV-8): only while armed. Reads existing mic meters; the privacy curtain counts as locked.
  // No OS focused-app API exists in this build, so app rules see '' and never fire. Never starts Go Live or any network.
  useAutoSwitch({ switchCfg, switchState, setSwitchState, setSceneId, setRef, curtainRef })

  useEffect(() => {
    let cancelled = false
    api().scenesLoad().then((s) => {
      if (cancelled) return
      // Do not clobber in-session edits if load resolves late (harness / slow IPC).
      if (setRef.current !== null) return
      const loaded = s as LiveSceneSet
      setSet(loaded)
      setSceneId(loaded.scenes[0]?.id ?? null)
      setSourceId(loaded.sources[0]?.id ?? null)
    }).catch((e: unknown) => {
      if (!cancelled) setError(e instanceof Error ? e.message : 'Live Studio is not available.')
    })
    return () => { cancelled = true }
  }, [])

  // Test / harness hooks: fixture frames + add source by kind (avoids flaky controlled Kind Select in checks).
  useEffect(() => {
    const w = window as Window & LiveFrameHook
    w.__mmLiveSetFrames = (next) => setFrames(Array.isArray(next) ? next : [])
    return () => {
      delete w.__mmLiveSetFrames
      delete w.__mmLiveLastCompose
      delete w.__mmLiveAddSource
    }
  }, [])

  useEffect(() => {
    const w = window as Window & LiveFrameHook
    w.__mmLiveAddSource = (kind, label) => {
      const cur = setRef.current
      if (!cur) return
      const r = addSource(cur, kind, label ?? kind)
      setError(r.error)
      if (r.error === null) {
        setRef.current = r.set
        setSet(r.set)
        setSaved(false)
        const added = r.set.sources[r.set.sources.length - 1]
        if (added) setSourceId(added.id)
      }
    }
    w.__mmLiveAuthorizeBrowser = async (sourceId, url) => {
      const cur = setRef.current
      if (!cur) return 'not ready'
      try {
        const r = (await api().browserAuthorize(cur, sourceId, url, true)) as { ok: boolean; error?: string; set?: LiveSceneSet }
        if (!r.ok) { setError(r.error ?? 'Could not authorize that address.'); return r.error ?? 'authorize failed' }
        if (r.set) {
          setRef.current = r.set
          setSet(r.set)
          setSaved(true)
          setBrowserUrlDraft(r.set.sources.find((x) => x.id === sourceId)?.browserUrl ?? url)
        }
        setError(null)
        return null
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Could not authorize that address.'
        setError(msg)
        return msg
      }
    }
    w.__mmLiveDebugSet = () => setRef.current
    return () => {
      delete w.__mmLiveAddSource
      delete w.__mmLiveAuthorizeBrowser
      delete w.__mmLiveDebugSet
    }
  }, [])

  const scene = useMemo(() => set?.scenes.find((s) => s.id === sceneId) ?? null, [set, sceneId])
  const selected = useMemo(() => set?.sources.find((s) => s.id === sourceId) ?? null, [set, sourceId])
  const rects = useMemo(() => (scene ? liveSceneRects(scene, PREVIEW_W, PREVIEW_H) : []), [scene])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !set || !scene || (frames.length === 0 && !curtain.active)) {
      const w = window as Window & LiveFrameHook
      if (frames.length === 0 && !curtain.active) delete w.__mmLiveLastCompose
      return
    }
    effectsHost.sync(set)
    sourceKindsRef.current = new Map(set.sources.map((s) => [s.id, s.kind]))
    if (curtain.active) liveTracker?.reset()
    const composed = composeAuthorizedLiveProgram(
      curtain,
      scene,
      set.sources,
      frames,
      PREVIEW_W,
      PREVIEW_H,
      {
        backend: 'preview-canvas',
        effects: effectsForCompose,
        nowMs: Date.now(),
        queue: outputQueue
      }
    )
    canvas.width = PREVIEW_W
    canvas.height = PREVIEW_H
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const pixels = new Uint8ClampedArray(composed.rgba)
      const img = new ImageData(pixels, composed.width, composed.height)
      ctx.putImageData(img, 0, 0)
    }
    let sum = 0
    const n = Math.min(composed.rgba.length, 64)
    for (let i = 0; i < n; i++) sum += composed.rgba[i]!
    ;(window as Window & LiveFrameHook).__mmLiveLastCompose = {
      painted: composed.painted,
      skipped: composed.skipped,
      meanSample: n ? sum / n : 0,
      curtain: composed.auth.curtain,
      safeSlate: isPrivacySafeSlate(composed.rgba)
    }
  }, [set, scene, frames, effectsHost, effectsForCompose, liveTracker, curtain, outputQueue])

  const togglePrivacyCurtain = useCallback(async (reason: 'hotkey' | 'command' = 'command'): Promise<boolean> => {
    const cur = setRef.current
    if (!cur) return false
    const nextActive = !curtainRef.current.active
    let working = cur
    let safeId = curtainRef.current.safeSceneId
    if (nextActive) {
      const ensured = ensurePrivacySafeScene(working)
      working = ensured.set
      safeId = ensured.safeSceneId
      if (ensured.created) {
        setRef.current = working
        setSet(working)
        setSaved(false)
      }
      outputQueue.clear()
    }
    try {
      const r = (await api().privacySet(nextActive, true, {
        safeSceneId: safeId ?? 'live-privacy-safe',
        currentSceneId: sceneIdRef.current,
        reason
      })) as { privacy: LivePrivacyCurtainState }
      setCurtain(r.privacy)
      if (r.privacy.active && r.privacy.safeSceneId) {
        setSceneId(r.privacy.safeSceneId)
        const safeName = working.scenes.find((s) => s.id === r.privacy.safeSceneId)?.name ?? LIVE_PRIVACY_SLATE_TITLE
        const restoreName = r.privacy.previousSceneId
          ? (working.scenes.find((s) => s.id === r.privacy.previousSceneId)?.name ?? null)
          : null
        setCurtainNote(privacyCurtainActivationMessage(safeName, restoreName))
      } else if (!r.privacy.active && r.privacy.previousSceneId) {
        setSceneId(r.privacy.previousSceneId)
        setCurtainNote(null)
      } else {
        setCurtainNote(null)
      }
      return r.privacy.active
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Privacy curtain is not available.')
      return curtainRef.current.active
    }
  }, [outputQueue])

  useEffect(() => registerCommands({
    'live.privacyCurtain': {
      run: () => { void togglePrivacyCurtain('command') },
      checked: () => curtainRef.current.active
    }
  }), [togglePrivacyCurtain])

  useEffect(() => {
    const w = window as Window & LiveFrameHook
    w.__mmLiveToggleCurtain = async () => togglePrivacyCurtain('hotkey')
    w.__mmLiveCurtainActive = () => curtainRef.current.active
    return () => {
      delete w.__mmLiveToggleCurtain
      delete w.__mmLiveCurtainActive
    }
  }, [togglePrivacyCurtain])

  const remember = useCallback((current: LiveSceneSet) => {
    setUndoStack((h) => pushLiveUndo(h, cloneSceneSet(current)))
  }, [])

  const apply = useCallback((r: { set: LiveSceneSet; error: string | null }, before?: LiveSceneSet) => {
    setError(r.error)
    if (r.error === null) {
      if (before) remember(before)
      setSet(r.set)
      setSaved(false)
    }
  }, [remember])
  const edit = (next: LiveSceneSet, before?: LiveSceneSet): void => {
    if (before) remember(before)
    setSet(next)
    setSaved(false)
    setError(null)
  }
  const undo = (): void => {
    if (!set) return
    const { history, restored } = popLiveUndo(undoStack)
    if (!restored) return
    setUndoStack(history)
    setSet(restored)
    setSaved(false)
    setError(null)
  }

  const save = async (): Promise<void> => {
    if (!set) return
    const r = (await api().scenesSave(set, true)) as { ok: boolean; error?: string }
    if (r.ok) { setSaved(true); setError(null) } else setError(r.error ?? 'Could not save the scenes.')
  }
  const start = async (): Promise<void> => {
    if (!set) return
    const r = (await api().programStart(set, sceneId ?? undefined, true)) as {
      error?: string | null
      notificationWarning?: string
      privacy?: LivePrivacyCurtainState
      session?: { state?: string }
    }
    setError(r.error ?? null)
    setNotifyWarn(r.notificationWarning ?? null)
    if (r.privacy) setCurtain(r.privacy)
    // liveRecord returns error null only when CaptureController is recording; keep Stop visible from that truth.
    setProgramRecording(r.error == null)
    await refreshCaptureUiSession()
  }
  const stop = async (): Promise<void> => {
    const r = (await api().programStop()) as { privacy?: LivePrivacyCurtainState }
    if (r.privacy) setCurtain(r.privacy)
    setNotifyWarn(null)
    setProgramRecording(false)
    await refreshCaptureUiSession()
  }

  const recording = rec.recording || programRecording
  // Operator program cuts share one take helper so auto-switch always disarms (manual wins).
  const takeProgram = (id: string): void => applyOperatorSceneTake(setSwitchState, setSceneId, id)

  if (!set) return <div className="ui-hint" role="status">{error ?? 'Loading Live…'}</div>

  return (
    <div data-testid="live-workspace" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 200px) minmax(0, 1fr) minmax(0, 340px)', overflow: 'auto', boxSizing: 'border-box', gap: 'var(--space-3, 12px)', padding: 'var(--space-3, 12px)', height: '100%' }}>
      <Section title="Scenes" actions={<Button data-testid="live-add-scene" onClick={() => { const r = addScene(set, ''); apply(r); if (!r.error) takeProgram(r.set.scenes[r.set.scenes.length - 1]!.id) }}>Add scene</Button>}>
        <div role="list" aria-label="Scenes">
          {set.scenes.length === 0 ? <div className="ui-hint">No scenes yet. Add one to start.</div> : null}
          {set.scenes.map((s) => {
            const system = isPrivacySystemScene(s, curtain.safeSceneId)
            return (
              <ListRow key={s.id} selected={s.id === sceneId} current={s.id === sceneId} onClick={() => takeProgram(s.id)}>
                {s.name}
                {system ? <Badge tone="neutral">System</Badge> : null}
              </ListRow>
            )
          })}
        </div>
        {scene ? (
          <>
            <TextField label="Scene name" value={scene.name} onChange={(v) => edit(renameScene(set, scene.id, v))} disabled={curtain.active && isPrivacySystemScene(scene, curtain.safeSceneId)} />
            <Button
              kind="danger"
              data-testid="live-delete-scene"
              disabled={curtain.active && isPrivacySystemScene(scene, curtain.safeSceneId)}
              title={curtain.active && isPrivacySystemScene(scene, curtain.safeSceneId) ? 'System privacy scene cannot be deleted while the curtain is on' : undefined}
              onClick={() => {
                edit(removeScene(set, scene.id))
                const next = set.scenes.find((s) => s.id !== scene.id)?.id ?? null
                if (next) takeProgram(next)
                else { setSwitchState((st) => manualOverride(st, null, Date.now())); setSceneId(null) }
              }}
            >Delete scene</Button>
          </>
        ) : null}
        <div data-testid="live-templates" style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <Select
            label="Scene template"
            value={templateId}
            onChange={(v) => setTemplateId(v as LiveTemplateId)}
            options={LIVE_TEMPLATE_LIST.map((t) => ({ value: t.id, label: t.label }))}
          />
          <CountdownSlider active={templateId === 'countdown'} value={countdownSec} onChange={setCountdownSec} />
          <Button
            data-testid="live-apply-template"
            onClick={() => {
              const r = applyLiveTemplate(set, templateId, defaultLiveBrandStyle(), templateId === 'countdown' ? { countdownSec } : {})
              setTemplateNote(r.warnings.length ? r.warnings.join(' ') : r.error)
              apply({ set: r.set, error: r.error }, set)
              if (!r.error && r.sceneId) takeProgram(r.sceneId)
            }}
          >Apply template</Button>
          <Popover label="About scene templates" trigger="?" testId="live-template-help">
            <p className="ui-hint">Adds a new scene and text sources. Existing sources stay; use Undo to reverse. Brand kit colours/fonts apply when a brand kit is available — today the built-in Live style is used.</p>
          </Popover>
          <TemplateNote text={templateNote} />
        </div>
      </Section>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3, 12px)' }}>
        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Badge tone={recording ? 'error' : 'neutral'}>{recording ? '● Recording program' : 'Not recording'}</Badge>
          <CaptureRecordIndicator />
          {recording ? (
            <Button kind="primary" data-testid="live-stop" onClick={() => void stop()}>Stop</Button>
          ) : (
            <Button kind="primary" data-testid="live-record" disabled={!scene} onClick={() => void start()}>Record program</Button>
          )}
          <Button
            data-testid="live-privacy-curtain"
            selected={curtain.active}
            tone={curtain.active ? 'warn' : undefined}
            title={curtain.active ? 'Lift curtain' : 'Privacy curtain'}
            shortcut="Mod+Shift+H"
            onClick={() => void togglePrivacyCurtain('command')}
          >{curtain.active ? 'Lift curtain' : 'Privacy curtain'}</Button>
          {curtain.active ? <span data-testid="live-privacy-badge"><Badge tone="warn">Curtain on</Badge></span> : null}
          <Button data-testid="live-save" disabled={saved} onClick={() => void save()}>{saved ? 'Saved' : 'Save scenes'}</Button>
          <Button
            data-testid="live-obs-import-open"
            title="Import an OBS scene-collection JSON file"
            onClick={() => setObsImportOpen(true)}
          >Import OBS…</Button>
          <Button data-testid="live-undo" disabled={undoStack.length === 0} onClick={undo}>Undo</Button>
        </div>
        <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button data-testid="live-setup-open" title="Test connection and review suggested stream settings" onClick={() => setSetupOpen(true)}>Setup…</Button>
        </div>
        <SwitchRulesPanel
          cfg={switchCfg}
          scenes={set.scenes}
          sources={set.sources}
          armed={switchState.armed}
          locked={curtain.active}
          onChange={(next) => { setSwitchCfgUndo((h) => [...h.slice(-49), switchCfg]); setSwitchCfg(next) }}
          onRearm={() => setSwitchState((st) => rearmSwitch(st, Date.now()))}
          onDisarm={() => setSwitchState((st) => disarmSwitch(st))}
          onUndo={switchCfgUndo.length ? () => { setSwitchCfg(switchCfgUndo[switchCfgUndo.length - 1]!); setSwitchCfgUndo((h) => h.slice(0, -1)) } : undefined}
        />
        <GraphicsPanel
          set={set}
          locked={curtain.active}
          musicStudio={false}
          onApply={(r) => { apply({ set: r.set, error: r.error }, set); if (!r.error && r.sceneId) takeProgram(r.sceneId) }}
        />
        <SoundboardPanel
          locked={curtain.active}
          profileId="main"
          player={padPlayer}
          armed
          onEffect={(e) => {
            if (e.type === 'scene') takeProgram(e.sceneId)
            else if (e.type === 'mute' && set) {
              const src = set.sources.find((s) => s.id === e.sourceId)
              if (src) edit(setSourceAudio(set, src.id, { muted: !src.muted }), set)
            } else if (e.type === 'marker') {
              void liveService.marker({ name: e.label, profileId: 'main' }, true)
            }
            else if (e.type === 'replay' && !curtain.active) void saveLiveReplayFromPad()
          }}
        />
        <BroadcastPanel getCanvas={() => canvasRef.current} />
        <ChatPanel curtainActive={curtain.active} />
        <ReplaySection recording={recording} curtainActive={curtain.active} />
        <GuestsSection curtainActive={curtain.active} />
        <LiveCaptionsSection
          locked={curtain.active}
          sourceProtected={!!scene && scene.sources.some((id) => set.sources.find((s) => s.id === id)?.kind === 'image')}
        />
        <SchedulePanel serverUrl={(() => { try { return window.localStorage.getItem('mm.live.broadcast.serverUrl') ?? '' } catch { return '' } })()} />
        <StreamHealthPanel />
        {setupOpen ? <LiveSetupWizard onClose={() => setSetupOpen(false)} /> : null}
        {obsImportOpen && set ? (
          <ObsImportPanel
            current={set}
            onClose={() => setObsImportOpen(false)}
            onApply={(next) => {
              apply({ set: next, error: null }, set)
              const id = next.scenes[next.scenes.length - 1]?.id
              if (id) takeProgram(id)
            }}
          />
        ) : null}
        {error ? <ErrorNotice>{error}</ErrorNotice> : null}
        {curtainNote ? (
          <Notice tone="neutral" testId="live-privacy-note" onDismiss={() => setCurtainNote(null)}>
            {curtainNote}
          </Notice>
        ) : null}
        {notifyWarn ? (
          <Notice tone="warn" testId="live-notify-warn">
            {notifyWarn}
          </Notice>
        ) : null}
        <LivePreview curtainActive={curtain.active} scene={scene} set={set} frames={frames} rects={rects} canvasRef={canvasRef} />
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
          <Select testId="live-kind-select" label="Kind" value={newKind} onChange={(v) => setNewKind(v as LiveSourceKind)} options={KINDS} />
          <TextField label="Name" value={newLabel} onChange={setNewLabel} />
          <Button data-testid="live-add-source" onClick={() => { apply(addSource(set, newKind, newLabel)); setNewLabel('') }}>Add</Button>
        </div>
        {set.sources.length === 0 ? <div className="ui-hint">No sources yet.</div> : null}
        {set.sources.map((s) => (
          <div key={s.id} data-testid={`live-source-${s.id}`} style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingBlock: 6 }}>
            <div className="row" style={{ gap: 8, alignItems: 'center' }}>
              <Button selected={s.id === sourceId} onClick={() => setSourceId(s.id)}>{s.label}</Button>
              <span className="ui-hint">{s.kind}</span>
              {scene ? (
                <Button selected={scene.sources.includes(s.id)} onClick={() => apply(toggleSceneSource(set, scene.id, s.id), set)}>
                  {scene.sources.includes(s.id) ? 'In scene' : 'Add to scene'}
                </Button>
              ) : null}
            </div>
            {s.kind === 'camera' || s.kind === 'display' || s.kind === 'window' ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <Button selected={s.muted === true} tone="warn" onClick={() => edit(setSourceAudio(set, s.id, { muted: !s.muted }), set)}>Mute</Button>
                <Slider label="Gain (dB)" min={-60} max={12} step={1} value={s.gainDb ?? 0} onChange={(v) => edit(setSourceAudio(set, s.id, { gainDb: v }), set)} />
                <Slider label="Sync (ms)" min={-500} max={500} step={5} value={s.syncMs ?? 0} onChange={(v) => edit(setSourceAudio(set, s.id, { syncMs: v }), set)} />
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
            {s.kind === 'browser' ? (
              <div data-testid={`live-browser-${s.id}`} style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
                <TextField
                  label="Overlay URL"
                  value={s.id === sourceId ? browserUrlDraft || (s.browserUrl ?? s.ref ?? '') : (s.browserUrl ?? s.ref ?? '')}
                  onChange={(v) => { setSourceId(s.id); setBrowserUrlDraft(v) }}
                />
                <Button
                  data-testid={`live-browser-authorize-${s.id}`}
                  onClick={() => {
                    const url = (s.id === sourceId ? browserUrlDraft : '') || s.browserUrl || s.ref || browserUrlDraft
                    void api().browserAuthorize(set, s.id, url, true).then((r) => {
                      const res = r as { ok: boolean; error?: string; set?: LiveSceneSet }
                      if (!res.ok) { setError(res.error ?? 'Could not authorize that address.'); return }
                      if (res.set) { setSet(res.set); setSaved(true); setBrowserUrlDraft(res.set.sources.find((x) => x.id === s.id)?.browserUrl ?? '') }
                      setError(null)
                    }).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not authorize that address.'))
                  }}
                >Authorize</Button>
                <Button
                  data-testid={`live-browser-revoke-${s.id}`}
                  kind="danger"
                  onClick={() => {
                    void api().browserRevoke(set, s.id, true).then((r) => {
                      const res = r as { ok: boolean; error?: string; set?: LiveSceneSet }
                      if (!res.ok) { setError(res.error ?? 'Could not revoke.'); return }
                      if (res.set) {
                        setSet(res.set)
                        setSaved(true)
                        setSourceId(res.set.sources[0]?.id ?? null)
                        setBrowserUrlDraft('')
                      }
                      setError(null)
                    }).catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not revoke.'))
                  }}
                >Revoke</Button>
                {s.browserUrl || s.ref ? <span title="Address allowed. The overlay picture is not painted into the program yet (placeholder)."><Badge tone="neutral">Authorized · placeholder</Badge></span> : <Badge>Needs authorize</Badge>}
              </div>
            ) : null}
          </div>
        ))}
        {selected && selected.kind === 'camera' ? (
          <div data-testid="live-effects">
            <Section title="Background and framing">
              {(() => {
                const bg = cleanLiveBackground(selected.background)
                const fr = cleanLiveFraming(selected.framing)
                const notes = effectsHost.notices().filter((n) => n.sourceId === selected.id)
                return (
                  <>
                    <Checkbox
                      label="Blur or remove background"
                      checked={bg.enabled}
                      onChange={(on) => apply(setSourceBackground(set, selected.id, { enabled: on }), set)}
                    />
                    {bg.enabled ? (
                      <>
                        <SegmentedControl
                          label="Mode"
                          value={bg.mode}
                          items={[{ id: 'blur', label: 'Blur' }, { id: 'remove', label: 'Remove' }]}
                          onChange={(v) => apply(setSourceBackground(set, selected.id, { mode: v as 'blur' | 'remove' }), set)}
                        />
                        <SegmentedControl
                          label="Quality"
                          value={bg.quality}
                          items={[{ id: 'low', label: 'Low' }, { id: 'balanced', label: 'Balanced' }, { id: 'high', label: 'High' }]}
                          onChange={(v) => apply(setSourceBackground(set, selected.id, { quality: v as 'low' | 'balanced' | 'high' }), set)}
                        />
                        <Slider label="Strength" min={0} max={1} step={0.05} value={bg.strength} onChange={(v) => apply(setSourceBackground(set, selected.id, { strength: v }), set)} />
                        <Slider label="Feather" min={0} max={1} step={0.05} value={bg.edgeFeather} onChange={(v) => apply(setSourceBackground(set, selected.id, { edgeFeather: v }), set)} />
                      </>
                    ) : null}
                    <Checkbox
                      label="Auto-framing"
                      checked={fr.enabled}
                      onChange={(on) => apply(setSourceFraming(set, selected.id, { enabled: on }), set)}
                    />
                    {fr.enabled && faceModel !== 'installed' ? (
                      <Button data-testid="live-download-face-model" disabled={faceModel === 'busy' || faceModel === 'unknown'} onClick={downloadFaceModel}>
                        {faceModel === 'busy' ? 'Downloading face model…' : 'Download face model'}
                      </Button>
                    ) : null}
                    {fr.enabled ? (
                      <>
                        <Slider label="Zoom" min={1} max={3} step={0.1} value={fr.zoom} onChange={(v) => apply(setSourceFraming(set, selected.id, { zoom: v }), set)} />
                        <Slider label="Smoothness" min={0} max={1} step={0.05} value={fr.smoothing} onChange={(v) => apply(setSourceFraming(set, selected.id, { smoothing: v }), set)} />
                        <Slider label="Speed" min={0.01} max={2} step={0.05} value={fr.maxSpeed} onChange={(v) => apply(setSourceFraming(set, selected.id, { maxSpeed: v }), set)} />
                      </>
                    ) : null}
                    {notes.map((n) => (
                      <ErrorNotice key={n.kind} data-testid={`live-effect-notice-${n.kind}`}>{n.message}</ErrorNotice>
                    ))}
                  </>
                )
              })()}
            </Section>
          </div>
        ) : null}
        {selected ? (
          <div data-testid="live-filters">
          <Section title="Filters">
            <div className="ui-hint">Crop, colour, LUT and chroma key for this source. Bypass or reset without deleting the stack.</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
              <Select
                label="Add filter"
                value={addFilterOp}
                onChange={(v) => setAddFilterOp(v as LiveFilterOpId)}
                options={LIVE_FILTER_CATALOGUE.map((c) => ({ value: c.opId, label: c.label }))}
              />
              <Button
                data-testid="live-add-filter"
                onClick={() => apply(addSourceFilter(set, selected.id, addFilterOp), set)}
              >Add</Button>
              <Button
                data-testid="live-reset-filters"
                kind="danger"
                disabled={!selected.filters?.length}
                onClick={() => apply(resetSourceFilters(set, selected.id), set)}
              >Reset</Button>
            </div>
            {(selected.filters ?? []).length === 0 ? <div className="ui-hint">No filters on this source.</div> : null}
            {(selected.filters ?? []).map((f, index) => {
              const label = LIVE_FILTER_CATALOGUE.find((c) => c.opId === f.opId)?.label ?? f.opId
              return (
                <div key={f.id} data-testid={`live-filter-${f.id}`} style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingBlock: 6, borderTop: 'var(--border-thin) solid var(--border)' }}>
                  <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <strong>{label}</strong>
                    <Checkbox
                      label="Bypass"
                      checked={f.bypass === true}
                      onChange={(on) => apply(bypassSourceFilter(set, selected.id, f.id, on), set)}
                    />
                    <Button disabled={index === 0} onClick={() => apply(reorderSourceFilter(set, selected.id, index, index - 1), set)}>Up</Button>
                    <Button disabled={index >= (selected.filters?.length ?? 0) - 1} onClick={() => apply(reorderSourceFilter(set, selected.id, index, index + 1), set)}>Down</Button>
                    <Button kind="danger" onClick={() => apply(removeSourceFilter(set, selected.id, f.id), set)}>Remove</Button>
                  </div>
                  {f.opId === 'geometry.crop' ? (
                    <>
                      <Slider label="Crop X" min={0} max={1} step={0.01} value={Number(f.params.cropX ?? 0)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'cropX', v), set)} />
                      <Slider label="Crop Y" min={0} max={1} step={0.01} value={Number(f.params.cropY ?? 0)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'cropY', v), set)} />
                      <Slider label="Crop W" min={0.01} max={1} step={0.01} value={Number(f.params.cropW ?? 1)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'cropW', v), set)} />
                      <Slider label="Crop H" min={0.01} max={1} step={0.01} value={Number(f.params.cropH ?? 1)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'cropH', v), set)} />
                    </>
                  ) : null}
                  {f.opId === 'grade.adjust' ? (
                    <>
                      <Slider label="Exposure" min={-5} max={5} step={0.1} value={Number(f.params.exposure ?? 0)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'exposure', v), set)} />
                      <Slider label="Contrast" min={-1} max={1} step={0.05} value={Number(f.params.contrast ?? 0)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'contrast', v), set)} />
                      <Slider label="Saturation" min={-1} max={1} step={0.05} value={Number(f.params.saturation ?? 0)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'saturation', v), set)} />
                      <Slider label="Temperature" min={-1} max={1} step={0.05} value={Number(f.params.temperature ?? 0)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'temperature', v), set)} />
                    </>
                  ) : null}
                  {f.opId === 'colour.lut' ? (
                    <Slider label="LUT intensity" min={0} max={1} step={0.05} value={Number(f.params.intensity ?? 1)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'intensity', v), set)} />
                  ) : null}
                  {f.opId === 'key.chroma' ? (
                    <>
                      <Slider label="Key green" min={0} max={1} step={0.05} value={Number(f.params.keyG ?? 1)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'keyG', v), set)} />
                      <Slider label="Threshold" min={0} max={1} step={0.05} value={Number(f.params.threshold ?? 0.35)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'threshold', v), set)} />
                      <Slider label="Softness" min={0} max={1} step={0.05} value={Number(f.params.softness ?? 0.1)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'softness', v), set)} />
                      <Slider label="Spill" min={0} max={1} step={0.05} value={Number(f.params.spill ?? 0.25)} onChange={(v) => apply(setSourceFilterParam(set, selected.id, f.id, 'spill', v), set)} />
                    </>
                  ) : null}
                </div>
              )
            })}
          </Section>
          </div>
        ) : null}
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
