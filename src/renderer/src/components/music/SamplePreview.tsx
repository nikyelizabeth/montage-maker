/**
 * Synced sample preview (1.6.14): Sync tempo / Sync key toggles for loop browser audition.
 * Labs-gated. Stretch uses E9 via derive without writing a project undo step.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { LoopEntry } from '../../../../shared/music/loopBrowser'
import { parseLoopKeyRoot, SAMPLE_PREVIEW_LABS_ID } from '../../../../shared/music/samplePreview'
import { Button } from '../../ui/Button'
import { Switch } from '../../ui/Toggle'
import {
  planCurrentSamplePreview,
  resolveSamplePreviewAudition,
  setSamplePreviewToggles,
  useSamplePreviewToggles
} from '../../store/samplePreview'
import { labsFlagEnabled } from '../LabsSettingsSection'

function sourceMetaOf(loop: LoopEntry): { bpm?: number; keyRoot?: number } {
  const bpm = typeof loop.bpm === 'number' && Number.isFinite(loop.bpm) ? loop.bpm : undefined
  const keyTag = loop.tags.find((t) => /^key\s*[:=]/i.test(t) || /^[a-g](#|b)?m?$/i.test(t.trim()))
  let keyRoot: number | undefined
  if (keyTag) {
    const raw = keyTag.includes(':') || keyTag.includes('=') ? keyTag.split(/[:=]/)[1]?.trim() : keyTag.trim()
    const parsed = parseLoopKeyRoot(raw)
    if (parsed !== null) keyRoot = parsed
  }
  return { ...(bpm !== undefined ? { bpm } : {}), ...(keyRoot !== undefined ? { keyRoot } : {}) }
}

export function SamplePreviewControls({ loop }: { loop: LoopEntry | null }): React.JSX.Element | null {
  const toggles = useSamplePreviewToggles()
  const meta = useMemo(() => (loop ? sourceMetaOf(loop) : {}), [loop])
  const plan = useMemo(() => planCurrentSamplePreview(meta), [meta, toggles])

  if (!labsFlagEnabled(SAMPLE_PREVIEW_LABS_ID)) return null

  return (
    <div className="sample-preview-controls arr-toolbar" data-testid="sample-preview">
      <Switch
        label="Sync tempo"
        checked={toggles.syncTempo}
        testId="sample-preview-sync-tempo"
        title="Stretch the preview to the project tempo (needs loop BPM)"
        onChange={(on) => setSamplePreviewToggles({ ...toggles, syncTempo: on })}
      />
      <Switch
        label="Sync key"
        checked={toggles.syncKey}
        testId="sample-preview-sync-key"
        title="Transpose the preview to the project key (needs loop and project keys)"
        onChange={(on) => setSamplePreviewToggles({ ...toggles, syncKey: on })}
      />
      <span className="small muted" data-testid="sample-preview-summary">
        {plan.ok ? plan.summary : plan.reason}
      </span>
    </div>
  )
}

export type SamplePreviewAuditionApi = {
  toggle: (loop: LoopEntry, play: boolean) => void | Promise<void>
  stop: () => void
}

/** Audition helper for LoopBrowser: plain media or E9-synced derive URL. */
export function useSamplePreviewAudition(mediaUrlFn: ((src: string) => string) | undefined): SamplePreviewAuditionApi {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [busy, setBusy] = useState(false)
  const toggles = useSamplePreviewToggles()

  useEffect(() => () => {
    audioRef.current?.pause()
    audioRef.current = null
  }, [])

  // Re-stop when toggles change so the next Play uses the new plan.
  useEffect(() => {
    audioRef.current?.pause()
    if (audioRef.current) audioRef.current.removeAttribute('src')
  }, [toggles.syncTempo, toggles.syncKey])

  const stop = (): void => {
    audioRef.current?.pause()
    if (audioRef.current) {
      audioRef.current.currentTime = 0
    }
  }

  const toggle = async (loop: LoopEntry, play: boolean): Promise<void> => {
    if (!play) {
      stop()
      return
    }
    if (busy) return
    setBusy(true)
    try {
      let src = mediaUrlFn ? mediaUrlFn(loop.src) : loop.src
      const meta = sourceMetaOf(loop)
      const resolved = await resolveSamplePreviewAudition(loop.src, meta, {
        durationSec: loop.durationSec,
        name: loop.title
      })
      if (!resolved.ok) {
        window.dispatchEvent(new CustomEvent('mm-notice', { detail: resolved.problem }))
        // Fall back to unsynced preview so audition still works.
      } else {
        src = resolved.src
        if (resolved.usedStretch) {
          window.dispatchEvent(new CustomEvent('mm-notice', { detail: `Synced preview: ${resolved.summary}` }))
        }
      }
      if (!audioRef.current) audioRef.current = new Audio()
      const el = audioRef.current
      el.src = src
      el.currentTime = 0
      await el.play()
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Preview failed.'
      window.dispatchEvent(new CustomEvent('mm-notice', { detail: msg }))
    } finally {
      setBusy(false)
    }
  }

  return { toggle, stop }
}

export function SamplePreviewPlayButton({
  loop,
  playing,
  onToggle
}: {
  loop: LoopEntry
  playing: boolean
  onToggle: () => void
}): React.JSX.Element {
  return (
    <Button
      data-testid={`sample-preview-play-${loop.id}`}
      aria-pressed={playing}
      onClick={onToggle}
    >
      {playing ? 'Stop' : 'Play synced'}
    </Button>
  )
}
