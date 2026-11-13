import { useState } from 'react'
import {
  FACTORY_PRESETS, INSERT_TYPES, MAX_INSERTS, UNAVAILABLE_INSERT_LABEL, addInsert, applyPreset, changeInsert, fullParams, insertUnavailable, moveInsert, newInsert, removeInsert,
  type InsertType, type MusicInsert
} from '../../../../shared/audioInserts'
import { musicCommand } from '../../store/musicEdits'
import { Button } from '../../ui'
import { EqCurve } from './fx/EqCurve'
import { InsertEditor } from './fx/InsertEditor'
import { INSERT_NAMES as NAMES } from './fx/insertEditorModel'
import { FxVisual } from './fx/FxVisual'
import { bpmAtPlayhead, hasInsertLane, showInsertLane } from './fx/insertLanes'
import './insertStrip.css'

/**
 * Insert strip (DAW-C8) of a mixer channel: the track's built-in processors in signal order, each with bypass, move and
 * remove; the open one docks its editor (fx/InsertEditor) below it. Every edit is built by the pure helpers in
 * shared/audioInserts.ts and sent as ONE `setInserts` command (one undo step).
 */
export function InsertStrip({ target, name, inserts, sampleRate = 48000 }: { target: string; name: string; inserts: MusicInsert[] | undefined; /** Project rate in Hz (EQ curve near Nyquist). */ sampleRate?: number }): React.JSX.Element {
  const chain = inserts ?? []
  const [open, setOpen] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const send = (r: ReturnType<typeof removeInsert>, label: string): void => {
    if (!r.ok) {
      setNotice(r.reason)
      return
    }
    setNotice(musicCommand({ op: 'setInserts', target, inserts: r.chain, label }) ?? '')
  }
  const add = (type: InsertType): void => {
    const ins = newInsert(crypto.randomUUID().slice(0, 12), type)
    send(addInsert(chain, ins), `Add ${NAMES[type]}`)
    setOpen(ins.id)
  }
  const addPreset = (index: number): void => {
    const p = FACTORY_PRESETS[index]
    if (p) send(addInsert(chain, applyPreset(crypto.randomUUID().slice(0, 12), p)), `Add ${p.name}`)
  }
  return (
    <div className="ins-strip" data-testid="insert-strip" role="group" aria-label={`Inserts of ${name}`}>
      <ol className="ins-list">
        {chain.map((ins, i) => {
          // An insert made by a newer version is kept as saved and plays bypassed: it can be moved or removed, not changed.
          const off = insertUnavailable(ins)
          const label = off ? UNAVAILABLE_INSERT_LABEL : NAMES[ins.type]
          return (
          <li key={ins.id} className={`ins-item${ins.bypass || off ? ' bypassed' : ''}`} data-testid="insert-item" data-insert-type={ins.type} data-unavailable={off || undefined}>
            <Button className="mu-toggle t-solo" selected={!ins.bypass && !off} disabled={off} tone="ok" aria-label={`${ins.bypass ? 'Enable' : 'Bypass'} ${label} on ${name}`} title={off ? label : ins.bypass ? 'Bypassed: click to enable' : 'Active: click to bypass'} data-testid="insert-bypass" onClick={() => send(changeInsert(chain, ins.id, { bypass: !ins.bypass }), ins.bypass ? 'Enable insert' : 'Bypass insert')}>
              ●
            </Button>
            <button type="button" className="ins-name" data-testid="insert-open" aria-expanded={off ? undefined : open === ins.id} disabled={off} title={off ? label : `Edit ${label}`} onClick={() => setOpen(open === ins.id ? null : ins.id)}>
              {label}
            </button>
            <button type="button" className="mu-toggle" aria-label={`Move ${label} up`} disabled={i === 0} onClick={() => send(moveInsert(chain, ins.id, i - 1), 'Move insert')}>
              ↑
            </button>
            <button type="button" className="mu-toggle" aria-label={`Move ${label} down`} disabled={i === chain.length - 1} onClick={() => send(moveInsert(chain, ins.id, i + 1), 'Move insert')}>
              ↓
            </button>
            <button type="button" className="mu-toggle" aria-label={`Remove ${label}`} onClick={() => send(removeInsert(chain, ins.id), 'Remove insert')}>
              ×
            </button>
            {open === ins.id && !off ? (
              <InsertEditor
                ins={ins}
                owner={name}
                onChange={(change, l) => send(changeInsert(chain, ins.id, change), l)}
                onShowLane={(key) => showInsertLane(target, ins, key)}
                hasLane={(key) => hasInsertLane(target, ins.id, key)}
              >
                {ins.type === 'parametricEq' ? (
                  <EqCurve params={fullParams(ins.type, ins.params)} rate={sampleRate} owner={name} onCommit={(params, l) => send(changeInsert(chain, ins.id, { params }), l)} />
                ) : (
                  // no live gain-reduction reading reaches the renderer yet: the meter shows its empty state
                  <FxVisual ins={ins} bpm={bpmAtPlayhead()} />
                )}
              </InsertEditor>
            ) : null}
          </li>
          )
        })}
      </ol>
      {chain.length < MAX_INSERTS ? (
        <select className="ins-add" data-testid="insert-add" aria-label={`Add insert to ${name}`} value="" onChange={(e) => {
          const v = e.target.value
          if (v.startsWith('p:')) addPreset(Number(v.slice(2)))
          else if ((INSERT_TYPES as readonly string[]).includes(v)) add(v as InsertType)
        }}>
          <option value="">+ Insert</option>
          {/* every type and preset is offered: the editor covers choices and appended parameters the old sliders could not */}
          {INSERT_TYPES.map((t) => (
            <option key={t} value={t}>
              {NAMES[t]}
            </option>
          ))}
          <optgroup label="Presets">
            {FACTORY_PRESETS.map((p, i) => (
              <option key={p.id ?? p.name} value={`p:${i}`}>
                {p.name}
              </option>
            ))}
          </optgroup>
        </select>
      ) : null}
      {notice ? <output role="status">{notice}</output> : null}
    </div>
  )
}
