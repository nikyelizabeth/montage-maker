import { useMemo, useState } from 'react'
import type { MidiClip, MidiControl } from '../../../../shared/music/midi'
import { controllerLaneEvents, controllerValueMax, orderedMidiControls, parseSysExPayload, type ControllerLane } from '../../../../shared/music/midiControllers'
import { midiControlCommand } from '../../store/musicEdits'
import { getDocumentSerial } from '../../store/project'
import { Popover } from '../../ui'

const PAGE = 32, LANE_H = 100
const TYPES: { value: MidiControl['type']; label: string }[] = [
  { value: 'cc', label: 'CC (sustain 64, modulation 1, expression 11)' }, { value: 'pitchBend', label: 'Pitch bend' },
  { value: 'channelPressure', label: 'Channel pressure / aftertouch' }, { value: 'polyPressure', label: 'Polyphonic pressure / aftertouch' },
  { value: 'program', label: 'Program change (0–127)' }, { value: 'sysex', label: 'SysEx7 payload (data only)' }
]
interface Draft { source: MidiClip; serial: number; event: MidiControl; adding: boolean; tick: string; channel: string; number: string; value: string; data: string }
const integer = (text: string): number => { if (!/^\d+$/.test(text)) throw new Error('Enter a whole nonnegative number'); const n = Number(text); if (!Number.isSafeInteger(n)) throw new Error('Number is too large'); return n }
const draftOf = (clip: MidiClip, serial: number, event: MidiControl, adding: boolean): Draft => ({ source: clip, serial, event, adding, tick: String(event.tick), channel: String(event.channel + 1), number: String(event.number ?? 1), value: String(event.value ?? 0), data: event.data?.map(n => n.toString(16).padStart(2,'0')).join(' ') ?? '' })

/** Shares the active piano clip and its horizontal viewport. Every change uses the guarded editor writer. */
export function MidiControllers({ clip, tick, ticksPerPixel, width }: { clip: MidiClip; tick: number; ticksPerPixel: number; width: number }): React.JSX.Element {
  const serial = getDocumentSerial()
  const [lane, setLane] = useState<ControllerLane>({ type: 'cc', channel: 0, number: 1 }), [page, setPage] = useState(0), [selected, setSelected] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null), [problem, setProblem] = useState('')
  const events = useMemo(() => orderedMidiControls(clip), [clip])
  const inLane = useMemo(() => controllerLaneEvents(clip, lane, tick, tick + width * ticksPerPixel), [clip,lane,tick,width,ticksPerPixel])
  const drawn = inLane.slice(-1024), max = controllerValueMax(lane.type), pages = Math.max(1,Math.ceil(events.length / PAGE)), currentPage = Math.min(page,pages - 1)
  const select = (event: MidiControl): void => { setSelected(event.id); setDraft(draftOf(clip, serial, event, false)); setProblem('') }
  const change = (patch: Partial<Draft>): void => setDraft(d => d ? { ...d, ...patch } : null)
  const newEvent = (): void => {
    const event: MidiControl = { id: crypto.randomUUID(), type: lane.type, tick: Math.min(clip.lengthTicks, Math.round(tick / 120) * 120), channel: lane.channel, value: lane.type === 'pitchBend' ? 8192 : 0, ...(['cc','polyPressure'].includes(lane.type) ? {number:lane.number ?? 1} : {}) }
    setDraft(draftOf(clip,serial,event,true)); setProblem('')
  }
  const apply = (): void => {
    if (!draft) return
    try {
      const values = { tick: integer(draft.tick), channel: integer(draft.channel) - 1,
        ...(['cc','polyPressure'].includes(draft.event.type) ? {number:integer(draft.number)} : {}),
        ...(draft.event.type === 'sysex' ? {data:parseSysExPayload(draft.data)} : {value:integer(draft.value)}) }
      const edit = draft.adding ? { type:'add' as const,event:{id:draft.event.id,type:draft.event.type,...values} } : { type:'change' as const,id:draft.event.id,values }
      const error = midiControlCommand(draft.source,edit,draft.serial)
      if(error)throw new Error(error)
      setSelected(draft.event.id);setDraft(null);setProblem('')
    }catch(error){setProblem(error instanceof Error?error.message:'MIDI controller edit refused')}
  }
  const remove = (): void => {
    if(!selected)return
    const error=midiControlCommand(clip,{type:'delete',ids:[selected]},serial)
    if(error)setProblem(error);else{setSelected(null);setDraft(null);setProblem('')}
  }
  return <details className="midi-controllers" data-testid="midi-controllers">
    <summary>Controller lane and event list · {events.length} saved events</summary>
    <div className="arr-toolbar">
      <label>Lane <select data-testid="midi-lane-type" value={lane.type} onChange={e=>setLane({...lane,type:e.target.value as ControllerLane['type']})}>{TYPES.filter(t=>t.value!=='sysex').map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
      <label>Channel <input data-testid="midi-lane-channel" type="number" min={1} max={16} value={lane.channel+1} onChange={e=>{const v=Number(e.target.value);if(Number.isInteger(v)&&v>=1&&v<=16)setLane({...lane,channel:v-1})}} /></label>
      {['cc','polyPressure'].includes(lane.type)&&<label>{lane.type==='cc'?'CC number':'Note number'} <input data-testid="midi-lane-number" type="number" min={0} max={127} value={lane.number??1} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=0&&n<=127)setLane({...lane,number:n})}} /></label>}
      <button data-testid="midi-new-event" onClick={newEvent}>New event</button><button data-testid="midi-delete-event" disabled={!clip.events.some(e=>e.id===selected)} onClick={remove}>Delete selected event</button>
      <Popover label="About controller events" trigger={<span aria-hidden="true">i</span>} testId="midi-controllers-info">
        <p>Saved MIDI data. Events are discrete values, not an interpolated audio curve. No MIDI output, SysEx transmission, MIDI2 or MPE is enabled here.</p>
        <p>The lane follows the piano roll&apos;s horizontal scroll and zoom. Double-click empty lane space to add a snapped value; use the event list/form for precise keyboard editing. The built-in instrument responds to modulation, volume, expression, sustain and pitch bend; other controllers are kept but make playback and export refuse until removed.</p>
      </Popover>
    </div>
    <svg className="midi-controller-lane" data-testid="midi-controller-lane" role="img" aria-label={`Controller lane, channel ${lane.channel+1}, ${inLane.length} values in the visible piano time range. Use the event list and form below to edit.`} viewBox={`0 0 ${Math.max(1,width)} ${LANE_H}`} preserveAspectRatio="none" height={LANE_H} onDoubleClick={e=>{
      if(e.target!==e.currentTarget)return
      const b=e.currentTarget.getBoundingClientRect(),at=Math.round((tick+(e.clientX-b.left)*width/b.width*ticksPerPixel)/120)*120,value=Math.round(Math.max(0,Math.min(1,1-(e.clientY-b.top)/b.height))*max)
      if(at<0||at>clip.lengthTicks)return
      const event:MidiControl={id:crypto.randomUUID(),type:lane.type,tick:at,channel:lane.channel,value,...(['cc','polyPressure'].includes(lane.type)?{number:lane.number??1}:{})}
      const error=midiControlCommand(clip,{type:'add',event},serial);if(error)setProblem(error);else{setSelected(event.id);setProblem('')}
    }}>
      <text x={4} y={12}>{max}</text><text x={4} y={LANE_H-4}>0</text>
      {drawn.map(event=><g key={event.id}><line x1={(event.tick-tick)/ticksPerPixel} x2={(event.tick-tick)/ticksPerPixel} y1={LANE_H} y2={LANE_H-(event.value??0)/max*LANE_H} /><circle data-event-id={event.id} cx={(event.tick-tick)/ticksPerPixel} cy={Math.max(3,Math.min(LANE_H-3,LANE_H-(event.value??0)/max*LANE_H))} r={selected===event.id?5:3} onClick={()=>select(event)}><title>Tick {event.tick}, value {event.value}; edit in event list</title></circle></g>)}
    </svg>
    {inLane.length>drawn.length&&<p className="warn">Dense lane: drawing the last 1024 of {inLane.length} visible values. Every event remains in the paged list and saved file.</p>}
    <div className="arr-toolbar"><button disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous events</button><span data-testid="midi-event-page">Page {currentPage+1} of {pages} · {events.length} events</span><button disabled={currentPage+1>=pages} onClick={()=>setPage(currentPage+1)}>Next events</button></div>
    <div className="midi-event-table"><table><caption>MIDI events ordered by tick; equal ticks keep saved order</caption><thead><tr><th>Edit</th><th>Tick</th><th>Channel</th><th>Type</th><th>Number</th><th>Value / SysEx bytes</th></tr></thead><tbody>{events.slice(currentPage*PAGE,(currentPage+1)*PAGE).map(event=><tr key={event.id} data-testid="midi-event-row" data-event-id={event.id}><td><button data-testid="midi-event-edit" aria-pressed={selected===event.id} onClick={()=>select(event)}>Edit event</button></td><td>{event.tick}</td><td>{event.channel+1}</td><td>{event.type}</td><td>{['cc','polyPressure'].includes(event.type)?event.number:'—'}</td><td>{event.type==='sysex'?`${event.data?.length??0} bytes`:event.value}</td></tr>)}</tbody></table></div>
    {draft&&<form data-testid="midi-event-form" onSubmit={e=>{e.preventDefault();apply()}}>
      <h4>{draft.adding?'New event':'Edit event'}</h4>
      <label className="field"><span>Type</span><select data-testid="midi-event-type" value={draft.event.type} disabled={!draft.adding} onChange={e=>{const type=e.target.value as MidiControl['type'];change({event:{...draft.event,type},value:type==='pitchBend'?'8192':'0'})}}>{TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
      <label className="field"><span>Local tick</span><input data-testid="midi-event-tick" type="number" min={0} max={clip.lengthTicks} value={draft.tick} onChange={e=>change({tick:e.target.value})} /></label>
      <label className="field"><span>Channel (1–16)</span><input data-testid="midi-event-channel" type="number" min={1} max={16} value={draft.channel} onChange={e=>change({channel:e.target.value})} /></label>
      {['cc','polyPressure'].includes(draft.event.type)&&<label className="field"><span>{draft.event.type==='cc'?'CC number':'Note number'} (0–127)</span><input data-testid="midi-event-number" type="number" min={0} max={127} value={draft.number} onChange={e=>change({number:e.target.value})} /></label>}
      {draft.event.type==='sysex'?<label className="field"><span>SysEx7 payload, hex00–7F without F0/F7</span><textarea data-testid="midi-event-data" maxLength={12288} value={draft.data} onChange={e=>change({data:e.target.value})} /></label>:<label className="field"><span>Value (0–{controllerValueMax(draft.event.type)})</span><input data-testid="midi-event-value" type="number" min={0} max={controllerValueMax(draft.event.type)} value={draft.value} onChange={e=>change({value:e.target.value})} /></label>}
      {(draft.source!==clip||draft.serial!==serial)&&<p className="warn">The clip changed while this form was open. Your draft is kept; Cancel and reselect the event before applying.</p>}
      <div className="arr-toolbar"><button data-testid="midi-event-apply" type="submit">Apply event</button><button type="button" onClick={()=>{setDraft(null);setProblem('')}}>Cancel event edit</button></div>
    </form>}
    {problem&&<p role="alert" data-testid="midi-controller-error">{problem}</p>}
  </details>
}
