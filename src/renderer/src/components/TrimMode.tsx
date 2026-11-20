import { useEffect, useRef } from 'react'
import { commandById } from '../../../shared/commands'
import { locate, parseRef } from '../../../shared/montage/edit'
import type { ClipInstance } from '../../../shared/montage/model'
import type { MediaItem, Project } from '../../../shared/types'
import { registerCommands } from '../store/commands'
import { scopeRefs } from '../store/clipEdits'
import { clearJL, toggleJL } from '../store/jlCuts'
import { pushToastNotification } from '../store/notifications'
import { t } from '../store/i18n'
import { useSelection } from '../store/selection'
import {
  cancelTrim,
  deltaLabel,
  dynamicTrim,
  editPointOf,
  endGesture,
  enterTrimMode,
  exitTrimMode,
  getTrimState,
  setTrimTool,
  stopDynamic,
  toggleTrimSide,
  trimKeyStep,
  trimToolLabel,
  useTrimState,
  type TrimTool
} from '../store/trimMode'
import { mediaUrl } from '../util'
import { Button } from '../ui'
import './trimMode.css'

const TOOLS: { tool: TrimTool; id: string; command: string }[] = [
  { tool: 'ripple', id: 'trim-tool-ripple', command: 'trimMode.ripple' },
  { tool: 'roll', id: 'trim-tool-roll', command: 'trimMode.roll' },
  { tool: 'slip', id: 'trim-tool-slip', command: 'trimMode.slip' },
  { tool: 'slide', id: 'trim-tool-slide', command: 'trimMode.slide' }
]

const typing = (el: EventTarget | null): boolean => {
  const e = el as HTMLElement | null
  return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable)
}

/**
 * Keys and commands of trim mode. Mounted once by the preview. Shift+T works any time a clip is selected; the other keys
 * (`,` `.` `K` `L` ...) are taken ONLY while trim mode is on, in the capture phase, so the frame-step, insert/overwrite and
 * keyframe handlers stay untouched outside it.
 */
export function useTrimModeKeys(): void {
  useEffect(() => {
    const toggle = (): void => {
      if (getTrimState().on) exitTrimMode()
      else enterTrimMode()
    }
    const tool = (t: TrimTool) => (): void => {
      if (!getTrimState().on && enterTrimMode(t)) return
      setTrimTool(t)
    }
    const say = (msg: string | null): void => void (msg && pushToastNotification(msg))
    const off = registerCommands({
      'jl.toggleJ': { run: () => say(toggleJL('in')) },
      'jl.toggleL': { run: () => say(toggleJL('out')) },
      'jl.clear': { run: () => say(clearJL(scopeRefs('selected'))) },
      'trimMode.toggle': { run: toggle },
      'trimMode.ripple': { run: tool('ripple') },
      'trimMode.roll': { run: tool('roll') },
      'trimMode.slip': { run: tool('slip') },
      'trimMode.slide': { run: tool('slide') },
      'trimMode.side': { run: () => void (getTrimState().on && toggleTrimSide()) },
      'trimMode.stepBack': { run: () => void (getTrimState().on && trimKeyStep(-1)) },
      'trimMode.stepForward': { run: () => void (getTrimState().on && trimKeyStep(1)) },
      'trimMode.stepBackTen': { run: () => void (getTrimState().on && trimKeyStep(-10)) },
      'trimMode.stepForwardTen': { run: () => void (getTrimState().on && trimKeyStep(10)) },
      'trimMode.runBack': { run: () => dynamicTrim(-1) },
      'trimMode.runStop': { run: () => stopDynamic() },
      'trimMode.runForward': { run: () => dynamicTrim(1) }
    })
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat || typing(ev.target)) return
      const on = getTrimState().on
      const k = ev.key.toLowerCase()
      let done = true
      if (ev.shiftKey && (k === 'j' || k === 'l') && ev.code !== 'Comma' && ev.code !== 'Period') {
        // J/L cut (CE-jl-cuts): Shift+J / Shift+L on the selected clip, in or out of trim mode (plain J/L stay dynamic trim).
        if (!scopeRefs('selected').length) return
        say(toggleJL(k === 'j' ? 'in' : 'out'))
        ev.preventDefault()
        ev.stopImmediatePropagation()
        return
      }
      if (!on) {
        if (k === 't' && ev.shiftKey) toggle()
        else done = false
      } else if (k === 'escape') cancelTrim()
      else if (k === 't' && ev.shiftKey) exitTrimMode()
      else if (ev.code === 'Comma') trimKeyStep(ev.shiftKey ? -10 : -1)
      else if (ev.code === 'Period') trimKeyStep(ev.shiftKey ? 10 : 1)
      else if (ev.shiftKey) done = false
      else if (k === 'b') setTrimTool('ripple')
      else if (k === 'n') setTrimTool('roll')
      else if (k === 'y') setTrimTool('slip')
      else if (k === 'u') setTrimTool('slide')
      else if (k === 'j') dynamicTrim(-1)
      else if (k === 'l') dynamicTrim(1)
      else if (k === 'k') stopDynamic()
      else if (k === 'tab' && getTrimState().tool === 'ripple') toggleTrimSide()
      else done = false
      if (done) {
        ev.preventDefault()
        ev.stopImmediatePropagation()
      }
    }
    // Releasing nothing: a dynamic run ends on K, Esc or leaving the mode. Losing the window also commits it.
    const onBlur = (): void => endGesture()
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('blur', onBlur)
    return () => {
      off()
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('blur', onBlur)
      exitTrimMode()
    }
  }, [])
}

/** The seconds into the source shown by the first / last frame of a clip. */
export function clipFrameSource(c: ClipInstance, fps: number, which: 'first' | 'last'): number {
  const first = c.in ?? 0
  if (which === 'first') return first
  const speed = c.speed || 1
  return Math.max(first, first + Math.max(0, c.duration - 1 / fps) * speed)
}

function Frame({ label, clip, item, which, fps }: { label: string; clip: ClipInstance | null; item: MediaItem | undefined; which: 'first' | 'last'; fps: number }): React.JSX.Element {
  const v = useRef<HTMLVideoElement>(null)
  const t = clip ? clipFrameSource(clip, fps, which) : 0
  useEffect(() => {
    const el = v.current
    if (el && Number.isFinite(t)) el.currentTime = t
  }, [t, item?.path])
  return (
    <figure className="trim-frame" data-testid={`trim-frame-${which === 'last' ? 'out' : 'in'}`}>
      <div className="trim-frame-picture">
        {clip && item && item.kind === 'video' ? (
          <video ref={v} src={mediaUrl(item.path)} muted preload="auto" draggable={false} onLoadedMetadata={(e) => (e.currentTarget.currentTime = t)} />
        ) : clip && item && item.kind === 'image' ? (
          <img src={mediaUrl(item.path)} alt="" draggable={false} />
        ) : (
          <span className="muted small">{clip ? 'No picture here' : 'No clip after this edit'}</span>
        )}
      </div>
      <figcaption>
        <span>{label}</span>
        <span className="trim-frame-time">{clip ? `${t.toFixed(2)} s` : '–'}</span>
      </figcaption>
    </figure>
  )
}

/** Two-up view of the edit point: the last frame of the outgoing clip next to the first frame of the incoming one. */
export function TrimMonitor({ project }: { project: Project }): React.JSX.Element | null {
  const trim = useTrimState()
  const sel = useSelection()
  if (!trim.on) return null
  const first = [...sel.keys][0]
  const ep = editPointOf(project.arrangement, first ? parseRef(first) : null)
  const fps = project.render.fps
  const outAt = ep ? locate(project.arrangement, ep.out) : null
  const inAt = ep?.in ? locate(project.arrangement, ep.in) : null
  const media = (id: string | null | undefined): MediaItem | undefined => project.media.find((m) => m.id === id)
  const shortcutOf = (id: string): string | undefined => commandById(id)?.shortcut
  const applied = trim.shown
  return (
    <div className="trim-monitor" data-testid="trim-monitor" role="group" aria-label={t('ce.trim.label')}>
      <div className="trim-head">
        <span className="trim-title">{t('ce.trim.title', { tool: trimToolLabel(trim.tool) })}{trim.tool === 'ripple' ? t(trim.side === 'out' ? 'ce.trim.edgeOutgoing' : 'ce.trim.edgeIncoming') : ''}</span>
        <Button kind="ghost" className="small" aria-label={t('ce.trim.leave')} title={t('ce.trim.leaveTip', { shortcut: String(shortcutOf('trimMode.toggle')) })} onClick={exitTrimMode}>
          ✕
        </Button>
      </div>
      <div className="trim-up">
        <Frame label={t('ce.trim.outgoing')} clip={outAt?.clip ?? null} item={media(outAt?.clip.sourceId)} which="last" fps={fps} />
        <Frame label={t('ce.trim.incoming')} clip={inAt?.clip ?? null} item={media(inAt?.clip.sourceId)} which="first" fps={fps} />
      </div>
      <div className="trim-bar">
        <div className="trim-tools" role="toolbar" aria-label={t('ce.trim.toolsLabel')}>
          {TOOLS.map((t) => (
            <Button
              key={t.tool}
              kind="ghost"
              className="small"
              data-testid={t.id}
              aria-pressed={trim.tool === t.tool}
              title={`${trimToolLabel(t.tool)} (${shortcutOf(t.command)})`}
              onClick={() => setTrimTool(t.tool)}
            >
              {trimToolLabel(t.tool).replace(' trim', '')} <kbd>{shortcutOf(t.command)}</kbd>
            </Button>
          ))}
        </div>
        <span className="trim-delta" data-testid="trim-delta" role="status" aria-live="polite" aria-label={`Applied ${deltaLabel(applied, fps)}`}>
          {deltaLabel(applied, fps)}
        </span>
        <span className="trim-run" data-testid="trim-run">
          {trim.dir === 0 ? t('ce.trim.stopped') :`${trim.dir < 0 ? 'J' : 'L'} ${trim.rate}×`}
        </span>
      </div>
      {trim.note && (
        <div className="trim-note muted small" role="status">
          {trim.note}
        </div>
      )}
    </div>
  )
}
