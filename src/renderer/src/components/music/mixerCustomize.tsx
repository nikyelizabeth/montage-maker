/**
 * MIX-v3-customize-clipboard (Mixer V3.2 Top-30 items 10 and 22; boards MixerV3-inspector.png, MixerV3.png): the Mix page
 * header More ▾ menu, the Customize mixer panel (#100) and the strip settings clipboard with Paste special.
 *
 * - Customize is one place for view preferences that already exist (strip width, strip sections, channel list, meter type,
 *   console workspace). Each control writes the existing per-profile store, so the choice is remembered exactly as before.
 *   Unbuilt options (per-strip LUFS/TP meters, spectrum, accent colours) are disabled with a truthful tooltip.
 * - The clipboard lives in memory only (it holds project settings; never written to disk or localStorage). Paste and Paste
 *   special write one batch command, so Ctrl Z undoes the whole paste.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { METER_MODES, type MeterMode } from '../../../../shared/meterBridge'
import { Button, Checkbox, Dialog } from '../../ui'
import { DetailsMenu } from '../../ui/DetailsMenu'
import { registerCommands } from '../../store/commands'
import { musicCommand } from '../../store/musicEdits'
import { pickedStrips, useMixerSelection } from '../../store/mixerSelection'
import { resetAllStripClips } from '../../store/trackMeters'
import { setMixerWide, useMixerView } from '../../store/mixerView'
import { setMeterBridge, useMeterBridge } from './meterOptions'
import { setMixerConsole, useMixerConsole } from './mixerConsole'
import { CONSOLES, LATER_CONSOLES } from './mixerConsoleModel'
import { setChannelNavOpen, useMixerNav } from './mixerNav'
import { LATER_PARTS, PART_LABEL, PASTE_PARTS, copyStrip, pastePlan, skipLine, type PastePart, type StripClipboard } from './mixerClipboardModel'
import { sectionOpen } from './stripSectionsModel'
import { setStripSection, useStripSections } from './stripSections'

// ---- session stores (memory only) ---------------------------------------------------------------------------------------

interface ClipState {
  clip: StripClipboard | null
  /** Parts Paste special last used (Paste without "special" uses every part). */
  parts: ReadonlySet<PastePart>
  /** Result of the last copy / paste, shown beside More ▾. */
  note: string
  customizeOpen: boolean
  specialOpen: boolean
}
let st: ClipState = { clip: null, parts: new Set(PASTE_PARTS), note: '', customizeOpen: false, specialOpen: false }
const subs = new Set<() => void>()
const set = (patch: Partial<ClipState>): void => {
  st = { ...st, ...patch }
  for (const l of subs) l()
}
export const useMixerClipboard = (): ClipState => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => st)
/** Non-reactive read (tests, command handlers). */
export const mixerClipboardState = (): ClipState => st
export const setCustomizeOpen = (open: boolean): void => set({ customizeOpen: open })
/** Tests: forget the clipboard and the panels. */
export const resetMixerClipboard = (): void => set({ clip: null, parts: new Set(PASTE_PARTS), note: '', customizeOpen: false, specialOpen: false })

const newId = (): string => crypto.randomUUID()

/** The one selected strip that settings can be copied from, or a reason. */
function copySource(s: MusicSection, selected: ReadonlySet<string>): { id: string } | { why: string } {
  const ids = s.tracks.filter((t) => selected.has(t.id)).map((t) => t.id)
  if (ids.length !== 1) return { why: ids.length === 0 ? 'Select one strip to copy its settings' : 'Select only one strip to copy from' }
  return { id: ids[0] }
}
function pasteTargets(s: MusicSection, selected: ReadonlySet<string>, clip: StripClipboard | null): string[] {
  return clip ? s.tracks.filter((t) => selected.has(t.id) && t.id !== clip.from).map((t) => t.id) : []
}

export function copySelectedStrip(s: MusicSection): boolean {
  const src = copySource(s, pickedStrips())
  if ('why' in src) { set({ note: src.why }); return false }
  const t = s.tracks.find((x) => x.id === src.id)!
  set({ clip: copyStrip(t), note: `Copied ${t.name} settings` })
  return true
}

/** Pastes `parts` (default: every part) onto the selected strips as one undo step. */
export function pasteToSelected(s: MusicSection, parts: ReadonlySet<PastePart> = new Set(PASTE_PARTS)): boolean {
  const clip = st.clip
  if (!clip) { set({ note: 'Copy a strip’s settings first' }); return false }
  const targets = pasteTargets(s, pickedStrips(), clip)
  if (targets.length === 0) { set({ note: 'Select the strips to paste onto' }); return false }
  const plan = pastePlan(s, clip, targets, parts, newId)
  const skips = plan.skipped.map(skipLine)
  if (!plan.command) { set({ note: skips.length ? `Nothing pasted: ${skips.join('; ')}` : 'Nothing to paste' }); return false }
  const refused = musicCommand(plan.command)
  if (refused) { set({ note: `Not pasted: ${refused}` }); return false }
  set({ note: `Pasted to ${plan.pasted.length} strip${plan.pasted.length === 1 ? '' : 's'}${skips.length ? `; skipped ${skips.join('; ')}` : ''}` })
  return true
}

/** Held commands (Ctrl K) of the Mix page header; registered while the header shows (main window, not docked). */
function useClipboardCommands(sectionRef: { current: MusicSection }): void {
  useEffect(() => registerCommands({
    'music.mixerCustomize': { run: () => setCustomizeOpen(!st.customizeOpen) },
    'music.mixerCopySettings': { run: () => { copySelectedStrip(sectionRef.current) } },
    'music.mixerPasteSettings': { run: () => { pasteToSelected(sectionRef.current) } },
    'music.mixerPasteSpecial': { run: () => set({ specialOpen: true }) },
    'music.mixerResetClips': { run: resetClipsWithNote },
  }), [sectionRef])
}

/** MIX-v3-suite-gaps (Suite 528): reset every strip's clip indicator and peak hold (view only), with the result beside More ▾. */
export function resetClipsWithNote(): void {
  const n = resetAllStripClips()
  set({ note: n === 0 ? 'Clip indicators and peak holds reset' : `Cleared clipping on ${n} strip${n === 1 ? '' : 's'}; peak holds reset` })
}

// ---- header More ▾ ------------------------------------------------------------------------------------------------------

/** Header More ▾ (MixerV3-NOTES: Customize and Paste special live here so the header never overflows). */
export function MixerMoreMenu({ section }: { section: MusicSection }): React.JSX.Element {
  const sectionRef = useRef(section)
  sectionRef.current = section
  useClipboardCommands(sectionRef)
  const cs = useMixerClipboard()
  const selected = useMixerSelection()
  const src = copySource(section, selected)
  const targets = pasteTargets(section, selected, cs.clip)
  const pasteWhy = !cs.clip ? 'Copy a strip’s settings first' : targets.length === 0 ? `Select the strips to paste ${cs.clip.fromName}’s settings onto` : null
  return (
    <span className="mx-more-wrap">
      <DetailsMenu className="mx-menu mx-more" data-testid="mixer-more" summaryClassName="btn mx-more-sum" summary={<>More <span aria-hidden="true">▾</span></>} summaryLabel="More mixer options" summaryTitle="Customize the mixer, copy and paste strip settings">
        <div className="mx-tools" role="group" aria-label="More mixer options">
          <Button data-testid="mixer-customize-open" selected={cs.customizeOpen} title="Customize mixer: strip width, sections, meters, channel list and workspace (remembered for this profile)" onClick={() => setCustomizeOpen(!cs.customizeOpen)}>
            Customize…
          </Button>
          <Button data-testid="mixer-copy-settings" disabled={'why' in src} title={'why' in src ? src.why : 'Copy this strip’s volume, pan, trim, effects, sends, output, colour and icon (not its note)'} onClick={() => copySelectedStrip(section)}>
            Copy settings
          </Button>
          <Button data-testid="mixer-paste-settings" disabled={pasteWhy !== null} title={pasteWhy ?? `Paste every setting from ${cs.clip!.fromName} onto ${targets.length} selected strip${targets.length === 1 ? '' : 's'} (one undo step)`} onClick={() => pasteToSelected(section)}>
            Paste settings
          </Button>
          <Button data-testid="mixer-paste-special" disabled={pasteWhy !== null} title={pasteWhy ?? 'Choose which settings to paste'} onClick={() => set({ specialOpen: true })}>
            Paste special…
          </Button>
          <Button data-testid="mixer-reset-clips" title="Reset the clip indicators, clip counts, max peaks and peak holds of every strip (view only; metering keeps running)" onClick={resetClipsWithNote}>
            Reset clip indicators
          </Button>
        </div>
      </DetailsMenu>
      {cs.note ? <span className="small muted mx-clip-note" role="status" data-testid="mixer-clip-note">{cs.note}</span> : null}
      {cs.specialOpen ? <PasteSpecialDialog section={section} /> : null}
    </span>
  )
}

function PasteSpecialDialog({ section }: { section: MusicSection }): React.JSX.Element {
  const cs = useMixerClipboard()
  const selected = useMixerSelection()
  const [parts, setParts] = useState<ReadonlySet<PastePart>>(cs.parts)
  const close = (): void => set({ specialOpen: false })
  const clip = cs.clip
  const targets = pasteTargets(section, selected, clip)
  const names = targets.map((id) => section.tracks.find((t) => t.id === id)?.name ?? id)
  const toggle = (p: PastePart, on: boolean): void => {
    const next = new Set(parts)
    if (on) next.add(p)
    else next.delete(p)
    setParts(next)
  }
  const can = clip !== null && targets.length > 0 && parts.size > 0
  return (
    <Dialog
      title="Paste special"
      size="S"
      onClose={close}
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button kind="primary" data-testid="mixer-paste-special-go" disabled={!can} title={can ? 'Paste the ticked settings (one undo step)' : 'Tick at least one setting and select strips to paste onto'} onClick={() => {
            set({ parts })
            if (pasteToSelected(section, parts)) close()
          }}>
            Paste
          </Button>
        </>
      }
    >
      <div className="mx-paste-special" data-testid="mixer-paste-special-dialog">
        <p className="small">{clip ? `From ${clip.fromName} to ${names.length ? names.join(', ') : 'no selected strip'}` : 'Nothing copied yet'}</p>
        <div className="mx-customize-group" role="group" aria-label="Settings to paste">
          {PASTE_PARTS.map((p) => (
            <Checkbox key={p} testId={`mixer-paste-part-${p}`} label={PART_LABEL[p]} checked={parts.has(p)} onChange={(on) => toggle(p, on)} />
          ))}
          {LATER_PARTS.map((p) => (
            <Checkbox key={p.label} testId="mixer-paste-part-later" label={p.label} checked={false} disabled title={p.title} onChange={() => undefined} />
          ))}
        </div>
      </div>
    </Dialog>
  )
}

// ---- Customize panel ----------------------------------------------------------------------------------------------------

/** Meter types offered on the panel (the rest, VU and K-system, stay in Tools › Meters). */
const PANEL_METERS: readonly MeterMode[] = ['peak', 'rms', 'peakRms']

/** Customize mixer (MixerV3-inspector.png right column, 280 px). */
export function MixerCustomizePanel(): React.JSX.Element | null {
  const cs = useMixerClipboard()
  const view = useMixerView()
  const sections = useStripSections()
  const nav = useMixerNav()
  const meter = useMeterBridge()
  const cons = useMixerConsole()
  if (!cs.customizeOpen) return null
  const compact = !view.wide
  const head = (t: string): React.JSX.Element => <h5 className="mx-customize-head">{t}</h5>
  return (
    <aside className="mx-customize" data-testid="mixer-customize" aria-label="Customize mixer">
      <div className="mx-customize-top">
        <h4 className="mx-name">Customize mixer</h4>
        <Button kind="ghost" data-testid="mixer-customize-close" aria-label="Close Customize mixer" title="Close" onClick={() => setCustomizeOpen(false)}>✕</Button>
      </div>
      <section className="mx-customize-card" aria-label="Layout">
        {head('Layout')}
        <div className="mx-console-row" role="group" aria-label="Strip width">
          <Button data-testid="mixer-customize-wide" selected={view.wide} title="Wide strips show every control" onClick={() => setMixerWide(true)}>Wide strips</Button>
          <Button data-testid="mixer-customize-narrow" selected={!view.wide} title="Narrow strips fit more tracks; sections start collapsed" onClick={() => setMixerWide(false)}>Narrow strips</Button>
        </div>
        <div className="mx-customize-group">
          <Checkbox testId="mixer-customize-inserts" label="Inputs & inserts" checked={sectionOpen(sections, 'inserts', compact)} onChange={(on) => setStripSection('inserts', on)} />
          <Checkbox testId="mixer-customize-eq" label="Mini EQ" checked={sectionOpen(sections, 'eq', compact)} onChange={(on) => setStripSection('eq', on)} />
          <Checkbox testId="mixer-customize-sends" label="Sends" checked={sectionOpen(sections, 'sends', compact)} onChange={(on) => setStripSection('sends', on)} />
          <Checkbox testId="mixer-customize-nav" label="Channel list" checked={nav.open} onChange={(on) => setChannelNavOpen(on)} />
          <Checkbox testId="mixer-customize-advanced" label="LUFS / true peak on strips" checked={false} disabled title="Per-strip LUFS and true peak are not built yet; the Master and the loudness block show them" onChange={() => undefined} />
          <Checkbox testId="mixer-customize-spectrum" label="Spectrum" checked={false} disabled title="Strip spectrum overlays are not built yet (off by default to save CPU)" onChange={() => undefined} />
        </div>
      </section>
      <section className="mx-customize-card" aria-label="Meter type">
        {head('Meter type')}
        <div className="mx-console-row" role="group" aria-label="Meter type">
          {PANEL_METERS.map((id) => {
            const m = METER_MODES.find((x) => x.id === id)!
            return <Button key={id} data-testid={`mixer-customize-meter-${id}`} selected={meter.mode === id} title={`${m.title}. Display only, never the sound.`} onClick={() => setMeterBridge({ mode: id })}>{m.label}</Button>
          })}
        </div>
        <span className="small muted">VU, K-system, falls and holds: Tools › Meters</span>
      </section>
      <section className="mx-customize-card" aria-label="Console workspace">
        {head('Console workspace')}
        <div className="mx-console-row" role="group" aria-label="Console workspace">
          {CONSOLES.map((c) => (
            <Button key={c.id} data-testid={`mixer-customize-console-${c.id}`} selected={cons.id === c.id} title={`${c.title}. Layout only: no level or route changes.`} onClick={() => setMixerConsole(c.id)}>{c.label}</Button>
          ))}
          {LATER_CONSOLES.map((c) => (
            <Button key={c.label} data-testid="mixer-customize-console-later" disabled title={c.title}>{c.label}</Button>
          ))}
        </div>
        <span className="small muted">Switching never changes audio settings · saved layouts: Views ▾</span>
      </section>
      <section className="mx-customize-card" aria-label="Colours and density">
        {head('Colours & density')}
        <span className="small">Follows the app theme and UI scale</span>
      </section>
    </aside>
  )
}
