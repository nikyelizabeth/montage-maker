import { audioEnumerationStatus } from '../../../../shared/settingsSections'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Checkbox, ErrorNotice, Notice, Popover, Select } from '../../ui'
import { measureConfirmText, measureTipText, roundTripErrorText } from './roundTripText'
import {
  ONE_PAIR,
  SUPPORT_LABEL,
  actualBufferNote,
  asReply,
  buildDeviceChoice,
  deviceStatusText,
  driverSelectOptions,
  inputSelectOptions,
  mergeMeasuredRoundTrip,
  outputSelectOptions,
  parseList,
  previewAsioFixture,
  previewMeasuredRow,
  roundTripDisplayText,
  selectedOutputPairStart,
  toDb
} from './audioDeviceSetupComplexityHelpers'
import { InfoTip } from '../InfoTip'
import { loadEngineWorkers, loadSampleStreamBudget, measureRoundTrip, openAsioDriverSettings, saveEngineWorkers, saveSampleStreamBudget } from '../../store/audioDriverSettings'
import {
  CLOSED_STATE,
  asioChannelSummary,
  DEFAULT_BUFFER_FRAMES,
  DEFAULT_RECORDING_PRESET,
  DEFAULT_SAMPLE_RATE,
  PLANNED_FEATURES,
  PLATFORM_TABLE,
  SAMPLE_RATES,
  bufferNote,
  selectableBuffers,
  recordingPresetBuffers,
  nearestBuffer,
  latencyLabel,
  normalizeDevicePrefs,
  normalizeRecordingPreset,
  outputPairs,
  type RecordingPreset,
  parseDeviceState,
  xrunsPerMinute,
  type BackendId,
  type BackendInfo,
  type DeviceChoice,
  type DeviceInfo,
  type DeviceList,
  type DeviceState
} from '../../../../shared/audioDevices'
import { DEFAULT_SRC_QUALITY, isSrcQuality, type SrcQuality } from '../../../../shared/srcQuality'
import { DEFAULT_SAMPLE_STREAM_BUDGET_MB, SAMPLE_STREAM_BUDGET_CHOICES_MB, isSampleStreamBudgetMb, sampleStreamBudgetLabel, type SampleStreamBudgetMb } from '../../../../shared/sampleStreamBudget'
import { DEFAULT_ENGINE_WORKERS, engineWorkerChoices, engineWorkersFromChoice, normalizeEngineWorkers, type EngineWorkersSetting } from '../../../../shared/engineWorkers'
import { findMeasured, normalizeRoundTrips, type MeasuredRoundTrip } from '../../../../shared/audioRoundTrip'
import { ROUND_TRIP_INPUT_CHOICES, loadRoundTripInput, normalizeRoundTripInput, saveRoundTripInput } from '../../../../shared/roundTripInput'
import { LevelMeter } from './Strip'
import { MidiInputsSetup } from './MidiInputsSetup'
import { MidiOutputsSetup } from './MidiOutputsSetup'
import { TimecodeSyncSetup } from './TimecodeSyncSetup'

/**
 * Audio Device Setup (task DAW-B2). A self-contained panel: it holds no window assumptions, so it can sit in a dialog now and
 * in a detached panel when the docking registry takes it (Journey 6). It talks only to `window.api.audio`; main refuses every
 * call unless the Music Studio flag or the test hooks are on. Devices are listed on demand, never at app startup.
 */
/** DAW-MC2b "Processing threads" (auto | worker count); the service applies it at the next device open. */
function useEngineWorkers(
  state: DeviceState,
  setError: (message: string) => void
): { workers: EngineWorkersSetting; logicalCores: number; workersChanged: boolean; saveWorkers: (choice: string) => void } {
  const [workers, setWorkers] = useState<EngineWorkersSetting>(DEFAULT_ENGINE_WORKERS)
  const [logicalCores, setLogicalCores] = useState(0)
  const [workersChanged, setWorkersChanged] = useState(false)
  useEffect(() => {
    let alive = true
    void loadEngineWorkers().then((v) => {
      const r = asReply(v)
      if (!alive || r.ok === false) return
      const w = normalizeEngineWorkers(r['value'])
      if (w !== null) setWorkers(w)
      if (typeof r['logicalCores'] === 'number') setLogicalCores(r['logicalCores'])
    })
    return () => {
      alive = false
    }
  }, [])
  // The note goes once the device has opened again (another open = the new count is applied).
  const deviceKey = `${state.state}|${state.backend ?? ''}|${state.outputId ?? ''}|${state.sampleRate ?? ''}|${state.bufferFrames ?? ''}`
  const keyAtChange = useRef<string | null>(null)
  const deviceMoved = useRef(false)
  useEffect(() => {
    if (keyAtChange.current === null) return
    if (deviceKey !== keyAtChange.current) deviceMoved.current = true
    if (deviceMoved.current && state.state === 'open') {
      keyAtChange.current = null
      deviceMoved.current = false
      setWorkersChanged(false)
    }
  }, [deviceKey, state.state])
  const saveWorkers = (choice: string): void => {
    const w = engineWorkersFromChoice(choice)
    if (w === null) return
    setWorkers(w)
    setWorkersChanged(true)
    keyAtChange.current = deviceKey
    deviceMoved.current = false
    void saveEngineWorkers(w).then((x) => {
      const r = asReply(x)
      if (r.ok === false) setError(String(r.error ?? 'Could not save the processing threads setting.'))
    })
  }
  return { workers, logicalCores, workersChanged, saveWorkers }
}

export function AudioDeviceSetup(p:{ testHooks?: boolean; midiStep?: boolean }): React.JSX.Element {
  const [backends, setBackends] = useState<BackendInfo[]>([])
  const [backend, setBackend] = useState<BackendId>('wasapi-shared')
  const [list, setList] = useState<DeviceList | null>(null)
  const [outputId, setOutputId] = useState('')
  const [inputId, setInputId] = useState('')
  const [sampleRate, setSampleRate] = useState(DEFAULT_SAMPLE_RATE)
  const [bufferFrames, setBufferFrames] = useState(DEFAULT_BUFFER_FRAMES)
  const [outStart, setOutStart] = useState(0) // DAW-ASIO2c §4: output stereo pair (ASIO only)
  const [roundTrips, setRoundTrips] = useState<MeasuredRoundTrip[]>([]) // DAW-ASIO2c §5: this profile's measurements
  const [measuring, setMeasuring] = useState(false)
  const [rtError, setRtError] = useState('')
  const [rtInput, setRtInput] = useState(1) // HW-SCARLETT-2f: 1-based input the round trip records; remembered per input device
  const [state, setState] = useState<DeviceState>({ ...CLOSED_STATE })
  const [notices, setNotices] = useState<string[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const midiRoot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (p.midiStep) midiRoot.current?.scrollIntoView({ block: 'start' })
    else if (p.midiStep === false) {
      const main = root.current?.closest('.settings-main')
      if (main) main.scrollTop = 0
    }
  }, [p.midiStep])
  const [meters, setMeters] = useState({ outputPeak: 0, inputPeak: 0 })
  const [diag, setDiag] = useState('')
  const [copied, setCopied] = useState(false)
  const seq = useRef(0)
  const root = useRef<HTMLElement>(null)
  // Inside a dialog, focus starts on the first field (Driver), not on a button with a tooltip (UI review row 7). Child effects run
  // before the Dialog's own focus effect, which then keeps this focus. The test page (no dialog) is left alone.
  useEffect(() => {
    if (root.current?.closest('[role="dialog"]')) root.current.querySelector<HTMLElement>('[data-testid="audio-driver"]')?.focus()
  }, [])
  const [recPreset, setRecPreset] = useState<RecordingPreset>({ ...DEFAULT_RECORDING_PRESET })
  // DAW-ASIO2: dropouts per minute, from the xrun counter read every 5 s over the last minute.
  const [xrunRate, setXrunRate] = useState<number | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state
  const xrunSamples = useRef<{ t: number; xruns: number }[]>([])
  useEffect(() => {
    const id = setInterval(() => {
      const s = stateRef.current
      const now = Date.now()
      if (s.state !== 'open') {
        xrunSamples.current = []
        setXrunRate(null)
        return
      }
      xrunSamples.current = [...xrunSamples.current.filter((x) => now - x.t <= 60_000), { t: now, xruns: s.xruns }]
      setXrunRate(xrunsPerMinute(xrunSamples.current, now))
    }, 5000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    let alive = true
    void window.api.audio.recPresetGet().then((v) => {
      const r = asReply(v)
      if (alive && r.ok !== false) setRecPreset(normalizeRecordingPreset(r['preset']))
    })
    return () => {
      alive = false
    }
  }, [])
  const [srcQuality, setSrcQuality] = useState<SrcQuality>(DEFAULT_SRC_QUALITY)
  useEffect(() => {
    let alive = true
    void window.api.audio.srcQualityGet().then((v) => {
      const r = asReply(v)
      if (alive && r.ok !== false && isSrcQuality(r['quality'])) setSrcQuality(r['quality'])
    })
    return () => {
      alive = false
    }
  }, [])
  const saveSrcQuality = (v: string): void => {
    if (!isSrcQuality(v)) return
    setSrcQuality(v)
    void window.api.audio.srcQualitySet(v).then((x) => {
      const r = asReply(x)
      if (r.ok === false) setError(String(r.error ?? 'Could not save the conversion quality.'))
    })
  }
  const [streamMb, setStreamMb] = useState<SampleStreamBudgetMb>(DEFAULT_SAMPLE_STREAM_BUDGET_MB)
  useEffect(() => {
    let alive = true
    void loadSampleStreamBudget().then((v) => {
      const r = asReply(v)
      if (alive && r.ok !== false && isSampleStreamBudgetMb(r['budgetMb'])) setStreamMb(r['budgetMb'])
    })
    return () => {
      alive = false
    }
  }, [])
  const saveStreamMb = (v: string): void => {
    const mb = Number(v)
    if (!isSampleStreamBudgetMb(mb)) return
    setStreamMb(mb)
    void saveSampleStreamBudget(mb).then((x) => {
      const r = asReply(x)
      if (r.ok === false) setError(String(r.error ?? 'Could not save the sampler memory size.'))
    })
  }
  const { workers, logicalCores, workersChanged, saveWorkers } = useEngineWorkers(state, setError)
  const saveRecPreset =(next: RecordingPreset): void => {
    setRecPreset(next)
    void window.api.audio.recPresetSet(next).then((v) => {
      const r = asReply(v)
      if (r.ok === false) setError(String(r.error ?? 'Could not save the recording buffer setting.'))
      else setRecPreset(normalizeRecordingPreset(r['preset']))
    })
  }

  const fetchList = useCallback(async (b: BackendId, refresh: boolean): Promise<DeviceList | null> => {
    setLoading(true)
    try {
      const r = asReply(await window.api.audio.devices(b, refresh))
      if (r.ok === false) {
        setError(String(r.error ?? 'Could not list devices.'))
        return null
      }
      const l = parseList(r)
      if (l) setList(l)
      return l
    } finally {
      setLoading(false)
    }
  }, [])

  const loadDiag = useCallback(async (b: BackendId) => {
    const r = asReply(await window.api.audio.diagnostics(b))
    if (typeof r['text'] === 'string') setDiag(r['text'])
  }, [])

  // Open the dialog: saved choice (with fallback notices) and the live state. Nothing here runs at app startup.
  useEffect(() => {
    let alive = true
    void (async () => {
      const r = asReply(await window.api.audio.setup())
      if (!alive) return
      if (r.ok === false) {
        setError(String(r.error ?? 'The audio engine is not available.'))
        setLoading(false)
        return
      }
      const bs = (r['backends'] as BackendInfo[]) ?? []
      setBackends(bs)
      setRoundTrips(normalizeRoundTrips(r['roundTrips']))
      const resolved = r['resolved'] as { choice: DeviceChoice | null; notices: string[] } | undefined
      const saved = normalizeDevicePrefs(r['saved'])
      const live = parseDeviceState(r['state'])
      setNotices([...(resolved?.notices ?? []), ...(typeof r['bufferNotice'] === 'string' ? [r['bufferNotice']] : [])])
      const c = resolved?.choice ?? saved ?? null
      const b = live.state === 'open' && live.backend ? live.backend : (c?.backend ?? bs.find((x) => x.available)?.id ?? 'wasapi-shared')
      setBackend(b)
      const l = await fetchList(b, false)
      if (!alive) return
      setLoading(false)
      if (live.state === 'open') {
        setState(live)
        setOutputId(live.outputId ?? '')
        setInputId(live.inputId ?? '')
        setSampleRate(live.sampleRate || DEFAULT_SAMPLE_RATE)
        setBufferFrames(live.bufferFrames || DEFAULT_BUFFER_FRAMES)
        setOutStart(live.outputChannelStart ?? 0)
      } else if (c && l) {
        setOutputId(c.outputId)
        setInputId(c.inputId ?? '')
        setSampleRate(c.sampleRate)
        setBufferFrames(c.bufferFrames)
        setOutStart(c.outputChannelStart ?? 0)
        // Open what was resolved (the saved device, or the system default when it is gone). The saved choice is not rewritten.
        const o = asReply(await window.api.audio.open(c))
        if (alive) {
          if (o.ok === false) setError(String(o.error ?? ''))
          else setState(parseDeviceState(o['value']))
        }
      } else if (l) {
        const d = l.outputs.find((x) => x.isDefault) ?? l.outputs[0]
        if (d) setOutputId(d.id)
      }
      setLoading(false)
      void loadDiag(b)
    })().catch((e: unknown) => {
      if (alive) {
        setLoading(false)
        setError(e instanceof Error ? e.message : 'Could not list audio devices.')
      }
    })
    return () => {
      alive = false
    }
  }, [fetchList, loadDiag])

  useEffect(() => {
    const off1 = window.api.audio.onState((s) => {
      const st = parseDeviceState(s)
      setState(st)
      if (st.state !== 'open') setMeters({ outputPeak: 0, inputPeak: 0 })
    })
    const off2 = window.api.audio.onMeters((m) => {
      const o = m as { outputPeak?: number; inputPeak?: number }
      setMeters({ outputPeak: Number(o.outputPeak) || 0, inputPeak: Number(o.inputPeak) || 0 })
    })
    return () => {
      off1()
      off2()
    }
  }, [])

  const apply = useCallback(
    async (c: DeviceChoice): Promise<void> => {
      const mine = ++seq.current
      setError('')
      const r = asReply(await window.api.audio.open(c))
      if (mine !== seq.current) return
      if (r.ok === false) {
        setError(String(r.error ?? 'Could not open the device.'))
        setState({ ...CLOSED_STATE, reason: String(r.error ?? '').slice(0, 120) })
        return
      }
      const st = parseDeviceState(r['value'])
      setState(st)
      setNotices([])
      await window.api.audio.savePrefs(c) // only what the person picked is saved
      // ASIO drivers report their sizes/rates only once open (listing never loads a driver): re-read the list.
      if (st.backend === 'asio') await fetchList('asio', true)
      void loadDiag(c.backend)
    },
    [loadDiag, fetchList]
  )

  const choice = (over: Partial<DeviceChoice> = {}): DeviceChoice =>
    buildDeviceChoice({ backend, outputId, inputId, sampleRate, bufferFrames, outStart }, over)

  const onBackend = async (b: BackendId): Promise<void> => {
    setBackend(b)
    setOutStart(0)
    setError('')
    const l = await fetchList(b, false)
    if (!l) return
    const d = l.outputs.find((x) => x.isDefault) ?? l.outputs[0]
    setOutputId(d?.id ?? '')
    setInputId('')
    if (d) await apply({ backend: b, outputId: d.id, sampleRate, bufferFrames })
  }
  const onOutput = (id: string): void => {
    setOutputId(id)
    setOutStart(0) // another driver: its first pair
    const c = choice({ outputId: id })
    delete c.outputChannelStart
    void apply(c)
  }
  const onOutputPair = (start: number): void => {
    setOutStart(start)
    const c = choice()
    if (start > 0) c.outputChannelStart = start
    else delete c.outputChannelStart
    void apply(c)
  }
  // §5: plays a click on the open output pair and records input 1; main stores a found round trip for this setup.
  // Runs only from the confirm's Measure button (FIX-DAW-ASIO2c row 2), never from opening the confirm.
  const measure = async (): Promise<void> => {
    setRtError('')
    setMeasuring(true)
    try {
      const r = asReply(await measureRoundTrip(rtInput))
      if (r.ok === false) setRtError(roundTripErrorText(String(r.error ?? 'Could not measure the round trip.'), openStart))
      else {
        const row = normalizeRoundTrips([r['value']])[0]
        if (row) setRoundTrips((list) => mergeMeasuredRoundTrip(list, row))
      }
    } finally {
      setMeasuring(false)
    }
  }
  const rtDevice = state.inputId ?? inputId
  useEffect(() => { setRtInput(loadRoundTripInput(window.localStorage, rtDevice)) }, [rtDevice])
  const onRtInput = (v: string): void => {
    const n = normalizeRoundTripInput(v)
    setRtInput(n)
    saveRoundTripInput(window.localStorage, rtDevice, n)
  }
  const onInput = (id: string): void => {
    setInputId(id)
    const c = choice()
    if (id) c.inputId = id
    else delete c.inputId
    void apply(c)
  }
  const onRate = (n: number): void => {
    setSampleRate(n)
    void apply(choice({ sampleRate: n }))
  }
  const onBuffer = (n: number): void => {
    setBufferFrames(n)
    void apply(choice({ bufferFrames: n }))
  }
  const refresh = async (): Promise<void> => {
    setError('')
    const bs = asReply(await window.api.audio.backends())
    if (bs.ok !== false && Array.isArray(bs['value'])) setBackends(bs['value'] as BackendInfo[])
    await fetchList(backend, true)
    void loadDiag(backend)
  }
  const tone = async (): Promise<void> => {
    const r = asReply(await window.api.audio.tone(!state.tone))
    if (r.ok === false) setError(String(r.error ?? 'Could not play the test tone.'))
    else setState(parseDeviceState(r['value']))
  }
  const driverSettings = async (): Promise<void> => {
    setError('')
    const r = asReply(await openAsioDriverSettings())
    if (r.ok === false) setError(String(r.error ?? 'Could not open the driver settings.'))
    else {
      const st = parseDeviceState(r['value'])
      setState(st)
      if (st.backend) await fetchList(st.backend, true) // the driver may now offer other sizes/rates
    }
  }
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(diag)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setError('Could not copy. Select the text and press Ctrl+C.')
    }
  }

  // Test hooks only (DAW-ASIO2b cp4 shots): shows what an open ASIO driver + a fallback notice look like, in this view only.
  // Nothing is sent to the engine and nothing is saved; default/release builds have no ASIO, so this is the only way to shoot it.
  const previewAsio = (): void => {
    const fx = previewAsioFixture()
    setBackend('asio')
    setBackends(fx.backends)
    setNotices([])
    setError('')
    setList(fx.list)
    setOutputId(fx.driver)
    setInputId(fx.driver)
    setSampleRate(44100)
    setBufferFrames(512)
    setState(fx.state)
  }

  // Test hooks only (FIX-DAW-ASIO2c row 6 shot): the success row "Measured: X ms (date)" on top of the ASIO preview, drawn by the
  // same view logic. Nothing is played, measured or saved; the real store path is covered by test/asioDevices.test.ts.
  const previewMeasured = (): void => {
    const row = previewMeasuredRow(state, new Date().toISOString())
    if (!row) return
    setRtError('')
    setRoundTrips((l) => [...l.filter((x) => !(x.backend === row.backend && x.driver === row.driver)), row])
  }

  const out: DeviceInfo | undefined = list?.outputs.find((d) => d.id === outputId)
  const rates = out && out.sampleRates.length ? SAMPLE_RATES.filter((r) => out.sampleRates.includes(r)) : SAMPLE_RATES
  const buffers = selectableBuffers(out?.bufferSizes)
  const bufferWarn = bufferNote(bufferFrames, sampleRate)
  const presetBuffers = recordingPresetBuffers(out?.bufferSizes)
  // A saved size this device lacks is shown as the nearest supported one (main applies the same fallback when it switches).
  const presetFrames = presetBuffers.includes(recPreset.frames) ? recPreset.frames : nearestBuffer(presetBuffers, recPreset.frames)
  const presetWarn = bufferNote(presetFrames, sampleRate)
  const open = state.state === 'open'
  // §4: channel names exist only for the open ASIO driver.
  const asioOpen = open && state.backend === 'asio'
  const pairs = asioOpen ? outputPairs(out?.channelNames ?? []) : []
  // Row 1: the pair the engine has open (the impulse plays there); WASAPI is always output 1.
  const openStart = asioOpen ? (state.outputChannelStart ?? 0) : 0
  // §5: Measured (this backend + driver + buffer + rate) > Reported (driver input + output) > not measured.
  const measured = open && state.backend && state.outputId ? findMeasured(roundTrips, { backend: state.backend, driver: state.outputId, bufferFrames: state.bufferFrames, sampleRate: state.sampleRate }) : undefined
  const roundTripText = roundTripDisplayText(measured, open, state)
  const asioIns = asioOpen && state.inputId ? asioChannelSummary(list?.inputs.find((d) => d.id === state.inputId)?.channelNames, 'input') : null
  const statusText = deviceStatusText(state)
  const bufferDiffNote = open ? actualBufferNote(state.backend, state.bufferFrames, bufferFrames) : null

  function audioShellStatus(): React.JSX.Element {
    return (
      <div className={`mu-audio-status s-${state.state}`} data-testid="audio-status-row">
        <span className="mu-audio-status-text" role="status" aria-live="polite" data-testid="audio-status">
          {audioEnumerationStatus(loading, list ? { inputs: list.inputs.length, outputs: list.outputs.length } : null, statusText)}
        </span>
        {state.state === 'disconnected' && outputId && <Button kind="secondary" onClick={() => void apply(choice())}>Reconnect</Button>}
        <Button kind="secondary" onClick={() => void refresh()} title="List the devices again" data-testid="audio-refresh">Refresh devices</Button>
      </div>
    )
  }

  function audioShellNotices(): React.JSX.Element {
    return (
      <>
        {/* Adaptations ("we used another value, your choice is kept") are warnings, not errors (row 4); real failures use ErrorNotice. */}
        {state.sampleRateChangedTo ? <Notice tone="warn">The driver changed the sample rate to {state.sampleRateChangedTo} Hz.</Notice> : null}
        {state.asioFallback ? (
          <div className="mu-audio-notice-row" data-testid="audio-asio-fallback">
            <Notice tone="warn">{state.asioFallback}</Notice>
            <Button kind="secondary" onClick={() => void onBackend('wasapi-shared')} data-testid="audio-use-wasapi">Use WASAPI</Button>
          </div>
        ) : null}
        {notices.map((n) => <Notice key={n} tone="warn" testId="audio-adapt-notice">{n}</Notice>)}
        {error && <ErrorNotice error={error} />}
      </>
    )
  }

  function audioShellDeviceGrid(): React.JSX.Element {
    return (
      <>
        <div className="mu-audio-grid">
          <Select
            label="Driver"
            value={backend}
            options={driverSelectOptions(backends)}
            onChange={(v) => void onBackend(v)}
            testId="audio-driver"
          />
          <Select
            label="Output device"
            value={outputId}
            options={outputSelectOptions(list)}
            onChange={onOutput}
            disabled={!list || list.outputs.length === 0}
            testId="audio-output"
          />
          <Select
            label="Input device"
            title="List only: monitoring is off, nothing from this input is played back."
            value={inputId}
            options={inputSelectOptions(list)}
            onChange={onInput}
            disabled={!list}
            testId="audio-input"
          />
          <Select
            label="Sample rate"
            value={String(sampleRate)}
            options={rates.map((r) => ({ value: String(r), label: `${r} Hz` }))}
            onChange={(v) => onRate(Number(v))}
            testId="audio-rate"
          />
          <Select
            label="Buffer size"
            value={String(bufferFrames)}
            options={buffers.map((b) => ({ value: String(b), label: `${b} frames` }))}
            onChange={(v) => onBuffer(Number(v))}
            testId="audio-buffer-size"
          />
        </div>
        {bufferWarn && <Notice tone="warn" testId="audio-buffer-note">{bufferWarn}</Notice>}
        {sampleRate >= 176400 && <Notice tone="neutral" testId="audio-highrate-note">{sampleRate} Hz uses about 4 times the CPU, memory and disk space of 48000 Hz. Use it only when you need it.</Notice>}
      </>
    )
  }

  function audioShellQualityWorkers(): React.JSX.Element {
    return (
      <>
        <div className="mu-audio-grid">
          <div className="mu-audio-field">
            <Select
              label="Preview conversion quality"
              value={srcQuality}
              options={[{ value: 'highest', label: 'Highest (default)' }, { value: 'fast', label: 'Fast (lighter on the CPU)' }]}
              onChange={saveSrcQuality}
              testId="audio-src-quality"
            />
            <InfoTip topic="Preview conversion quality">Applies to live playback of files whose sample rate differs from the project. Export, bounce and freeze always use Highest.</InfoTip>
          </div>
          <div className="mu-audio-field" data-setting="sampler-memory">
            <Select
              label="Sampler memory"
              value={String(streamMb)}
              options={SAMPLE_STREAM_BUDGET_CHOICES_MB.map((mb) => ({ value: String(mb), label: sampleStreamBudgetLabel(mb) }))}
              onChange={saveStreamMb}
              testId="audio-sampler-memory"
            />
            <InfoTip topic="Sampler memory">Long samples in the sampler play from disk while you listen; this is how much memory they may use. A change applies the next time the audio engine starts. Protected samples always stay in memory. Export and bounce load samples fully.</InfoTip>
          </div>
          <div className="mu-audio-field" data-setting="processing-threads">
            <Select
              label="Processing threads"
              value={String(workers)}
              options={engineWorkerChoices(logicalCores, workers)}
              onChange={saveWorkers}
              testId="audio-engine-workers"
            />
            <InfoTip topic="Processing threads">How many CPU cores mix your tracks during playback. Auto picks a safe number for this computer and buffer size. Lower it if other apps need the CPU. The sound is identical at every setting.</InfoTip>
          </div>
        </div>
        {workersChanged && <Notice tone="neutral" testId="audio-engine-workers-note">Applies the next time the audio device opens.</Notice>}
      </>
    )
  }

  function audioShellRecPreset(): React.JSX.Element {
    return (
      <>
        <div className="mu-audio-grid" data-testid="audio-rec-preset">
          <Checkbox label="Use low-latency buffer while recording" checked={recPreset.enabled} onChange={(enabled) => saveRecPreset({ ...recPreset, enabled })} testId="audio-rec-preset-on" />
          <div className="mu-audio-field">
            <Select
              label="Recording buffer"
              value={String(presetFrames)}
              options={presetBuffers.map((b) => ({ value: String(b), label: `${b} frames` }))}
              onChange={(v) => saveRecPreset({ ...recPreset, frames: Number(v) })}
              disabled={!recPreset.enabled}
              testId="audio-rec-preset-size"
            />
            <InfoTip topic="Recording buffer">While a track is armed or monitoring (never during a take) the device switches to this size, then returns to the normal size after recording.</InfoTip>
          </div>
        </div>
        {presetWarn && <Notice tone="warn" testId="audio-rec-preset-note">{presetWarn}</Notice>}
      </>
    )
  }

  function audioShellAdvanced(): React.JSX.Element {
    return (
      <>
        <Button kind="secondary" aria-expanded={advancedOpen} aria-controls="audio-advanced-facts" onClick={() => setAdvancedOpen((value) => !value)} data-testid="audio-advanced-toggle">Advanced: latency &amp; dropouts</Button>
        <div id="audio-advanced-facts" hidden={!advancedOpen}>
        <dl className="mu-audio-facts">
          <dt>Actual buffer</dt>
          <dd data-testid="audio-buffer">
            {open ? `${state.bufferFrames} frames` : '—'}
            {bufferDiffNote ? <span className="mu-note"> {bufferDiffNote}</span> : null}
          </dd>
          <dt>Reported output latency</dt><dd data-testid="audio-latency">{open ? latencyLabel(state.outputLatencyMs) : '—'}</dd>
          <dt>Reported input latency</dt><dd>{open && state.inputId ? latencyLabel(state.inputLatencyMs) : '—'}</dd>
          <dt>Round-trip latency</dt>
          {/* Row 5: the action sits next to its value. Row 2: the "…" opens a confirm; only its Measure button plays the click. */}
          <dd className="mu-audio-rt">
            <span data-testid="audio-roundtrip">{roundTripText}</span>
            <span className="mu-audio-field">
              <Popover label="Measure round trip…" trigger={measuring ? 'Measuring…' : 'Measure round trip…'} disabled={!open || measuring} testId="audio-measure-roundtrip">
                {(close) => (
                  <div className="mu-audio-confirm" data-testid="audio-measure-confirm">
                    <p>{measureConfirmText(openStart)}</p>
                    <Select
                      label="Record input"
                      value={String(rtInput)}
                      options={ROUND_TRIP_INPUT_CHOICES.map((n) => ({ value: String(n), label: `Input ${n}` }))}
                      onChange={onRtInput}
                      testId="audio-measure-input"
                    />
                    <div className="mu-audio-confirm-actions">
                      <Button kind="primary" onClick={() => { close(); void measure() }} data-testid="audio-measure-go">Measure</Button>
                      <Button kind="secondary" autoFocus onClick={close} data-testid="audio-measure-cancel">Cancel</Button>
                    </div>
                  </div>
                )}
              </Popover>
              <InfoTip topic="Measure round trip">{measureTipText(openStart)}</InfoTip>
            </span>
          </dd>
          <dt>Dropouts (xruns)</dt><dd data-testid="audio-xruns">{open ? state.xruns : '—'}</dd>
          <dt>Dropouts per minute</dt><dd data-testid="audio-xruns-rate">{open && xrunRate !== null ? xrunRate : '—'}</dd>
        </dl>
        </div>
      </>
    )
  }

  function audioShellAsioFacts(): React.JSX.Element | null {
    if (!asioIns && pairs.length === 0) return null
    return (
      <dl className="mu-audio-facts">
        {asioIns ? (
          <>
            <dt>Input channels</dt>
            <dd data-testid="audio-asio-in-channels">{asioIns.inUse.join(', ')} (first input){asioIns.others.length ? <span className="mu-note">; also recordable: {asioIns.others.join(', ')}</span> : null}</dd>
          </>
        ) : null}
        {pairs.length ? (
          <>
            {/* §4 + row 3: the open driver's stereo pairs, in the same label-left pattern as Input channels, compact width. */}
            <dt>Output channels</dt>
            <dd className="mu-audio-field">
              <Select
                label="Output channels"
                className="mu-audio-inline-select"
                value={String(selectedOutputPairStart(pairs, outStart))}
                options={pairs.map((x) => ({ value: String(x.start), label: x.label }))}
                onChange={(v) => onOutputPair(Number(v))}
                disabled={pairs.length < 2}
                title={pairs.length < 2 ? ONE_PAIR : undefined}
                testId="audio-asio-out-channels"
              />
              {pairs.length < 2 ? <InfoTip topic="Output channels">{ONE_PAIR}</InfoTip> : null}
            </dd>
          </>
        ) : null}
      </dl>
    )
  }

  function audioShellDriverSettings(): React.JSX.Element | null {
    if (!(open && state.backend === 'asio' && state.controlPanel)) return null
    return (
      <div className="mu-audio-test">
        <Button kind="secondary" onClick={() => void driverSettings()} data-testid="audio-driver-settings">Driver settings…</Button>
      </div>
    )
  }

  function audioShellTone(): React.JSX.Element {
    return (
      <>
        {rtError && <Notice tone="warn" testId="audio-roundtrip-error">{rtError}</Notice>}
        {/* One deliberate grid at every width: [Test tone + ?] [Output meter] [Input meter] (row 8). */}
        <div className="mu-audio-tone" data-testid="audio-tone-row">
          <span className="mu-audio-field">
            <Button kind="secondary" onClick={() => void tone()} disabled={!open} selected={state.tone} data-testid="audio-test-tone">{state.tone ? 'Stop test tone' : 'Test tone'}</Button>
            <InfoTip topic="Test tone">Low level, fades in and out, stops by itself after 3 seconds.</InfoTip>
          </span>
          <span className="mu-audio-meter"><span className="ui-label">Output</span><LevelMeter kind="peak" db={toDb(meters.outputPeak)} label="Output" /></span>
          <span className="mu-audio-meter" title="Monitoring is off: the meter shows the input level, nothing is played back.">
            <span className="ui-label">Input</span><LevelMeter kind="peak" db={toDb(meters.inputPeak)} label="Input" />
          </span>
        </div>
      </>
    )
  }

  function audioShellHooks(): React.JSX.Element | null {
    if (!p.testHooks) return null
    return (
      <div className="mu-audio-hooks">
        <Button kind="secondary" onClick={() => void window.api.audio.debugUnplug(false)}>Simulate unplug</Button>
        <Button kind="secondary" onClick={() => void window.api.audio.debugUnplug(true)}>Simulate replug</Button>
        <Button kind="secondary" onClick={previewAsio} data-testid="audio-preview-asio">Preview ASIO state</Button>
        <Button kind="secondary" onClick={previewMeasured} data-testid="audio-preview-measured">Preview measured round trip</Button>
      </div>
    )
  }

  function audioShellFoot(): React.JSX.Element {
    return (
      <>
        <div ref={midiRoot} data-testid="settings-midi-step">
        <MidiInputsSetup />
        <MidiOutputsSetup />
        </div>
        <TimecodeSyncSetup input={list?.inputs.find((d) => d.id === inputId)} output={list?.outputs.find((d) => d.id === outputId)} />
        <h3>Not built yet</h3>
        {/* FIX-ST6c-review: "Clock-source selection" read like Timecode sync above it; name it as the word-clock item it is. */}
        <ul className="mu-audio-planned">{PLANNED_FEATURES.map((f) => <li key={f}>{f === 'Clock-source selection' ? 'Audio clock source (word clock)' : f}: planned</li>)}</ul>

        <h3>Platform support</h3>
        <table className="mu-audio-table">
          <thead><tr><th scope="col">Platform</th><th scope="col">Driver</th><th scope="col">Status</th><th scope="col">Note</th></tr></thead>
          <tbody>{PLATFORM_TABLE.map((r) => <tr key={`${r.platform}${r.backend}`}><td>{r.platform}</td><td>{r.backend}</td><td>{SUPPORT_LABEL[r.support]}</td><td>{r.note}</td></tr>)}</tbody>
        </table>

        <h3>Diagnostics</h3>
        <textarea className="mu-audio-diag" readOnly rows={10} value={diag} aria-label="Diagnostics text" />
        <div className="mu-audio-field"><Button kind="secondary" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy diagnostics'}</Button> <span className="mu-note">No file paths, project names or profile names.</span></div>
      </>
    )
  }

  return (
    <section className="mu-audio" aria-label="Audio device setup" ref={root}>
      {/* One title: the dialog's "Audio device setup" (UI review row 1). Status text and Refresh share one row. */}
      {audioShellStatus()}
      {audioShellNotices()}
      {audioShellDeviceGrid()}
      {audioShellQualityWorkers()}
      {audioShellRecPreset()}
      {audioShellAdvanced()}
      {audioShellAsioFacts()}
      {audioShellDriverSettings()}
      {audioShellTone()}
      {audioShellHooks()}
      {audioShellFoot()}
    </section>
  )
}
