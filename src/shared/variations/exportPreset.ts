/**
 * Variation-specific export (VAR-export-recipes): which export goal a variation uses, the per-variation
 * job plan for "Export all", and the output geometry used to prove preview/export parity.
 * Pure: no Electron, fs, clock or random. The goal list is passed in (`goalIds`); there is no second preset system.
 */
import type { Project } from '../types'
import { stableStringify } from '../conflicts/model'
import type { VariationOverlay } from './model'
import { resolveVariation, type ResolveOptions } from './resolve'

/** Shown when a variation's export preset is gone: the export uses the master's settings instead (never silent). */
export const PRESET_FALLBACK_NOTICE = (variation: string, ref: string): string =>
  `Export preset "${ref}" for "${variation}" no longer exists, so the master's export settings are used.`

export interface PresetStatus {
  /** Goal id to apply on top of the master's settings, or null = the master's settings. */
  goal: string | null
  /** Visible notice when a stored reference was missing. */
  notice?: string
}

export function presetFor(overlay: VariationOverlay, goalIds: readonly string[]): PresetStatus {
  const ref = overlay.exportRef
  if (!ref) return { goal: null }
  return goalIds.includes(ref) ? { goal: ref } : { goal: null, notice: PRESET_FALLBACK_NOTICE(overlay.name, ref) }
}

const BAD_NAME = /[<>:"/\\|?*\u0000-\u001f]/g

/** File name stem `<base> - <variation>`: variation name always included, Windows-safe, no extension. */
export function variationFileStem(base: string, variationName: string): string {
  const clean = (s: string): string => s.replace(BAD_NAME, '').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '')
  const b = clean(base) || 'Montage'
  const v = clean(variationName) || 'Variation'
  return `${b} - ${v}`.slice(0, 120)
}

/** What the preview and the export agree on for one variation: frame, duration, and per-clip crop/focus. */
export interface VariationGeometry {
  frame: { w: number; h: number }
  duration: number
  clips: { id: string; crop: unknown; aspectFocus: unknown; duration: number }[]
}

const parseRes = (r: string): { w: number; h: number } => {
  const m = /^(\d+)\s*[x×]\s*(\d+)$/.exec(r)
  return m ? { w: +m[1], h: +m[2] } : { w: 1920, h: 1080 }
}

/** Geometry of an effective (resolved) project. The target canvas, when set, is the frame; else the master's. */
export function geometryOf(project: Project, canvas?: { w: number; h: number }): VariationGeometry {
  const frame = canvas ?? parseRes(String((project.render as { resolution?: string }).resolution ?? ''))
  const clips = project.arrangement.scenes.flatMap((s) => s.panels.flatMap((p) => p.clips.map((c) => ({ id: c.id, crop: c.crop ?? null, aspectFocus: c.aspectFocus ?? null, duration: c.duration }))))
  return { frame, duration: project.arrangement.duration, clips }
}

export interface VariationJobPlan {
  variationId: string
  name: string
  /** `<base> - <variation>`; the caller passes it as `ExportRequest.name` with collision `number`. */
  fileStem: string
  goal: string | null
  notice?: string
  /** Pinned effective project (byte-identical JSON for identical input). */
  pinned: string
  geometry: VariationGeometry
}

export type BatchPlan = { ok: true; jobs: VariationJobPlan[]; notices: string[] } | { ok: false; error: string }

export interface BatchOptions extends ResolveOptions {
  /** Export goal ids that exist (see `exportGoals`). */
  goalIds: readonly string[]
  /** Base output name (the project's export name). */
  base: string
}

/**
 * One job plan per selected variation (selection order, unknown ids refused). A missing export preset falls back
 * to the master with a notice; a missing audio mix still fails the whole batch closed (nothing is enqueued).
 */
export function planVariationBatch(master: Project, overlays: readonly VariationOverlay[], selected: readonly string[], opts: BatchOptions): BatchPlan {
  if (!selected.length) return { ok: false, error: 'Choose at least one variation to export.' }
  const jobs: VariationJobPlan[] = []
  const notices: string[] = []
  const seen = new Set<string>()
  for (const id of selected) {
    if (seen.has(id)) continue
    seen.add(id)
    const o = overlays.find((x) => x.id === id)
    if (!o) return { ok: false, error: `Variation "${id}" does not exist.` }
    const status = presetFor(o, opts.goalIds)
    // The resolver fails closed on a missing ref; the fallback is decided here, before it, and shown.
    const { exportRef: _r, ...withoutRef } = o
    void _r
    const r = resolveVariation(master, status.notice ? (withoutRef as VariationOverlay) : o, { mixIds: opts.mixIds, exportIds: opts.goalIds })
    if (!r.ok) return { ok: false, error: `${o.name}: ${r.error}` }
    if (status.notice) notices.push(status.notice)
    jobs.push({
      variationId: o.id,
      name: o.name,
      fileStem: variationFileStem(opts.base, o.name),
      goal: status.goal,
      ...(status.notice ? { notice: status.notice } : {}),
      pinned: stableStringify(r.project),
      geometry: geometryOf(r.project, r.canvas)
    })
  }
  // Two variations with the same name still get different files: numbering is the existing `collision: 'number'`.
  return { ok: true, jobs, notices }
}
