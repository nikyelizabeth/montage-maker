import { useEffect, useState } from 'react'
import type { PictureDisplayChoice, PictureOutputOpenResult } from '../../../shared/pictureOutput'
import {
  DEFAULT_OVERLAY_PREFS,
  DEFAULT_PICTURE_OUTPUT_PREFS,
  UNSUPPORTED_FILM_GAUGES,
  offsetFramesToMs,
  offsetMsToFrames,
  offsetMsToSamples,
  type PictureOverlayPrefs,
  type PictureOutputPrefs
} from '../../../shared/pictureOutputOverlays'
import { FPS } from '../../../shared/music/timebase'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Select, TextField } from '../ui/Fields'
import { Checkbox } from '../ui/Toggle'

type OpenOpts = {
  displayId: number
  fps: string
  offsetSamples?: number
  overlays?: PictureOverlayPrefs
  markers?: { id: string; sample: number; name?: string }[]
  tempo?: { sampleRate: number; tempo: { tick: number; bpm: number; ramp?: boolean }[]; sig: { bar: number; num: number; den: number }[] } | null
}

type Props = {
  onClose: () => void
  /** Shell loads displays (keeps window.api out of this view). */
  loadDisplays: () => Promise<PictureDisplayChoice[]>
  /** Shell opens the sink window. */
  openOutput: (opts: OpenOpts) => Promise<PictureOutputOpenResult>
  loadPrefs: () => Promise<PictureOutputPrefs | null>
  savePrefs: (p: PictureOutputPrefs) => Promise<PictureOutputPrefs | null>
  applyLastMeasurement: (displayId: number) => Promise<PictureOutputPrefs | null>
  /** Markers + tempo from the open music project (generic markers only). */
  projectContext?: () => { markers: OpenOpts['markers']; tempo: OpenOpts['tempo']; sampleRate: number }
}

/** Open picture output on a chosen display with overlays, offset and calibrator hooks. */
export function PictureOutputDialog({
  onClose,
  loadDisplays,
  openOutput,
  loadPrefs,
  savePrefs,
  applyLastMeasurement,
  projectContext
}: Props): React.JSX.Element {
  const [displays, setDisplays] = useState<PictureDisplayChoice[]>([])
  const [displayId, setDisplayId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [prefs, setPrefs] = useState<PictureOutputPrefs>({
    ...DEFAULT_PICTURE_OUTPUT_PREFS,
    overlays: { ...DEFAULT_OVERLAY_PREFS },
    lastMeasurementMs: {}
  })
  const [offsetFrames, setOffsetFrames] = useState('0')
  const sampleRate = 48000
  const fps = FPS['24']

  useEffect(() => {
    void loadDisplays().then((list) => {
      setDisplays(list)
      const primary = list.find((d) => d.primary) ?? list[0]
      if (primary) setDisplayId(String(primary.id))
    })
    void loadPrefs().then((p) => {
      if (!p) return
      setPrefs(p)
      setOffsetFrames(String(offsetMsToFrames(p.offsetMs, sampleRate, fps)))
    })
  }, [loadDisplays, loadPrefs])

  const setOverlay = (patch: Partial<PictureOverlayPrefs>): void => {
    setPrefs((prev) => ({ ...prev, overlays: { ...prev.overlays, ...patch } }))
  }

  const syncOffsetFromMs = (ms: number): void => {
    setPrefs((prev) => ({ ...prev, offsetMs: ms }))
    setOffsetFrames(String(offsetMsToFrames(ms, sampleRate, fps)))
  }

  const onOffsetMsChange = (raw: string): void => {
    const ms = Number(raw)
    if (!Number.isFinite(ms)) return
    syncOffsetFromMs(ms)
  }

  const onOffsetFramesChange = (raw: string): void => {
    setOffsetFrames(raw)
    const frames = Number(raw)
    if (!Number.isSafeInteger(frames)) return
    syncOffsetFromMs(offsetFramesToMs(frames, sampleRate, fps))
  }

  const persist = async (): Promise<PictureOutputPrefs | null> => savePrefs(prefs)

  const open = async (): Promise<void> => {
    const id = Number(displayId)
    if (!Number.isSafeInteger(id)) {
      setError('Choose a display.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await persist()
      const ctx = projectContext?.()
      const r = await openOutput({
        displayId: id,
        fps: '24',
        offsetSamples: offsetMsToSamples(prefs.offsetMs, ctx?.sampleRate ?? sampleRate),
        overlays: prefs.overlays,
        markers: ctx?.markers,
        tempo: ctx?.tempo
      })
      if (r.result === 'opened' || r.result === 'focused') onClose()
      else if (r.result === 'refused') setError(refuseMessage(r.reason))
      else setError('That display is no longer available.')
    } catch {
      setError('Could not open picture output.')
    } finally {
      setBusy(false)
    }
  }

  const applyMeasured = async (): Promise<void> => {
    const id = Number(displayId)
    if (!Number.isSafeInteger(id)) return
    const next = await applyLastMeasurement(id)
    if (next) {
      setPrefs(next)
      setOffsetFrames(String(offsetMsToFrames(next.offsetMs, sampleRate, fps)))
    }
  }

  const o = prefs.overlays

  return (
    <Dialog
      title="Output picture"
      onClose={onClose}
      size="M"
      actions={
        <>
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" kind="primary" disabled={busy || !displays.length} onClick={() => void open()}>
            Open full screen
          </Button>
        </>
      }
    >
      <p style={{ marginTop: 0 }}>Show the program picture full screen on a display, locked to the music transport clock.</p>
      {displays.length === 0 ? (
        <p>No displays reported.</p>
      ) : (
        <Select
          label="Display"
          value={displayId}
          onChange={setDisplayId}
          options={displays.map((d) => ({ value: String(d.id), label: d.label }))}
        />
      )}

      <fieldset style={{ border: 'none', margin: '12px 0 0', padding: 0 }}>
        <legend style={{ fontWeight: 600, marginBottom: 6 }}>Overlays</legend>
        <Checkbox label="Timecode burn-in" checked={o.timecode} onChange={(v) => setOverlay({ timecode: v })} />
        <Checkbox label="Bars : beats : ticks" checked={o.barsBeats} onChange={(v) => setOverlay({ barsBeats: v })} />
        <Checkbox
          label="Feet + frames (35mm 4-perf)"
          checked={o.feetFrames}
          onChange={(v) => setOverlay({ feetFrames: v })}
          hint={`Unsupported: ${UNSUPPORTED_FILM_GAUGES.join(', ')}`}
        />
        <Checkbox label="Action safe" checked={o.safeAction} onChange={(v) => setOverlay({ safeAction: v })} />
        <Checkbox label="Title safe" checked={o.safeTitle} onChange={(v) => setOverlay({ safeTitle: v })} />
        <Checkbox label="Marker streamers" checked={o.streamers} onChange={(v) => setOverlay({ streamers: v })} />
        <Checkbox label="Marker punches" checked={o.punches} onChange={(v) => setOverlay({ punches: v })} />
      </fieldset>

      <fieldset style={{ border: 'none', margin: '12px 0 0', padding: 0 }}>
        <legend style={{ fontWeight: 600, marginBottom: 6 }}>A/V offset</legend>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <TextField
            label="Offset (ms)"
            value={String(prefs.offsetMs)}
            onChange={onOffsetMsChange}
            hint="Positive = picture late vs sound"
          />
          <TextField label="Offset (frames @ 24)" value={offsetFrames} onChange={onOffsetFramesChange} />
        </div>
        <div style={{ marginTop: 8 }}>
          <Button type="button" onClick={() => void applyMeasured()}>
            Apply last measurement
          </Button>
        </div>
      </fieldset>

      {error ? <p role="alert">{error}</p> : null}
    </Dialog>
  )
}

function refuseMessage(reason: 'locked' | 'no-display' | 'no-transport' | 'bad-args'): string {
  if (reason === 'locked') return 'Unlock the app first.'
  if (reason === 'no-transport') return 'Picture output needs Music or Music Video Studio.'
  if (reason === 'no-display') return 'That display is not available.'
  return 'Could not open picture output.'
}
