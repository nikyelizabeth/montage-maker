/**
 * MIX-v3-sections-eq-gate (Mixer V3 items 2, 3, 28): strip section caps (Input / inserts, EQ, Sends) that expand and
 * collapse for the whole console, and the EQ section's mini curve + BYP. The open/closed state is a view preference kept
 * per profile (localStorage, like Mixer › Tools); it is never project data and never changes the sound.
 */
import { useSyncExternalStore } from 'react'
import type { MusicInsert } from '../../../../shared/audioInserts'
import { Button } from '../../ui'
import { musicCommand } from '../../store/musicEdits'
import { openStripSlots } from './InsertStrip'
import {
  MINI_EQ_H, MINI_EQ_W, SECTION_LABEL, eqBypassCommand, eqBypassState, markerLabel, miniEq, parseStripSections, sectionOpen,
  setAllSections, toggleSection, type StripSection, type StripSectionsState
} from './stripSectionsModel'

const KEY = 'mm.mixerStripSections'
const subs = new Set<() => void>()
let state: StripSectionsState = (() => {
  try {
    const raw = globalThis.localStorage?.getItem(KEY)
    return raw ? parseStripSections(JSON.parse(raw)) : {}
  } catch {
    return {}
  }
})()

function persist(next: StripSectionsState): void {
  state = next
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(next))
  } catch {
    /* memory only */
  }
  for (const l of subs) l()
}

export const useStripSections = (): StripSectionsState =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => state)
export const toggleStripSection = (section: StripSection, compact: boolean): void => persist(toggleSection(state, section, compact))
/** Ctrl K "Expand / Collapse mixer strip sections" (held commands). */
export const setAllStripSections = (open: boolean): void => persist(setAllSections(state, open))
/** MIX-v3-customize-clipboard: Customize panel checkboxes (one section, whole console, per profile). */
export const setStripSection = (section: StripSection, open: boolean): void => persist({ ...state, [section]: open })

/** The section's caption: names the section, shows how many items it holds while collapsed, and opens / closes it. */
function SectionCap({ section, compact, count, stripName }: { section: StripSection; compact: boolean; count?: number; stripName: string }): React.JSX.Element {
  const open = sectionOpen(useStripSections(), section, compact)
  const label = SECTION_LABEL[section]
  return (
    <Button
      kind="ghost"
      className="mx-sec-cap"
      data-testid={`mixer-sec-${section}`}
      data-open={open}
      aria-expanded={open}
      aria-label={`${label} of ${stripName}${count ? ` (${count})` : ''}: ${open ? 'collapse' : 'expand'} on every strip`}
      title={`${open ? 'Collapse' : 'Expand'} ${label.toLowerCase()} on every strip (remembered for this profile)`}
      onClick={() => toggleStripSection(section, compact)}
    >
      <span className="mx-sec-label">{label}</span>
      {!open && count ? <span className="mx-sec-count" aria-hidden="true">{count}</span> : null}
      <span className="mx-sec-chev" aria-hidden="true">{open ? '▾' : '▸'}</span>
    </Button>
  )
}

/** A collapsible strip section: the cap, and the body only while open (a closed section paints nothing). */
export function StripSectionBlock({ section, compact, count, stripName, children }: { section: StripSection; compact: boolean; count?: number; stripName: string; children: React.ReactNode }): React.JSX.Element {
  const open = sectionOpen(useStripSections(), section, compact)
  return (
    <div className="mx-sec" data-section={section} data-open={open}>
      <SectionCap section={section} compact={compact} count={count} stripName={stripName} />
      {open ? children : null}
    </div>
  )
}

/**
 * EQ section: cap + BYP on one row; when open, the mini curve of the first EQ insert with a marker per active band.
 * Clicking the curve opens that insert's editor (the same dialog the insert chip opens). BYP is one undo step; it is
 * disabled with the reason when the strip has no EQ insert or is locked. Nothing here is drawn from audio.
 */
export function StripEqSection({ target, stripName, inserts, locked, sampleRate, compact, onWhy }: {
  target: string; stripName: string; inserts: readonly MusicInsert[] | undefined; locked: boolean; sampleRate: number; compact: boolean; onWhy?: (why: string | null) => void
}): React.JSX.Element {
  const open = sectionOpen(useStripSections(), 'eq', compact)
  const byp = eqBypassState(inserts)
  const eq = open ? miniEq(inserts, sampleRate) : null
  const bypTitle = byp === 'none'
    ? `${stripName} has no EQ insert. Add one from the inserts.`
    : locked ? `${stripName} is locked. Unlock the strip to change it.`
    : byp === 'on' ? 'EQ bypassed. Click to turn the EQ back on (one undo step).'
    : byp === 'mixed' ? 'Some EQ inserts are bypassed. Click to bypass every EQ on this strip (one undo step).'
    : 'Bypass the EQ on this strip (one undo step)'
  return (
    <div className="mx-sec mx-sec-eq" data-section="eq" data-open={open} data-testid="mixer-eq">
      <div className="mx-sec-row">
        <SectionCap section="eq" compact={compact} stripName={stripName} />
        <Button
          className="mx-eq-byp"
          data-testid="mixer-eq-byp"
          data-state={byp}
          selected={byp === 'on'}
          tone="warn"
          disabled={byp === 'none' || locked}
          aria-label={`Bypass EQ of ${stripName}`}
          title={bypTitle}
          onClick={() => {
            const cmd = eqBypassCommand(target, inserts, locked)
            if (!cmd) return
            // Run the command first: `onWhy?.(musicCommand(cmd))` skipped it when no onWhy was given (Master BYP).
            const why = musicCommand(cmd)
            onWhy?.(why)
          }}
        >
          BYP
        </Button>
      </div>
      {!open ? null : eq ? (
        <Button
          kind="ghost"
          className={`mx-mini-eq${eq.bypass ? ' is-bypassed' : ''}`}
          data-testid="mixer-mini-eq"
          data-markers={eq.markers.length}
          aria-label={`EQ curve of ${stripName}${eq.markers.length ? `: ${eq.markers.map(markerLabel).join('; ')}` : ': flat'}${eq.bypass ? ' (bypassed)' : ''}. Open the EQ editor`}
          title={`Open the EQ editor${eq.count > 1 ? ` (first of ${eq.count} EQs)` : ''}`}
          onClick={() => openStripSlots(target, { insert: eq.insertId })}
        >
          <svg viewBox={`0 0 ${MINI_EQ_W} ${MINI_EQ_H}`} width={MINI_EQ_W} height={MINI_EQ_H} preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path className="mx-mini-eq-ref" d={`M0 ${MINI_EQ_H / 2} L${MINI_EQ_W} ${MINI_EQ_H / 2}`} />
            <path className="mx-mini-eq-curve" d={eq.d} />
            {eq.markers.map((m) => <circle key={m.band} className="mx-eq-dot" data-testid="mixer-eq-dot" data-band={m.band} cx={m.x} cy={m.y} r={2.5} />)}
          </svg>
        </Button>
      ) : (
        <p className="mx-mini-eq mx-mini-eq-none muted" data-testid="mixer-mini-eq-none">No EQ</p>
      )}
    </div>
  )
}
