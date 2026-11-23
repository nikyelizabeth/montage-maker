/**
 * Project branches (BRANCH-core): named alternatives of the WHOLE project document (arrangement, audio mix, music
 * section, variations). Spec: `docs/spec/project-branching.md`. Branch heads live INSIDE the sealed project file as the
 * optional `Project.branches` block (never in the snapshot folder, never in plaintext sidecars). Media is by id
 * reference only: branches share `Project.media`, nothing is copied. Pure: no Electron, React, fs, clock or random
 * (callers pass ids and `now`).
 *
 * Shape: the ACTIVE branch is the live project itself (no stored head); every other branch keeps a `head` document.
 * Every non-root branch also keeps the `base` document it was forked from (the common ancestor for a three-way merge).
 */
import type { Arrangement } from '../montage/model'
import type { AudioMix, Project } from '../types'
import type { VariationsBlock } from '../variations/model'

export const BRANCHES_FEATURE = 'project-branches'
export const MAIN_BRANCH = 'main'
/** Bounds: whole-document heads, so size is roughly (1 + 2 per inactive branch) project documents (media unchanged). */
export const MAX_BRANCHES = 16
export const MAX_HISTORY = 100
export const MAX_NAME = 80
export const MAX_UNREADABLE = 64

/** The branchable part of a project. Everything else (media list, render settings, panels, seed, notes) is shared. */
export interface BranchDoc {
  arrangement: Arrangement
  /** `render.audioMix`; the key is absent when the project has none. */
  audioMix?: AudioMix | null
  /** Opaque music section (instrument choice): carried byte-for-byte, never merged. */
  music?: Record<string, unknown>
  /** Variations follow the active branch (VAR-contract). */
  variations?: VariationsBlock
}

export type BranchOp = 'create' | 'switch' | 'rename' | 'delete' | 'merge'

export interface BranchEvent {
  t: number
  op: BranchOp
  branch: string
  note?: string
}

export interface Branch {
  id: string
  name: string
  parent: string | null
  created: number
  /** The fork point (absent for the root). */
  base?: BranchDoc
  /** Stored only while the branch is NOT active. */
  head?: BranchDoc
  [extra: string]: unknown
}

export interface BranchesBlock {
  v: 1
  active: string
  branches: Branch[]
  history: BranchEvent[]
  [extra: string]: unknown
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}
const cleanName = (s: unknown): string => (typeof s === 'string' ? s.trim().slice(0, MAX_NAME) : '')
const validDoc = (d: unknown): d is BranchDoc => isObj(d) && isObj(d.arrangement) && Array.isArray((d.arrangement as { scenes?: unknown }).scenes)

/** The live project's branchable part (deep copy: stored docs never alias the live draft). */
export function docOf(p: Pick<Project, 'arrangement' | 'render' | 'music' | 'variations'>): BranchDoc {
  const d: BranchDoc = { arrangement: clone(p.arrangement) }
  if ('audioMix' in p.render && p.render.audioMix !== undefined) d.audioMix = clone(p.render.audioMix)
  if (p.music) d.music = clone(p.music)
  if (p.variations) d.variations = clone(p.variations)
  return d
}

/** The project with `doc` loaded as its live content; `branches` and every shared field are kept. Never mutates `p`. */
export function applyDoc(p: Project, doc: BranchDoc): Project {
  const { music: _m, variations: _v, ...rest } = p
  void _m
  void _v
  const { audioMix: _a, ...render } = p.render
  void _a
  const d = clone(doc)
  return {
    ...rest,
    render: 'audioMix' in d ? { ...render, audioMix: d.audioMix } : render,
    arrangement: d.arrangement,
    ...(d.music ? { music: d.music } : {}),
    ...(d.variations ? { variations: d.variations } : {})
  } as Project
}

function cleanDoc(raw: unknown): BranchDoc | undefined {
  if (!validDoc(raw)) return undefined
  return raw
}

/**
 * Reads the stored block defensively (unknown fields round-trip). Undefined when there is nothing to keep: the key
 * stays absent until a branch beyond the root exists, so untouched projects stay byte-stable.
 */
export function cleanBranches(raw: unknown): BranchesBlock | undefined {
  if (!isObj(raw) || !Array.isArray(raw.branches)) return undefined
  const seen = new Set<string>()
  const branches: Branch[] = []
  // Entries this build cannot use (invalid, duplicate, or beyond the cap) are kept verbatim under `unreadable` so a save
  // never silently deletes them (additive only). Bounded so a tampered file cannot grow the project.
  const dropped: unknown[] = Array.isArray(raw.unreadable) ? [...raw.unreadable] : []
  const drop = (r: unknown): void => {
    if (dropped.length < MAX_UNREADABLE) dropped.push(r)
  }
  for (const r of raw.branches) {
    if (branches.length >= MAX_BRANCHES) {
      drop(r)
      continue
    }
    if (!isObj(r) || typeof r.id !== 'string' || !r.id || seen.has(r.id)) {
      drop(r)
      continue
    }
    const name = cleanName(r.name)
    if (!name) {
      drop(r)
      continue
    }
    seen.add(r.id)
    const base = cleanDoc(r.base)
    const head = cleanDoc(r.head)
    const { base: _b, head: _h, parent: _p, name: _n, created: _c, ...rest } = r
    void _b
    void _h
    void _p
    void _n
    void _c
    branches.push({
      ...(rest as Record<string, unknown>),
      id: r.id,
      name,
      parent: typeof r.parent === 'string' ? r.parent : null,
      created: typeof r.created === 'number' && Number.isFinite(r.created) ? r.created : 0,
      ...(base ? { base } : {}),
      ...(head ? { head } : {})
    })
  }
  if (!seen.has(MAIN_BRANCH) || branches.length < 2) return undefined
  const active = typeof raw.active === 'string' && seen.has(raw.active) ? raw.active : MAIN_BRANCH
  const history: BranchEvent[] = []
  if (Array.isArray(raw.history)) {
    for (const e of raw.history) {
      if (!isObj(e) || typeof e.branch !== 'string' || typeof e.t !== 'number' || !['create', 'switch', 'rename', 'delete', 'merge'].includes(e.op as string)) continue
      history.push({ t: e.t, op: e.op as BranchOp, branch: e.branch, ...(typeof e.note === 'string' ? { note: e.note.slice(0, MAX_NAME) } : {}) })
    }
  }
  const { branches: _br, active: _a, history: _hi, v: _v, ...rest } = raw
  void _br
  void _a
  void _hi
  void _v
  const { unreadable: _u, ...keep } = rest
  void _u
  return { ...(keep as Record<string, unknown>), v: 1, active, branches, history: history.slice(-MAX_HISTORY), ...(dropped.length ? { unreadable: dropped } : {}) }
}

export const usesBranches = (b: BranchesBlock | undefined): boolean => !!b && b.branches.length > 1

export interface BranchInfo {
  id: string
  name: string
  parent: string | null
  active: boolean
  created: number
}

/** Names and ids only (never documents); the root is listed even before any branch exists. */
export function listBranches(p: Pick<Project, 'branches'>): BranchInfo[] {
  const b = p.branches
  if (!b) return [{ id: MAIN_BRANCH, name: 'main', parent: null, active: true, created: 0 }]
  return b.branches.map((x) => ({ id: x.id, name: x.name, parent: x.parent, active: x.id === b.active, created: x.created }))
}

export const activeBranchId = (p: Pick<Project, 'branches'>): string => p.branches?.active ?? MAIN_BRANCH

/** The document of any branch: the live project for the active one, the stored head otherwise. */
export function branchDoc(p: Project, id: string): BranchDoc | null {
  if (id === activeBranchId(p)) return docOf(p)
  const h = p.branches?.branches.find((x) => x.id === id)?.head
  return h ? clone(h) : null
}

const withBlock = (p: Project, block: BranchesBlock | undefined): Project => {
  const { branches: _o, ...rest } = p
  void _o
  const clean = cleanBranches(block)
  return (clean ? { ...rest, branches: clean } : rest) as Project
}

const logged = (b: BranchesBlock, e: BranchEvent): BranchesBlock => ({ ...b, history: [...b.history, e].slice(-MAX_HISTORY) })
const nameTaken = (b: BranchesBlock | undefined, name: string, except?: string): boolean =>
  (b?.branches ?? [{ id: MAIN_BRANCH, name: 'main' }]).some((x) => x.id !== except && x.name.toLowerCase() === name.toLowerCase())

export interface NewBranch {
  id: string
  name: string
  now: number
}

/**
 * New branch = a copy of the live document (the fork point), the current branch stays active. Null for an empty or
 * duplicate name, a duplicate id, or when the bound is reached. The first call also records the root `main`.
 */
export function createBranch(p: Project, spec: NewBranch): Project | null {
  const name = cleanName(spec.name)
  if (!name || !spec.id || nameTaken(p.branches, name)) return null
  const cur = p.branches ?? { v: 1 as const, active: MAIN_BRANCH, branches: [{ id: MAIN_BRANCH, name: 'main', parent: null, created: spec.now }], history: [] }
  if (cur.branches.length >= MAX_BRANCHES || cur.branches.some((x) => x.id === spec.id)) return null
  const doc = docOf(p)
  const next: Branch = { id: spec.id, name, parent: cur.active, created: spec.now, base: doc, head: clone(doc) }
  return withBlock(p, logged({ ...cur, branches: [...cur.branches, next] }, { t: spec.now, op: 'create', branch: spec.id }))
}

/**
 * Makes `id` the live document: the live one is parked as the old branch's head. Null for an unknown branch, the
 * already active one, or a branch with no stored head. The caller reloads the document and keeps `p` for recovery.
 */
export function switchBranch(p: Project, id: string, now: number): Project | null {
  const b = p.branches
  if (!b || id === b.active) return null
  const target = b.branches.find((x) => x.id === id)
  if (!target?.head) return null
  const parked = docOf(p)
  const branches = b.branches.map((x) => {
    if (x.id === b.active) return { ...x, head: parked }
    if (x.id === id) {
      const { head: _h, ...rest } = x
      void _h
      return rest as Branch
    }
    return x
  })
  const loaded = applyDoc({ ...p, branches: undefined }, target.head)
  return withBlock(loaded, logged({ ...b, active: id, branches }, { t: now, op: 'switch', branch: id }))
}

/** Renames in place (the id never changes). Null for an unknown branch, an empty or a duplicate name. */
export function renameBranch(p: Project, id: string, name: string, now: number): Project | null {
  const b = p.branches
  const clean = cleanName(name)
  if (!b || !clean || !b.branches.some((x) => x.id === id) || nameTaken(b, clean, id)) return null
  return withBlock(p, logged({ ...b, branches: b.branches.map((x) => (x.id === id ? { ...x, name: clean } : x)) }, { t: now, op: 'rename', branch: id }))
}

/**
 * Deletes a branch record. `main` and the active branch cannot be deleted (switch first). Children are re-parented.
 * Media, sources and keys are never touched (branches only hold references).
 */
export function deleteBranch(p: Project, id: string, now: number): Project | null {
  const b = p.branches
  if (!b || id === MAIN_BRANCH || id === b.active) return null
  const gone = b.branches.find((x) => x.id === id)
  if (!gone) return null
  const branches = b.branches.filter((x) => x.id !== id).map((x) => (x.parent === id ? { ...x, parent: gone.parent } : x))
  return withBlock(p, logged({ ...b, branches }, { t: now, op: 'delete', branch: id }))
}

/** Records a merge in the history (the document change itself is made by `applyMerge`). */
export function recordMerge(p: Project, into: string, from: string, now: number): Project {
  const b = p.branches
  if (!b) return p
  return withBlock(p, logged(b, { t: now, op: 'merge', branch: into, note: from }))
}

export const branchHistory = (p: Pick<Project, 'branches'>): BranchEvent[] => [...(p.branches?.history ?? [])].reverse()
