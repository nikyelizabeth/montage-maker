import { useEffect, useState } from 'react'
import { Badge, Button, Section, Select, Slider, Switch } from '../../ui'
import {
  DEFAULT_CAPTION_PREFS,
  DEFAULT_CAPTION_STYLE,
  captionRefusalMessage,
  captionStartRefusal,
  normalizeCaptionStyle,
  visibleCaptionCues,
  type CaptionLiveCue,
  type CaptionLivePrefs,
  type CaptionLiveState,
  type CaptionLiveStyle
} from '../../../../shared/live/captions'
import { WHISPER_MODEL_ID, WHISPER_RUNTIME_ID } from '../../../../shared/models'
import type { ModelsStatus } from '../../../../shared/ai'
import { liveService } from '../../store/liveService'

/** True when both Whisper STT rows from `models.ts` are installed (runtime + weights). */
export function captionSttInstalled(status: ModelsStatus | null | undefined): boolean {
  if (!status?.available) return false
  const runtime = status.models.find((m) => m.id === WHISPER_RUNTIME_ID)
  const model = status.models.find((m) => m.id === WHISPER_MODEL_ID)
  return runtime?.state === 'installed' && model?.state === 'installed'
}

/**
 * Live captions inspector + burned-in overlay (LP-captions-b, LV-3; dark behind `liveStudio`). Controlled and presentational:
 * the parent owns prefs / style / cues. Opt-in is OFF by default; mute and hide always win; the overlay renders cue text as
 * React text nodes only. Style edits go through `onStyle` (parent keeps the undo stack via `useCaptionStyleHistory`).
 */
const LANGS: { value: string; label: string }[] = [
  { value: 'auto', label: 'Automatic' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' }
]

/** Undo stack for style edits (bounded). */
export function useCaptionStyleHistory(initial: CaptionLiveStyle = DEFAULT_CAPTION_STYLE): {
  style: CaptionLiveStyle
  set: (s: CaptionLiveStyle) => void
  undo: () => void
  canUndo: boolean
} {
  const [style, setStyle] = useState<CaptionLiveStyle>(normalizeCaptionStyle(initial))
  const [past, setPast] = useState<CaptionLiveStyle[]>([])
  return {
    style,
    set: (s) => { setPast((p) => [...p, style].slice(-50)); setStyle(normalizeCaptionStyle(s)) },
    undo: () => { const prev = past[past.length - 1]; if (!prev) return; setPast(past.slice(0, -1)); setStyle(prev) },
    canUndo: past.length > 0
  }
}

export interface CaptionsPanelProps {
  prefs: CaptionLivePrefs
  style: CaptionLiveStyle
  modelInstalled: boolean
  sourceProtected: boolean
  locked: boolean
  canUndo?: boolean
  onPrefs: (p: CaptionLivePrefs) => void
  onStyle: (s: CaptionLiveStyle) => void
  onUndo?: () => void
}

export function CaptionsPanel(p: CaptionsPanelProps): React.JSX.Element {
  const refusal = captionStartRefusal({ prefs: p.prefs, modelInstalled: p.modelInstalled, sourceProtected: p.sourceProtected, locked: p.locked })
  const set = (patch: Partial<CaptionLivePrefs>): void => p.onPrefs({ ...p.prefs, ...patch })
  const st = (patch: Partial<CaptionLiveStyle>): void => p.onStyle({ ...p.style, ...patch })
  return (
    <Section title="Captions">
      <div data-testid="live-captions-panel" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2, 8px)' }}>
        <Switch label="Live captions" checked={p.prefs.optedIn} onChange={(v) => set({ optedIn: v })} testId="live-captions-optin" hint="Local speech-to-text only. Nothing is sent anywhere." />
        {p.prefs.optedIn ? (
          <>
            <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {refusal === 'muted' ? (
                <Badge tone="neutral">Muted</Badge>
              ) : (
                <Badge tone={refusal ? 'warn' : 'ok'}>{refusal ? 'Unavailable' : 'Ready'}</Badge>
              )}
              {refusal ? <span className="ui-hint" data-testid="live-captions-refusal">{captionRefusalMessage(refusal)}</span> : null}
            </div>
            <Select label="Language" value={p.prefs.language} options={LANGS} onChange={(v) => set({ language: v })} testId="live-captions-language" />
            <Switch label="Mute captions" checked={p.prefs.muted} onChange={(v) => set({ muted: v })} testId="live-captions-mute" />
            <Switch label="Hide captions" checked={p.prefs.hidden} onChange={(v) => set({ hidden: v })} testId="live-captions-hide" />
            <div data-testid="live-captions-size">
              <Slider label="Size" value={p.style.size} min={12} max={200} step={2} onChange={(v) => st({ size: v })} />
            </div>
            <Select
              label="Position"
              value={p.style.valign}
              options={[{ value: 'top', label: 'Top' }, { value: 'middle', label: 'Middle' }, { value: 'bottom', label: 'Bottom' }]}
              onChange={(v) => st({ valign: v })}
              testId="live-captions-valign"
            />
            <Switch label="Background box" checked={p.style.box !== null && p.style.box !== undefined} onChange={(v) => st({ box: v ? DEFAULT_CAPTION_STYLE.box : null })} testId="live-captions-box" />
            <Button data-testid="live-captions-undo" disabled={!p.canUndo} onClick={() => p.onUndo?.()}>Undo style</Button>
          </>
        ) : null}
      </div>
    </Section>
  )
}

/**
 * Live workspace mount. Prefs are session-only (opt-in never persists as "on" without the person turning it on this
 * session). Gate props come from the workspace (curtain lock, on-scene image = protected) and from STT model status.
 */
export function LiveCaptionsSection({ locked, sourceProtected }: { locked: boolean; sourceProtected: boolean }): React.JSX.Element {
  const [prefs, setPrefs] = useState<CaptionLivePrefs>(DEFAULT_CAPTION_PREFS)
  const [modelInstalled, setModelInstalled] = useState(false)
  const h = useCaptionStyleHistory()
  useEffect(() => {
    let cancelled = false
    void liveService.modelsStatus()
      .then((s) => { if (!cancelled) setModelInstalled(captionSttInstalled(s)) })
      .catch(() => { if (!cancelled) setModelInstalled(false) })
    return () => { cancelled = true }
  }, [])
  return (
    <CaptionsPanel
      prefs={prefs}
      style={h.style}
      modelInstalled={modelInstalled}
      sourceProtected={sourceProtected}
      locked={locked}
      canUndo={h.canUndo}
      onPrefs={setPrefs}
      onStyle={h.set}
      onUndo={h.undo}
    />
  )
}

/** Burned-in overlay for the program view. Renders nothing when hidden, inactive or empty. */
export function CaptionOverlay({ state, prefs, style, nowMs }: { state: CaptionLiveState; prefs: CaptionLivePrefs; style: CaptionLiveStyle; nowMs: number }): React.JSX.Element | null {
  const cues: CaptionLiveCue[] = visibleCaptionCues(state, prefs, nowMs)
  if (cues.length === 0) return null
  const justify = style.valign === 'top' ? 'flex-start' : style.valign === 'middle' ? 'center' : 'flex-end'
  return (
    <div
      data-testid="live-caption-overlay"
      aria-live="off"
      style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: justify, alignItems: 'center', pointerEvents: 'none', padding: '4%' }}
    >
      {cues.map((c) => (
        <span
          key={`${c.tStartMs}-${c.text}`}
          style={{
            fontFamily: style.font,
            fontWeight: style.weight,
            fontSize: `${style.size / 16}em`,
            color: style.color,
            textAlign: style.align,
            lineHeight: style.lineHeight,
            textTransform: style.uppercase ? 'uppercase' : undefined,
            background: style.box ? `${style.box.color}${Math.round(style.box.opacity * 255).toString(16).padStart(2, '0')}` : undefined,
            padding: style.box ? style.box.padding : undefined,
            borderRadius: style.box ? style.box.radius : undefined
          }}
        >{c.text}</span>
      ))}
    </div>
  )
}
