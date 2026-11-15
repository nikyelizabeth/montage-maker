import { useEffect, useMemo, useState } from 'react'
import { labsFlagEnabled } from '../LabsSettingsSection'
import {
  defaultMultiInputGrid,
  friendlyInterfaceLabel,
  INPUT_PRESETS_LABS_ID,
  INPUT_ROW_COLORS,
  inputColorName,
  inputPairBlockedReason,
  inputPairingLabels,
  makeInputPreset,
  pairGridRow,
  presetsForInterface,
  unpairGridRow,
  type InputPreset,
  type MultiInputGridRow
} from '../../../../shared/music/inputPresets'
import { linearToDb, newMeter, updateMeter, type MeterState } from '../../../../shared/music/recording'
import { Button, Dialog, Select, TextField } from '../../ui'
import { InfoTip } from '../InfoTip'
import { LevelMeter } from './Strip'
import {
  applyMultiInputSetup,
  fetchAudioInterfaceIdentity,
  loadInputPresets,
  removeStoredInputPreset,
  upsertStoredInputPreset
} from '../../store/inputPresets'

const MONITOR_OPTIONS: { value: 'off' | 'software'; label: string }[] = [
  { value: 'off', label: 'Off' },
  { value: 'software', label: 'Software' }
]

const COLOR_OPTIONS = [
  { value: '', label: 'Default' },
  ...INPUT_ROW_COLORS.map((c) => ({ value: c, label: inputColorName(c) }))
]

export function inputPresetsUiEnabled(): boolean {
  return labsFlagEnabled(INPUT_PRESETS_LABS_ID)
}

type Props = {
  deviceInputs: number
  /** Live peaks from RecStatusReport tracks (same order as configured inputs); empty until configure. */
  peaks?: number[]
  onClose: () => void
  /** Called after configure succeeds so the parent can refresh status. */
  onConfigured: (reply: unknown) => void
}

/**
 * Multi-input / band setup (R12b): grid of device inputs → named coloured tracks, mono/stereo pairing,
 * per-row monitoring, meters, save/apply presets, one-click create tracks. Shown only when Labs
 * `labs.inputPresets` is on (1.6.12 work-ahead; default off).
 */
export function MultiInputSetup({ deviceInputs, peaks = [], onClose, onConfigured }: Props): React.JSX.Element {
  // Prefs live in this profile's Chromium partition; a fixed key is enough (no cross-profile leak).
  const profileId = 'default'
  const [rows, setRows] = useState<MultiInputGridRow[]>(() => defaultMultiInputGrid(deviceInputs))
  const [presetName, setPresetName] = useState('Band setup')
  const [presets, setPresets] = useState<InputPreset[]>(() => loadInputPresets(profileId))
  const [interfaceId, setInterfaceId] = useState('unknown:default')
  const [interfaceLabel, setInterfaceLabel] = useState('Audio input')
  const [selectedPresetId, setSelectedPresetId] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [meters, setMeters] = useState<MeterState[]>(() => rows.map(() => newMeter(Date.now())))

  useEffect(() => {
    let alive = true
    void fetchAudioInterfaceIdentity().then((iface) => {
      if (!alive) return
      setInterfaceId(iface.id)
      setInterfaceLabel(iface.label)
    })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    setRows(defaultMultiInputGrid(deviceInputs))
  }, [deviceInputs])

  useEffect(() => {
    const now = Date.now()
    setMeters((prev) => rows.map((_, i) => updateMeter(prev[i] ?? newMeter(now), peaks[i] ?? 0, now, false)))
  }, [peaks, rows])

  const forInterface = useMemo(() => presetsForInterface(presets, interfaceId), [presets, interfaceId])

  const updateRow = (index: number, patch: Partial<MultiInputGridRow>): void => {
    setRows((list) => list.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }

  const createTracks = async (): Promise<void> => {
    setBusy(true)
    setError('')
    setNote('')
    try {
      const result = await applyMultiInputSetup(rows, deviceInputs)
      if (result.reply !== undefined) onConfigured(result.reply)
      if (!result.ok) {
        setError(result.error ?? 'Could not create tracks from inputs.')
        return
      }
      setNote(result.note ?? '')
    } finally {
      setBusy(false)
    }
  }

  const savePreset = (): void => {
    setError('')
    const preset = makeInputPreset({
      id: crypto.randomUUID(),
      name: presetName || `${interfaceLabel} layout`,
      interfaceId,
      interfaceLabel,
      rows,
      nowMs: Date.now()
    })
    const next = upsertStoredInputPreset(profileId, preset)
    setPresets(next)
    setSelectedPresetId(preset.id)
    setNote(`Saved preset “${preset.name}”.`)
  }

  const applyPreset = (id: string): void => {
    const preset = forInterface.find((p) => p.id === id) ?? presets.find((p) => p.id === id)
    if (!preset) return
    setSelectedPresetId(id)
    setRows(preset.rows.map((r, i) => ({ ...r, inputIndex: r.channels[0] ?? i })))
    setPresetName(preset.name)
    setNote(`Loaded “${preset.name}”. Choose Create tracks from inputs to apply.`)
  }

  const deletePreset = (): void => {
    if (!selectedPresetId) return
    const next = removeStoredInputPreset(profileId, selectedPresetId)
    setPresets(next)
    setSelectedPresetId('')
    setNote('Preset removed.')
  }

  return (
    <Dialog
      title="Multi-input setup"
      size="L"
      width={900}
      onClose={onClose}
      className="multi-input-setup"
      actions={
        <>
          <Button onClick={onClose} data-testid="multi-input-close">Close</Button>
          <Button kind="primary" disabled={busy || deviceInputs <= 0 || rows.length === 0} onClick={() => void createTracks()} data-testid="multi-input-create">
            Create tracks from inputs
          </Button>
        </>
      }
    >
      <p className="multi-input-heading small">
        Map up to {Math.min(deviceInputs, 16)} inputs on <strong>{friendlyInterfaceLabel(interfaceLabel)}</strong> to named tracks.
      </p>
      {deviceInputs <= 0 ? <p role="alert">No audio input is open. Choose an input in device setup first.</p> : null}

      <div className="multi-input-presets" role="group" aria-label="Input presets">
        <TextField label="Preset name" value={presetName} onChange={setPresetName} data-testid="multi-input-preset-name" />
        <Select
          label="Saved for this interface"
          value={selectedPresetId}
          testId="multi-input-preset-select"
          options={[
            { value: '', label: forInterface.length ? 'Choose a preset…' : 'No presets yet' },
            ...forInterface.map((p) => ({ value: p.id, label: p.name }))
          ]}
          onChange={(id) => { if (id) applyPreset(id); else setSelectedPresetId('') }}
        />
        <Button disabled={busy || rows.length === 0} onClick={savePreset} data-testid="multi-input-preset-save">Save preset</Button>
        <Button disabled={!selectedPresetId} onClick={deletePreset} data-testid="multi-input-preset-delete">Delete</Button>
      </div>

      <div className="multi-input-grid" data-testid="multi-input-grid" role="table" aria-label="Inputs to tracks">
        <div className="multi-input-head" role="row">
          <span role="columnheader">Input</span>
          <span role="columnheader">Name</span>
          <span role="columnheader">Colour</span>
          <span role="columnheader">Pairing</span>
          <span role="columnheader">Monitor</span>
          <span role="columnheader">Arm</span>
          <span role="columnheader">Meter</span>
        </div>
        {rows.map((row, i) => {
          const m = meters[i]
          const peak = peaks[i] ?? 0
          const chLabel = row.pairing === 'stereo'
            ? `${row.channels[0]! + 1}+${row.channels[1]! + 1}`
            : String((row.channels[0] ?? 0) + 1)
          const monitorValue: 'off' | 'software' = row.monitor === 'software' || row.monitor === 'auto' ? 'software' : 'off'
          const pairing = inputPairingLabels(row.pairing, row.channels)
          const blocked = inputPairBlockedReason(rows, i)
          return (
            <div key={`${row.inputIndex}-${row.pairing}-${row.channels.join('-')}`} className="multi-input-row" role="row" data-testid="multi-input-row">
              <span role="cell" className="multi-input-ch">{chLabel}</span>
              <span role="cell">
                <TextField
                  label={`Name ${chLabel}`}
                  value={row.name}
                  data-testid="multi-input-name"
                  onChange={(v) => updateRow(i, { name: v })}
                />
              </span>
              <span role="cell" className="multi-input-colour">
                <span
                  className="multi-input-swatch"
                  data-testid="multi-input-swatch"
                  aria-hidden="true"
                  style={row.color ? { background: row.color } : undefined}
                />
                <Select
                  label={`Colour ${chLabel}`}
                  value={row.color ?? ''}
                  testId="multi-input-color"
                  options={row.color && inputColorName(row.color) === 'Custom' ? [...COLOR_OPTIONS, { value: row.color, label: 'Custom' }] : COLOR_OPTIONS}
                  onChange={(v) => updateRow(i, { color: v || null })}
                />
              </span>
              <span role="cell" className="multi-input-pairing">
                <span className="multi-input-pair-state" data-testid="multi-input-pair-state">{pairing.state}</span>
                {row.pairing === 'mono' ? (
                  <Button
                    data-testid="multi-input-pair"
                    title={blocked ?? 'Pair with the next mono input as one stereo track'}
                    disabled={blocked !== null}
                    onClick={() => {
                      const next = pairGridRow(rows, i)
                      if (next) setRows(next)
                    }}
                  >
                    {pairing.action}
                  </Button>
                ) : (
                  <Button
                    data-testid="multi-input-unpair"
                    title="Split into two mono inputs"
                    onClick={() => {
                      const next = unpairGridRow(rows, i)
                      if (next) setRows(next)
                    }}
                  >
                    {pairing.action}
                  </Button>
                )}
              </span>
              <span role="cell">
                <Select
                  label={`Monitor ${chLabel}`}
                  value={monitorValue}
                  testId="multi-input-monitor"
                  options={MONITOR_OPTIONS}
                  onChange={(v) => updateRow(i, { monitor: v })}
                />
              </span>
              <span role="cell">
                <Button
                  className="mu-toggle t-arm"
                  selected={row.armed}
                  tone="danger"
                  data-testid="multi-input-arm"
                  aria-label={`Arm ${row.name}`}
                  onClick={() => updateRow(i, { armed: !row.armed })}
                >
                  R
                </Button>
              </span>
              <span role="cell" data-testid="multi-input-meter">
                <LevelMeter kind="peak" db={linearToDb(peak)} hold={m?.holdDb ?? -Infinity} label={row.name} vertical={false} />
              </span>
            </div>
          )
        })}
      </div>

      <p className="multi-input-heading small">
        <InfoTip topic="Band setup">
          One undo step creates or renames the tracks. Recording stays encrypted for protected projects. Details: help page Band setup (input presets).
        </InfoTip>
        <span className="muted">About this setup</span>
      </p>
      {note ? <output data-testid="multi-input-note" role="status">{note}</output> : null}
      {error ? <output role="alert" data-testid="multi-input-error">{error}</output> : null}
    </Dialog>
  )
}
