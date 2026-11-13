import { useEffect, useState } from 'react'
import { commandLabel, type MusicCommand } from '../../../../shared/music/model'
import type { AutomationCurve } from '../../../../shared/music/automation'
import { copyAutomationPoints, planAutomationPaste } from '../../../../shared/music/automationClipboard'
import { automationValueText, laneLine, planAutomationMove, pointSample, posAtSample, propLabel, valueToY, yToValue } from '../../../../shared/music/automationLane'
import type { TempoMap } from '../../../../shared/music/timebase'
import { getKeyClip, hasKeyClip, setKeyClip } from '../../store/keyframeEdits'
import { musicCommand } from '../../store/musicEdits'
import { musicPlayhead } from '../../store/musicTransport'
import { CurveLane, useCurveSelection, type CurveItem } from '../curve/CurveLane'
import { AUTOMATION_MODES } from '../../../../shared/music/automationModes'
import { AUTOMATION_MODE_HINT, AUTOMATION_MODE_LABEL } from '../../../../shared/music/automationControl'
import { setAutomationMode, useAutomationMode } from '../../store/automationControl'
import { Menu } from '../../ui'

/**
 * DAW-E7d: a strip's automation mode (off / read / touch / latch / write / trim). One shared state (store/automationControl.ts),
 * shown by the mixer strip and the arrangement track header with this same library menu button; Ctrl K "Automation mode" cycles it.
 */
export function AutomationModeButton({ target, name, testId }: { target: string; name: string; testId: string }): React.JSX.Element {
  const mode = useAutomationMode(target)
  return (
    <span className="auto-mode" data-testid={testId} data-mode={mode}>
      <Menu
        label={`Automation mode of ${name}: ${AUTOMATION_MODE_LABEL[mode]}`}
        title={`Automation: ${AUTOMATION_MODE_LABEL[mode]}. ${AUTOMATION_MODE_HINT[mode]}`}
        trigger={<span className="auto-mode-text">{AUTOMATION_MODE_LABEL[mode]}</span>}
        entries={AUTOMATION_MODES.map((m) => ({ id: m, label: AUTOMATION_MODE_LABEL[m], checked: m === mode, run: () => setAutomationMode(target, m) }))}
      />
    </span>
  )
}

/**
 * FIX-DAW-E7d-review: the "not played" note of an unapplied lane (plugin missing / slot gone), shown in the sticky lane
 * header so it is always in view; the full notice is the tooltip and the accessible name.
 */
export function AutomationLaneNotice({ notice }: { notice: string }): React.JSX.Element {
  return (
    <span className="arr-auto-notice" role="note" data-testid="arr-automation-notice" title={notice} aria-label={notice}>
      <span aria-hidden="true">⚠</span> Not played
    </span>
  )
}

/**
 * One automation lane of the Music Studio arrangement (SE-5 cp3): the curve polyline with the shared curve-lane behaviour on top
 * (diamonds, drag, box select, easing menu, Delete, copy/paste shared with the keyframe lane). Every edit is one music command,
 * so one undo step; the curve keeps its anchoring (musical ticks follow the tempo map, absolute samples do not).
 */
export function AutomationLane({ curve, trackName, sr, pps, width, height, tempo, onSeek, notice, color, stickyLeft = 0 }: { curve: AutomationCurve; trackName: string; sr: number; pps: number; width: number; height: number; tempo: TempoMap | null; onSeek: (sample: number) => void; notice?: string | null; /** Track colour for the lane line (FIX-DAW-E7d-review). */ color?: string; /** Width of the sticky track header: transient notes pin just right of it so they stay in view. */ stickyLeft?: number }): React.JSX.Element {
  const t = tempo ?? undefined
  const stripOff = useAutomationMode(curve.target) === 'off'
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    if (!note) return
    const id = setTimeout(() => setNote(null), 4000)
    return () => clearTimeout(id)
  }, [note])
  const ids = curve.points.map((p) => String(p.pos))
  const [sel, setSel] = useCurveSelection(curve.id, ids)
  const label = propLabel(curve.prop)
  const secOf = (pos: number): number => (pointSample(curve, pos, t) ?? 0) / sr
  const posOf = (items: CurveItem[]): number[] => items.map((i) => Number(i.id))

  const run = (cmds: MusicCommand[], label: string, coalesce?: string): string | null => {
    if (!cmds.length) return null
    const cmd: MusicCommand = cmds.length === 1 ? cmds[0] : { op: 'batch', label, commands: cmds }
    return musicCommand(cmd, coalesce ? { coalesce } : {})
  }

  const rows = [
    {
      key: curve.id,
      backdrop: (
        <svg className="arr-auto-svg" width={width} height={height} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }} aria-hidden="true">
          <polyline className="arr-auto-line" data-testid="arr-automation-line" points={laneLine(curve, sr, pps, width, height, t).map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')} />
        </svg>
      ),
      points: curve.points.map((p) => ({ id: String(p.pos), t: secOf(p.pos), v: p.v, e: p.e, rowLabel: `${trackName} ${label}`, y: valueToY(curve.prop, p.v, height), valueText: automationValueText(curve.prop, p.v) }))
    }
  ]

  const snap = (raw: number, moving: CurveItem[], snapPx: number): number => {
    const movingIds = new Set(moving.map((m) => m.id))
    const targets = [musicPlayhead() / sr, ...curve.points.filter((p) => !movingIds.has(String(p.pos))).map((p) => secOf(p.pos))]
    let best = raw
    let bestD = snapPx / pps
    for (const m of moving)
      for (const tt of targets) {
        const d = tt - (m.t + raw)
        if (Math.abs(d) < bestD) {
          bestD = Math.abs(d)
          best = raw + d
        }
      }
    return Math.max(...moving.map((m) => -m.t), best)
  }

  return (
    <div className="arr-auto-lane" style={{ position: 'relative', width, height, flex: 'none', ...(color ? { ['--auto-line' as string]: color } : {}) }} data-testid="arr-automation-curve" data-applied={notice ? 'false' : 'true'} data-strip-off={stripOff ? 'true' : undefined}>
      <CurveLane
        rows={rows}
        rowH={height}
        sel={sel}
        setSel={setSel}
        x={(tt) => tt * pps}
        pps={pps}
        snap={snap}
        onSeekPx={(px) => onSeek(Math.max(0, Math.round((px / pps) * sr)))}
        onSeekPoint={(tt) => onSeek(Math.max(0, Math.round(tt * sr)))}
        onMove={(items, delta) => {
          const cmds = planAutomationMove(curve, posOf(items), delta, sr, t)
          return run(cmds, cmds.length === 1 ? commandLabel(cmds[0]) : 'Move automation points')
        }}
        onDelete={(items) => run(posOf(items).map((pos) => ({ op: 'automationRemovePoint' as const, curveId: curve.id, pos })), 'Remove automation points')}
        onEasing={(items, e, coalesce) => run(posOf(items).map((pos) => ({ op: 'automationSetPoint' as const, curveId: curve.id, pos, e })), 'Change automation easing', coalesce)}
        onCopy={(items) => {
          const clip = copyAutomationPoints(curve, posOf(items), sr, t)
          if (!clip) return null
          setKeyClip(clip)
          return `Copied ${clip.keys.length} point${clip.keys.length === 1 ? '' : 's'}`
        }}
        onPaste={() => {
          const clip = getKeyClip()
          if (!clip) return 'Nothing copied yet.'
          const plan = planAutomationPaste(clip, curve, musicPlayhead(), sr, t)
          if (!plan.commands.length) return plan.skipped ? `None of the copied properties fits ${label.toLowerCase()} here.` : 'Nothing to paste.'
          const err = run(plan.commands, `Paste ${plan.commands.length} automation points`)
          return err ?? `Pasted ${plan.commands.length} point${plan.commands.length === 1 ? '' : 's'}${plan.skipped ? `, skipped ${plan.skipped}` : ''}`
        }}
        canPaste={hasKeyClip()}
        onAdd={(_rowKey, px, y) => {
          const pos = posAtSample(curve, (px / pps) * sr, t)
          if (pos === null) return 'Musical automation needs the tempo map.'
          return run([{ op: 'automationAddPoint', curveId: curve.id, pos, v: yToValue(curve.prop, y, height), e: { k: 'linear' } }], 'Add automation point')
        }}
        onNote={setNote}
        noun="point"
        ariaLabel={`${label} automation of ${trackName}. Double-click adds a point, Delete removes the selected points.`}
        coalesceKey={`autoease:${curve.id}`}
        keepInside
        style={{ left: 0, right: 'auto', width, background: 'transparent' }}
      />
      {/* The unapplied-lane notice lives in the sticky lane header (Arrangement); transient notes pin right of that header. */}
      {note && (
        <div className="arr-auto-notes">
          <span className="kf-note small" role="status" style={{ left: stickyLeft + 8 }}>
            {note}
          </span>
        </div>
      )}
    </div>
  )
}
