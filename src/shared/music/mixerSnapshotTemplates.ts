/**
 * Mix templates (MX-8): a saved mix kept in the profile (main: mixerSnapshotTemplateStore.ts) so it can be applied to another
 * project. A project's track ids are its own, so a template also keeps each strip's name; applying it matches strips by name
 * (case-insensitive, first unused match) and remaps send and output targets the same way. A send whose target has no match is
 * left out; an output whose target has no match keeps the strip's current output.
 *
 * Protected content: a template taken from a protected project is marked `protected`. Main stores such a template only while
 * the profile's own encryption is on (sealed, never a plaintext copy), and the window applies it only to a protected project,
 * so its settings never land in an unprotected project file. Every template is untrusted input (file, IPC argument).
 * Pure: no IO.
 */
import type { MusicSection } from './model'
import { MIX_SNAPSHOT_CAPS, mixStateProblem, type MixState, type StripMix } from './mixerSnapshotModel'
import { captureMix, recallMixCommand, type StoreResult } from './mixerSnapshot'
import { readVcas } from './vca'

export const MIX_TEMPLATE_STORE_VERSION = 1
export const MIX_TEMPLATE_CAPS = { templates: 64, chars: 8_000_000 } as const

export interface MixTemplate {
  id: string
  name: string
  savedAt: string
  /** Taken from a protected project: stored sealed only, applied to protected projects only. */
  protected: boolean
  mix: MixState
  /** Strip names by the template's own track ids (and VCA names by VCA id). */
  names: Record<string, string>
  vcaNames?: Record<string, string>
  [unknown: string]: unknown
}
export interface MixTemplateStore { version: number; templates: MixTemplate[]; [unknown: string]: unknown }

export const emptyMixTemplateStore = (): MixTemplateStore => ({ version: MIX_TEMPLATE_STORE_VERSION, templates: [] })

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 128
const nameMap = (x: unknown): boolean => isObj(x) && Object.keys(x).length <= MIX_SNAPSHOT_CAPS.strips && Object.values(x).every((v) => typeof v === 'string' && v.length <= 256)

export function mixTemplateProblem(t: unknown): string | null {
  if (!isObj(t) || !isId(t.id)) return 'template id is invalid'
  if (typeof t.name !== 'string' || !t.name.trim() || t.name.length > MIX_SNAPSHOT_CAPS.name) return 'template name is invalid'
  if (typeof t.savedAt !== 'string' || t.savedAt.length > 40) return 'template date is invalid'
  if (typeof t.protected !== 'boolean') return 'template protection flag is invalid'
  if (!nameMap(t.names) || (t.vcaNames !== undefined && !nameMap(t.vcaNames))) return 'template names are invalid'
  return mixStateProblem(t.mix)
}

/** The store, or null when it is not one this build can read. */
export function parseMixTemplateStore(raw: unknown): MixTemplateStore | null {
  if (!isObj(raw) || raw.version !== MIX_TEMPLATE_STORE_VERSION || !Array.isArray(raw.templates) || raw.templates.length > MIX_TEMPLATE_CAPS.templates) return null
  const ids = new Set<string>()
  for (const t of raw.templates) {
    if (mixTemplateProblem(t) !== null || ids.has((t as MixTemplate).id)) return null
    ids.add((t as MixTemplate).id)
  }
  return JSON.stringify(raw).length > MIX_TEMPLATE_CAPS.chars ? null : (raw as MixTemplateStore)
}

const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

export type MixTemplateEdit = { ok: true; store: MixTemplateStore } | { ok: false; reason: string; exists?: true }

/** Adds a template; a same-name template is replaced only with `overwrite` (the window asks first). */
export function addMixTemplate(store: MixTemplateStore, t: MixTemplate, overwrite = false): MixTemplateEdit {
  const problem = mixTemplateProblem(t)
  if (problem) return { ok: false, reason: problem }
  const clash = store.templates.find((x) => sameName(x.name, t.name))
  if (clash && !overwrite) return { ok: false, reason: `A mix template named "${clash.name}" already exists.`, exists: true }
  const rest = store.templates.filter((x) => x !== clash && x.id !== t.id)
  if (rest.length >= MIX_TEMPLATE_CAPS.templates) return { ok: false, reason: `At most ${MIX_TEMPLATE_CAPS.templates} mix templates.` }
  const next = { ...store, templates: [...rest, t] }
  if (JSON.stringify(next).length > MIX_TEMPLATE_CAPS.chars) return { ok: false, reason: 'The mix templates would be too large.' }
  return { ok: true, store: next }
}

export function removeMixTemplate(store: MixTemplateStore, id: string): MixTemplateEdit {
  if (!store.templates.some((t) => t.id === id)) return { ok: false, reason: 'No such template.' }
  return { ok: true, store: { ...store, templates: store.templates.filter((t) => t.id !== id) } }
}

/** A template of the section's current mix. `protectedProject`: the open project has its own password. */
export function captureTemplate(s: MusicSection, id: string, name: string, savedAt: string, protectedProject: boolean): MixTemplate {
  const names: Record<string, string> = {}
  for (const t of s.tracks) names[t.id] = t.name
  const vcas = readVcas(s)
  return {
    id, name: name.trim(), savedAt, protected: protectedProject, mix: captureMix(s), names,
    ...(vcas.length ? { vcaNames: Object.fromEntries(vcas.map((v) => [v.id, v.name])) } : {})
  }
}

export interface TemplateMatch {
  /** The template's mix rewritten onto this project's ids. */
  mix: MixState
  /** Template strips with no strip of the same name here. */
  unmatched: string[]
}

/** Maps a template onto the section's strips by name (see the module comment). */
export function matchTemplate(s: MusicSection, t: MixTemplate): TemplateMatch {
  const used = new Set<string>()
  const idMap = new Map<string, string>()
  const unmatched: string[] = []
  for (const tid of Object.keys(t.mix.tracks)) {
    const nm = t.names[tid] ?? tid
    const here = s.tracks.find((x) => !used.has(x.id) && x.type !== 'folder' && sameName(x.name, nm))
    if (!here) { unmatched.push(nm); continue }
    used.add(here.id)
    idMap.set(tid, here.id)
  }
  const tracks: Record<string, StripMix> = {}
  for (const [tid, sid] of idMap) {
    const m = structuredClone(t.mix.tracks[tid])
    const cur = s.tracks.find((x) => x.id === sid)!
    m.sends = (m.sends ?? []).filter((x) => idMap.has(x.to)).map((x) => ({ ...x, to: idMap.get(x.to)! }))
    if (m.output && m.output.to !== 'master') {
      const to = idMap.get(m.output.to)
      m.output = to ? { ...m.output, to } : (cur.output ?? null)
    }
    tracks[sid] = m
  }
  const mix: MixState = { tracks, master: structuredClone(t.mix.master) }
  const vcas = readVcas(s)
  if (t.mix.vcas && vcas.length) {
    mix.vcas = t.mix.vcas.flatMap((v) => {
      const here = vcas.find((x) => sameName(x.name, t.vcaNames?.[v.id] ?? v.id))
      return here ? [{ ...v, id: here.id }] : []
    })
  }
  return { mix, unmatched }
}

/**
 * The command that applies a template to the open project (one undo step), with the strips it could not match or recall.
 * A protected template is refused for an unprotected project.
 */
export function applyTemplateCommand(s: MusicSection, t: MixTemplate, protectedProject: boolean): StoreResult & { unmatched?: string[] } {
  if (t.protected && !protectedProject) return { ok: false, reason: 'This template comes from a protected project. Use it in a protected project, or protect this project first.' }
  const { mix, unmatched } = matchTemplate(s, t)
  // with no strip in common the template is almost certainly meant for another kind of project: change nothing
  if (unmatched.length && Object.keys(mix.tracks).length === 0) return { ok: false, reason: 'No strip in this project has the same name as a strip in the template.' }
  const r = recallMixCommand(s, mix, `Apply mix template "${t.name}"`)
  return r.ok ? { ...r, unmatched } : r
}
