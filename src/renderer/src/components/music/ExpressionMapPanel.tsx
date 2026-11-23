import { useState } from 'react'
import type { MusicTrack } from '../../../../shared/music/model'
import { EXPRESSION_CAPS, readExpressionMap, type Articulation, type ExpressionMap } from '../../../../shared/music/expressionMaps'
import { noteName } from '../../../../shared/music/pianoKeys'
import { setTrackExpressionMap } from '../../store/musicEdits'
import { Button, Notice, Section, Select, Slider, TextField } from '../../ui'

const newArtId = (arts: readonly Articulation[]): string => {
  const used = new Set(arts.map((a) => a.id))
  for (let n = 1; ; n++) if (!used.has(`art${n}`)) return `art${n}`
}

/** Shared TextField rename: draft until Enter/blur; Esc reverts. Same setExpressionMap undo as other map edits. */
function ArticulationNameField({
  name,
  onCommit,
  active,
  testId,
}: {
  name: string
  onCommit: (n: string) => void
  active: boolean
  testId: string
}): React.JSX.Element {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = (raw: string): void => {
    setDraft(null)
    onCommit(raw)
  }
  return (
    <TextField
      label={active ? 'Articulation name (active)' : 'Articulation name'}
      value={draft ?? name}
      maxLength={EXPRESSION_CAPS.nameLength}
      data-testid={testId}
      onChange={setDraft}
      onBlur={(e) => commit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit((e.target as HTMLInputElement).value)
        else if (e.key === 'Escape') setDraft(null)
      }}
    />
  )
}

/**
 * MX-expression-maps-ui: the expression map of a MIDI/instrument track (musicStudio only). Pick the active articulation; each
 * articulation can send a keyswitch note, layered output notes and CCs. Every edit is ONE `setExpressionMap` command ("Change
 * expression map"; a slider drag coalesces into one step). It is a playback transform: clips are never rewritten. A keyswitch
 * plays once when the articulation changes, so note repeat / arp does not re-trigger it. An unreadable map is kept and bypassed.
 */
export function ExpressionMapPanel({ track }: { track: MusicTrack }): React.JSX.Element {
  const [why, setWhy] = useState<string | null>(null)
  const raw = (track as { expressionMap?: unknown }).expressionMap
  const map = readExpressionMap(raw)
  const run = (next: unknown | null, coalesce?: string): void =>
    setWhy(setTrackExpressionMap(track.id, next, coalesce ? { coalesce: `exprMap:${track.id}:${coalesce}` } : {}))

  if (raw !== undefined && !map) {
    return (
      <div data-testid="exprmap-panel">
        <Section title="Expression map">
          <Notice tone="warn">This track&apos;s expression map cannot be read, so it is bypassed and kept as saved.</Notice>
          <Button kind="ghost" data-testid="exprmap-remove" onClick={() => run(null)}>Remove expression map</Button>
          {why ? <p className="muted" role="status">{why}</p> : null}
        </Section>
      </div>
    )
  }

  const arts = map?.articulations ?? []
  const save = (next: Articulation[], active: string | undefined = map?.active, coalesce?: string): void => {
    const m: ExpressionMap = { ...(map ?? { id: `map-${track.id}` }), id: map?.id ?? `map-${track.id}`, articulations: next }
    if (active !== undefined && next.some((a) => a.id === active)) m.active = active
    else delete m.active
    run(m, coalesce)
  }
  const setArt = (id: string, patch: Record<string, unknown>, coalesce?: string): void =>
    save(arts.map((a) => (a.id === id ? ({ ...a, ...patch } as Articulation) : a)), map?.active, coalesce && `${id}:${coalesce}`)
  const setName = (id: string, raw: string): void => {
    const n = raw.trim().slice(0, EXPRESSION_CAPS.nameLength)
    if (!n) return
    const art = arts.find((a) => a.id === id)
    if (!art || art.name === n) return
    setArt(id, { name: n })
  }
  const setOutput = (id: string, notes: number[], coalesce?: string): void =>
    setArt(id, { outputNotes: notes.length ? notes : undefined }, coalesce)
  const sel = arts.find((a) => a.id === map?.active)

  return (
    <div data-testid="exprmap-panel">
      <Section title="Expression map">
        {arts.length > 0 ? (
          <Select
            label="Active articulation"
            value={map?.active ?? ''}
            options={[{ value: '', label: 'None (notes pass through)' }, ...arts.map((a) => ({ value: a.id, label: a.name }))]}
            onChange={(v) => save(arts, v === '' ? undefined : v)}
            testId="exprmap-active"
          />
        ) : null}
        {arts.map((a) => {
          const offs = a.outputNotes ?? []
          return (
            <div key={a.id} data-testid={`exprmap-art-${a.id}`} className="inspector-fields">
              <ArticulationNameField
                name={a.name}
                active={sel?.id === a.id}
                testId={`exprmap-name-${a.id}`}
                onCommit={(n) => setName(a.id, n)}
              />
              <Slider
                label="Keyswitch note (0 = none)"
                value={a.keyswitch === undefined ? 0 : a.keyswitch + 1}
                min={0}
                max={128}
                format={(v) => (v === 0 ? 'None' : `${noteName(v - 1)} (${v - 1})`)}
                onChange={(v) => setArt(a.id, { keyswitch: v === 0 ? undefined : v - 1 }, 'ks')}
              />
              <Button
                kind="ghost"
                data-testid={`exprmap-addout-${a.id}`}
                disabled={offs.length >= EXPRESSION_CAPS.outputNotes}
                title={offs.length >= EXPRESSION_CAPS.outputNotes ? `At most ${EXPRESSION_CAPS.outputNotes} layered notes` : undefined}
                onClick={() => setOutput(a.id, [...offs, 12])}
              >
                Add layered note
              </Button>
              {offs.map((off, i) => (
                <div key={i} className="inspector-fields">
                  <Slider
                    label={`Layered note ${i + 1} (semitones)`}
                    value={off}
                    min={-48}
                    max={48}
                    format={(v) => (v > 0 ? `+${v}` : String(v))}
                    onChange={(v) => {
                      const next = v === 0 ? (off > 0 ? -1 : 1) : v
                      setOutput(a.id, offs.map((x, j) => (j === i ? next : x)), `off${i}`)
                    }}
                  />
                  <Button kind="ghost" data-testid={`exprmap-delout-${a.id}-${i}`} onClick={() => setOutput(a.id, offs.filter((_, j) => j !== i))}>
                    Remove layered note
                  </Button>
                </div>
              ))}
              <Button
                kind="ghost"
                data-testid={`exprmap-addcc-${a.id}`}
                disabled={a.cc.length >= EXPRESSION_CAPS.ccPerArticulation}
                title={a.cc.length >= EXPRESSION_CAPS.ccPerArticulation ? `At most ${EXPRESSION_CAPS.ccPerArticulation} CC per articulation` : undefined}
                onClick={() => setArt(a.id, { cc: [...a.cc, { cc: 1, value: 64 }] })}
              >
                Add CC
              </Button>
              {a.cc.map((c, i) => (
                <div key={i} className="inspector-fields">
                  <Slider label={`CC ${i + 1} number`} value={c.cc} min={0} max={127} onChange={(v) => setArt(a.id, { cc: a.cc.map((x, j) => (j === i ? { ...x, cc: v } : x)) }, `cn${i}`)} />
                  <Slider label={`CC ${i + 1} value`} value={c.value} min={0} max={127} onChange={(v) => setArt(a.id, { cc: a.cc.map((x, j) => (j === i ? { ...x, value: v } : x)) }, `cv${i}`)} />
                  <Button kind="ghost" data-testid={`exprmap-delcc-${a.id}-${i}`} onClick={() => setArt(a.id, { cc: a.cc.filter((_, j) => j !== i) })}>Remove CC</Button>
                </div>
              ))}
              <Button kind="ghost" data-testid={`exprmap-delete-${a.id}`} onClick={() => save(arts.filter((x) => x.id !== a.id))}>Remove articulation</Button>
            </div>
          )
        })}
        <Button
          kind="ghost"
          data-testid="exprmap-add"
          disabled={arts.length >= EXPRESSION_CAPS.articulations}
          title={arts.length >= EXPRESSION_CAPS.articulations ? `At most ${EXPRESSION_CAPS.articulations} articulations` : undefined}
          onClick={() => {
            const id = newArtId(arts)
            save([...arts, { id, name: `Articulation ${arts.length + 1}`, cc: [] }], map?.active ?? id)
          }}
        >
          Add articulation
        </Button>
      </Section>
      {map ? <Button kind="ghost" data-testid="exprmap-remove" onClick={() => run(null)}>Remove expression map</Button> : null}
      {why ? <p className="muted" role="status" data-testid="exprmap-why">{why}</p> : null}
    </div>
  )
}
