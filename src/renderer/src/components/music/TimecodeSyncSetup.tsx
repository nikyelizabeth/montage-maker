/**
 * ST6c cp4: Settings › Audio & MIDI › Timecode sync. ONE Sync section (LTC + MTC follow, LTC leader); MIDI clock follow
 * from ST6a joins the "Follow" card when it ships. Two shared Cards (FIX-ST6c-review): "Follow" (reader + chase) and
 * "Send LTC" (leader, Switch in the card header), "Send MTC" (MIDI output, same layout); status chip + Test loopback in the
 * footer row. Shared controls only (Card, Select, Switch, TextField, TimecodeField, Badge, Notice, Button, InfoTip). The
 * music transport resolves by jumping (the native engine has no varispeed): "Varispeed" is labelled as video player only.
 * MTC is sent only to an output turned on in MIDI devices; the status line says so otherwise.
 */
import { useCallback, useEffect, useId, useState } from 'react'
import { Badge, Button, Card, Notice, Select, Switch, TextField, TimecodeField, type Tone } from '../../ui'
import { InfoTip } from '../InfoTip'
import { LTC_RATES, type LtcRateId } from '../../../../shared/ltcProtocol'
import type { DeviceInfo } from '../../../../shared/audioDevices'
import type { MidiDeviceList } from '../../../../shared/midiDevices'
import {
  DEFAULT_TIMECODE_SYNC_SETTINGS, LEADER_LEVELS_DB, TIMECODE_SYNC_LIMITS, dbToLevel, formatTimecodeFrames, levelToDb, parseTimecodeText, validateTimecodeSyncSettings,
  type TimecodeSyncSettings, type TimecodeSyncSource,
} from '../../../../shared/timecodeSyncSettings'
import { TIMECODE_SYNC_CHANGED, loadMidiInputs, loadTimecodeSync, saveTimecodeSync, setTimecodeLoopback, timecodeSyncStatus, type TimecodeSyncStatusView } from '../../store/timecodeSync'

const STATE_LABEL: Record<TimecodeSyncStatusView['state'], string> = { idle: 'Waiting for timecode', locking: 'Locking', locked: 'Locked', freewheel: 'Freewheeling (signal lost)' }
const STATE_TONE: Record<TimecodeSyncStatusView['state'], Tone> = { idle: 'neutral', locking: 'accent', locked: 'ok', freewheel: 'warn' }

function channelOptions(device: DeviceInfo | undefined): { value: string; label: string }[] {
  const n = Math.max(1, Math.min(64, device?.channels ?? 2))
  return Array.from({ length: n }, (_, i) => ({ value: String(i), label: device?.channelNames?.[i] ? `${i + 1}: ${device.channelNames[i]}` : `Channel ${i + 1}` }))
}

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`

const whole = (text: string, lo: number, hi: number): number | null => {
  const n = Number(text)
  return text.trim() !== '' && Number.isInteger(n) && n >= lo && n <= hi ? n : null
}

/** The footer status line after the chip: chase figures, then the LTC and MTC leader states (empty until a status is known). */
function statusDetail(status: TimecodeSyncStatusView | null, s: TimecodeSyncSettings, following: boolean): string {
  if (!status) return ''
  if (!status.serviceRunning) return 'Starts with the audio engine (open Music and press Play).'
  return [
    ...(following && status.state !== 'idle' ? [
      status.timecode ?? '',
      status.state === 'locked' ? `drift ${status.driftPpm.toFixed(1)} ppm` : '',
      status.errors ? plural(status.errors, 'error') : '',
      status.dropouts ? plural(status.dropouts, 'dropout') : '',
    ] : []),
    s.leader ? `LTC ${status.leaderRunning ? `sending ${status.leaderTimecode ?? ''}`.trim() : 'ready (sends while playing)'}` : '',
    s.mtcLeader
      ? (s.mtcOutputId
        ? (status.mtcSend?.error ?? (status.mtcSend?.running ? 'MTC sending' : 'MTC ready (sends while playing)'))
        : 'MTC: choose an output')
      : '',
    s.clockLeader
      ? (s.clockOutputId
        ? (status.clockSend?.error ?? (status.clockSend?.running ? 'Clock sending' : 'Clock ready (sends while playing)'))
        : 'Clock: choose an output')
      : '',
  ].filter(Boolean).join(' · ')
}

export function TimecodeSyncSetup({ input, output }: { input?: DeviceInfo; output?: DeviceInfo }): React.JSX.Element {
  const [s, setS] = useState<TimecodeSyncSettings>(DEFAULT_TIMECODE_SYNC_SETTINGS)
  const [notice, setNotice] = useState<string | undefined>()
  const [error, setError] = useState('')
  const [status, setStatus] = useState<TimecodeSyncStatusView | null>(null)
  const [midi, setMidi] = useState<MidiDeviceList | null>(null)
  const [userBitsDraft, setUserBitsDraft] = useState('00000000')
  const ids = useId()

  const reload = useCallback(() => { void loadTimecodeSync().then(r => { setS(r.settings); setNotice(r.notice); setUserBitsDraft(r.settings.userBits.toString(16).padStart(8, '0')) }) }, [])
  useEffect(() => {
    reload()
    window.addEventListener(TIMECODE_SYNC_CHANGED, reload)
    return () => window.removeEventListener(TIMECODE_SYNC_CHANGED, reload)
  }, [reload])
  useEffect(() => { void loadMidiInputs().then(setMidi) }, [])
  const active = s.source !== 'off' || s.leader || s.mtcLeader || s.clockLeader || s.clockFollower
  useEffect(() => {
    if (!active) { setStatus(null); return }
    let alive = true
    const poll = (): void => { void timecodeSyncStatus().then(v => { if (alive) setStatus(v) }) }
    poll()
    const timer = setInterval(poll, 500)
    return () => { alive = false; clearInterval(timer) }
  }, [active])

  const update = (next: TimecodeSyncSettings): void => {
    const clean = validateTimecodeSyncSettings(next)
    if (!clean) { setError('That value is out of range.'); return }
    setS(clean); setError('')
    void saveTimecodeSync(clean).then(r => { if (!r.ok) setError(r.error ?? '') })
  }
  const chase = (patch: Partial<TimecodeSyncSettings['chase']>): void => update({ ...s, chase: { ...s.chase, ...patch } })
  const rate = s.chase.rate
  const L = TIMECODE_SYNC_LIMITS

  // Footer status: the chase state as a chip (dot + words, colour never the only signal), details as text after it.
  const following = s.source !== 'off'
  const chip: { state: TimecodeSyncStatusView['state']; tone: Tone; label: string } | null =
    status?.serviceRunning && following ? { state: status.state, tone: STATE_TONE[status.state], label: STATE_LABEL[status.state] } : null
  const rest = statusDetail(status, s, following)

  const loopback = async (): Promise<void> => {
    const r = await setTimecodeLoopback(!status?.loopback)
    if (!r.ok) setError(r.error ?? '')
    else setError('')
  }

  return (
    <section className="mu-sync" data-setting="timecode-sync" data-testid="timecode-sync" aria-label="Timecode sync">
      <h3>
        Timecode sync{' '}
        <InfoTip topic="Timecode sync">
          Follow another machine (LTC on an audio input or MTC on a MIDI input) or send LTC or MTC from this one. Timecode gives position, not clock: for
          long sample-locked takes share a word clock. Help: Timecode sync and machine link.
        </InfoTip>
      </h3>
      {notice ? <Notice tone="warn">{notice}</Notice> : null}
      <Card className="mu-sync-card">
      <div role="group" aria-labelledby={`${ids}-follow`} data-testid="sync-follow">
      <div className="mu-sync-head"><span className="mu-sync-eyebrow" id={`${ids}-follow`}>Follow</span></div>
      <div className="mu-sync-grid">
        <Select<TimecodeSyncSource>
          label="Follow"
          value={s.source}
          options={[{ value: 'off', label: 'Off' }, { value: 'ltc', label: 'LTC (audio input)' }, { value: 'mtc', label: 'MTC (MIDI input)' }]}
          onChange={(source) => update({ ...s, source })}
          testId="sync-source"
        />
        {s.source === 'ltc' ? (
          <Select label="LTC input channel" value={String(s.ltcInputChannel)} options={channelOptions(input)} onChange={(v) => update({ ...s, ltcInputChannel: Number(v) })} testId="sync-ltc-input" />
        ) : null}
        {s.source === 'mtc' ? (
          <Select
            label="MTC input"
            value={s.mtcInputId ?? ''}
            options={[{ value: '', label: midi?.inputs.length ? 'Choose a MIDI input' : 'No MIDI inputs found' }, ...(midi?.inputs ?? []).map(d => ({ value: d.id, label: d.name }))]}
            onChange={(v) => update({ ...s, mtcInputId: v || null })}
            testId="sync-mtc-input"
          />
        ) : null}
        <Select label="Frame rate" value={String(rate)} options={LTC_RATES.map(r => ({ value: String(r.id), label: `${r.label} fps` }))} onChange={(v) => chase({ rate: Number(v) as LtcRateId, startOffsetFrames: 0 })} testId="sync-rate" />
        <TimecodeField
          label="Start offset (timeline 0)"
          value={formatTimecodeFrames(s.chase.startOffsetFrames, rate)}
          parse={(t) => parseTimecodeText(t, rate)}
          onCommit={(startOffsetFrames) => chase({ startOffsetFrames })}
          testId="sync-start-offset"
        />
      </div>
      {s.source !== 'off' ? (
        <div className="mu-sync-grid" data-testid="sync-follow-options">
          <div className="mu-sync-field">
            <TextField
              label="Source offset (ms)" type="number" value={String(s.chase.sourceOffsetMs)} min={L.sourceOffsetMs[0]} max={L.sourceOffsetMs[1]} data-testid="sync-source-offset"
              onChange={(v) => { const n = Number(v); if (v.trim() !== '' && Number.isFinite(n) && n >= L.sourceOffsetMs[0] && n <= L.sourceOffsetMs[1]) chase({ sourceOffsetMs: n }) }}
            />
            <InfoTip topic="Source offset">Positive when the timecode arrives late (cable, converters, the other machine's output latency). Measure it once: see Timecode sync and machine link in Help.</InfoTip>
          </div>
          <TextField label="Freewheel (frames)" type="number" value={String(s.chase.freewheelFrames)} min={L.freewheelFrames[0]} max={L.freewheelFrames[1]} data-testid="sync-freewheel"
            onChange={(v) => { const n = whole(v, L.freewheelFrames[0], L.freewheelFrames[1]); if (n !== null) chase({ freewheelFrames: n }) }} />
          <TextField label="Jump threshold (frames)" type="number" value={String(s.chase.jumpThresholdFrames)} min={L.jumpThresholdFrames[0]} max={L.jumpThresholdFrames[1]} data-testid="sync-jump"
            onChange={(v) => { const n = whole(v, L.jumpThresholdFrames[0], L.jumpThresholdFrames[1]); if (n !== null) chase({ jumpThresholdFrames: n }) }} />
          <div className="mu-sync-field">
            <Select
              label="Resolve"
              value={s.chase.resolve}
              options={[{ value: 'jump', label: 'Jump (music and video)' }, { value: 'varispeed', label: 'Varispeed (video player only)' }]}
              onChange={(resolve) => chase({ resolve })}
              testId="sync-resolve"
            />
            <InfoTip topic="Resolve">The music transport always follows by jumping: the audio engine has no varispeed. Varispeed only trims the video player speed (up to 10 %).</InfoTip>
          </div>
        </div>
      ) : null}
      </div>
      </Card>
      <Card className="mu-sync-card">
      <div role="group" aria-labelledby={`${ids}-send`} data-testid="sync-leader">
      <div className="mu-sync-head">
        <span className="mu-sync-eyebrow" id={`${ids}-send`}>Send LTC</span>
        <Switch label="Send LTC (leader)" hideLabel checked={s.leader} onChange={(leader) => update({ ...s, leader })} testId="sync-leader-on" />
      </div>
      <div className="mu-sync-grid is-3">
        <Select label="LTC output channel" value={String(s.leaderChannel)} options={channelOptions(output)} onChange={(v) => update({ ...s, leaderChannel: Number(v) })} disabled={!s.leader} testId="sync-leader-channel" />
        <Select
          label="LTC level" value={String(levelToDb(s.level))} disabled={!s.leader} testId="sync-leader-level"
          options={LEADER_LEVELS_DB.map(db => ({ value: String(db), label: `${db} dBFS` }))}
          onChange={(v) => update({ ...s, level: dbToLevel(Number(v)) })}
        />
        <TextField
          label="User bits (hex)" value={userBitsDraft} maxLength={8} spellCheck={false} disabled={!s.leader} data-testid="sync-user-bits"
          error={/^[0-9a-fA-F]{1,8}$/.test(userBitsDraft) ? undefined : 'Up to 8 hex digits.'}
          onChange={(v) => { setUserBitsDraft(v); if (/^[0-9a-fA-F]{1,8}$/.test(v)) update({ ...s, userBits: parseInt(v, 16) >>> 0 }) }}
        />
      </div>
      {s.leader && s.leaderChannel <= 1 ? (
        <Notice tone="warn" testId="sync-leader-main-warn">Channel {s.leaderChannel + 1} is part of the main mix: LTC replaces what plays there. Pick a spare output channel.</Notice>
      ) : null}
      </div>
      </Card>
      <Card className="mu-sync-card">
      <div role="group" aria-labelledby={`${ids}-mtc`} data-testid="sync-mtc-leader">
      <div className="mu-sync-head">
        <span className="mu-sync-eyebrow" id={`${ids}-mtc`}>Send MTC</span>
        <Switch label="Send MTC" hideLabel checked={s.mtcLeader} onChange={(mtcLeader) => update({ ...s, mtcLeader })} testId="sync-mtc-leader-on" />
      </div>
      <div className="mu-sync-grid is-3">
        <div className="mu-sync-field">
          <Select
            label="MTC output"
            value={s.mtcOutputId ?? ''}
            disabled={!s.mtcLeader}
            options={[{ value: '', label: midi?.outputs.length ? 'Choose a MIDI output' : 'No MIDI outputs found' }, ...(midi?.outputs ?? []).map(d => ({ value: d.id, label: d.name }))]}
            onChange={(v) => update({ ...s, mtcOutputId: v || null })}
            testId="sync-mtc-output"
          />
          <InfoTip topic="MTC output">Sends MIDI timecode at the frame rate and start offset above. Turn the output on in MIDI devices first. 23.976 is sent as 24 and 29.97 non-drop as 30, as usual for MTC.</InfoTip>
        </div>
      </div>
      </div>
      </Card>
      <Card className="mu-sync-card">
      <div role="group" aria-labelledby={`${ids}-clk`} data-testid="sync-clock-leader">
      <div className="mu-sync-head">
        <span className="mu-sync-eyebrow" id={`${ids}-clk`}>Send MIDI Clock</span>
        <Switch label="Send MIDI Clock" hideLabel checked={s.clockLeader} onChange={(clockLeader) => update({ ...s, clockLeader })} testId="sync-clock-leader-on" />
      </div>
      <div className="mu-sync-grid is-3">
        <div className="mu-sync-field">
          <Select
            label="Clock output"
            value={s.clockOutputId ?? ''}
            disabled={!s.clockLeader}
            options={[{ value: '', label: midi?.outputs.length ? 'Choose a MIDI output' : 'No MIDI outputs found' }, ...(midi?.outputs ?? []).map(d => ({ value: d.id, label: d.name }))]}
            onChange={(v) => update({ ...s, clockOutputId: v || null })}
            testId="sync-clock-output"
          />
          <InfoTip topic="Clock output">Sends Start, Stop, Continue, song position and 24 clocks per quarter note from the project tempo while playing. Turn the output on in MIDI devices first.</InfoTip>
        </div>
      </div>
      </div>
      </Card>
      <Card className="mu-sync-card">
      <div role="group" aria-labelledby={`${ids}-clkin`} data-testid="sync-clock-follower">
      <div className="mu-sync-head">
        <span className="mu-sync-eyebrow" id={`${ids}-clkin`}>Follow MIDI Clock</span>
        <Switch label="Follow MIDI Clock" hideLabel checked={s.clockFollower} onChange={(clockFollower) => update({ ...s, clockFollower })} testId="sync-clock-follower-on" />
      </div>
      <div className="mu-sync-grid is-3">
        <div className="mu-sync-field">
          <Select
            label="Clock input"
            value={s.clockInputId ?? ''}
            disabled={!s.clockFollower}
            options={[{ value: '', label: midi?.inputs.length ? 'Choose a MIDI input' : 'No MIDI inputs found' }, ...(midi?.inputs ?? []).map(d => ({ value: d.id, label: d.name }))]}
            onChange={(v) => update({ ...s, clockInputId: v || null })}
            testId="sync-clock-input"
          />
          <InfoTip topic="Clock input">Receives Start, Stop, Continue, song position and clock from another device. Turn the input on in MIDI devices first. If MTC is also followed it must use the same input.</InfoTip>
        </div>
      </div>
      </div>
      </Card>
      {error ? <Notice tone="warn" testId="sync-error">{error}</Notice> : null}
      <div className="mu-sync-foot">
        <p className="mu-note mu-sync-status" role="status" data-testid="sync-status" data-state={chip?.state}>
          {chip ? <Badge tone={chip.tone}>{chip.label}</Badge> : null}
          {chip && rest ? ' ' : null}
          {status && rest ? <span>{rest}</span> : null}
        </p>
        <Button
          kind="secondary"
          data-testid="sync-loopback"
          disabled={!(s.source === 'ltc' && s.leader)}
          onClick={() => void loopback()}
          title={
            s.source === 'ltc' && s.leader
              ? 'Checks the LTC chain inside the audio engine without a cable (the reader decodes this machine\'s own leader). It does not test real cabling.'
              : 'Needs Follow LTC and Send LTC on'
          }
        >
          {status?.loopback ? 'Stop loopback test' : 'Test loopback'}
        </Button>
      </div>
    </section>
  )
}
