/**
 * FX-preset-browser (1.6.21): W1 fxPresets list/apply + provider hooks for later studios.
 * Apply reuses clipEdits.applyToRefs / applyLookPresetToClip — never a parallel pipeline.
 * Favourites/tags are local UI meta (not a second sealed store). Image/Live hooks register unavailable.
 */
import { applyLookPresetToClip, type LookPreset } from '../../../shared/colour/lookPreset'
import { locate } from '../../../shared/montage/edit'
import { FILTER_LABELS, type Transition } from '../../../shared/types'
import {
  FX_PRESET_STORE_KINDS,
  type FxPreset,
  type FxPresetStoreKind,
  type FxLookPreset,
  type FxEffectStackPreset,
  type FxTransitionSetPreset
} from '../../../shared/montage/fxPresets'
import { TRANSITION_LABELS } from '../../../shared/montage/txmath'
import { applyToRefs, scopeRefs, type Scope } from './clipEdits'
import * as store from './project'

export type FxBrowserCategory = 'all' | FxPresetStoreKind | 'favourites'

export interface FxBrowserItem {
  id: string
  name: string
  kind: FxPresetStoreKind
  providerId: string
  preset: FxPreset
  favourite: boolean
  tags: string[]
}

export interface FxPresetProvider {
  id: string
  label: string
  /** false = registered for later cores; never shown as available. */
  available: boolean
  kinds: readonly FxPresetStoreKind[]
  list: () => Promise<{ state: string; items: FxBrowserItem[] }>
}

type Meta = { favourite?: boolean; tags?: string[] }
const META_KEY = 'mm.fxPresetBrowser.meta'

const providers: FxPresetProvider[] = []

export function registerFxPresetProvider(p: FxPresetProvider): void {
  const i = providers.findIndex((x) => x.id === p.id)
  if (i >= 0) providers[i] = p
  else providers.push(p)
}

/** Providers that may appear in the browser (available only). */
export function availableFxPresetProviders(): FxPresetProvider[] {
  return providers.filter((p) => p.available)
}

/** All registered providers (includes Image/Live stubs). */
export function allFxPresetProviders(): readonly FxPresetProvider[] {
  return providers
}

function loadMeta(): Record<string, Meta> {
  try {
    const raw = localStorage.getItem(META_KEY)
    if (!raw) return {}
    const o = JSON.parse(raw) as unknown
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, Meta>) : {}
  } catch {
    return {}
  }
}

function saveMeta(all: Record<string, Meta>): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(all))
  } catch {
    // Quota / private mode — favourites stay session-only.
  }
}

export function getFxPresetMeta(id: string): Meta {
  return loadMeta()[id] ?? {}
}

export function setFxPresetFavourite(id: string, favourite: boolean): void {
  const all = loadMeta()
  const cur = { ...all[id] }
  if (favourite) cur.favourite = true
  else delete cur.favourite
  if (!cur.favourite && !(cur.tags && cur.tags.length)) delete all[id]
  else all[id] = cur
  saveMeta(all)
}

export function setFxPresetTags(id: string, tags: string[]): void {
  const all = loadMeta()
  const clean = [...new Set(tags.map((t) => t.trim().toLowerCase()).filter((t) => t.length >= 1 && t.length <= 32))].slice(0, 12)
  const cur = { ...all[id] }
  if (clean.length) cur.tags = clean
  else delete cur.tags
  if (!cur.favourite && !(cur.tags && cur.tags.length)) delete all[id]
  else all[id] = cur
  saveMeta(all)
}

function withMeta(providerId: string, preset: FxPreset): FxBrowserItem {
  const m = getFxPresetMeta(preset.id)
  return {
    id: preset.id,
    name: preset.name,
    kind: preset.kind,
    providerId,
    preset,
    favourite: !!m.favourite,
    tags: m.tags ?? []
  }
}

/** W1 sealed store provider. */
async function listW1(): Promise<{ state: string; items: FxBrowserItem[] }> {
  const r = await window.api.fxPresets.list()
  if (!r.ok) return { state: 'locked', items: [] }
  return {
    state: r.state,
    items: (r.presets ?? []).filter((p): p is FxPreset => FX_PRESET_STORE_KINDS.includes(p.kind as FxPresetStoreKind)).map((p) => withMeta('w1', p))
  }
}

registerFxPresetProvider({
  id: 'w1',
  label: 'Effects and looks',
  available: true,
  kinds: FX_PRESET_STORE_KINDS,
  list: listW1
})

/** Image Studio core not ready — hook only. */
registerFxPresetProvider({
  id: 'image',
  label: 'Image',
  available: false,
  kinds: ['effectStack', 'look'],
  list: async () => ({ state: 'ok', items: [] })
})

/** Live Studio core not ready — hook only. */
registerFxPresetProvider({
  id: 'live',
  label: 'Live',
  available: false,
  kinds: ['effectStack', 'look'],
  list: async () => ({ state: 'ok', items: [] })
})

/**
 * LAY-pip: thin preset-browser registration. Layout/PiP templates apply from the panel Inspector
 * (and Layer Place); sealed W1 kinds stay effect/transition/look only until a layout kind exists.
 */
registerFxPresetProvider({
  id: 'pip',
  label: 'Picture-in-picture',
  available: false,
  kinds: ['look'],
  list: async () => ({ state: 'ok', items: [] })
})

export async function listFxBrowserItems(): Promise<{ state: string; items: FxBrowserItem[] }> {
  const parts = await Promise.all(availableFxPresetProviders().map((p) => p.list()))
  const items = parts.flatMap((p) => p.items)
  const state = parts.some((p) => p.state === 'locked')
    ? 'locked'
    : parts.some((p) => p.state === 'damaged')
      ? 'damaged'
      : parts.every((p) => p.state === 'new' || p.items.length === 0)
        ? parts[0]?.state ?? 'new'
        : 'ok'
  return { state, items }
}

const KIND_LABEL: Record<FxPresetStoreKind, string> = {
  effectStack: 'Effect stack',
  transitionSet: 'Transitions',
  look: 'Look'
}

export function fxKindLabel(kind: FxPresetStoreKind): string {
  return KIND_LABEL[kind]
}

/** Search / category / tag filter (pure). */
export function filterFxBrowserItems(
  items: FxBrowserItem[],
  opts: { query: string; category: FxBrowserCategory; tag?: string }
): FxBrowserItem[] {
  const q = opts.query.trim().toLowerCase()
  const tag = opts.tag?.trim().toLowerCase()
  return items.filter((it) => {
    if (opts.category === 'favourites' && !it.favourite) return false
    if (opts.category !== 'all' && opts.category !== 'favourites' && it.kind !== opts.category) return false
    if (tag && !it.tags.includes(tag)) return false
    if (!q) return true
    const hay = `${it.name} ${it.kind} ${it.tags.join(' ')} ${fxPresetPreviewText(it.preset)}`.toLowerCase()
    return hay.includes(q)
  })
}

export function fxPresetPreviewText(preset: FxPreset): string {
  if (preset.kind === 'effectStack') {
    const steps = (preset as FxEffectStackPreset).steps
    return steps.map((s) => `${FILTER_LABELS[s.name] ?? s.name}${s.strength != null && s.strength < 1 ? ` ${Math.round(s.strength * 100)}%` : ''}`).join(' + ')
  }
  if (preset.kind === 'transitionSet') {
    const options = (preset as FxTransitionSetPreset).options
    return options.map((t) => TRANSITION_LABELS[t.kind] ?? t.kind).join(' / ')
  }
  const look = preset as FxLookPreset
  const parts: string[] = []
  if (look.parts.correction || look.parts.curves || look.parts.wheels) parts.push('Colour')
  if (look.parts.lut) parts.push('LUT')
  if (look.parts.effects) parts.push('Effects')
  return parts.length ? parts.join(' · ') : 'Look'
}

function lookFromFx(p: FxLookPreset): LookPreset | null {
  return {
    id: p.id,
    name: p.name,
    version: 1,
    parts: p.parts,
    ...(p.grade ? { grade: p.grade } : {}),
    ...(p.userLut ? { userLut: p.userLut } : {}),
    ...(p.effects !== undefined ? { effects: p.effects } : {})
  }
}

/**
 * Apply a browser item to the current selection (or scene when scope is scene).
 * One undo step. Returns a short status or refusal.
 */
export function applyFxBrowserItem(item: FxBrowserItem, scope: Scope = 'selected'): string {
  const refs = scopeRefs(scope)
  if (!refs.length) return 'Select a clip first.'
  const preset = item.preset
  if (preset.kind === 'effectStack') {
    const steps = (preset as FxEffectStackPreset).steps
    const n = applyToRefs(
      refs,
      { rules: { filter: { mode: 'override', value: { pick: 'stack', options: [steps] } } } },
      `Apply effect preset “${preset.name}”`
    )
    return n ? `Applied “${preset.name}” to ${n} clip${n === 1 ? '' : 's'}.` : 'Nothing selected to apply to.'
  }
  if (preset.kind === 'transitionSet') {
    const options = (preset as FxTransitionSetPreset).options as Transition[]
    const pick = options.length === 1 ? 'single' : 'random'
    const n = applyToRefs(
      refs,
      { rules: { transition: { mode: 'override', value: { pick, options } } } },
      `Apply transition preset “${preset.name}”`
    )
    return n ? `Applied “${preset.name}” to ${n} clip${n === 1 ? '' : 's'}.` : 'Nothing selected to apply to.'
  }
  if (preset.kind === 'look') {
    const look = lookFromFx(preset as FxLookPreset)
    if (!look) return 'That look preset could not be used.'
    store.edit(`Apply look “${preset.name}” (${refs.length} clip${refs.length === 1 ? '' : 's'})`, (d) => {
      for (const r of refs) {
        const l = locate(d.arrangement, r)
        if (l) applyLookPresetToClip(l.clip as unknown as Parameters<typeof applyLookPresetToClip>[0], look)
      }
    })
    return `Applied “${preset.name}”. Undo reverts all clips at once.`
  }
  return 'That preset type cannot be applied here yet.'
}

export async function deleteFxBrowserItem(id: string): Promise<string | null> {
  const r = await window.api.fxPresets.remove(id)
  return r.ok ? null : (r.reason ?? 'Could not delete preset.')
}

export async function exportFxBrowserItem(id: string): Promise<string | null> {
  const r = await window.api.fxPresets.exportFile(id)
  return r.ok ? null : (r.reason ?? 'Could not export preset.')
}

export async function importFxBrowserFile(opts?: {
  confirm?: boolean
  replaceId?: string
  preset?: FxPreset
}): Promise<{ ok: true } | { ok: false; reason: string; needsConfirm?: true; conflicts?: unknown[]; preset?: FxPreset; canceled?: true }> {
  const r = await window.api.fxPresets.importFile(opts)
  if (r.ok) return { ok: true }
  return {
    ok: false,
    reason: r.reason ?? 'Import refused.',
    ...(r.needsConfirm ? { needsConfirm: true as const } : {}),
    ...(r.conflicts ? { conflicts: r.conflicts } : {}),
    ...(r.preset ? { preset: r.preset } : {}),
    ...(r.canceled ? { canceled: true as const } : {})
  }
}

export async function saveFxBrowserPreset(preset: Omit<FxPreset, 'id'> & { id?: string }): Promise<string | null> {
  const r = await window.api.fxPresets.save(preset)
  return r.ok ? null : (r.reason ?? 'Could not save preset.')
}
