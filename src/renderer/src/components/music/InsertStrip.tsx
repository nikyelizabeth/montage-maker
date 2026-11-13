import { useState } from 'react'
import {
  FACTORY_PRESETS, INSERT_TYPES, MAX_INSERTS, UNAVAILABLE_INSERT_LABEL, addInsert, applyPreset, changeInsert, fullParams, insertTypeInMenu, insertUnavailable, moveInsert, newInsert, presetInMenu, removeInsert, stripParams,
  type InsertType, type MusicInsert
} from '../../../../shared/audioInserts'
import { musicCommand } from '../../store/musicEdits'
import { Button } from '../../ui'
import './insertStrip.css'

/**
 * Insert strip (DAW-C8) of a mixer channel: the track's built-in processors in signal order, each with bypass, dry/wet,
 * parameters, move and remove. Every edit is built by the pure helpers in shared/audioInserts.ts and sent as ONE `setInserts`
 * command (one undo step); sliders change locally while dragged and commit when the gesture ends.
 */
const NAMES: Record<InsertType, string> = { eq: 'EQ', highpass: 'High pass', lowpass: 'Low pass', compressor: 'Compressor', limiter: 'Limiter', gate: 'Gate', delay: 'Delay', reverb: 'Reverb', parametricEq: 'Parametric EQ', chorus: 'Chorus', flanger: 'Flanger', saturation: 'Saturation', utility: 'Utility' }

function Slider({ label, unit, min, max, value, step, onCommit }: { label: string; unit: string; min: number; max: number; value: number; step: number; onCommit: (v: number) => void }): React.JSX.Element {
  const [local, setLocal] = useState<number | null>(null)
  const end = (): void => {
    if (local !== null && local !== value) onCommit(local)
    setLocal(null)
  }
  const shown = local ?? value
  return (
    <label className="ins-param">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={shown} aria-label={label} onChange={(e) => setLocal(Number(e.target.value))} onPointerUp={end} onKeyUp={end} onBlur={end} />
      <output>{Number.isInteger(shown) ? shown : shown.toFixed(2)} {unit}</output>
    </label>
  )
}

export function InsertStrip({ target, name, inserts }: { target: string; name: string; inserts: MusicInsert[] | undefined }): React.JSX.Element {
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
            <button type="button" className="ins-name" aria-expanded={off ? undefined : open === ins.id} disabled={off} title={off ? label : undefined} onClick={() => setOpen(open === ins.id ? null : ins.id)}>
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
              <div className="ins-params">
                {stripParams(ins.type).map((p, k) => (
                  <Slider key={p.key} label={p.label} unit={p.unit} min={p.min} max={p.max} step={(p.max - p.min) / 200} value={fullParams(ins.type, ins.params)[k]} onCommit={(v) => send(changeInsert(chain, ins.id, { params: { [k]: v } }), `Change ${NAMES[ins.type]}`)} />
                ))}
                <Slider label="Dry/wet" unit="" min={0} max={1} step={0.01} value={ins.mix} onCommit={(v) => send(changeInsert(chain, ins.id, { mix: v }), `Change ${NAMES[ins.type]} dry/wet`)} />
              </div>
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
          {INSERT_TYPES.filter(insertTypeInMenu).map((t) => (
            <option key={t} value={t}>
              {NAMES[t]}
            </option>
          ))}
          <optgroup label="Presets">
            {FACTORY_PRESETS.map((p, i) => presetInMenu(p) ? (
              <option key={p.name} value={`p:${i}`}>
                {p.name}
              </option>
            ) : null)}
          </optgroup>
        </select>
      ) : null}
      {notice ? <output role="status">{notice}</output> : null}
    </div>
  )
}
