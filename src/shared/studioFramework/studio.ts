/**
 * Studio framework: studio descriptors, studio bar slots, panels and transport (ADR-001 §3, G1 D1(b)).
 * Types only, except the panel field checks used by the live panel registry (`shared/panelRegistry.ts`). Studio descriptors
 * and bar slots get their first runtime use in the B2 vertical slice (Music Video); until then nothing registers them.
 */
import type { LayoutTemplateId, RegionId } from './layout'
import type { Registration, ValidationError } from './registration'
import type { MediaKind } from './media'
import type { TimeUnit } from './time'

/**
 * The studio bar. The page pill (left) and the AI button are framework-owned and never declared by a studio (owner rules:
 * ONE page selector, always left; AI button where available).
 */
export interface StudioBarSlots {
  identity: 'project-name' | 'none'
  centre: { kind: 'pages'; pages: readonly { id: string; label: string; command: string }[] } | { kind: 'transport' } | { kind: 'none' }
  status: readonly ('estimate' | 'jobs')[]
  /** Command ids, primary first (e.g. 'export.open'). */
  actions: readonly string[]
  /** Which items go to "More" first as the width shrinks (headerLayout). */
  hideOrder: readonly string[]
}

export interface StudioDescriptor extends Registration {
  /** MODE_LABEL today. */
  label: string
  /** Design token names, never raw colours. */
  accent: { from: string; to: string }
  layoutTemplate: LayoutTemplateId
  bar: StudioBarSlots
  /** Which clock drives the transport (transportAuthority.ts). */
  transport: 'preview' | 'audio' | 'linked'
  /** What can be imported or dropped in this studio. */
  accepts: readonly MediaKind[]
  /** Command ids of the empty-state actions (workspaceMode.ts ADD_ACTIONS today). */
  emptyActions: readonly string[]
}

/** One dockable panel (makes `shared/panelRegistry.ts` live, G1 D3(a)). */
export interface PanelRegistration extends Registration {
  title: string
  /** Default region. */
  region: RegionId
  minSize: { width: number; height: number }
  /** Sections that can be popped out on their own. */
  sections: readonly string[]
  /** 'view-ready': a window of its own can show the panel (replaces the separate VIEW_READY list). */
  popOut: 'view-ready' | 'docked-only'
}

/** Panel-specific checks on top of the envelope. */
export function validatePanel(p: PanelRegistration): ValidationError[] {
  const out: ValidationError[] = []
  const bad = (field: string, problem: string): void => {
    out.push({ id: p.id, field, problem })
  }
  if (typeof p.title !== 'string' || !p.title.trim()) bad('title', 'must not be empty')
  if (typeof p.region !== 'string' || !p.region) bad('region', 'must not be empty')
  if (!(p.minSize?.width > 0) || !(p.minSize?.height > 0)) bad('minSize', 'width and height must be positive')
  if (!Array.isArray(p.sections) || p.sections.some((s) => typeof s !== 'string' || !s || s.includes(':'))) bad('sections', 'must be non-empty ids without ":"')
  else if (new Set(p.sections).size !== p.sections.length) bad('sections', 'must be unique')
  if (p.popOut !== 'view-ready' && p.popOut !== 'docked-only') bad('popOut', "must be 'view-ready' or 'docked-only'")
  return out
}

export interface TransportState {
  playing: boolean
  recording?: boolean
  position: number
  unit: TimeUnit
  loop?: { from: number; to: number }
}

export interface TransportSurface {
  subscribe(cb: () => void): () => void
  get(): TransportState
  /** Command ids. */
  commands: { playPause: string; stop: string; back: string; forward: string; record?: string; loop?: string }
}
