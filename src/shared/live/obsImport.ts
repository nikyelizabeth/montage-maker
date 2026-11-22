/**
 * OBS scene-collection JSON import (G9-LIVE-1 / BC-obs-import). Pure parse + map onto the existing
 * Live scene model — no OBS/libobs binaries, no plugin/script/URL execution, no disk/network I/O.
 * User must supply the exported JSON text (Patent A–E); this module never scans OBS AppData.
 *
 * Limits (B-obs-parse): byte / depth / source / scene / item caps; refuse `__proto__` /
 * `prototype` / `constructor`; path-looking strings never become Live refs; plugin-bearing and
 * unsupported source ids are reported, never loaded. Mapped output still respects LIVE_MAX_*.
 */
import {
  LIVE_MAX_CAMERAS,
  LIVE_MAX_SOURCES,
  validateLiveSceneSet,
  type LiveLayout,
  type LiveLayoutId,
  type LiveScene,
  type LiveSceneSet,
  type LiveSource,
  type LiveSourceKind
} from './scene'

/** Soft cap on user-exported scene-collection JSON (characters after BOM strip). */
export const OBS_IMPORT_MAX_CHARS = 1_048_576
/** Walk depth for reserved-key / structure checks (OBS trees are shallow; deep = adversarial). */
export const OBS_IMPORT_MAX_DEPTH = 12
/** Refuse collections with more than this many top-level `sources` entries. */
export const OBS_IMPORT_MAX_OBS_SOURCES = 256
/** Refuse collections with more than this many OBS scenes. */
export const OBS_IMPORT_MAX_OBS_SCENES = 64
/** Max scene-items read per OBS scene (extras reported, not mapped). */
export const OBS_IMPORT_MAX_ITEMS_PER_SCENE = 64
/** Max issues retained in a report (oldest kept; extras counted). */
export const OBS_IMPORT_MAX_ISSUES = 200
/** Max length of any single label / name copied into Live or the report. */
export const OBS_IMPORT_MAX_LABEL = 120

const RESERVED = new Set(['__proto__', 'prototype', 'constructor'])

/** OBS source `id` / `versioned_id` values we can map onto Live kinds. */
const KIND_MAP: Record<string, LiveSourceKind | 'scene'> = {
  scene: 'scene',
  dshow_input: 'camera',
  v4l2_input: 'camera',
  av_capture_input: 'camera',
  monitor_capture: 'display',
  display_capture: 'display',
  window_capture: 'window',
  game_capture: 'window',
  image_source: 'image',
  text_gdiplus_v2: 'text',
  text_gdiplus: 'text',
  text_ft2_source: 'text',
  browser_source: 'browser'
}

/** Known OBS ids we deliberately leave unmapped (report only; never execute). */
const KNOWN_UNSUPPORTED = new Set([
  'ffmpeg_source',
  'vlc_source',
  'slideshow',
  'color_source',
  'group',
  'wasapi_input_capture',
  'wasapi_output_capture',
  'pulse_input_capture',
  'pulse_output_capture',
  'coreaudio_input_capture',
  'coreaudio_output_capture',
  'audio_line',
  'ndi_source',
  'spout_source',
  'decklink_input',
  'av_audio_capture',
  'openvr_capture',
  'xcomposite_input',
  'xshm_input'
])

export type ObsImportSeverity = 'error' | 'warn' | 'info'

export interface ObsImportIssue {
  severity: ObsImportSeverity
  /** Stable machine code for tests (no user paths/secrets). */
  code: string
  /** Short user-facing text; never includes full paths, query strings, or raw JSON. */
  message: string
  /** OBS source/scene name when relevant (sanitized label). */
  obsName?: string
}

export interface ObsImportStats {
  obsSources: number
  obsScenes: number
  mappedSources: number
  mappedScenes: number
  unsupported: number
  truncatedIssues: number
}

export interface ObsImportReport {
  /** False when the file is refused entirely (malformed / oversize / adversarial). */
  ok: boolean
  collectionName?: string
  /** Live scene set built from the supported subset (empty when `ok` is false). */
  mapped: LiveSceneSet
  issues: ObsImportIssue[]
  stats: ObsImportStats
}

const emptyStats = (): ObsImportStats => ({
  obsSources: 0,
  obsScenes: 0,
  mappedSources: 0,
  mappedScenes: 0,
  unsupported: 0,
  truncatedIssues: 0
})

const emptyMapped = (): LiveSceneSet => ({ sources: [], scenes: [] })

function fail(code: string, message: string, extra?: ObsImportIssue[]): ObsImportReport {
  return {
    ok: false,
    mapped: emptyMapped(),
    issues: [{ severity: 'error', code, message }, ...(extra ?? [])],
    stats: emptyStats()
  }
}

/** Strip BOM and refuse non-string / empty / oversize before JSON.parse. */
export function parseObsSceneCollectionText(text: string): ObsImportReport {
  if (typeof text !== 'string') return fail('not-text', 'The import needs a text file.')
  const raw = text.replace(/^﻿/, '')
  if (!raw.length) return fail('empty', 'The file is empty.')
  if (raw.length > OBS_IMPORT_MAX_CHARS) {
    return fail('oversize', `The file is too large (limit ${OBS_IMPORT_MAX_CHARS} characters).`)
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw) as unknown
  } catch {
    return fail('malformed', 'The file is not valid JSON.')
  }
  return parseObsSceneCollectionJson(parsed)
}

type ObsEntry = {
  name: string
  uuid: string
  obsId: string
  settings: Record<string, unknown>
  raw: Record<string, unknown>
}

type ImportCtx = {
  issues: ObsImportIssue[]
  stats: ObsImportStats
  push: (issue: ObsImportIssue) => void
}

type SourceMap = {
  liveSources: LiveSource[]
  nameToLiveId: Map<string, string>
  uuidToLiveId: Map<string, string>
}

const isScene = (e: ObsEntry): boolean => e.obsId === 'scene' || KIND_MAP[e.obsId] === 'scene'

/** Structural + adversarial checks; returns a refusal or the validated sources array. */
function checkStructure(raw: unknown): { fail: ObsImportReport } | { sourcesIn: unknown[] } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { fail: fail('not-object', 'An OBS scene collection must be a JSON object.') }
  }
  if (maxDepth(raw, 0) > OBS_IMPORT_MAX_DEPTH) {
    return { fail: fail('too-deep', `The file nests too deeply (limit ${OBS_IMPORT_MAX_DEPTH}).`) }
  }
  if (findReserved(raw, 0)) {
    return { fail: fail('reserved-key', 'The file contains a reserved object key and was refused.') }
  }
  const sourcesIn = (raw as Record<string, unknown>)['sources']
  if (!Array.isArray(sourcesIn)) {
    return { fail: fail('no-sources', 'The file has no sources list (not an OBS scene collection).') }
  }
  if (sourcesIn.length > OBS_IMPORT_MAX_OBS_SOURCES) {
    return {
      fail: fail('too-many-sources', `Too many OBS sources (limit ${OBS_IMPORT_MAX_OBS_SOURCES}).`)
    }
  }
  return { sourcesIn }
}

/** Normalise raw OBS source objects; plugin-bearing / malformed ones are skipped with an issue. */
function collectEntries(sourcesIn: unknown[], ctx: ImportCtx): ObsEntry[] {
  const entries: ObsEntry[] = []
  for (let i = 0; i < sourcesIn.length; i++) {
    const s = sourcesIn[i]
    if (!s || typeof s !== 'object' || Array.isArray(s)) {
      ctx.push({ severity: 'warn', code: 'source-malformed', message: 'A source entry was skipped (not an object).' })
      continue
    }
    const o = s as Record<string, unknown>
    const name = cleanLabel(o['name']) || `Source ${i + 1}`
    const uuid = typeof o['uuid'] === 'string' ? o['uuid'].slice(0, 80) : ''
    const obsId = pickObsId(o)
    const settings =
      o['settings'] && typeof o['settings'] === 'object' && !Array.isArray(o['settings'])
        ? (o['settings'] as Record<string, unknown>)
        : {}
    if (looksPluginBearing(o, settings)) {
      ctx.stats.unsupported += 1
      ctx.push({
        severity: 'warn',
        code: 'plugin-bearing',
        message: 'OBS plugins and scripts are never loaded. This source was skipped.',
        obsName: name
      })
      continue
    }
    entries.push({ name, uuid, obsId, settings, raw: o })
  }
  return entries
}

/** Cap checks for one mappable source; returns true when it was skipped (issue pushed). */
function skipUnmappable(e: ObsEntry, kind: string | undefined, count: number, cameras: number, ctx: ImportCtx): boolean {
  if (!kind || kind === 'scene') {
    ctx.stats.unsupported += 1
    const known = KNOWN_UNSUPPORTED.has(e.obsId)
    ctx.push({
      severity: 'warn',
      code: known ? 'unsupported-source' : 'unknown-source',
      message: known
        ? `Source type “${safeType(e.obsId)}” is not mapped into Live.`
        : `Unknown OBS source type “${safeType(e.obsId)}” was skipped (never executed).`,
      obsName: e.name
    })
    return true
  }
  if (count >= LIVE_MAX_SOURCES) {
    ctx.push({
      severity: 'warn',
      code: 'live-source-cap',
      message: `Live allows at most ${LIVE_MAX_SOURCES} sources; further sources were skipped.`,
      obsName: e.name
    })
    return true
  }
  if (kind === 'camera' && cameras >= LIVE_MAX_CAMERAS) {
    ctx.push({
      severity: 'warn',
      code: 'live-camera-cap',
      message: `Live allows at most ${LIVE_MAX_CAMERAS} cameras; this camera was skipped.`,
      obsName: e.name
    })
    return true
  }
  return false
}

/** Info issues for fields that never become Live refs (paths, URLs, text files). */
function noteStrippedFields(e: ObsEntry, kind: string, ctx: ImportCtx): void {
  // Path / URL / file fields never become Live refs (user re-links / authorizes in Live).
  const pathHit = findPathLikeField(e.settings)
  if (pathHit) {
    ctx.push({
      severity: 'info',
      code: 'path-stripped',
      message: `File path from OBS was not imported (${pathHit}); re-link the ${kind} in Live.`,
      obsName: e.name
    })
  }
  if (kind === 'browser' && typeof e.settings['url'] === 'string' && e.settings['url']) {
    // Never copy remote URL into ref/browserUrl — Authorize is the only load path.
    ctx.push({
      severity: 'info',
      code: 'browser-needs-authorize',
      message: `Browser overlay “${e.name}” needs Authorize in Live (URL not loaded from the import).`,
      obsName: e.name
    })
  }
  if (kind === 'text' && e.settings['text_file']) {
    ctx.push({
      severity: 'info',
      code: 'text-file-stripped',
      message: 'Text-from-file was not imported; paste the text in Live if needed.',
      obsName: e.name
    })
  }
}

/** Map non-scene OBS sources onto Live sources. */
function mapSources(entries: ObsEntry[], ctx: ImportCtx): SourceMap {
  const liveSources: LiveSource[] = []
  const nameToLiveId = new Map<string, string>()
  const uuidToLiveId = new Map<string, string>()
  let cameras = 0
  let srcSeq = 0

  for (const e of entries) {
    if (isScene(e)) continue
    const kind = KIND_MAP[e.obsId]
    if (skipUnmappable(e, kind, liveSources.length, cameras, ctx)) continue
    const k = kind as LiveSource['kind']
    noteStrippedFields(e, k, ctx)
    const text = k === 'text' && typeof e.settings['text'] === 'string' ? cleanText(e.settings['text']) : ''
    srcSeq += 1
    const id = `obs-src-${srcSeq}`
    liveSources.push({ id, kind: k, label: e.name, ...(text ? { text } : {}) })
    if (k === 'camera') cameras += 1
    nameToLiveId.set(e.name, id)
    if (e.uuid) uuidToLiveId.set(e.uuid, id)
  }
  return { liveSources, nameToLiveId, uuidToLiveId }
}

/** Resolve one scene's items to mapped Live source ids. */
function resolveSceneItems(e: ObsEntry, slice: unknown[], map: SourceMap, ctx: ImportCtx): string[] {
  const sourceIds: string[] = []
  for (const it of slice) {
    if (!it || typeof it !== 'object' || Array.isArray(it)) continue
    const item = it as Record<string, unknown>
    const refName = typeof item['name'] === 'string' ? cleanLabel(item['name']) : ''
    const refUuid = typeof item['source_uuid'] === 'string' ? item['source_uuid'].slice(0, 80) : ''
    const liveId =
      (refUuid && map.uuidToLiveId.get(refUuid)) || (refName && map.nameToLiveId.get(refName)) || null
    if (!liveId) {
      if (refName) {
        ctx.push({
          severity: 'info',
          code: 'scene-item-unmapped',
          message: `Scene item “${refName}” has no mapped Live source.`,
          obsName: e.name
        })
      }
      continue
    }
    if (!sourceIds.includes(liveId) && sourceIds.length < LIVE_MAX_SOURCES) sourceIds.push(liveId)
  }
  return sourceIds
}

/** Map scenes + items → Live layouts (heuristic; free-form OBS canvas ≠ Live layout engine). */
function mapScenes(sceneEntries: ObsEntry[], map: SourceMap, ctx: ImportCtx): LiveScene[] {
  const liveScenes: LiveScene[] = []
  let sceneSeq = 0
  for (const e of sceneEntries) {
    const itemsRaw = e.settings['items']
    const items = Array.isArray(itemsRaw) ? itemsRaw : []
    if (items.length > OBS_IMPORT_MAX_ITEMS_PER_SCENE) {
      ctx.push({
        severity: 'warn',
        code: 'too-many-items',
        message: `Scene has more than ${OBS_IMPORT_MAX_ITEMS_PER_SCENE} items; extras were ignored.`,
        obsName: e.name
      })
    }
    const slice = items.slice(0, OBS_IMPORT_MAX_ITEMS_PER_SCENE)
    const sourceIds = resolveSceneItems(e, slice, map, ctx)
    sceneSeq += 1
    const layout = guessLayout(sourceIds.length, slice)
    liveScenes.push({
      id: `obs-scene-${sceneSeq}`,
      name: e.name || `Scene ${sceneSeq}`,
      layout,
      sources: sourceIds.slice(0, layoutCap(layout.id))
    })
  }
  return liveScenes
}

/** Nothing-mapped warning, or one synthetic scene when sources exist without scenes. */
function addFallbackScene(
  liveSources: LiveSource[],
  liveScenes: LiveScene[],
  entryCount: number,
  collectionName: string | undefined,
  ctx: ImportCtx
): void {
  if (liveScenes.length === 0 && liveSources.length === 0 && ctx.stats.unsupported === 0 && entryCount > 0) {
    ctx.push({
      severity: 'warn',
      code: 'nothing-mapped',
      message: 'No supported sources or scenes could be mapped.'
    })
  } else if (liveScenes.length === 0 && liveSources.length > 0) {
    // Sources without a scene: put them on one imported scene so Live has something to show.
    liveScenes.push({
      id: 'obs-scene-1',
      name: collectionName || 'Imported',
      layout: guessLayout(Math.min(liveSources.length, LIVE_MAX_SOURCES), []),
      sources: liveSources.slice(0, LIVE_MAX_SOURCES).map((s) => s.id)
    })
    ctx.push({
      severity: 'info',
      code: 'synthetic-scene',
      message: 'No OBS scene mapped; sources were placed on one Imported scene.'
    })
  }
}

/** Truncate to layout rules, validate, soft-repair; returns false when the map is unusable. */
function validateAndRepair(mapped: LiveSceneSet, ctx: ImportCtx): boolean {
  for (const sc of mapped.scenes) {
    sc.sources = sc.sources.slice(0, layoutCap(sc.layout.id))
  }
  if (!validateLiveSceneSet(mapped)) return true
  // Soft-repair: drop dangling / excess rather than refuse a partial map.
  const ids = new Set(mapped.sources.map((s) => s.id))
  mapped.scenes = mapped.scenes.map((sc) => ({
    ...sc,
    sources: sc.sources.filter((id) => ids.has(id)).slice(0, layoutCap(sc.layout.id))
  }))
  const bad2 = validateLiveSceneSet(mapped)
  if (bad2) {
    ctx.push({ severity: 'error', code: 'map-invalid', message: bad2 })
    return false
  }
  ctx.push({ severity: 'warn', code: 'map-repaired', message: 'Import was repaired to fit Live scene rules.' })
  return true
}

/** Structural + adversarial checks, then map supported sources/scenes onto Live. */
export function parseObsSceneCollectionJson(raw: unknown): ObsImportReport {
  const checked = checkStructure(raw)
  if ('fail' in checked) return checked.fail
  const { sourcesIn } = checked

  const issues: ObsImportIssue[] = []
  const stats = emptyStats()
  stats.obsSources = sourcesIn.length
  const push = (issue: ObsImportIssue): void => {
    if (issues.length < OBS_IMPORT_MAX_ISSUES) issues.push(issue)
    else stats.truncatedIssues += 1
  }
  const ctx: ImportCtx = { issues, stats, push }

  const collectionName = cleanLabel((raw as Record<string, unknown>)['name']) || undefined
  const entries = collectEntries(sourcesIn, ctx)

  const sceneEntries = entries.filter(isScene)
  stats.obsScenes = sceneEntries.length
  if (sceneEntries.length > OBS_IMPORT_MAX_OBS_SCENES) {
    return fail('too-many-scenes', `Too many OBS scenes (limit ${OBS_IMPORT_MAX_OBS_SCENES}).`, issues)
  }

  const map = mapSources(entries, ctx)
  const liveScenes = mapScenes(sceneEntries, map, ctx)
  addFallbackScene(map.liveSources, liveScenes, entries.length, collectionName, ctx)

  const mapped: LiveSceneSet = { sources: map.liveSources, scenes: liveScenes }
  const usable = validateAndRepair(mapped, ctx)
  stats.mappedSources = mapped.sources.length
  stats.mappedScenes = mapped.scenes.length
  if (!usable) return { ok: false, collectionName, mapped: emptyMapped(), issues, stats }

  if (mapped.sources.length || mapped.scenes.length) {
    push({
      severity: 'info',
      code: 'mapped',
      message: `Mapped ${stats.mappedSources} source(s) and ${stats.mappedScenes} scene(s) into Live.`
    })
  }

  return { ok: true, collectionName, mapped, issues, stats }
}

/**
 * Merge an import into the current Live set: appends mapped sources/scenes with fresh ids,
 * never overwrites existing ones. Returns a new set or an error if the merge would exceed caps.
 */
export function mergeObsImport(current: LiveSceneSet, report: ObsImportReport): {
  set: LiveSceneSet
  error: string | null
  addedSources: number
  addedScenes: number
} {
  if (!report.ok) return { set: current, error: 'Import was refused.', addedSources: 0, addedScenes: 0 }
  const idMap = new Map<string, string>()
  const sources = [...current.sources]
  let cameras = sources.filter((s) => s.kind === 'camera').length
  let addedSources = 0
  let n = 0
  for (const s of report.mapped.sources) {
    if (sources.length >= LIVE_MAX_SOURCES) break
    if (s.kind === 'camera' && cameras >= LIVE_MAX_CAMERAS) continue
    n += 1
    const id = allocId(
      'live',
      sources.map((x) => x.id),
      n
    )
    idMap.set(s.id, id)
    sources.push({ ...s, id })
    if (s.kind === 'camera') cameras += 1
    addedSources += 1
  }
  const scenes = [...current.scenes]
  let addedScenes = 0
  let sn = 0
  for (const sc of report.mapped.scenes) {
    sn += 1
    const id = allocId(
      'scene',
      scenes.map((x) => x.id),
      sn
    )
    const mappedIds = sc.sources.map((x) => idMap.get(x)).filter((x): x is string => !!x)
    scenes.push({
      ...sc,
      id,
      sources: mappedIds.slice(0, layoutCap(sc.layout.id))
    })
    addedScenes += 1
  }
  const set: LiveSceneSet = { sources, scenes }
  const bad = validateLiveSceneSet(set)
  return { set, error: bad, addedSources, addedScenes }
}

function allocId(prefix: string, used: string[], n: number): string {
  let id = `${prefix}-${Date.now().toString(36)}-${n}`
  let i = n
  while (used.includes(id)) {
    i += 1
    id = `${prefix}-${Date.now().toString(36)}-${i}`
  }
  return id
}

function pickObsId(o: Record<string, unknown>): string {
  const v = o['versioned_id'] ?? o['id']
  return typeof v === 'string' ? v.trim().slice(0, 80) : ''
}

function safeType(id: string): string {
  return id.replace(/[^\w.-]+/g, '_').slice(0, 40) || 'unknown'
}

function cleanLabel(v: unknown): string {
  if (typeof v !== 'string') return ''
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, OBS_IMPORT_MAX_LABEL)
}

function cleanText(v: string): string {
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, '').slice(0, 2000)
}

function findReserved(v: unknown, depth: number): boolean {
  if (!v || typeof v !== 'object') return false
  // Depth already gated by maxDepth before this runs; stop walking past the cap.
  if (depth > OBS_IMPORT_MAX_DEPTH) return false
  if (Array.isArray(v)) {
    for (const x of v) if (findReserved(x, depth + 1)) return true
    return false
  }
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    if (RESERVED.has(k)) return true
    if (findReserved(x, depth + 1)) return true
  }
  return false
}

function maxDepth(v: unknown, depth: number): number {
  if (!v || typeof v !== 'object') return depth
  if (depth > OBS_IMPORT_MAX_DEPTH + 2) return depth
  let m = depth
  const kids = Array.isArray(v) ? v : Object.values(v as Record<string, unknown>)
  for (const x of kids) m = Math.max(m, maxDepth(x, depth + 1))
  return m
}

/** True when settings/id look like a third-party plugin, DLL, or script hook. */
function looksPluginBearing(o: Record<string, unknown>, settings: Record<string, unknown>): boolean {
  const id = pickObsId(o).toLowerCase()
  if (id.includes('plugin') || id.endsWith('_dll') || id.includes('script')) return true
  const blob = `${JSON.stringify(settings)}`.toLowerCase()
  if (blob.includes('.dll') || blob.includes('.so') || blob.includes('javascript') || blob.includes('"script"')) {
    // browser_source may mention javascript in CSS — only flag explicit script/dll path keys.
  }
  for (const [k, val] of Object.entries(settings)) {
    const lk = k.toLowerCase()
    if (lk.includes('dll') || lk === 'script' || lk === 'scripts' || lk.includes('plugin_path')) return true
    if (typeof val === 'string') {
      const s = val.toLowerCase()
      if (/\.(dll|so|dylib|bat|cmd|ps1|vbs|js)$/i.test(s)) return true
      if (s.includes('..\\') || s.includes('../')) {
        // Path traversal alone is stripped elsewhere; plugin if also executable-looking.
        if (/\.(dll|so|dylib)$/i.test(s)) return true
      }
    }
  }
  // Unknown id that is not in KIND_MAP / KNOWN_UNSUPPORTED: treat as plugin-like skip via unknown-source.
  return false
}

const PATH_KEYS = new Set([
  'file',
  'path',
  'filename',
  'filepath',
  'local_file',
  'directory',
  'folder',
  'text_file',
  'url',
  'css_file'
])

/** Returns a short safe token naming the path-like field, or null. Never returns the path value. */
function findPathLikeField(settings: Record<string, unknown>): string | null {
  for (const k of Object.keys(settings)) {
    if (PATH_KEYS.has(k.toLowerCase()) || /path|file|url|href/i.test(k)) {
      const v = settings[k]
      if (typeof v === 'string' && v.length > 0) {
        if (v.includes('..') || /^[a-zA-Z]:[\\/]/.test(v) || v.startsWith('\\\\') || v.startsWith('/') || /^[a-z]+:\/\//i.test(v)) {
          return k.slice(0, 40)
        }
        // Still strip relative file refs — never import as Live ref.
        if (PATH_KEYS.has(k.toLowerCase())) return k.slice(0, 40)
      }
    }
  }
  return null
}

function layoutCap(id: LiveLayoutId): number {
  if (id === 'single') return 1
  if (id === 'side-by-side' || id === 'pip') return 2
  return LIVE_MAX_SOURCES
}

/** Heuristic layout from item count / relative scale (OBS free layout → Live presets). */
function guessLayout(n: number, items: unknown[]): LiveLayout {
  if (n <= 1) return { id: 'single' }
  if (n === 2) {
    // If one item is clearly smaller, prefer PiP.
    const scales = items
      .map((it) => {
        if (!it || typeof it !== 'object') return 1
        const s = (it as Record<string, unknown>)['scale']
        if (!s || typeof s !== 'object') return 1
        const o = s as Record<string, unknown>
        const x = typeof o['x'] === 'number' ? o['x'] : 1
        const y = typeof o['y'] === 'number' ? o['y'] : 1
        return Math.abs(x * y)
      })
      .filter((x) => Number.isFinite(x))
    if (scales.length >= 2) {
      const [a, b] = scales[0]! >= scales[1]! ? [scales[0]!, scales[1]!] : [scales[1]!, scales[0]!]
      if (a > 0 && b / a < 0.45) return { id: 'pip', corner: 'br', size: 'm' }
    }
    return { id: 'side-by-side' }
  }
  return { id: 'grid' }
}
