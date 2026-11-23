import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Button, SegmentedControl, Slider } from '../../ui'
import { parseDeviceState, type DeviceState } from '../../../../shared/audioDevices'
import { registerCommands, runCommand } from '../../store/commands'
import {
  MONITOR_CHANGED_EVENT, getMonitor, monitoringAvailable, patchMonitor, releaseTalkOnFocusLoss, talkback, toggleTalkback, dbText,
  type MonitorReply, type MonitorUiState
} from '../../store/musicMonitor'
import { cueTitle, monitorDeviceText, talkbackTitle } from './monitorBarModel'
import { BassMonoButton, StereoFieldChip } from './mixerStereoFocus'

/**
 * MIX-v3-monitor-cues (Top-30 items 6, 7; MixerV3.png + MixerV3-recording.png): the Mix page's always-on monitoring bar.
 * Speakers A/B, Dim, Mono, Mute, the open output device, Cue 1–4 with the selected cue's level, and Talkback. Every control
 * drives the existing monitor section in main (MX-2i); nothing here touches the track graph, the project or an export.
 * Shown only when monitoring is available (musicStudio flag, same gate as Tools › Monitoring); the device readout only listens
 * to the `audio:state` broadcast, so mounting the bar never starts the audio service. Full setup stays in Tools › Monitoring.
 */

// Read only: the last `audio:state` broadcast (open / closed / lost device). Subscribed at module load like useOpenDevice.
let device: DeviceState | null = null
let subscribed = false
const deviceListeners = new Set<() => void>()
function ensureDeviceSubscribed(): void {
  if (subscribed) return
  const onState = (globalThis as { window?: { api?: { audio?: { onState?: (cb: (s: unknown) => void) => () => void } } } }).window?.api?.audio?.onState
  if (typeof onState !== 'function') return
  subscribed = true
  onState((s) => {
    device = s === undefined ? null : parseDeviceState(s)
    deviceListeners.forEach((l) => l())
  })
}
ensureDeviceSubscribed()
function useDeviceState(): DeviceState | null {
  ensureDeviceSubscribed()
  return useSyncExternalStore((l) => { deviceListeners.add(l); return () => { deviceListeners.delete(l) } }, () => device, () => null)
}

const openMonitoringTools = (): void => { window.dispatchEvent(new Event('mm-open-mixer-tools')) }

export function MonitorBar(): React.JSX.Element | null {
  const [available, setAvailable] = useState(false)
  const [state, setState] = useState<MonitorUiState | null>(null)
  const [cue, setCue] = useState(0)
  const [error, setError] = useState('')
  const mounted = useRef(true)
  const dev = monitorDeviceText(useDeviceState())

  const take = (r: MonitorReply): void => {
    if (!mounted.current) return
    if (!r.ok) { setError(r.error ?? 'The audio engine did not answer.'); return }
    setError('')
    if (r.state) setState(r.state)
  }

  useEffect(() => {
    mounted.current = true
    void monitoringAvailable().then((ok) => { if (mounted.current && ok) setAvailable(true) })
    return () => { mounted.current = false }
  }, [])

  useEffect(() => {
    if (!available) return
    void getMonitor().then(take)
    const onChanged = (e: Event): void => { const d = (e as CustomEvent<MonitorReply>).detail; if (d) take(d) }
    window.addEventListener(MONITOR_CHANGED_EVENT, onChanged)
    return () => window.removeEventListener(MONITOR_CHANGED_EVENT, onChanged)
  }, [available])

  // Held command: switch the speaker set (A Main / B Alt) from Ctrl K while the Mix page shows the bar.
  useEffect(() => available ? registerCommands({
    'music.monitorSpeakers': { run: () => {
      void getMonitor().then((cur) => { if (cur.ok && cur.state) void patchMonitor({ section: { speakers: cur.state.section.speakers === 'main' ? 'alt' : 'main' } }) })
    } }
  }) : undefined, [available])

  // A momentary talkback must never stay on when focus leaves the window (same rule as Tools › Monitoring).
  const mustRelease = state ? releaseTalkOnFocusLoss(state) : false
  useEffect(() => {
    if (!mustRelease) return
    const release = (): void => { void talkback('release').then(take) }
    const onVis = (): void => { if (document.visibilityState === 'hidden') release() }
    window.addEventListener('blur', release)
    document.addEventListener('visibilitychange', onVis)
    return () => { window.removeEventListener('blur', release); document.removeEventListener('visibilitychange', onVis) }
  }, [mustRelease])

  if (!available || !state) return null
  const sec = state.section
  const set = (patch: Record<string, unknown>): void => { void patchMonitor(patch).then(take) }
  const ci = Math.min(cue, Math.max(0, state.cues.length - 1))
  const c = state.cues[ci]
  const tb = state.talkback

  return (
    <div className="mx-monbar" data-testid="mixer-monitor-bar" role="toolbar" aria-label="Monitoring">
      <span className="mx-cap mx-monbar-cap">Monitor</span>
      <SegmentedControl label="Speakers" value={sec.speakers} onChange={(v) => set({ section: { speakers: v } })}
        items={[
          { id: 'main', label: 'A · Main', title: 'Main speakers (Ctrl K: Speakers A/B)', testId: 'mixer-monbar-spk-a' },
          { id: 'alt', label: 'B · Alt', title: 'Alternative speakers: a second pair to compare the mix on', testId: 'mixer-monbar-spk-b' }
        ]} />
      <Button data-testid="mixer-monbar-dim" selected={sec.dim} title={`Lower the speakers by ${Math.abs(sec.dimDb)} dB (monitoring only)`} onClick={() => set({ section: { dim: !sec.dim } })}>Dim</Button>
      <Button data-testid="mixer-monbar-mono" selected={sec.monoCheck} title="Play the speakers in mono to check the mix (monitoring only)" onClick={() => set({ section: { monoCheck: !sec.monoCheck } })}>Mono</Button>
      {/* MIX-v3-stereo-focus: Bass mono chrome (no engine DSP yet: disabled with the reason). */}
      <BassMonoButton />
      <Button data-testid="mixer-monbar-mute" selected={sec.mute} tone="warn" title="Silence the speakers; headphone cue mixes keep playing" onClick={() => set({ section: { mute: !sec.mute } })}>Mute</Button>
      <span className="mx-monbar-sep" aria-hidden="true" />
      <span className="muted small">Out</span>
      <Button kind="ghost" className="mx-monbar-device" data-testid="mixer-monbar-device" data-state={dev.state}
        title="The open audio output (click to change it in Audio device setup)" onClick={() => void runCommand('music.deviceSetup')}>
        {dev.text}
      </Button>
      <span className="mx-monbar-sep" aria-hidden="true" />
      <span className="mx-monbar-cues" role="group" aria-label="Cue mixes">
        {state.cues.map((q, i) => (
          <Button key={i} data-testid={`mixer-monbar-cue-${i + 1}`} selected={i === ci} title={cueTitle(i, q.outL, q.outR, q.mute)} onClick={() => setCue(i)}>
            {`Cue ${i + 1}`}
          </Button>
        ))}
      </span>
      {c ? (
        <Slider className="mx-monbar-level" label={`Cue ${ci + 1} level`} value={c.levelDb} min={-60} max={12} step={0.5} reset={0} format={dbText}
          onChange={(v) => set({ cue: { index: ci, levelDb: v } })} />
      ) : null}
      <span className="mx-monbar-sep" aria-hidden="true" />
      {/* A disabled button shows no tooltip: the wrapper carries the reason (same as Tools › Monitoring's Talk button). */}
      <span className="monitor-tip" data-testid="mixer-monbar-talkback-tip" title={talkbackTitle(tb, state.talkbackOn)}>
        <Button data-testid="mixer-monbar-talkback" selected={state.talkbackOn} disabled={tb.input < 0} onClick={() => void toggleTalkback().then(take)}>
          {state.talkbackOn ? 'Talkback · ON' : 'Talkback'}
        </Button>
      </span>
      <Button kind="ghost" data-testid="mixer-monbar-setup" title="Speaker trims, cue sends, talkback mic and solo mode (Tools › Monitoring)" onClick={openMonitoringTools}>
        Set up…
      </Button>
      {/* MIX-v3-stereo-focus: master stereo field (engine scopes, read only) at the right end like the board's readout. */}
      <span className="mx-monbar-end">
        <StereoFieldChip />
      </span>
      {error ? <output className="small" role="alert" data-testid="mixer-monbar-error">{error}</output> : null}
    </div>
  )
}
