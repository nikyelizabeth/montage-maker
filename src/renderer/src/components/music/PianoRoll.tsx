import { useEffect, useRef, useState } from 'react'
import { Button } from '../../ui/Button'
import type { MusicSection } from '../../../../shared/music/model'
import type { MidiClip } from '../../../../shared/music/midi'
import { editPianoNotes, pianoNoteRange, pianoPoint, visiblePianoNotes, type NoteEdit, type PianoViewport } from '../../../../shared/music/pianoRoll'
import { selectClip } from '../../../../shared/music/arrangementView'
import { musicCommand, pianoCommand } from '../../store/musicEdits'
import { setSelectedMidi, setSelectedTrack, useMusicSelection } from '../../store/musicSelection'
import { getDocumentSerial, isViewWindow, onDocumentBoundary } from '../../store/project'
import './pianoRoll.css'
import { MidiControllers } from './MidiControllers'
import { MpeExpressionLanes } from './MpeExpressionLanes'
import { InstrumentPicker } from './InstrumentPicker'
import { SamplerEditor } from './SamplerEditor'
import { InstrumentFreeze } from './InstrumentFreeze'
import { usePopoverPlace } from '../usePopoverPlace'
import { NoteTransformPanel } from './NoteTransformPanel'
import { ScalePadPanel, type ScaleLock } from './ScalePadPanel'
import { trackSlotVar } from '../../../../shared/timelineVisuals'
import { SCALES, scaleLockPitch, scaleStepDelta, snapPitchDelta } from '../../../../shared/music/scales'
import { auditionKey, isBlackPitch, keyLabel, noteName, outOfScale, type AuditionSink } from '../../../../shared/music/pianoKeys'

const KEY_W = 44, STEP = 120, ROW = 20, PAGE = 32, VEL_H = 64
const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const isBlackKey = isBlackPitch
/** No live single-note path exists in the audio service yet, so key audition only lights the key. */
const auditionSink: AuditionSink | null = null
const uid = (): string => crypto.randomUUID()
interface Drag { x: number; y: number; clip: MidiClip; ids: readonly string[]; serial: number; resize: boolean; ticks: number; pitches: number; pitch: number }
/** Docked editor follows the existing arrangement/Inspector host; no independent windows or clocks. */
export function PianoRoll({ section, onContext }: { section: MusicSection; onContext?: (text: string) => void }): React.JSX.Element {
  const documentSerial = getDocumentSerial()
  const inView = isViewWindow()
  const sel = useMusicSelection(), clips = section.midi?.clips ?? []
  const [clipId, setClipId] = useState(''), [zoom, setZoom] = useState(4), [scroll, setScroll] = useState({ x: 0, y: 60 * ROW }), [size, setSize] = useState({ w: 800, h: 260 })
  const [page, setPage] = useState(0), [problem, setProblem] = useState(''), [preview, setPreview] = useState<MidiClip | null>(null)
  const [lock, setLock] = useState<ScaleLock | null>(null), [held, setHeld] = useState<number | null>(null)
  const release = (): void => setHeld(h => { if (h !== null) auditionKey(auditionSink, h, false); return null })
  const [velDrag, setVelDrag] = useState<{ id: string; v: number } | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  // FIX-UX-DAW-D16b-review3 N8: More ends the toolbar, so its popover lines up with the button's right edge (keeps the lower
  // panel's Collapse button, right of More, uncovered when the popover flips above).
  const more = usePopoverPlace<HTMLElement, HTMLDivElement>(moreOpen, 'right')
  const scroller = useRef<HTMLDivElement>(null), drag = useRef<Drag | null>(null)
  const anchor = useRef<string | null>(null)
  const cancelDrag = (): void => { drag.current = null; setPreview(null) }
  const clip = clips.find(c => c.id === clipId) ?? clips[0]
  useEffect(() => { cancelDrag(); anchor.current = null }, [clip?.id])
  const clipTrackIndex = clip ? section.tracks.findIndex(t => t.id === clip.trackId) : -1
  const clipTrack = clipTrackIndex >= 0 ? section.tracks[clipTrackIndex] : undefined
  const noteTint = clipTrack?.color ?? `var(${trackSlotVar(Math.max(0, clipTrackIndex))})`
  const contextText = clip ? `${clipTrack?.name ?? 'MIDI'} · clip ${clips.indexOf(clip) + 1} · scale lock ${lock ? `${NOTE_NAMES[lock.root % 12]} ${lock.scale}` : 'off'}` : ''
  useEffect(() => { onContext?.(contextText) }, [contextText, onContext])
  const existing = new Set(clip?.notes.map(n => n.id)), selected = new Set(sel.midi?.clipId === clip?.id ? sel.midi?.noteIds : [])
  const litPitches = new Set(clip?.notes.filter(n => selected.has(n.id)).map(n => n.pitch))
  const ids = clip && sel.midi?.clipId === clip.id ? sel.midi.noteIds.filter(id => existing.has(id)) : []
  const view: PianoViewport = { tick: scroll.x * zoom, ticksPerPixel: zoom, topPitch: 127 - Math.floor(scroll.y / ROW), rowHeight: ROW, width: size.w, height: size.h + ROW }
  useEffect(() => onDocumentBoundary(() => { drag.current = null; anchor.current = null; setPreview(null); setClipId(''); setPage(0); setProblem(''); setSelectedTrack(null) }), [])
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    el.scrollTop = 60 * ROW
    const measure = (): void => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure(); const observer = new ResizeObserver(measure); observer.observe(el)
    return () => observer.disconnect()
  }, [!!clip])
  const choose = (next: readonly string[], keepAnchor = false): void => { if (!keepAnchor) anchor.current = next.at(-1) ?? null; if (clip) setSelectedMidi(clip.id, next) }
  const selectNote = (id: string, modifiers: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }): void => {
    if (!clip) return
    if (modifiers.shiftKey) choose(pianoNoteRange(clip, anchor.current, id), true)
    else choose(selectClip(ids, id, modifiers.ctrlKey || modifiers.metaKey))
  }
  const commit = (edit: NoteEdit, source = clip): void => {
    if (!source) return
    try {
      const error = pianoCommand(source, edit, documentSerial); if (error) throw new Error(error)
      setProblem('')
    } catch (error) { setProblem(error instanceof Error ? error.message : 'MIDI edit refused') }
  }
  const add = (tick = 0, pitchIn = 60): void => {
    const pitch = lock ? scaleLockPitch(pitchIn, lock.root, lock.scale) : pitchIn
    if (!clip) return
    const id = uid(); commit({ type: 'add', note: { id, tick, duration: Math.min(STEP, clip.lengthTicks - tick), pitch, channel: 0, velocity: 100 } }); choose([id])
  }
  const create = (): void => {
    cancelDrag()
    const id = uid(), track = section.tracks.find(t => t.type === 'midi'), trackId = track?.id ?? uid()
    const next: MidiClip = { id, trackId, startTick: 0, lengthTicks: 7680, notes: [], events: [] }
    const error = musicCommand({ op: 'batch', label: 'Add MIDI clip', commands: [...(track ? [] : [{ op: 'addMidiTrack' as const, id: trackId, name: 'MIDI notes' }]), { op: 'midi', command: { op: 'putClip', clip: next } }] })
    if (error) setProblem(error)
    else { setClipId(id); setPage(0); setSelectedMidi(id, []) }
  }
  const pointerDown = (e: React.PointerEvent<HTMLButtonElement>, noteId: string): void => {
    if (!clip || e.button !== 0) return
    e.stopPropagation(); e.currentTarget.focus({ preventScroll: true })
    if (e.ctrlKey || e.metaKey || e.shiftKey) { selectNote(noteId, e); return }
    const selected = ids.includes(noteId) ? ids : [noteId]; choose(selected)
    const rect = e.currentTarget.getBoundingClientRect()
    drag.current = { x: e.clientX, y: e.clientY, clip, ids: selected, serial: getDocumentSerial(), resize: rect.right - e.clientX <= 7, ticks: 0, pitches: 0, pitch: clip.notes.find(n => n.id === noteId)?.pitch ?? 0 }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* canceled pointer */ }
  }
  const pointerMove = (e: React.PointerEvent): void => {
    const d = drag.current
    if (!d) return
    d.ticks = Math.round((e.clientX - d.x) * zoom / STEP) * STEP
    const raw = d.resize ? 0 : -Math.round((e.clientY - d.y) / ROW)
    // DAW-D7b: with scale lock on, the grabbed note's final pitch snaps into the scale; the same shift applies to the selection.
    d.pitches = d.resize || !lock ? raw : snapPitchDelta(d.pitch, raw, lock.root, lock.scale)
    try {
      const cmd = editPianoNotes(d.clip, d.resize ? { type: 'resize', ids: d.ids, ticks: d.ticks } : { type: 'move', ids: d.ids, ticks: d.ticks, pitches: d.pitches })
      if (cmd.op === 'batch' && cmd.commands[0].op === 'midi' && cmd.commands[0].command.op === 'putClip') setPreview(cmd.commands[0].command.clip)
    } catch { setPreview(null) }
  }
  const pointerUp = (): void => {
    const d = drag.current; drag.current = null; setPreview(null)
    if (!d || (!d.ticks && !d.pitches)) return
    if (d.serial !== getDocumentSerial()) { setProblem('The document changed. Retry the edit.'); return }
    commit(d.resize ? { type: 'resize', ids: d.ids, ticks: d.ticks } : { type: 'move', ids: d.ids, ticks: d.ticks, pitches: d.pitches }, d.clip)
  }
  const keyDown = (e: React.KeyboardEvent): void => {
    const el = e.target as HTMLElement
    if (el.closest('input,textarea,select,[contenteditable="true"]')) return
    if (!el.closest('.piano-scroll')) {
      // Toolbar/list buttons keep native Space/Enter activation. Their arrows
      // must not bubble into Music transport while a control owns focus.
      if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.stopPropagation()
      return
    }
    if (!clip || e.altKey) return
    let handled = true
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') choose(clip.notes.map(n => n.id))
    else if (e.ctrlKey || e.metaKey) return // shared Undo/Redo still owns its keys
    else if (e.key === 'Escape') { drag.current = null; setPreview(null); choose([]) }
    else if (e.key === 'Insert') add()
    else if (e.key === 'Delete' && ids.length) { commit({ type: 'delete', ids }); choose([]) }
    else if (ids.length && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      const ticks = e.key === 'ArrowLeft' ? -STEP : STEP
      commit(e.shiftKey ? { type: 'resize', ids, ticks } : { type: 'move', ids, ticks, pitches: 0 })
    } else if (ids.length && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
      const dir = e.key === 'ArrowUp' ? 1 : -1
      // DAW-D7b: with scale lock on, one press moves the selection to the next in-scale pitch of its first note.
      const first = lock ? clip.notes.find(n => n.id === ids[0]) : undefined
      const pitches = lock && first ? scaleStepDelta(first.pitch, dir, lock.root, lock.scale) : dir
      if (pitches) commit({ type: 'move', ids, ticks: 0, pitches })
    }
    else if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Delete'].includes(e.key)) { /* piano focus owns these; never dispatch transport */ }
    else handled = false
    if (handled) { e.preventDefault(); e.stopPropagation() }
  }
  const velAt = (e: React.PointerEvent<HTMLElement>): number => { const box = e.currentTarget.parentElement!.getBoundingClientRect(); return Math.max(1, Math.min(127, Math.round(((box.bottom - e.clientY) / (VEL_H - 4)) * 127))) }
  const shown = preview?.id === clip?.id ? preview : clip
  const pageCount = Math.max(1, Math.ceil((clip?.notes.length ?? 0) / PAGE)), currentPage = Math.min(page, pageCount - 1)
  const allVisible = shown ? visiblePianoNotes(shown, view) : [], visible = allVisible.slice(-1024)
  const firstBeat = Math.ceil(view.tick / 480), beatCount = Math.ceil(size.w * zoom / 480)
  const help = <span className="piano-help btn" data-testid="piano-help" role="img" tabIndex={0} aria-label="Piano roll help" title="Notes play through the built-in instrument (Play and Mix as WAV); no MIDI recording or output here. Double-click a row to add; drag a note to move or its right edge to resize. Arrows move, Shift+Left/Right resizes, Insert adds, Delete removes. Grid: 120 ticks (quarter beat).">?</span>
  return <section className="piano-roll" data-testid="piano-roll" aria-label="Piano roll" onKeyDown={keyDown}>
    <div className="arr-toolbar">
      <h3 className="music-section-title">Piano roll</h3>{!inView && help}<Button onClick={create} data-testid="midi-new-clip">New MIDI clip</Button>
      {clip && <><label>Clip<select value={clip.id} data-testid="midi-clip-select" onChange={e => { cancelDrag(); setClipId(e.target.value); setPage(0); setSelectedMidi(e.target.value, []) }}>{clips.map((c, i) => <option key={c.id} value={c.id}>{section.tracks.find(t => t.id === c.trackId)?.name ?? 'MIDI'} · clip {i + 1}</option>)}</select></label>
        <Button onClick={() => add()} data-testid="midi-add-note">Add note</Button>
        <Button onClick={() => { commit({ type: 'delete', ids }); choose([]) }} disabled={!ids.length} data-testid="midi-delete-notes">Delete notes</Button>
        <label>Zoom <select value={zoom} onChange={e => setZoom(Number(e.target.value))}><option value={8}>60 px/beat</option><option value={4}>120 px/beat</option><option value={2}>240 px/beat</option></select></label></>}
      <details className="piano-more" data-testid="piano-more" onToggle={e => setMoreOpen(e.currentTarget.open)}>
        <summary ref={more.anchor} className="btn" aria-label="More piano roll tools" title="Instrument, freeze, sampler, transform, scale and clip tools">More ▾</summary>
        {/* FIX-UX-DAW-D16b-review2 N1: fixed placement via the shared usePopoverPlace, so the body is never clipped by the lower panel's scroll area and stays inside the window. */}
        <div ref={more.ref} className="piano-more-body" role="group" aria-label="More piano roll tools" style={more.style}>
          {section.tracks.filter(t => t.type === 'midi' && !clips.some(c => c.trackId === t.id)).map(t => <Button key={t.id} data-testid="midi-remove-empty-track" onClick={() => { const error = musicCommand({op:'removeEmptyMidiTrack',id:t.id}); if(error)setProblem(error) }}>Remove empty MIDI track: {t.name}</Button>)}
          {/* DAW-CARRY-5: freeze/bounce and the sampler's file pickers use editor-only audio IPC, so a piano roll in its own window
              offers only the instrument choice (a plain music edit); the main window keeps the rest. */}
          {clip && (() => { const t = section.tracks.find(x => x.id === clip.trackId); return t ? <><InstrumentPicker key={t.id} track={t} onError={setProblem} />{!inView && <><InstrumentFreeze key={`f${t.id}`} track={t} onError={setProblem} /><SamplerEditor key={`s${t.id}`} track={t} section={section} onError={setProblem} /></>}</> : null })()}
          {clip && <>
            <NoteTransformPanel clip={clip} ids={ids} serial={documentSerial} onPreview={setPreview} onError={setProblem} />
            <ScalePadPanel clip={clip} ids={ids} serial={documentSerial} lock={lock} onLock={setLock} onError={setProblem} />
            <Button onClick={() => { const error = musicCommand({ op: 'midi', command: { op: 'removeClip', id: clip.id } }); if (error) setProblem(error); else { setClipId(''); setSelectedTrack(null) } }} data-testid="midi-delete-clip">Delete MIDI clip</Button></>}
        </div>
      </details>
      {/* FIX-UX-DAW-CARRY-5-review2 N2: in its own window the toolbar label is hidden (the header names the panel), so the help sits at the end of the tools. */}
      {inView && help}
    </div>
    {problem && <p role="alert" data-testid="midi-edit-error">{problem}</p>}
    {clip && <>
      <div className="piano-ruler" aria-hidden="true">{Array.from({length: beatCount}, (_, i) => firstBeat + i).filter(beat => beat * 480 < clip.lengthTicks).map(beat => <span key={beat} style={{insetInlineStart: (beat * 480 - view.tick) / zoom + KEY_W}}>Beat {beat + 1} · {beat * 480}</span>)}</div>
      <div ref={scroller} className="piano-scroll" data-testid="piano-scroll" tabIndex={0} role="group" aria-label="Note grid. Insert adds; arrows move; Shift Left or Right resizes; Delete removes; Control A selects all. Note list below offers the same selection."
        onScroll={e => setScroll({ x: e.currentTarget.scrollLeft, y: e.currentTarget.scrollTop })}>
        <div className="piano-plane" style={{ width: Math.max(size.w, clip.lengthTicks / zoom + KEY_W), height: 128 * ROW }}
          onDoubleClick={e => { if (e.target !== e.currentTarget) return; const box = e.currentTarget.getBoundingClientRect(); const at = pianoPoint(e.clientX - box.left - KEY_W,e.clientY - box.top, { ...view, tick: 0, topPitch: 127 }, STEP); if (at.tick < clip.lengthTicks) add(at.tick, at.pitch) }}>
          {Array.from({ length: Math.ceil(size.h / ROW) + 2 }, (_, i) => 127 - Math.floor(scroll.y / ROW) - i).filter(p => p >= 0 && p <= 127).map(p => <div className={`piano-row${isBlackKey(p) ? ' black' : ''}`} key={p} data-pitch={p} style={{ top: (127 - p) * ROW, height: ROW }}><span className={`piano-key${isBlackKey(p) ? ' black' : ''}${p % 12 === 0 ? ' c' : ''}${held === p ? ' held' : ''}${litPitches.has(p) ? ' lit' : ''}${lock && outOfScale(p, lock.root, SCALES[lock.scale]) ? ' dim' : ''}`} data-testid="piano-key" data-pitch={p} title={noteName(p)} role="button" aria-label={`Play ${noteName(p)}`}
            onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); auditionKey(auditionSink, p, true); setHeld(p) }} onPointerUp={release} onPointerCancel={release}>{keyLabel(p)}</span></div>)}
          {visible.map(n => <button key={n.id} className={`piano-note${selected.has(n.id) ? ' selected' : ''}`} data-testid="piano-note" data-note-id={n.id} aria-pressed={selected.has(n.id)} aria-label={`Pitch ${n.pitch}, tick ${n.tick}, duration ${n.duration}, velocity ${n.velocity}`} title={`Pitch ${n.pitch} · tick ${n.tick} · velocity ${n.velocity}`}
            style={{ insetInlineStart: n.tick / zoom + KEY_W, top: (127 - n.pitch) * ROW, width: Math.max(7, n.duration / zoom), height: ROW - 2, ['--note-tint' as string]: noteTint }}
            onPointerDown={e => pointerDown(e, n.id)} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag}
            onClick={e => { if (e.detail === 0) selectNote(n.id, e) }} />)}
        </div>
      </div>
      <div className="piano-velocity" data-testid="piano-velocity" role="group" aria-label="Velocity lane. Drag a bar up or down to set that note's velocity; Arrow Up or Down on a focused bar changes it by 1 (Shift 10)." style={{ height: VEL_H }}>
        <span className="piano-velocity-label" aria-hidden="true">Velocity</span>
        {visible.map(n => { const v = velDrag?.id === n.id ? velDrag.v : n.velocity; return <button key={n.id} type="button" className={`piano-vel-bar${selected.has(n.id) ? ' selected' : ''}`} data-testid="piano-vel-bar" data-velocity={v} aria-label={`Velocity ${v}, pitch ${n.pitch}, tick ${n.tick}`} title={`Velocity ${v}`}
          style={{ insetInlineStart: n.tick / zoom - scroll.x + KEY_W, width: Math.max(5, Math.min(12, n.duration / zoom)), height: Math.max(2, (v / 127) * (VEL_H - 4)) }}
          onPointerDown={e => { if (e.button !== 0) return; e.currentTarget.focus({ preventScroll: true }); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* canceled pointer */ } if (!selected.has(n.id)) choose([n.id]); setVelDrag({ id: n.id, v: velAt(e) }) }}
          onPointerMove={e => { if (velDrag?.id === n.id) setVelDrag({ id: n.id, v: velAt(e) }) }}
          onPointerUp={() => { const d = velDrag; setVelDrag(null); if (d && d.v !== n.velocity) commit({ type: 'velocity', ids: ids.includes(n.id) ? ids : [n.id], velocity: d.v }) }}
          onPointerCancel={() => setVelDrag(null)}
          onKeyDown={e => { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); e.stopPropagation(); const next = Math.max(1, Math.min(127, n.velocity + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1))); if (next !== n.velocity) commit({ type: 'velocity', ids: [n.id], velocity: next }) }} /> })}
      </div>
      <MpeExpressionLanes clip={clip} scrollX={scroll.x} ticksPerPixel={zoom} width={size.w} selected={selected} />
      {allVisible.length > visible.length && <p className="warn">Dense view: showing the last {visible.length} of {allVisible.length} visible notes. Zoom in or use the note list to inspect every note. All notes are kept.</p>}
      <p role="status" data-testid="midi-selection-count">{ids.length} {ids.length === 1 ? 'note' : 'notes'} selected · {clip.notes.length} {clip.notes.length === 1 ? 'note' : 'notes'} total</p>
      <details><summary>Note list (keyboard and accessible selection)</summary>
        <div className="arr-toolbar"><Button disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous notes</Button><span>Page {currentPage + 1} of {pageCount}</span><Button disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}>Next notes</Button></div>
        <table><caption>Notes in this clip (32 per page)</caption><thead><tr><th>Select</th><th>Pitch</th><th>Tick</th><th>Duration</th><th>Velocity</th></tr></thead><tbody>{clip.notes.slice(currentPage * PAGE, (currentPage + 1) * PAGE).map(n => <tr key={n.id}><td><input type="checkbox" aria-label={`Select pitch ${n.pitch} at tick ${n.tick}`} checked={ids.includes(n.id)} onChange={() => choose(selectClip(ids, n.id, true))} /></td><td>{n.pitch}</td><td>{n.tick}</td><td>{n.duration}</td><td>{n.velocity}</td></tr>)}</tbody></table>
      </details>
      <MidiControllers key={`${documentSerial}/${clip.id}`} clip={clip} tick={view.tick} ticksPerPixel={zoom} width={size.w} />
    </>}
  </section>
}
