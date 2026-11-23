/**
 * POST-delivery: Dialogue / Music / Effects delivery manifest (see docs/spec/audio-post-dme-delivery.md).
 *
 * Sits on top of the shipped DME roles (`dmeRoles.ts`) and stem plan (`planStems` mode `dme` in `audioRender.ts`); it adds no
 * taxonomy and no renderer. `planDmeDelivery` checks that the roles cover the audible tracks and names the files; `buildDmeManifest`
 * records what was rendered (file, role, tracks, size, SHA-256, optional loudness) once the caller has the results.
 *
 * The manifest is a delivery artefact: it is never part of `stemsKey` / the recipe hash, so a manifest never changes a render key.
 * Writing it is the caller's job; a protected project must write stems and manifest through its sealed export path, never plain.
 *
 * Pure TS, no I/O.
 */
import { audibleStemTracks, planStems, type StemPlanItem } from '../audioRender'
import { DME_LABEL, DME_ROLES, dmeRoleOf, type DmeReason, type DmeRole } from './dmeRoles'
import type { MusicSection } from './model'

export const DME_MANIFEST_VERSION = 1
export const DME_MANIFEST_FILE_SUFFIX = ' - DME manifest.json'

export interface DmeTrackAssignment { trackId: string; name: string; role: DmeRole; reason: DmeReason }
export interface DmeDeliveryPlan {
  stems: StemPlanItem[]
  assignments: DmeTrackAssignment[]
  /** Roles with no audible track: no file is delivered for them (the numbers of the others do not change). */
  missingRoles: DmeRole[]
  /** Tracks given a role only by the "default" rule (not tagged, not named, not in a tagged folder): worth a look before delivery. */
  defaulted: string[]
  /** Plain messages; empty when delivery is ready. `problems` block, `notes` inform. */
  problems: string[]
  notes: string[]
  manifestFile: string
}

/** Plans a DME delivery of the section. Nothing audible gives a problem (and no stems). */
export function planDmeDelivery(section: MusicSection, base: string, ext: string, opts: { includeMaster?: boolean } = {}): DmeDeliveryPlan {
  const ids = audibleStemTracks(section)
  const byId = new Map(section.tracks.map((t) => [t.id, t]))
  const assignments = ids.map((trackId) => {
    const a = dmeRoleOf(section, trackId)
    return { trackId, name: byId.get(trackId)?.name ?? trackId, role: a.role, reason: a.reason }
  })
  const stems = planStems(section, base, ext, { mode: 'dme', includeMaster: opts.includeMaster })
  const have = new Set(assignments.map((a) => a.role))
  const missingRoles = DME_ROLES.filter((r) => !have.has(r))
  const problems: string[] = []
  const notes: string[] = []
  if (!ids.length) problems.push('Nothing is audible, so there is nothing to deliver.')
  // Every audible track must land in exactly one stem: a gap here would mean the plan and the roles disagree.
  const staged = stems.flatMap((s) => s.trackIds)
  if (staged.length !== ids.length || ids.some((id) => !staged.includes(id))) problems.push('Some audible tracks are not in any stem; check the track roles.')
  for (const r of missingRoles) if (ids.length) notes.push(`No ${DME_LABEL[r].toLowerCase()} stem: no audible track has that role.`)
  const defaulted = assignments.filter((a) => a.reason === 'default').map((a) => a.name)
  if (defaulted.length && ids.length) notes.push(`${defaulted.length} track${defaulted.length === 1 ? ' is' : 's are'} Music only by default; tag a role if that is wrong.`)
  const stem = (base || 'Mix').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim().slice(0, 60).replace(/[. ]+$/, '') || 'Mix'
  return { stems, assignments, missingRoles, defaulted, problems, notes, manifestFile: `${stem}${DME_MANIFEST_FILE_SUFFIX}` }
}

/** What the caller measured for one rendered stem. */
export interface DmeRenderResult { file: string; bytes: number; sha256: string; integratedLufs?: number; truePeakDb?: number }
export interface DmeManifestFile {
  file: string
  number: number
  role: DmeRole | null
  label: string
  tracks: string[]
  bytes: number
  sha256: string
  integratedLufs?: number
  truePeakDb?: number
}
export interface DmeManifest {
  version: typeof DME_MANIFEST_VERSION
  title: string
  sampleRate: number
  format: string
  files: DmeManifestFile[]
  /** Roles with no stem, so a reader sees a gap was deliberate. */
  missingRoles: DmeRole[]
}

const HEX64 = /^[0-9a-f]{64}$/
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)

/** The manifest of a finished delivery. Throws when a planned stem has no (valid) result: a manifest never lists a file that was not written. */
export function buildDmeManifest(plan: DmeDeliveryPlan, results: readonly DmeRenderResult[], meta: { title: string; sampleRate: number; format: string }): DmeManifest {
  const byFile = new Map(results.map((r) => [r.file, r]))
  const files = plan.stems.map((s): DmeManifestFile => {
    const r = byFile.get(s.file)
    if (!r) throw new Error(`The stem "${s.file}" was not rendered`)
    if (!finite(r.bytes) || r.bytes < 0 || !HEX64.test(r.sha256)) throw new Error(`The stem "${s.file}" has no valid size or checksum`)
    return {
      file: s.file, number: s.index, role: s.role ?? null, label: s.name, tracks: s.trackIds.map((id) => plan.assignments.find((a) => a.trackId === id)?.name ?? id),
      bytes: r.bytes, sha256: r.sha256,
      ...(finite(r.integratedLufs) ? { integratedLufs: r.integratedLufs } : {}),
      ...(finite(r.truePeakDb) ? { truePeakDb: r.truePeakDb } : {})
    }
  })
  return { version: DME_MANIFEST_VERSION, title: meta.title, sampleRate: meta.sampleRate, format: meta.format, files, missingRoles: plan.missingRoles }
}

/** Stable JSON text of a manifest (2-space indent, trailing newline). */
export const dmeManifestJson = (m: DmeManifest): string => JSON.stringify(m, null, 2) + '\n'
