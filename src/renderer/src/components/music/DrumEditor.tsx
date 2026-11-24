import { useRef, useState } from 'react'
import type { MusicCommand, MusicSection } from '../../../../shared/music/model'
import type { DrumPattern, DrumRow, DrumStepPatch } from '../../../../shared/music/drumPattern'
import {
  DEFAULT_DRUM_STEP_TICKS,
  DRUM_CLIP_REPEAT_MAX,
  DRUM_LIMITS,
  DRUM_PROBABILITY_CYCLE,
  drumClipLink,
  moveDrumCursor,
  nextDrumProbability,
  nextDrumRatchet,
  stepDrumVelocity,
  type DrumCursor,
} from '../../../../shared/music/drumPattern'
import { musicCommand } from '../../store/musicEdits'
import { Button, Notice, Popover, Select } from '../../ui'
import { EmptyState } from '../EmptyState'
import type { EmptyModel } from '../../../../shared/emptyStates'
import './DrumEditor.css'

const DRUM_EMPTY: EmptyModel = {
  id: 'music-drum',
  icon: '🥁',
  title: 'No drum pattern yet',
  text: 'Create a pattern, add kick / snare / hat rows, then switch steps on. Convert to a MIDI clip when you want it to play on the drum track.',
  srText: 'No drum patterns yet. Create one, then add rows and switch on steps.',
  actions: [{ id: 'new-pattern', label: 'New drum pattern', title: 'Create an empty 16-step drum pattern', primary: true }]
}

/** DAW-D12b cp3: drum rack step editor. Every edit is one command (one undo step, named by the command). Pure rules live in drumPattern.ts. */
const uid = (): string => crypto.randomUUID()
const DRUM_KITS = [
  { name: 'Kick', pitch: 36 },
  { name: 'Snare', pitch: 38 },
  { name: 'Closed hat', pitch: 42 },
] as const
const VELOCITY_CHOICES = [32, 64, 96, 100, 127] as const
const NEW_PATTERN_LENGTH = 16

export function DrumEditor({ section }: { section: MusicSection }): React.JSX.Element {
  const patterns = section.drumPatterns ?? []
  const drumTrack = section.tracks.find((t) => t.type === 'drum')
  const [chosen, setChosen] = useState('')
  const [cursor, setCursor] = useState<DrumCursor>({ row: 0, step: 0 })
  const [problem, setProblem] = useState('')
  const [repeat, setRepeat] = useState(1)
  const grid = useRef<HTMLDivElement>(null)
  const pattern: DrumPattern | undefined = patterns.find((p) => p.id === chosen) ?? patterns[0]
  const rows = pattern?.rows ?? []
  const at = { row: Math.min(cursor.row, Math.max(0, rows.length - 1)), step: Math.min(cursor.step, Math.max(0, (pattern?.length ?? 1) - 1)) }
  const cell: DrumRow['steps'][number] | undefined = rows[at.row]?.steps[at.step]
  const hits = rows.reduce((n, r) => n + r.steps.filter((s) => s.on && s.probability > 0).length, 0)

  const run = (cmd: MusicCommand): void => setProblem(musicCommand(cmd) ?? '')
  const setStep = (rowId: string, index: number, patch: DrumStepPatch): void => {
    if (!pattern) return
    run({ op: 'setDrumStep', patternId: pattern.id, rowId, index, patch })
  }
  const focusCell = (c: DrumCursor): void => {
    setCursor(c)
    const id = rows[c.row]?.id
    if (id !== undefined) grid.current?.querySelector<HTMLButtonElement>(`[data-row="${id}"][data-index="${c.step}"]`)?.focus()
  }
  const keyDown = (e: React.KeyboardEvent): void => {
    if (!pattern || !cell) return
    const el = e.target as HTMLElement
    if (el.closest('input,textarea,select,[contenteditable="true"]')) return
    if (!el.closest('[data-testid="drum-grid"]')) return
    if (e.ctrlKey || e.metaKey || e.altKey) return // shared Undo/Redo keeps its keys
    const row = rows[at.row]
    if (!row) return
    const k = e.key.toLowerCase()
    if (e.key === ' ') setStep(row.id, at.step, { on: !cell.on })
    else if (k === 'r' && !e.shiftKey) setStep(row.id, at.step, { ratchet: nextDrumRatchet(cell.ratchet) })
    else if (k === 'p' && !e.shiftKey) setStep(row.id, at.step, { probability: nextDrumProbability(cell.probability) })
    else if (e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) setStep(row.id, at.step, { velocity: stepDrumVelocity(cell.velocity, e.key === 'ArrowUp' ? 1 : -1) })
    else {
      const next = moveDrumCursor(at, e.key, rows.length, pattern.length)
      if (!next) return
      focusCell(next)
    }
    e.preventDefault()
    e.stopPropagation()
  }
  const convert = (): void => {
    if (!pattern || !drumTrack) return
    const mine = (section.midi?.clips ?? []).filter((c) => c.trackId === drumTrack.id)
    const end = Math.max(0, ...mine.map((c) => c.startTick + c.lengthTicks))
    // Continue the cycle count of a clip of this pattern that ends exactly here, so consecutive clips can be consolidated.
    const last = mine.find((c) => c.startTick + c.lengthTicks === end)
    const link = last ? drumClipLink(last) : null
    const cycle = link && link.patternId === pattern.id ? link.cycle + link.repeat : 0
    run({ op: 'drumPatternToMidiClip', patternId: pattern.id, trackId: drumTrack.id, clipId: uid(), startTick: end, cycle, repeat })
  }
  const newPattern = (): void => {
    const id = uid()
    setChosen(id)
    setCursor({ row: 0, step: 0 })
    run({ op: 'addDrumPattern', id, length: NEW_PATTERN_LENGTH, stepTicks: DEFAULT_DRUM_STEP_TICKS })
  }
  const velocityOptions = cell && !(VELOCITY_CHOICES as readonly number[]).includes(cell.velocity) ? [cell.velocity, ...VELOCITY_CHOICES] : [...VELOCITY_CHOICES]

  return (
    <section className="drum-editor" data-testid="drum-editor" aria-label="Drum rack">
      <div className="arr-toolbar drum-editor-head">
        <h3 className="music-section-title">Drum rack</h3>
        {!drumTrack && <Button data-testid="drum-add-track" onClick={() => run({ op: 'addDrumTrack', id: uid(), name: 'Drums' })}>Add drum track</Button>}
        <Button data-testid="drum-new-pattern" onClick={newPattern}>New drum pattern</Button>
        {patterns.length > 0 && (
          <Select
            label="Pattern"
            value={pattern?.id ?? ''}
            options={patterns.map((p, i) => ({ value: p.id, label: `Pattern ${i + 1}` }))}
            onChange={(v) => { setChosen(v); setCursor({ row: 0, step: 0 }) }}
          />
        )}
        {pattern && DRUM_KITS.map((kit) => (
          <Button key={kit.name} data-testid="drum-add-row" disabled={rows.length >= DRUM_LIMITS.rows} onClick={() => run({ op: 'addDrumRow', patternId: pattern.id, row: { id: uid(), name: kit.name, pitch: kit.pitch } })}>
            Add {kit.name.toLowerCase()}
          </Button>
        ))}
        {pattern && (
          <Select
            label="Repeat"
            value={String(repeat)}
            options={Array.from({ length: DRUM_CLIP_REPEAT_MAX }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }))}
            onChange={(v) => setRepeat(Number(v))}
          />
        )}
        {pattern && <Button data-testid="drum-convert" disabled={!drumTrack || hits === 0} title={drumTrack ? `Places ${repeat} cycle${repeat === 1 ? '' : 's'} at the end of the drum track` : 'Add a drum track first'} onClick={convert}>Convert to MIDI clip</Button>}
        {drumTrack && <Button data-testid="drum-consolidate" title="Merge touching clips of the same pattern" onClick={() => run({ op: 'consolidateDrumClips', trackId: drumTrack.id })}>Consolidate clips</Button>}
        <Popover label="Drum rack keyboard" trigger={<span aria-hidden="true">i</span>} testId="drum-keys-info">
          <p data-testid="drum-keys">Arrows move the step. Space switches it on or off. Shift+Up or Shift+Down sets velocity. R cycles ratchet 1 to 4. P cycles probability 0, 25, 50, 75, 100 percent.</p>
        </Popover>
      </div>
      <Notice tone="neutral" testId="drum-playback-unfinished">
        Pattern playback is not available yet. Convert a pattern to a MIDI clip on the drum track; the clip plays like any MIDI clip. There is no Play pattern control until that lands.
      </Notice>
      {problem && <p role="alert" data-testid="drum-error">{problem}</p>}
      {!pattern && (
        <EmptyState model={DRUM_EMPTY} compact handlers={{ 'new-pattern': newPattern }} />
      )}
      {pattern && rows.length === 0 && <p className="muted" data-testid="drum-no-rows">This pattern has no rows. Add a kick, snare or hat above.</p>}
      {pattern && rows.length > 0 && (
        <>
          <div
            ref={grid}
            className="drum-grid"
            data-testid="drum-grid"
            role="grid"
            aria-label="Drum steps"
            style={{ ['--drum-steps' as string]: String(pattern.length) }}
            onKeyDown={keyDown}
          >
            {rows.map((row, r) => (
              <div className="drum-row" role="row" key={row.id}>
                <span className="drum-row-name" role="rowheader">{row.name}</span>
                {row.steps.map((s, i) => (
                  <Button
                    key={i}
                    role="gridcell"
                    className="drum-step"
                    selected={s.on}
                    data-testid="drum-step"
                    data-row={row.id}
                    data-index={i}
                    data-on={s.on ? '1' : '0'}
                    data-velocity={s.velocity}
                    data-ratchet={s.ratchet}
                    data-probability={s.probability}
                    tabIndex={r === at.row && i === at.step ? 0 : -1}
                    aria-label={`${row.name} step ${i + 1}: ${s.on ? 'on' : 'off'}, velocity ${s.velocity}, ratchet ${s.ratchet}, probability ${s.probability} percent`}
                    onFocus={() => setCursor({ row: r, step: i })}
                    onClick={() => { setCursor({ row: r, step: i }); setStep(row.id, i, { on: !s.on }) }}
                  >
                    {s.on && (s.ratchet > 1 || s.probability < 100) ? `${s.ratchet > 1 ? `x${s.ratchet}` : ''}${s.probability < 100 ? ` ${s.probability}%` : ''}`.trim() : ''}
                  </Button>
                ))}
              </div>
            ))}
          </div>
          {cell && rows[at.row] && (
            <div className="drum-step-settings" data-testid="drum-step-settings">
              <span className="muted small">{rows[at.row]!.name}, step {at.step + 1}</span>
              <Select
                label="Ratchet"
                value={String(cell.ratchet)}
                options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: `${n}×` }))}
                onChange={(v) => setStep(rows[at.row]!.id, at.step, { ratchet: Number(v) })}
              />
              <Select
                label="Probability"
                value={String(cell.probability)}
                options={DRUM_PROBABILITY_CYCLE.map((n) => ({ value: String(n), label: `${n}%` }))}
                onChange={(v) => setStep(rows[at.row]!.id, at.step, { probability: Number(v) })}
              />
              <Select
                label="Velocity"
                value={String(cell.velocity)}
                options={velocityOptions.map((n) => ({ value: String(n), label: String(n) }))}
                onChange={(v) => setStep(rows[at.row]!.id, at.step, { velocity: Number(v) })}
              />
            </div>
          )}
        </>
      )}
    </section>
  )
}
