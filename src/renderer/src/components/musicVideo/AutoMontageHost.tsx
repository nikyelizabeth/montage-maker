/**
 * Auto Montage (AU-montage-UI): Music Video › Tools › "Auto Montage…" (Ctrl K `combined.autoMontage`).
 * Picks footage from the Library, plans cuts on the song's beats with the pure core (shared/montage/autoMontage), shows the
 * edit list with a reason per cut (Keep / Leave out per shot, Shuffle, Apply), and applies the plan as ordinary scenes and
 * clips in ONE undo step. Protected / encrypted Library items are never used (the core refuses them); nothing is written
 * until Apply. The plan is computed in memory only.
 */
import React, { useEffect, useMemo, useState } from 'react'
import { useMvCommands } from './useMvCommands'
import { Badge, Button, Dialog, ErrorNotice, Select } from '../../ui'
import { useLibrary } from '../../store/library'
import { useProjectState } from '../../store/project'
import { applyProjectOps } from '../../store/ops'
import { songBeats } from '../../store/musicVideo/songBeats'
import { readMusic } from '../../../../shared/music/model'
import { formatTime } from '../../../../shared/timeline'
import {
  applyMontageOp,
  newMontageState,
  planAutoMontage,
  type AutoMontagePlan,
  type MontageState,
  type Shot
} from '../../../../shared/montage/autoMontage'

const TARGETS = [
  { value: '15', label: '15 seconds' },
  { value: '30', label: '30 seconds' },
  { value: '60', label: '1 minute' },
  { value: '120', label: '2 minutes' },
  { value: 'song', label: 'Length of the song' }
]

const NO_FOOTAGE = 'Add video or pictures to the Library first; Auto Montage picks from them.'

export function AutoMontageHost(): React.JSX.Element {
  const { project } = useProjectState()
  const lib = useLibrary()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [target, setTarget] = useState('30')
  const [state, setState] = useState<MontageState | null>(null)
  const [plan, setPlan] = useState<AutoMontagePlan | null>(null)
  const [busy, setBusy] = useState(false)

  // Song: beats from the Music Video tempo map; none = even cuts (the core's fallback).
  const song = useMemo(() => {
    const r = readMusic(project.music)
    if (r.status !== 'ok') return null
    let end = 0
    for (const t of r.section.tracks) for (const c of t.clips ?? []) end = Math.max(end, c.start + c.length)
    const seconds = end / (r.section.sampleRate || 48000)
    if (seconds <= 0) return null
    const b = songBeats(r.section, seconds)
    return { seconds, beats: b.beats, perBar: b.perBar }
  }, [project.music])

  const { shots, protectedIds } = useMemo(() => {
    const out: Shot[] = []
    const prot: string[] = []
    for (const a of lib?.assets ?? []) {
      if (a.kind !== 'video' && a.kind !== 'image') continue
      if (a.domain || (a.storage.type === 'object' && a.storage.encrypted)) {
        prot.push(a.id)
        continue
      }
      out.push({ assetId: a.id, kind: a.kind, seconds: a.kind === 'video' ? (a.duration ?? null) : null, tags: a.tags })
    }
    return { shots: out, protectedIds: prot }
  }, [lib])
  const names = useMemo(() => new Map((lib?.assets ?? []).map((a) => [a.id, a.originalName])), [lib])

  const targetSeconds = target === 'song' ? Math.round(song?.seconds ?? 30) : Number(target)

  const run = (s: MontageState): void => {
    setBusy(true)
    // One frame so the "Planning…" state paints; the core is synchronous and bounded (MAX_CUTS).
    window.setTimeout(() => {
      try {
        setPlan(
          planAutoMontage({
            state: s,
            shots,
            protectedAssets: protectedIds,
            ...(song ? { beats: song.beats, beatsPerBar: song.perBar } : {})
          })
        )
      } catch {
        setPlan({ ok: false, reason: 'no-material', message: 'Auto Montage could not plan this footage.' })
      }
      setBusy(false)
    }, 0)
  }

  const start = (): void => {
    const s = newMontageState(Math.max(5, targetSeconds))
    setState(s)
    setPlan(null)
    run(s)
  }

  const change = (op: Parameters<typeof applyMontageOp>[1]): void => {
    if (!state) return
    const s = applyMontageOp(state, op)
    setState(s)
    run(s)
  }

  const apply = (): void => {
    if (!plan || !plan.ok || !state) return
    const group = `auto-montage-${Date.now()}`
    for (const b of plan.batches) {
      const r = applyProjectOps(b, 'user', undefined, group)
      if (!r.ok) {
        setNote(r.error || 'Could not apply the montage.')
        return
      }
    }
    setOpen(false)
    setNote(`Montage added: ${plan.stats.cuts} cuts, ${formatTime(plan.stats.seconds)}. Ctrl+Z undoes all of it.`)
  }

  useMvCommands(true, {
    'combined.autoMontage': {
      run: () => {
        if (!lib) setNote('The Library is not available.')
        else if (!shots.length) setNote(protectedIds.length ? 'Only protected items are in the Library; Auto Montage never uses them.' : NO_FOOTAGE)
        else {
          setState(null)
          setPlan(null)
          setOpen(true)
        }
      }
    }
  })

  useEffect(() => {
    if (!note) return
    const t = window.setTimeout(() => setNote(''), 8000)
    return () => window.clearTimeout(t)
  }, [note])

  return (
    <>
      {note ? (
        <div className="mv-automontage-note" data-testid="mv-automontage-note" title={note} role="status">
          {note}
        </div>
      ) : null}
      {open ? (
        <Dialog
          title="Auto Montage"
          size="M"
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button kind="secondary" data-testid="mv-automontage-cancel" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              {plan?.ok ? (
                <Button
                  kind="primary"
                  data-primary
                  data-testid="mv-automontage-apply"
                  title="Adds the cuts below to the timeline as normal clips you can edit; Ctrl+Z undoes all of it"
                  onClick={apply}
                >
                  Add to timeline
                </Button>
              ) : (
                <Button kind="primary" data-primary data-testid="mv-automontage-run" disabled={busy} onClick={start}>
                  {busy ? 'Planning…' : 'Make montage'}
                </Button>
              )}
            </>
          }
        >
          <div className="mv-automontage" data-testid="mv-automontage-panel">
            <Select
              label="Length"
              testId="mv-automontage-target"
              value={target}
              options={TARGETS.filter((t) => t.value !== 'song' || song)}
              onChange={(v) => {
                setTarget(v)
                setState(null)
                setPlan(null)
              }}
            />
            <p className="mv-automontage-line" data-testid="mv-automontage-source">
              {shots.length} {shots.length === 1 ? 'clip' : 'clips'} from the Library
              {protectedIds.length ? ` (${protectedIds.length} protected not used)` : ''} ·{' '}
              {song && song.beats.length ? 'cuts land on the song beats' : 'no analysed song: even cuts'}
            </p>
            {plan && !plan.ok ? <ErrorNotice>{plan.message}</ErrorNotice> : null}
            {plan?.ok ? (
              <>
                <div className="mv-automontage-head">
                  <Badge>
                    {plan.stats.cuts} cuts · {formatTime(plan.stats.seconds)} · {plan.stats.onBeat} on the beat
                  </Badge>
                  <Button kind="secondary" data-testid="mv-automontage-shuffle" disabled={busy} onClick={() => change({ op: 'regenerate' })}>
                    Shuffle
                  </Button>
                </div>
                <ul className="mv-automontage-edl" data-testid="mv-automontage-edl" aria-label="Planned cuts">
                  {plan.edl.map((e) => (
                    <li key={e.index} className="mv-automontage-row" data-testid="mv-automontage-row">
                      <span className="mv-automontage-time">{formatTime(e.start)}</span>
                      <span className="mv-automontage-name" title={names.get(e.assetId) ?? e.assetId}>
                        {names.get(e.assetId) ?? 'Clip'}
                      </span>
                      <span className="mv-automontage-why" title={e.why.join(' · ')}>
                        {e.why.join(' · ')}
                      </span>
                      <Button kind="secondary" title="Always use this clip" onClick={() => change({ op: 'keep', assetId: e.assetId })}>
                        {state?.keep.includes(e.assetId) ? 'Kept' : 'Keep'}
                      </Button>
                      <Button kind="secondary" title="Never use this clip" onClick={() => change({ op: 'exclude', assetId: e.assetId })}>
                        Leave out
                      </Button>
                    </li>
                  ))}
                </ul>
                {plan.notes?.length ? (
                  <p className="mv-automontage-line" data-testid="mv-automontage-plan-notes">
                    {plan.notes.join(' ')}
                  </p>
                ) : null}
              </>
            ) : null}
            {state && state.exclude.length ? (
              <div data-testid="mv-automontage-left-out">
                <p className="mv-automontage-line">Left out ({state.exclude.length})</p>
                <ul className="mv-automontage-edl" aria-label="Left out clips">
                  {state.exclude.map((id) => (
                    <li key={id} className="mv-automontage-row" data-testid="mv-automontage-left-out-row">
                      <span className="mv-automontage-name" title={names.get(id) ?? id}>
                        {names.get(id) ?? 'Clip'}
                      </span>
                      <Button kind="secondary" title="Allow this clip again" disabled={busy} onClick={() => change({ op: 'restore', assetId: id })}>
                        Restore
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </Dialog>
      ) : null}
    </>
  )
}
