/**
 * MixerV2 GR / WIDTH / PHASE chrome on a strip. Values only when the host reported them; otherwise "—".
 * Track strips: GR from meters.gr; width/phase stay dark (engine has no per-track fields yet).
 * Master: phase from loudness.scopes.correlation while analysis is on; width stays dark (no host width field).
 */
import { useEffect, useState } from 'react'
import { sanitizeLoudness } from '../../../../shared/audioProtocol'
import { formatGr, formatSignedUnit, grFill, widthFill, type StripExtraReading } from '../../../../shared/music/stripExtraMeters'
import { useInsertGr, useStripGr } from '../../store/trackMeters'
import { onAudioMeters } from '../../store/viewUi'
import { InfoTip } from '../InfoTip'

function useMasterPhase(): number | null {
  const [phase, setPhase] = useState<number | null>(null)
  useEffect(
    () =>
      onAudioMeters((m) => {
        const o = typeof m === 'object' && m !== null ? (m as Record<string, unknown>) : {}
        const loud = sanitizeLoudness(o['loudness'])
        const c = loud?.scopes?.correlation
        setPhase(typeof c === 'number' && Number.isFinite(c) ? c : null)
      }),
    []
  )
  return phase
}

function MiniBar({ fill, testId }: { fill: number | null; testId: string }): React.JSX.Element {
  const pct = fill === null ? 0 : Math.round(fill * 100)
  return (
    <div className="mx-xmeter-bar" data-testid={testId} data-fill={fill === null ? '' : pct} data-live={fill === null ? 'no' : 'yes'}>
      {fill === null ? null : <i style={{ width: `${pct}%` }} />}
    </div>
  )
}

/**
 * MIX-v3-sections-eq-gate (item 28): the GATE row. `has` = the strip has a gate insert; `db` = that insert's live gain
 * reduction from the engine (null while no reading arrives). No gate or no reading shows "—", never an invented value.
 */
export interface GateReading { has: boolean; db: number | null; noLiveTitle?: string }

function ExtraRows({ reading, tip, gate }: { reading: StripExtraReading; tip: boolean; gate?: GateReading }): React.JSX.Element {
  const gr = formatGr(reading.grDb)
  const width = formatSignedUnit(reading.width)
  const phase = formatSignedUnit(reading.phase)
  const gateDb = gate?.has ? gate.db : null
  const gateText = formatGr(gateDb)
  return (
    <div className="mx-xmeters" data-testid="mixer-extra-meters" data-gr={gr} data-width={width} data-phase={phase} role="group" aria-label={gate ? 'Gain reduction, gate, width and phase' : 'Gain reduction, width and phase'}>
      <div className="mx-xmeter" data-testid="mixer-extra-gr">
        <span className="mx-xmeter-lab">GR</span>
        <MiniBar fill={grFill(reading.grDb)} testId="mixer-extra-gr-bar" />
        <span className="mx-xmeter-val" data-testid="mixer-extra-gr-val">{gr === '—' ? '—' : `${gr} dB`}</span>
      </div>
      {gate ? (
        <div className="mx-xmeter mx-xmeter-gate" data-testid="mixer-extra-gate" data-has-gate={gate.has} data-gate={gateText}
          title={gate.noLiveTitle ?? (!gate.has ? 'No gate insert on this strip' : gateDb === null ? 'Gate: no live reading from the engine' : `Gate reduction ${gateText} dB`)}>
          <span className="mx-xmeter-lab">GATE</span>
          <MiniBar fill={grFill(gateDb)} testId="mixer-extra-gate-bar" />
          <span className="mx-xmeter-val" data-testid="mixer-extra-gate-val">{gateText === '—' ? '—' : `${gateText} dB`}</span>
        </div>
      ) : null}
      <div className="mx-xmeter" data-testid="mixer-extra-width">
        <span className="mx-xmeter-lab">WIDTH</span>
        <MiniBar fill={widthFill(reading.width)} testId="mixer-extra-width-bar" />
        <span className="mx-xmeter-val" data-testid="mixer-extra-width-val">{width}</span>
      </div>
      <div className="mx-xmeter mx-xmeter-phase" data-testid="mixer-extra-phase">
        <span className="mx-xmeter-lab">PHASE</span>
        <span className="mx-xmeter-val" data-testid="mixer-extra-phase-val">{phase}</span>
      </div>
      {tip ? (
        <InfoTip topic="Strip GR, width and phase">
          <p><b>GR</b> is the deepest live gain reduction from the strip's inserts (engine meters). It shows — while the engine sends no reading.</p>
          <p><b>WIDTH</b> and per-track <b>PHASE</b> stay — until the audio engine exposes those meters per channel. Master <b>PHASE</b> uses the scopes correlation while Loudness and scopes is on.</p>
        </InfoTip>
      ) : null}
    </div>
  )
}

/** Extra meters for one track/bus/return strip. */
/** `gatePos` = chain position of the strip's first gate insert (-1 none); undefined hides the GATE row (docked mixer). */
export function StripExtraMeters({ id, gatePos }: { id: string; gatePos?: number }): React.JSX.Element {
  const grDb = useStripGr(id)
  const gateDb = useInsertGr(id, gatePos !== undefined && gatePos >= 0 ? gatePos : 0)
  const gate = gatePos === undefined ? undefined : { has: gatePos >= 0, db: gatePos >= 0 ? gateDb : null }
  return <ExtraRows reading={{ grDb, width: null, phase: null }} tip={false} gate={gate} />
}

/**
 * Extra meters for Master: phase from scopes when live. The master has no per-insert gate reading yet: GATE shows —.
 * `hasGate` = the master chain has a gate insert; the title then says no live reading exists yet (never "No gate insert").
 */
export function MasterExtraMeters({ gate = false, hasGate = false }: { gate?: boolean; hasGate?: boolean }): React.JSX.Element {
  const phase = useMasterPhase()
  const reading: GateReading = hasGate
    ? { has: false, db: null, noLiveTitle: 'Master gate: no live reading from the engine yet' }
    : { has: false, db: null }
  return <ExtraRows reading={{ grDb: null, width: null, phase }} tip gate={gate ? reading : undefined} />
}
