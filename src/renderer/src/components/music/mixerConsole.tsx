/**
 * MIX-v3-workspaces (Mixer V3.2 Top-30 items 9, 24, 25; boards MixerV3*.png): the CONSOLE switcher of the Mix page and the small
 * workspace panel under the strips. A workspace is view state only (per profile, localStorage): it picks which chrome the
 * console emphasises. Every button in a panel runs an existing registry command or an existing one-undo music command; nothing
 * here changes the project or the sound by itself. Unbuilt consoles (Production, Drum, Video Audio) and control surfaces are
 * disabled labels with a truthful tooltip.
 */
import { useEffect, useSyncExternalStore } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { mixSnapshotsUnreadable, recallSnapshotCommand } from '../../../../shared/music/mixerSnapshot'
import { Button, SegmentedControl } from '../../ui'
import { DetailsMenu } from '../../ui/DetailsMenu'
import { registerCommands, runCommand } from '../../store/commands'
import { musicCommand } from '../../store/musicEdits'
import { INSERT_NAMES } from './fx/insertEditorModel'
import { openStripSlots } from './InsertStrip'
import { mixerNavState, setChannelNavOpen } from './mixerNav'
import { snapshotPills } from './mixSnapshotPills'
import { LoudnessHistoryCard } from './mixerViews'
import { FullscreenMixerButton, useMixerFill } from './mixerStereoFocus'
import { ReferenceAbButton, ReferenceComparisonCard } from './mixerReference'
import {
  CONSOLES, LATER_CONSOLES, MORE_CONSOLES, PRIMARY_CONSOLES, consoleLayout, initialConsoleState, leaveFocus, liveBanks, navOnSwitch, parseConsole,
  pickConsole, vocalChannels, type ConsoleId, type ConsoleState,
} from './mixerConsoleModel'

const KEY = 'mm.mixerConsole'

let state: ConsoleState = (() => {
  try {
    return initialConsoleState(parseConsole(JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null')))
  } catch {
    return initialConsoleState('mixing')
  }
})()
/** The user's own channel-list choice from before Live / Vocal opened the list (memory only; restored when leaving them). */
let savedNav: boolean | null = null
const subs = new Set<() => void>()
function set(next: ConsoleState): void {
  if (next === state) return
  const from = state.id
  state = next
  if (next.id !== from) {
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(next.id))
    } catch {
      /* memory only */
    }
    // Live / Vocal open the channel list; leaving them restores the user's own choice. Other switches leave it alone.
    const nav = navOnSwitch(from, next.id, mixerNavState().open, savedNav)
    savedNav = nav.saved
    setChannelNavOpen(nav.open)
  }
  for (const l of subs) l()
}

/** Non-reactive read (command handlers, tests). */
export const mixerConsoleState = (): ConsoleState => state
export const useMixerConsole = (): ConsoleState => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => state)
export const setMixerConsole = (id: ConsoleId): void => set(pickConsole(state, id))
export const exitMixFocus = (): void => set(leaveFocus(state))

const COMMAND_OF: Record<ConsoleId, string> = {
  mixing: 'music.consoleMixing',
  recording: 'music.consoleRecording',
  mastering: 'music.consoleMastering',
  live: 'music.consoleLive',
  vocal: 'music.consoleVocal',
}

/** Registers the five held console commands (Ctrl K) and Esc for mix focus while the Mix page console is shown. */
export function useConsoleCommands(active: boolean): void {
  useEffect(() => {
    if (!active) return undefined
    const off = registerCommands(Object.fromEntries(CONSOLES.map((c) => [COMMAND_OF[c.id], { run: () => setMixerConsole(c.id) }])))
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || !state.focus) return
      // Esc inside a field or an open menu belongs to that control.
      const t = e.target as HTMLElement | null
      if (t && (t.closest('input, textarea, select, [contenteditable="true"], details[open], [role="dialog"]'))) return
      exitMixFocus()
    }
    window.addEventListener('keydown', onKey)
    return () => { off(); window.removeEventListener('keydown', onKey) }
  }, [active])
}

/** Header CONSOLE switcher (MixerV3.png): Mixing · Recording · Mastering · Live as a shared SegmentedControl; More ▾ (Vocal; later consoles as labels). */
export function ConsoleSwitcher(): React.JSX.Element {
  const st = useMixerConsole()
  const inMore = MORE_CONSOLES.includes(st.id)
  const primary = inMore ? null : st.id
  return (
    <span className="mx-console" role="group" aria-label="Console workspace" data-testid="mixer-console" data-console={st.id}>
      <SegmentedControl
        showLabel
        label="CONSOLE"
        className="mx-console-seg"
        value={primary}
        onChange={(id) => setMixerConsole(id)}
        items={PRIMARY_CONSOLES.map((id) => {
          const c = consoleLayout(id)
          return { id, label: c.label, title: `${c.title}. Layout only: no level or route changes.`, testId: `mixer-console-${id}` }
        })}
      />
      <DetailsMenu
        className="mx-menu mx-console-more"
        data-testid="mixer-console-more"
        summaryClassName={`btn mx-console-btn mx-more-sum${inMore ? ' is-selected' : ''}`}
        summary={inMore ? <>{consoleLayout(st.id).label} <span aria-hidden="true">▾</span></> : <>More <span aria-hidden="true">▾</span></>}
        summaryLabel="More console workspaces"
        summaryTitle="More console workspaces"
      >
        <div className="mx-tools" role="group" aria-label="More console workspaces">
          {MORE_CONSOLES.map((id) => {
            const c = consoleLayout(id)
            return (
              <Button key={id} data-testid={`mixer-console-${id}`} selected={st.id === id} title={`${c.title}. Layout only: no level or route changes.`} onClick={() => setMixerConsole(id)}>
                {c.label}
              </Button>
            )
          })}
          {LATER_CONSOLES.map((c) => (
            <Button key={c.label} data-testid="mixer-console-later" disabled title={c.title}>
              {c.label}
            </Button>
          ))}
        </div>
      </DetailsMenu>
    </span>
  )
}

/**
 * Mix focus banner (MixerV3-live.png): says what is hidden and how to leave, with "Fullscreen mixer" at the right end
 * (MIX-v3-stereo-focus). Fullscreen from Ctrl K outside Live shows the banner too, so it always has a visible way out.
 */
export function MixFocusBanner(): React.JSX.Element | null {
  const st = useMixerConsole()
  const fill = useMixerFill()
  if (!st.focus && !fill) return null
  const what = st.focus && fill ? 'Studio bars and Add row hidden' : fill ? 'Studio bars hidden' : 'Add row hidden'
  return (
    <div className="mx-focus-banner" role="status" data-testid="mixer-focus-banner" data-fill={fill ? 'on' : 'off'}>
      <span className="mx-focus-tag">{st.focus ? 'Mix focus' : 'Fullscreen'}</span>
      <span className="small">{what} · Esc exits · audio unchanged</span>
      {st.focus ? (
        <Button kind="ghost" data-testid="mixer-focus-exit" title={`Leave mix focus (Esc); you stay in ${consoleLayout(st.id).label}`} onClick={exitMixFocus}>
          Exit focus
        </Button>
      ) : null}
      <FullscreenMixerButton />
    </div>
  )
}

export interface ConsoleChannel { id: string; name: string; number: number; shown: boolean }

/**
 * Workspace panel under the strips. Mixing has none (the default console is unchanged). Each control reuses an existing command:
 * Recording = punch / record source / talkback / recorder tools; Mastering = master chain + mix/reference + mastering tools;
 * Live = scenes (saved mixes, one undo each) + banks of 8 + control surface (later); Vocal = lead/doubles jump + vocal chain.
 */
export function ConsolePanel(p: { section: MusicSection; channels: readonly ConsoleChannel[]; selected: ReadonlySet<string>; onJump: (id: string) => void; armed?: number }): React.JSX.Element | null {
  const st = useMixerConsole()
  const openTools = (): void => { window.dispatchEvent(new Event('mm-open-mixer-tools')) }
  if (st.id === 'mixing') return null
  const head = (title: string): React.JSX.Element => <h4 className="mx-console-head">{title}</h4>
  if (st.id === 'recording') {
    return (
      <section className="mx-console-panel" data-testid="mixer-console-panel" data-console="recording" aria-label="Recording console">
        {head('Recording console')}
        <div className="mx-console-row">
          <span className="mx-console-armed small" role="status" data-testid="mixer-rec-armed" title="Record-armed tracks in this recording session (arm with R on each strip)">Rec armed ×{p.armed ?? 0}</span>
          <Button data-testid="mixer-rec-punch" title="Turn punch recording on or off (needs punch-in and punch-out marks)" onClick={() => void runCommand('music.punchToggle')}>Punch</Button>
          <Button data-testid="mixer-rec-punch-in" title="Set the punch-in mark at the music playhead" onClick={() => void runCommand('music.punchIn')}>Punch in</Button>
          <Button data-testid="mixer-rec-punch-out" title="Set the punch-out mark at the music playhead" onClick={() => void runCommand('music.punchOut')}>Punch out</Button>
          <Button data-testid="mixer-rec-source" title="Choose what a recording strip records" onClick={() => void runCommand('music.recordSource')}>Record source…</Button>
          <Button data-testid="mixer-rec-tools" title="Recorder inputs, input monitoring and the metronome (Tools)" onClick={openTools}>Recorder &amp; inputs…</Button>
        </div>
        <div className="mx-console-row">
          <span className="small muted">Headphone mixes and talkback:</span>
          <Button data-testid="mixer-rec-talkback" title="Talk into the chosen cue mixes through the talkback mic (set it up under Tools › Monitoring)" onClick={() => void runCommand('music.talkback')}>Talkback</Button>
          <span className="small muted">Cue 1–4 are on the monitoring bar · arm tracks with R on each strip</span>
        </div>
      </section>
    )
  }
  if (st.id === 'mastering') {
    const chain = p.section.master.inserts ?? []
    return (
      <section className="mx-console-panel" data-testid="mixer-console-panel" data-console="mastering" aria-label="Mastering console">
        {head('Master chain')}
        <ol className="mx-console-chain" data-testid="mixer-master-chain">
          {chain.length === 0 ? (
            <li className="small muted" data-testid="mixer-master-chain-empty">
              No effects on the master yet. Use Effects on Master… to add inserts, or open Mastering tools.
            </li>
          ) : chain.map((x, i) => (
            <li key={x.id} className={x.bypass ? 'is-bypassed' : undefined}>{i + 1} · {INSERT_NAMES[x.type] ?? x.type}{x.bypass ? ' (bypassed)' : ''}</li>
          ))}
        </ol>
        <div className="mx-console-row">
          <Button data-testid="mixer-master-effects" title="Open the master's inserts" onClick={() => openStripSlots('@master')}>Effects on Master…</Button>
          {/* MIX-v3-ref-sidechain: honest A/B (reference playback is not built: disabled with the reason). */}
          <ReferenceAbButton />
          <Button data-testid="mixer-master-tools" title="Mastering, meters and loudness targets (Tools)" onClick={openTools}>Mastering tools…</Button>
        </div>
        {/* MIX-v3-meters-loudness: LOUDNESS HISTORY card (MixerV3-mastering.png), engine readings only. */}
        <LoudnessHistoryCard />
        {/* MIX-v3-ref-sidechain: REFERENCE COMPARISON card (MixerV3-mastering.png), Reference match measurements only. */}
        <ReferenceComparisonCard />
      </section>
    )
  }
  if (st.id === 'live') {
    const readOnly = mixSnapshotsUnreadable(p.section)
    const scenes = snapshotPills(p.section, 8)
    const banks = liveBanks(p.channels.filter((c) => c.shown))
    return (
      <section className="mx-console-panel" data-testid="mixer-console-panel" data-console="live" aria-label="Live performance console">
        {head('Live performance')}
        <div className="mx-console-row" role="group" aria-label="Scenes">
          {scenes.pills.map((x) => (
            <Button key={x.id} data-testid="mixer-live-scene" selected={x.current} disabled={readOnly} title={x.current ? `The mix matches "${x.name}"` : `Recall scene "${x.name}" (saved mix; Ctrl Z undoes it)`} onClick={() => {
              if (x.current) return
              const r = recallSnapshotCommand(p.section, x.id)
              if (r.ok) musicCommand(r.command)
            }}>
              Scene · {x.name}
            </Button>
          ))}
          {scenes.more > 0 ? <span className="small muted">+{scenes.more} in Snapshots</span> : null}
          <Button data-testid="mixer-live-add-scene" disabled={readOnly} title="Save the current mix as a scene (a named mix snapshot; one undo step)" onClick={() => void runCommand('music.mixSnapshotSave')}>+ Scene</Button>
        </div>
        <div className="mx-console-row" role="group" aria-label="Banks">
          {banks.map((b) => (
            <Button key={b.firstId} data-testid="mixer-live-bank" selected={b.ids.some((id) => p.selected.has(id))} title={`Jump to channels ${b.label}`} onClick={() => p.onJump(b.firstId)}>
              Bank {b.label}
            </Button>
          ))}
          <Button data-testid="mixer-live-surface" disabled title="Control surfaces (Mackie Control / OSC) are not built yet; when they come they stay off by default and LAN-only opt-in">
            Control surface
          </Button>
        </div>
      </section>
    )
  }
  // vocal
  const vocals = vocalChannels(p.channels)
  const target = [...p.selected].find((id) => p.channels.some((c) => c.id === id)) ?? vocals[0]?.id ?? null
  const targetName = p.channels.find((c) => c.id === target)?.name
  return (
    <section className="mx-console-panel" data-testid="mixer-console-panel" data-console="vocal" aria-label="Vocal console">
      {head('Vocal console')}
      <div className="mx-console-row" role="group" aria-label="Vocal channels">
        {vocals.length === 0 ? <span className="small muted">No vocal channels by name (Vox, Vocal, Lead vox, Double, Harmony…)</span> : vocals.map((c) => (
          <Button key={c.id} data-testid="mixer-vocal-channel" selected={p.selected.has(c.id)} title={`Jump to ${c.name}`} onClick={() => p.onJump(c.id)}>
            {c.number} · {c.name}
          </Button>
        ))}
      </div>
      <div className="mx-console-row">
        <Button data-testid="mixer-vocal-chain" disabled={!target} title={target ? `Open the inserts of ${targetName}; effect presets are in each effect's editor` : 'Pick a channel first'} onClick={() => { if (target) openStripSlots(target) }}>
          Vocal chain…
        </Button>
        <Button data-testid="mixer-vocal-preset" title="Save the effect you are editing as a preset in your profile" onClick={() => void runCommand('music.fxSavePreset')}>
          Save effect preset…
        </Button>
      </div>
    </section>
  )
}
