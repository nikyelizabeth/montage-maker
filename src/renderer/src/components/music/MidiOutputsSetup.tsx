import { useCallback, useEffect, useState } from 'react'
import { parseMidiOutputState, validateMidiDevices, type MidiDeviceList, type MidiOutputState } from '../../../../shared/midiDevices'
import { Button } from '../../ui'
import { InfoTip } from '../InfoTip'
type Reply = { ok?: boolean; error?: string; devices?: unknown; saved?: { outputs?: string[] }; outputState?: unknown; state?: unknown }
export function MidiOutputsSetup(): React.JSX.Element {
  const [devices, setDevices] = useState<MidiDeviceList | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [state, setState] = useState<MidiOutputState | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    setBusy(true)
    try {
      let r = await window.api.audio.midi.setup() as Reply
      // Read-only retry for a service replaced during first-run/profile transitions. Never retry opening ports.
      for (let attempt = 0; !r.ok && /engine (stopped|not ready)/i.test(r.error ?? '') && attempt < 2; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)))
        r = await window.api.audio.midi.setup() as Reply
      }
      if (!r.ok) { setError(r.error ?? 'MIDI output setup is unavailable.'); return }
      setDevices(validateMidiDevices(r.devices)); setSelected(r.saved?.outputs ?? []); setState(parseMidiOutputState(r.outputState)); setError('')
    } catch { setError('MIDI output setup is unavailable.') }
    finally { setBusy(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!devices) return
    let alive = true
    const timer = setInterval(() => { void window.api.audio.midi.outputState().then(value => {
      const r = value as Reply
      if (alive && r.ok) setState(parseMidiOutputState(r.state))
    }).catch(() => {}) }, 1200)
    return () => { alive = false; clearInterval(timer) }
  }, [devices])
  const change = async (disconnect: boolean) => {
    setBusy(true)
    try {
      const r = await (disconnect ? window.api.audio.midi.disconnectOutputs() : window.api.audio.midi.selectOutputs(selected)) as Reply
      if (!r.ok) setError(r.error ?? 'MIDI outputs could not be changed.')
      else { setState(parseMidiOutputState(r.state)); setError('') }
    } catch { setError('MIDI output setup is unavailable.') }
    finally { setBusy(false) }
  }
  const missing = selected.filter(id => !devices?.outputs.some(d => d.id === id))
  return <section data-testid="midi-output-setup" aria-label="MIDI outputs">
    <h3>MIDI outputs <InfoTip topic="MIDI outputs">Connect explicitly. Connecting, disconnecting or stopping playback releases sustain and silences all 16 channels on these outputs. Use dedicated ports for this project. Connections are remembered but never reopened automatically. Track routing and MIDI recording controls are not available yet.</InfoTip></h3>
    {error && <p role="alert">{error}</p>}
    {devices?.outputs.map(d => <label key={d.id} style={{ display: 'block' }}><input type="checkbox" checked={selected.includes(d.id)} disabled={busy} onChange={e => setSelected(ids => e.target.checked ? [...ids, d.id] : ids.filter(id => id !== d.id))} /> {d.name}</label>)}
    {missing.map((id, i) => <label key={id} style={{ display: 'block' }}><input type="checkbox" checked disabled={busy} onChange={() => setSelected(ids => ids.filter(value => value !== id))} />Unavailable saved output {i + 1}</label>)}
    {devices && !devices.outputs.length && <p>No MIDI outputs found.</p>}
    <div className="mu-row">
      <Button kind="secondary" data-testid="midi-output-connect" disabled={busy || !devices} onClick={() => void change(false)}>Connect selected outputs</Button>
      <Button kind="secondary" data-testid="midi-output-disconnect" disabled={busy} onClick={() => void change(true)}>Disconnect outputs</Button>
      <Button kind="secondary" disabled={busy} onClick={() => void load()}>Refresh MIDI outputs</Button>
    </div>
    {state?.streams.map(s => <p key={s.id} data-testid="midi-output-state">{s.name}: {s.failed ? 'Interrupted — reconnect explicitly' : s.open ? 'Connected' : 'Disconnected'} · {s.delivered} messages sent{s.open && s.panicGeneration < state.generation ? ' · Silence pending' : ''}{s.refused ? ` · ${s.refused} refused messages` : ''}</p>)}
  </section>
}
