import { useEffect, useMemo, useState } from 'react'
import type { KfProp } from '../../../shared/montage/keyframes'
import { usePreviewState, useActivePreview } from '../preview/active'
import { allKeys, copyKeysOf, hasKeyClip, moveKeys, pasteKeysOn, PROP_LABELS, removeKeys, setEasingKeys, useKfSubject } from '../store/keyframeEdits'
import { Playhead } from '../ui'
import { AutoKeyToggle } from './KeyframeControls'
import { CurveLane, useCurveSelection, type CurveItem, type CurveRow } from './curve/CurveLane'

const ROW = 20
const HEAD = 16
const idOf = (prop: KfProp, t: number): string => `${prop}@${t.toFixed(3)}`

const OPEN_KEY = 'montage.kfLaneOpen'
/** The user's own choice ('1' open, '0' collapsed); null = never chosen, so the lane opens only when the item has keyframes. */
let laneChoice: boolean | null = (() => {
  try {
    const v = localStorage.getItem(OPEN_KEY)
    return v === '1' ? true : v === '0' ? false : null
  } catch {
    return null
  }
})()

/**
 * The keyframe lane under the Timeline (K2): for the selected clip or piece of music, one row per animated property with a
 * diamond per keyframe on the same time scale as the timeline. Click selects (and moves the playhead), drag moves (snapping to
 * the playhead, the item's ends and other keys), drag on empty space box-selects, right-click gives easing and delete.
 * The pointer, selection and menu behaviour is the shared `CurveLane` (also used by the arrangement automation lanes).
 */
export function KeyframeLane({ pps, scrollX, labelW }: { pps: number; scrollX: number; labelW: number }): React.JSX.Element | null {
  const s = useKfSubject()
  const engine = useActivePreview()
  const preview = usePreviewState()
  const [choice, setChoice] = useState<boolean | null>(laneChoice)
  const setOpen = (v: boolean): void => {
    laneChoice = v
    try {
      localStorage.setItem(OPEN_KEY, v ? '1' : '0')
    } catch {
      /* the choice is then kept for this session only */
    }
    setChoice(v)
  }
  const [note, setNote] = useState<string | null>(null)
  const subjectId = s ? `${s.kind}:${s.target.id}` : ''
  const keys = useMemo(() => (s ? allKeys(s) : []), [s])
  const rowProps = useMemo(() => [...new Set(keys.map((k) => k.prop))], [keys])
  const [sel, setSel] = useCurveSelection(subjectId, keys.map((k) => idOf(k.prop, k.key.t)))
  // Collapsed to a slim header by default; opens by itself when the item has keyframes, unless the user chose otherwise.
  const open = choice ?? keys.length > 0
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(null), 4000)
    return () => clearTimeout(t)
  }, [note])
  if (!s) return null

  const now = preview?.time ?? 0
  const X = (t: number): number => (s.start + t) * pps - scrollX
  const heightOpen = HEAD + Math.max(1, rowProps.length) * ROW + 4
  const asKeys = (items: CurveItem[]): { prop: KfProp; t: number }[] => items.map((i) => ({ prop: i.rowKey as KfProp, t: i.t }))
  const rows: CurveRow[] = rowProps.map((p) => ({
    key: p,
    points: keys.filter((k) => k.prop === p).map((k) => ({ id: idOf(p, k.key.t), t: k.key.t, v: k.key.v, e: k.key.e, rowLabel: PROP_LABELS[p] ?? p }))
  }))

  const snap = (raw: number, moving: CurveItem[], snapPx: number): number => {
    const movingIds = new Set(moving.map((m) => m.id))
    const targets = [now - s.start, 0, s.duration, ...keys.filter((k) => !movingIds.has(idOf(k.prop, k.key.t))).map((k) => k.key.t)]
    let best = raw
    let bestD = snapPx / pps
    for (const m of moving)
      for (const t of targets) {
        const d = t - (m.t + raw)
        if (Math.abs(d) < bestD) {
          bestD = Math.abs(d)
          best = raw + d
        }
      }
    // Keys stay inside the item.
    const lo = Math.max(...moving.map((m) => -m.t))
    const hi = Math.min(...moving.map((m) => s.duration - m.t))
    return Math.min(hi, Math.max(lo, best))
  }

  return (
    <div className="kf-lane" style={{ height: open ? heightOpen : HEAD }} data-testid="kf-lane">
      <div className="kf-head" style={{ height: HEAD }}>
        <div className="kf-head-label" style={{ width: labelW }}>
          <button className="icon-btn" aria-expanded={open} aria-label={open ? 'Collapse the keyframe lane' : 'Expand the keyframe lane'} title="Show or hide the keyframes of the selected item" onClick={() => setOpen(!open)}>
            {open ? '▾' : '▸'}
          </button>
          <span className="small" title={`${s.label}: ${keys.length} keyframe${keys.length === 1 ? '' : 's'}`}>
            Keyframes · {s.label.toLowerCase()}
          </span>
        </div>
        <div className="kf-head-info small muted">
          {note ? <span className="kf-note">{note}</span> : keys.length ? `${keys.length} keyframe${keys.length === 1 ? '' : 's'}${sel.size ? `, ${sel.size} selected` : ''}` : 'No keyframes yet. Use the diamond next to Volume in the Inspector.'}
        </div>
        <AutoKeyToggle />
      </div>
      {open && (
        <div className="kf-rows" style={{ height: Math.max(1, rowProps.length) * ROW }}>
          <div className="kf-labels" style={{ width: labelW }}>
            {rowProps.map((p) => (
              <div key={p} className="kf-rowlabel small" style={{ height: ROW }}>
                {PROP_LABELS[p] ?? p}
              </div>
            ))}
          </div>
          <CurveLane
            rows={rows}
            rowH={ROW}
            sel={sel}
            setSel={setSel}
            x={X}
            pps={pps}
            snap={snap}
            onSeekPx={(px) => engine?.seek(Math.max(0, (px + scrollX) / pps))}
            onSeekPoint={(t) => engine?.seek(s.start + t)}
            onMove={(items, delta) => moveKeys(s, asKeys(items), delta)}
            onDelete={(items) => removeKeys(s, asKeys(items))}
            onEasing={(items, e, coalesce) => setEasingKeys(s, asKeys(items), e, coalesce)}
            onCopy={(items) => copyKeysOf(s, asKeys(items))}
            onPaste={() => pasteKeysOn(s)}
            canPaste={hasKeyClip()}
            onNote={setNote}
            noun="keyframe"
            ariaLabel="Keyframes of the selected item. Delete removes the selected keyframes."
            coalesceKey={`kfease:lane:${subjectId}`}
            style={{ left: labelW }}
          >
            <Playhead noHead left={now * pps - scrollX} />
          </CurveLane>
        </div>
      )}
    </div>
  )
}
