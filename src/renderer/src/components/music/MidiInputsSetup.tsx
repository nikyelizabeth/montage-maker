import { useCallback, useEffect, useState } from 'react'
import { validateMidiDevices, type MidiDeviceList, type MidiInputStream as Stream } from '../../../../shared/midiDevices'
import { Button } from '../../ui'
import { InfoTip } from '../InfoTip'
type Reply = { ok?: boolean; error?: string; devices?: unknown; saved?: { inputs?: string[] }; state?: { streams?: Stream[] } }
export function MidiInputsSetup(): React.JSX.Element {
  const [devices, setDevices] = useState<MidiDeviceList | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [streams, setStreams] = useState<Stream[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    setBusy(true)
    try {
      let reply = await window.api.audio.midi.setup() as Reply
      // First-run/profile transitions may replace the service while this read-only query is in flight.
      // Retry discovery only; selected ports are never reopened automatically.
      for (let attempt = 0; !reply.ok && /engine (stopped|not ready)/i.test(reply.error ?? '') && attempt < 2; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)))
        reply = await window.api.audio.midi.setup() as Reply
      }
      if (!reply.ok) { setError(reply.error ?? 'MIDI setup is unavailable.'); return }
      setDevices(validateMidiDevices(reply.devices)); setSelected(reply.saved?.inputs ?? []); setStreams(reply.state?.streams ?? []); setError('')
    } catch { setError('MIDI inputs are unavailable in this session.') }
    finally { setBusy(false) }
  }, [])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!devices) return
    let alive = true
    const timer = setInterval(() => { void window.api.audio.midi.inputState().then((value) => {
      const reply = value as Reply
      if (alive && reply.ok) setStreams(reply.state?.streams ?? [])
    }).catch(() => {}) }, 1200)
    return () => { alive = false; clearInterval(timer) }
  }, [devices])
  const change = async (disconnect: boolean) => {
    setBusy(true)
    try {
      const reply = await (disconnect ? window.api.audio.midi.disconnectInputs() : window.api.audio.midi.selectInputs(selected)) as Reply
      if (!reply.ok) setError(reply.error ?? 'The MIDI inputs could not be changed.')
      else { setStreams(reply.state?.streams ?? []); setError('') }
    } catch { setError('MIDI inputs are unavailable in this session.') }
    finally { setBusy(false) }
  }
  const missing = selected.filter(id => !devices?.inputs.some(device => device.id === id))
  return <section data-testid="midi-input-setup" aria-label="MIDI inputs">
    <h3>MIDI inputs <InfoTip topic="MIDI inputs">Choose inputs, then connect explicitly. Connecting does not start recording. Missing or interrupted inputs stay disconnected until you reconnect them. MIDI recording controls are not available yet. Input activity alone never creates a recording.</InfoTip></h3>
    {error && <p role="alert">{error}</p>}
    {devices?.inputs.map(device => <label key={device.id} style={{ display: 'block' }}>
      <input type="checkbox" checked={selected.includes(device.id)} disabled={busy} onChange={event => setSelected(ids => event.target.checked ? [...ids, device.id] : ids.filter(id => id !== device.id))} /> {device.name}
    </label>)}
    {missing.map((id, i) => <label key={id} style={{ display: 'block' }}><input type="checkbox" checked disabled={busy} onChange={() => setSelected(ids => ids.filter(value => value !== id))} />Unavailable saved input {i + 1}</label>)}
    {devices && devices.inputs.length === 0 && <p>No MIDI inputs found.</p>}
    <div className="mu-row">
      <Button kind="secondary" data-testid="midi-connect" disabled={busy || !devices} onClick={() => void change(false)}>Connect selected inputs</Button>
      <Button kind="secondary" data-testid="midi-disconnect" disabled={busy} onClick={() => void change(true)}>Disconnect inputs</Button>
      <Button kind="secondary" disabled={busy} onClick={() => void load()}>Refresh MIDI devices</Button>
    </div>
    {streams.map(stream => <p key={stream.id} data-testid="midi-stream-state">{stream.name}: {stream.interrupted ? 'Interrupted — queued events are kept; reconnect after recovery' : stream.open ? 'Connected' : 'Disconnected'} · {stream.accepted} messages · {stream.capturing ? 'Capture active' : 'Recording off'}{stream.unsupported ? ` · ${stream.unsupported} unsupported messages` : ''}</p>)}
  </section>
}
