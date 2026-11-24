/**
 * MX-8 Snapshots menu of the mixer: mix A/B, A/B of the selected strip, named mix snapshots (save, recall, compare, update,
 * rename, remove) and profile mix templates. Every change to the project is one music command (one undo step) built by the
 * pure helpers in shared/music/mixerSnapshot*.ts; templates are kept by main (mixerSnapshotTemplateStore.ts).
 */
import { useEffect, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import {
  abActive, abToggleCommand, mixSnapshotsUnreadable, readMixSnapshots, recallSnapshotCommand, removeSnapshotCommand, renameSnapshotCommand,
  saveSnapshotCommand, skippedText, snapshotDiff, stripAbToggleCommand, updateSnapshotCommand, type MixChange, type StoreResult
} from '../../../../shared/music/mixerSnapshot'
import { applyTemplateCommand, captureTemplate } from '../../../../shared/music/mixerSnapshotTemplates'
import { deleteMixTemplate, saveMixTemplate, useMixTemplates } from '../../store/mixTemplates'
import { musicCommand } from '../../store/musicEdits'
import { getState } from '../../store/project'
import { Button, TextField } from '../../ui'
import { DetailsMenu } from '../../ui/DetailsMenu'
import { zoomOf } from '../../../../shared/popover'
import { registerCommands } from '../../store/commands'
import { nextPillId, pillTitle, snapshotPills } from './mixSnapshotPills'

const isProtected = (): boolean => getState().protection !== null

/** Runs a store result as one undo step; returns the message to show (refusal or skipped strips), or null. */
function runResult(r: StoreResult & { unmatched?: string[] }): string | null {
  if (!r.ok) return r.reason
  const refused = musicCommand(r.command)
  if (refused) return refused
  const notes: string[] = []
  if (r.skipped.length) notes.push(`Not changed: ${skippedText(r.skipped)}.`)
  if (r.unmatched?.length) notes.push(`No strip named ${r.unmatched.join(', ')} here.`)
  return notes.length ? notes.join(' ') : null
}

function DiffTable(p: { rows: MixChange[] }): React.JSX.Element {
  if (p.rows.length === 0) return <p className="small muted" data-testid="mixsnap-diff-none">Same as the current mix.</p>
  return (
    <table className="mixsnap-diff small" data-testid="mixsnap-diff">
      <thead><tr><th scope="col">Strip</th><th scope="col">Setting</th><th scope="col">Now</th><th scope="col">Snapshot</th></tr></thead>
      <tbody>{p.rows.map((c, i) => <tr key={i}><td>{c.name}</td><td>{c.field}</td><td>{c.from}</td><td>{c.to}</td></tr>)}</tbody>
    </table>
  )
}

/**
 * The open panel is portaled to the end of the page, so Tab from the opener would skip it: when the panel mounts open while
 * its opener has focus (Enter / Space / click on "Snapshots"), focus moves to the panel's first control once the panel is
 * visible (DetailsMenu reveals it after placing it). Esc returns focus to the opener (DetailsMenu).
 */
function focusInto(el: HTMLDivElement | null): void {
  const panel = el?.closest<HTMLElement>('.mm-details-menu-panel')
  if (!el || !panel || !document.activeElement?.closest('[data-testid="mixer-snapshots"] > summary')) return
  let frames = 0
  const step = (): void => {
    if (!el.isConnected || frames++ > 20) return
    if (getComputedStyle(panel).visibility !== 'visible') { requestAnimationFrame(step); return }
    el.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled])')?.focus()
  }
  requestAnimationFrame(step)
}

/** Smallest scroll room worth opening below; under it the panel opens above when there is more room there. */
const MIN_ROOM = 160
/** Gap kept between the panel and the status strip / studio bar (CSS px). */
const GAP = 4

/**
 * DetailsMenu keeps the panel inside the window, but the window also holds the menu row, top bar and status strip. Before
 * DetailsMenu measures the panel (child refs run before its layout effect, and this resize listener is added first), the
 * scroll area gets the room between the opener and the status strip, or between the studio bar and the opener when below
 * is too small, capped at 70vh. Below, the panel drops to the mixer header's bottom edge (the opener sits a few px above it).
 */
function fitRoom(el: HTMLDivElement): () => void {
  const panel = el.closest<HTMLElement>('.mm-details-menu-panel')
  if (!panel) return () => {}
  const fit = (): void => {
    const opener = document.querySelector('[data-testid="mixer-snapshots"] > summary')
    if (!opener) return
    const z = zoomOf(document.documentElement.style.zoom)
    const a = opener.getBoundingClientRect()
    const vh = document.documentElement.clientHeight || window.innerHeight
    const strip = document.querySelector('[data-status-strip]')?.getBoundingClientRect()
    const bar = document.querySelector('[data-testid="studio-bar"]')?.getBoundingClientRect()
    const header = opener.closest('.mx-view')?.getBoundingClientRect()
    const drop = header ? Math.max(0, header.bottom - a.bottom) : 0
    const floor = strip && strip.height > 0 ? Math.min(strip.top, vh) : vh - 8 * z
    const ceil = bar && bar.height > 0 ? bar.bottom : 8 * z
    const below = floor - a.bottom - drop - GAP * z
    const above = a.top - ceil - GAP * z
    const useBelow = below >= MIN_ROOM * z || below >= above
    panel.style.marginTop = useBelow ? `${drop / z}px` : '0px'
    el.style.maxHeight = `${Math.max(0, Math.min(useBelow ? below : above, vh * 0.7)) / z}px`
  }
  fit()
  window.addEventListener('resize', fit)
  return () => window.removeEventListener('resize', fit)
}

/** Ref of the panel's scroll area: fit the room, then move focus in (stable identity so it runs once per mount). */
function panelRef(el: HTMLDivElement | null): (() => void) | undefined {
  if (!el) return undefined
  const stop = fitRoom(el)
  focusInto(el)
  return stop
}

/**
 * Snapshot A/B for one strip in its ⋯ menu: same `stripAbToggleCommand` as the Snapshots panel row.
 * Optional polish entry so A/B is reachable without opening Snapshots.
 */
export function StripSnapshotAb(p: { section: MusicSection; trackId: string; trackName: string; locked?: boolean }): React.JSX.Element {
  const readOnly = mixSnapshotsUnreadable(p.section)
  const side = abActive(p.section, p.trackId)
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <div className="mixsnap-row mx-strip-snap-ab" role="group" aria-label={`Snapshot A/B of ${p.trackName}`} data-testid="mixer-strip-snapshot-ab">
      <span className="small">Snapshot A/B</span>
      {(['a', 'b'] as const).map((x) => (
        <Button
          key={x}
          data-testid={`mixer-strip-snapshot-ab-${x}`}
          selected={side === x}
          disabled={readOnly || p.locked === true}
          title={p.locked ? `${p.trackName} is locked` : `A/B of ${p.trackName} only: fader, pan, switches, output, sends and inserts`}
          onClick={() => { if (side !== x) setMsg(runResult(stripAbToggleCommand(p.section, p.trackId))) }}
        >
          {x.toUpperCase()}
        </Button>
      ))}
      {msg ? <span className="small" role="status" data-testid="mixer-strip-snapshot-ab-msg">{msg}</span> : null}
    </div>
  )
}

/** Saves the current mix as "Mix N" (one undo step); returns the message to show. */
function quickSave(s: MusicSection): string {
  const name = `Mix ${readMixSnapshots(s).list.length + 1}`
  return runResult(saveSnapshotCommand(s, `ms-${crypto.randomUUID().slice(0, 12)}`, name, new Date().toISOString())) ?? `Saved mix "${name}".`
}

/**
 * MIX-v3-snapshots (MixerV3.png header "Verse A / Chorus B"): named mix snapshot pills on the Mix page header. Click recalls
 * (one undo step, same `recallSnapshotCommand` as the Snapshots menu); the pill of the snapshot the mix matches is selected.
 * Save / Compare / Update / Rename / Remove stay in the Snapshots menu. Registers two held commands while shown (no shortcut).
 */
export function SnapshotPills(p: { section: MusicSection }): React.JSX.Element | null {
  const s = p.section
  const [msg, setMsg] = useState<string | null>(null)
  const latest = useRef(s)
  latest.current = s
  const readOnly = mixSnapshotsUnreadable(s)
  const model = snapshotPills(s)
  useEffect(() => registerCommands({
    'music.mixSnapshotSave': { run: () => setMsg(quickSave(latest.current)) },
    'music.mixSnapshotNext': { run: () => {
      const id = nextPillId(snapshotPills(latest.current).pills)
      setMsg(id ? runResult(recallSnapshotCommand(latest.current, id)) : 'No saved mixes yet. Save one first.')
    } }
  }), [])
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 6000)
    return () => clearTimeout(t)
  }, [msg])
  if (model.pills.length === 0 && !msg) return null
  return (
    <span className="mx-snap-pills" role="group" aria-label="Saved mixes" data-testid="mixer-snap-pills" data-current={model.currentName ?? ''}>
      {model.pills.map((x) => (
        <Button
          key={x.id}
          className="mx-snap-pill"
          data-testid="mixer-snap-pill"
          data-current={x.current}
          selected={x.current}
          disabled={readOnly}
          title={pillTitle(x, readOnly)}
          onClick={() => { if (!x.current) setMsg(runResult(recallSnapshotCommand(s, x.id))) }}
        >
          {x.name}
        </Button>
      ))}
      {model.more > 0 ? <span className="small muted" data-testid="mixer-snap-more" title="More saved mixes are in Snapshots">+{model.more}</span> : null}
      {msg ? <span className="small" role="status" data-testid="mixer-snap-msg">{msg}</span> : null}
    </span>
  )
}

export function SnapshotMenu(p: { section: MusicSection; selected: ReadonlySet<string> }): React.JSX.Element {
  const s = p.section
  const [msg, setMsg] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [compare, setCompare] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
  const [replaceAsk, setReplaceAsk] = useState(false)
  const tpl = useMixTemplates()
  const store = readMixSnapshots(s)
  const readOnly = mixSnapshotsUnreadable(s)
  const strip = p.selected.size === 1 ? s.tracks.find((t) => p.selected.has(t.id) && t.type !== 'folder') : undefined
  const side = abActive(s)
  const stripSide = strip ? abActive(s, strip.id) : 'a'
  const nextName = name.trim() || `Mix ${store.list.length + 1}`
  const prot = isProtected()
  useEffect(() => { if (compare && !store.list.some((x) => x.id === compare)) setCompare(null) }, [compare, store.list])

  const saveTemplate = async (overwrite: boolean): Promise<void> => {
    const t = captureTemplate(s, `mt-${crypto.randomUUID()}`, nextName, new Date().toISOString(), prot)
    const r = await saveMixTemplate(t, overwrite, prot)
    setReplaceAsk(r?.exists === true && !overwrite)
    setMsg(r ? r.reason : `Saved template "${t.name}".`)
    tpl.reload()
  }
  const removeTemplate = async (id: string): Promise<void> => {
    setMsg(await deleteMixTemplate(id))
    tpl.reload()
  }

  return (
    <DetailsMenu className="mx-menu mixsnap-menu" data-testid="mixer-snapshots" summaryClassName="ui-btn ui-btn-secondary mixsnap-sum mx-more-sum" summary={<>Snapshots <span aria-hidden="true">▾</span></>} summaryLabel="Mix snapshots" summaryTitle="Mix A/B, saved mixes and mix templates" onClose={() => { setMsg(null); setRenaming(null); setReplaceAsk(false) }}>
      <div className="mixsnap" ref={panelRef} onFocus={tpl.reload} onMouseEnter={tpl.reload}>
        <div className="mixsnap-row" role="group" aria-label="Mix A/B">
          <span className="ui-label">Mix</span>
          {(['a', 'b'] as const).map((x) => (
            <Button key={x} data-testid={`mixsnap-ab-${x}`} selected={side === x} disabled={readOnly} title={side === x ? `Mix ${x.toUpperCase()} is playing` : `Keep this mix as ${side.toUpperCase()} and switch to mix ${x.toUpperCase()}`} onClick={() => { if (side !== x) setMsg(runResult(abToggleCommand(s))) }}>
              {x.toUpperCase()}
            </Button>
          ))}
        </div>
        {strip ? (
          <div className="mixsnap-row" role="group" aria-label={`${strip.name} A/B`}>
            <span className="ui-label">{strip.name}</span>
            {(['a', 'b'] as const).map((x) => (
              <Button key={x} data-testid={`mixsnap-strip-ab-${x}`} selected={stripSide === x} disabled={readOnly || strip.locked === true} title={strip.locked ? `${strip.name} is locked` : `A/B of ${strip.name} only: fader, pan, switches, output, sends and inserts`} onClick={() => { if (stripSide !== x) setMsg(runResult(stripAbToggleCommand(s, strip.id))) }}>
                {x.toUpperCase()}
              </Button>
            ))}
          </div>
        ) : null}
        <div className="mixsnap-row">
          <TextField label="Name" value={name} placeholder={nextName} maxLength={64} data-testid="mixsnap-name" onChange={setName} />
          <Button data-testid="mixsnap-save" disabled={readOnly} title="Save the current mix in this project" onClick={() => { const m = runResult(saveSnapshotCommand(s, `ms-${crypto.randomUUID().slice(0, 12)}`, nextName, new Date().toISOString())); setMsg(m); if (!m) setName('') }}>Save mix</Button>
          <Button data-testid="mixsnap-save-template" disabled={tpl.state === 'locked'} title={prot ? 'Keep this mix in your profile to use in other protected projects' : 'Keep this mix in your profile to use in other projects'} onClick={() => void saveTemplate(false)}>Save as template</Button>
          {replaceAsk ? <Button data-testid="mixsnap-replace-template" onClick={() => void saveTemplate(true)}>Replace template</Button> : null}
        </div>
        {readOnly ? <p className="small muted" role="note">These snapshots were made with another version. They are kept unchanged.</p> : null}
        <ul className="mixsnap-list" aria-label="Saved mixes" data-testid="mixsnap-list">
          {store.list.length === 0 ? <li className="small muted">No saved mixes yet.</li> : null}
          {store.list.map((x) => (
            <li key={x.id} data-testid="mixsnap-item">
              {renaming?.id === x.id ? (
                <span className="mixsnap-row">
                  <TextField label="New name" value={renaming.name} maxLength={64} data-testid="mixsnap-rename-field" onChange={(v) => setRenaming({ id: x.id, name: v })} />
                  <Button data-testid="mixsnap-rename-ok" onClick={() => { const m = runResult(renameSnapshotCommand(s, x.id, renaming.name)); setMsg(m); if (!m) setRenaming(null) }}>Rename</Button>
                  <Button onClick={() => setRenaming(null)}>Cancel</Button>
                </span>
              ) : (
                <span className="mixsnap-row">
                  <span className="mixsnap-name">{x.name}</span>
                  <Button data-testid="mixsnap-recall" disabled={readOnly} title="Bring the mix back to this snapshot (Ctrl Z undoes it)" onClick={() => setMsg(runResult(recallSnapshotCommand(s, x.id)))}>Recall</Button>
                  <Button data-testid="mixsnap-compare" selected={compare === x.id} title="List what recalling this snapshot would change" onClick={() => setCompare(compare === x.id ? null : x.id)}>Compare</Button>
                  <Button data-testid="mixsnap-update" disabled={readOnly} title="Replace this snapshot with the current mix" onClick={() => setMsg(runResult(updateSnapshotCommand(s, x.id, new Date().toISOString())))}>Update</Button>
                  <Button data-testid="mixsnap-rename" disabled={readOnly} onClick={() => setRenaming({ id: x.id, name: x.name })}>Rename</Button>
                  <Button data-testid="mixsnap-remove" disabled={readOnly} onClick={() => setMsg(runResult(removeSnapshotCommand(s, x.id)))}>Remove</Button>
                </span>
              )}
              {compare === x.id ? <DiffTable rows={snapshotDiff(s, x.id) ?? []} /> : null}
            </li>
          ))}
        </ul>
        <h4 className="small">Templates</h4>
        {tpl.state === 'locked' ? <p className="small muted" role="note">Unlock Montage Mirage to use your mix templates.</p> : null}
        {tpl.state === 'damaged' ? <p className="small muted" role="note">The template file could not be read. It is kept unchanged.</p> : null}
        <ul className="mixsnap-list" aria-label="Mix templates" data-testid="mixsnap-templates">
          {tpl.templates.length === 0 && tpl.state !== 'locked' ? <li className="small muted">No mix templates yet.</li> : null}
          {tpl.templates.map((t) => (
            <li key={t.id} data-testid="mixsnap-template">
              <span className="mixsnap-row">
                <span className="mixsnap-name">{t.name}{t.protected ? <span className="small muted"> · protected</span> : null}</span>
                <Button data-testid="mixsnap-template-apply" disabled={t.protected && !prot} title={t.protected && !prot ? 'This template comes from a protected project: use it in a protected project' : 'Apply this mix to strips with the same names (Ctrl Z undoes it)'} onClick={() => setMsg(runResult(applyTemplateCommand(s, t, prot)))}>Apply</Button>
                <Button data-testid="mixsnap-template-remove" onClick={() => void removeTemplate(t.id)}>Remove</Button>
              </span>
            </li>
          ))}
        </ul>
        {msg ? <p className="small" role="status" data-testid="mixsnap-msg">{msg}</p> : null}
      </div>
    </DetailsMenu>
  )
}
