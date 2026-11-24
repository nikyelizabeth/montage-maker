import { useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { FOLLOW_KINDS, LAUNCHER_CAPS, emptyLauncher, launcherProblem, readLauncher, slotAt, type LaunchQuant, type LauncherData } from '../../../../shared/music/clipLauncher'
import { setSessionLauncher } from '../../store/musicEdits'
import { Button, Notice, Select, TextField } from '../../ui'
import { EmptyState } from '../EmptyState'
import type { EmptyModel } from '../../../../shared/emptyStates'
import './clipLauncher.css'

const SESSION_EMPTY: EmptyModel = {
  id: 'music-session',
  icon: '▦',
  title: 'Arrange clips in scenes',
  text: 'Scenes are rows of clips you can launch together. Put clips on a track in the arrangement, then return here to build the session grid.',
  srText: 'Session is empty. Put clips on a track in the arrangement, then build scenes here.',
  actions: []
}

const FOLLOW_LABEL: Record<string, string> = { stop: 'Stop', nextScene: 'Next scene', repeat: 'Repeat' }
const QUANT_OPTIONS: { value: string; label: string }[] = [
  { value: 'none', label: 'Immediately' },
  { value: 'bar', label: 'Next bar' },
  { value: '480', label: 'Next beat' },
  { value: '240', label: 'Next 1/8' },
  { value: '120', label: 'Next 1/16' }
]
const quantValue = (q: LaunchQuant | undefined): string => String(q ?? 'bar')
const parseQuant = (v: string): LaunchQuant => (v === 'none' || v === 'bar' ? v : Number(v))

const newSceneId = (l: LauncherData): string => {
  const used = new Set(l.scenes.map((s) => s.id))
  for (let n = l.scenes.length + 1; ; n++) if (!used.has(`scene${n}`)) return `scene${n}`
}

/**
 * MX-clip-launcher: the session grid (scenes down, tracks across) of the Music Studio (musicStudio only). Each cell holds one clip
 * that already sits on the track and an optional follow action. Every edit is ONE `setLauncher` command ("Change clip launcher").
 * The grid is saved with the project and planned on the project tempo map (`clipLauncher.ts`); live launching and writing to the
 * arrangement are not part of this slice, and the panel says so instead of showing buttons that do nothing.
 */
export function ClipLauncherPanel({ section }: { section: MusicSection }): React.JSX.Element {
  const [why, setWhy] = useState<string | null>(null)
  const raw = (section as { launcher?: unknown }).launcher
  const launcher = readLauncher(raw)
  const tracks = section.tracks.filter((t) => (t.clips?.length ?? 0) > 0)
  const run = (next: LauncherData | null): void => setWhy(setSessionLauncher(next))

  if (raw !== undefined && !launcher) {
    return (
      <div className="clip-launcher" data-testid="launcher-panel">
        <Notice tone="warn">The clip launcher in this project cannot be read ({launcherProblem(raw) ?? 'unknown format'}). It is kept as saved.</Notice>
        <Button kind="ghost" data-testid="launcher-remove" onClick={() => run(null)}>Remove clip launcher</Button>
        {why ? <p className="muted" role="status">{why}</p> : null}
      </div>
    )
  }
  if (tracks.length === 0) {
    return (
      <div className="clip-launcher" data-testid="launcher-panel">
        <EmptyState model={SESSION_EMPTY} compact />
      </div>
    )
  }

  const l = launcher ?? emptyLauncher()
  const save = (next: LauncherData): void => run(next)
  const setSlot = (trackId: string, sceneId: string, clipRef: string): void => {
    const rest = l.slots.filter((s) => !(s.trackId === trackId && s.sceneId === sceneId))
    const old = slotAt(l, trackId, sceneId)
    save({ ...l, slots: clipRef === '' ? rest : [...rest, { trackId, sceneId, clipRef, ...(old?.follow ? { follow: old.follow } : {}) }] })
  }
  const setFollow = (trackId: string, sceneId: string, kind: string): void =>
    save({ ...l, slots: l.slots.map((s) => (s.trackId === trackId && s.sceneId === sceneId ? { ...s, follow: { kind } } : s)) })
  const addScene = (): void => save({ ...l, scenes: [...l.scenes, { id: newSceneId(l), name: `Scene ${l.scenes.length + 1}` }] })
  const removeScene = (id: string): void => save({ ...l, scenes: l.scenes.filter((s) => s.id !== id), slots: l.slots.filter((s) => s.sceneId !== id) })
  const renameScene = (id: string, name: string): void => {
    const n = name.trim().slice(0, LAUNCHER_CAPS.nameLength)
    if (!n) return
    const sc = l.scenes.find((s) => s.id === id)
    if (!sc || sc.name === n) return
    save({ ...l, scenes: l.scenes.map((s) => (s.id === id ? { ...s, name: n } : s)) })
  }
  const clipLabel = (t: (typeof tracks)[number], i: number, length: number, sr: number): string => `${t.name} clip ${i + 1} (${(length / sr).toFixed(1)} s)`

  return (
    <div className="clip-launcher" data-testid="launcher-panel">
      <div className="clip-launcher-bar">
        <Select label="Launch timing" value={quantValue(l.quant)} options={QUANT_OPTIONS} onChange={(v) => save({ ...l, quant: parseQuant(v) })} testId="launcher-quant" />
        <Button data-testid="launcher-add-scene" disabled={l.scenes.length >= LAUNCHER_CAPS.scenes} onClick={addScene}>Add scene</Button>
      </div>
      <Notice tone="neutral">Scenes are saved and planned on the project tempo. Launching during playback is not available yet.</Notice>
      <div className="clip-launcher-grid" style={{ ['--cols' as string]: tracks.length }} role="group" aria-label="Clip launcher grid">
        <span />
        {tracks.map((t) => <span key={t.id} className="clip-launcher-head">{t.name}</span>)}
        {l.scenes.map((sc) => (
          <Row key={sc.id} testId={sc.id}>
            <div className="clip-launcher-scene">
              <SceneNameField name={sc.name} testId={`launcher-scene-name-${sc.id}`} onCommit={(n) => renameScene(sc.id, n)} />
              <Button kind="ghost" data-testid={`launcher-remove-${sc.id}`} disabled={l.scenes.length <= 1} aria-label={`Remove ${sc.name}`} title="Remove this scene" onClick={() => removeScene(sc.id)}>✕</Button>
            </div>
            {tracks.map((t) => {
              const slot = slotAt(l, t.id, sc.id)
              return (
                <div key={t.id}>
                  <Select
                    label={`${sc.name}, ${t.name}`}
                    value={slot?.clipRef ?? ''}
                    options={[{ value: '', label: 'Empty' }, ...(t.clips ?? []).map((c, i) => ({ value: c.id, label: clipLabel(t, i, c.length, section.sampleRate) }))]}
                    onChange={(v) => setSlot(t.id, sc.id, v)}
                    testId={`launcher-slot-${sc.id}-${t.id}`}
                  />
                  {slot ? (
                    <Select
                      label="After"
                      value={FOLLOW_LABEL[slot.follow?.kind ?? 'stop'] ? (slot.follow?.kind ?? 'stop') : 'stop'}
                      options={FOLLOW_KINDS.map((k) => ({ value: k, label: FOLLOW_LABEL[k]! }))}
                      onChange={(v) => setFollow(t.id, sc.id, v)}
                      testId={`launcher-follow-${sc.id}-${t.id}`}
                    />
                  ) : null}
                </div>
              )
            })}
          </Row>
        ))}
      </div>
      {why ? <p className="muted" role="status" data-testid="launcher-why">{why}</p> : null}
    </div>
  )
}

/** A grid row that keeps its cells in the parent grid (display: contents). */
function Row({ children, testId }: { children: React.ReactNode; testId: string }): React.JSX.Element {
  return <div style={{ display: 'contents' }} data-testid={`launcher-row-${testId}`}>{children}</div>
}

/** Shared TextField rename: draft until Enter/blur; Esc reverts. Same setLauncher undo as other grid edits. */
function SceneNameField({ name, onCommit, testId }: { name: string; onCommit: (n: string) => void; testId: string }): React.JSX.Element {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = (raw: string): void => {
    setDraft(null)
    onCommit(raw)
  }
  return (
    <TextField
      className="clip-launcher-scene-name"
      label="Scene name"
      value={draft ?? name}
      maxLength={LAUNCHER_CAPS.nameLength}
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
