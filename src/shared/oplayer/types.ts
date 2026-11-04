import type { Draft } from 'immer'
import type { LibraryOp } from '../library'
import type { MediaItem, Project } from '../types'

/** Version of the operation set and its schema; bumped when an operation's arguments change. */
export const OPS_VERSION = 1
export const MAX_BATCH_OPS = 50
export const MAX_BATCH_BYTES = 64 * 1024

export type OpSource = 'user' | 'view' | 'assistant' | 'index'
export type Risk = 'safe' | 'review'

/** One argument: the single table the validator and the JSON schema both come from. */
export type Spec =
  | { t: 'str'; max?: number; oneOf?: readonly string[]; optional?: boolean; /** An empty text is allowed (it clears). */ empty?: boolean }
  | { t: 'num'; min: number; max: number; int?: boolean; optional?: boolean }
  | { t: 'bool'; optional?: boolean }
  | { t: 'strs'; max: number; optional?: boolean }
  | { t: 'refs'; max: number; optional?: boolean }
  | { t: 'ref'; optional?: boolean }
  | { t: 'obj'; of: Record<string, Spec>; optional?: boolean }

export type Args = Record<string, unknown>

export interface Effect {
  added: number
  removed: number
  changed: number
  /** Plain-language line; never contains titles or paths of items. */
  note: string
  /** Exact before -> after facts computed in code ("Scene 1: 3.0 s -> 8.0 s"); the assistant's reply text is built from these. */
  facts?: string[]
}

export interface LibFacts {
  id: string
  title?: string
  tags: string[]
  favorite: boolean
  folderId: string | null
  protected: boolean
}

/** What the operations may know about the outside world; supplied by the editor from its Library snapshot. */
export interface OpsContext {
  /** Protected items may be used (the person's own actions only; false for views and the assistant). */
  allowProtected: boolean
  /** A project item for a Library item (null: not in the snapshot, e.g. its area is locked, or it is audio). */
  mediaItem(assetId: string): MediaItem | null
  lib(assetId: string): LibFacts | null
  folderExists(id: string): boolean
  /** The folder is protected (or inside a protected area): unusable as a target unless protected items may be used. */
  folderProtected(id: string): boolean
  /** Ids of the items in a collection (null: not there or locked). */
  collection(id: string): string[] | null
}

export interface OpDef {
  name: string
  description: string
  target: 'project' | 'library'
  /** Removes or merges things: needs a click in every mode, and main refuses it without a confirmed approval. Every op must declare it. */
  destructive: boolean
  params: Record<string, Spec>
  risk(args: Args): Risk
  /** Project operations: error text (plain) or null. Runs against the draft left by earlier operations. */
  check?(p: Project, args: Args, ctx: OpsContext): string | null
  apply?(d: Draft<Project>, args: Args, ctx: OpsContext): Effect
  /** Library operations: the real operation, and what undoes it (computed against the current view). */
  toLibrary?(args: Args): LibraryOp
  inverse?(args: Args, ctx: OpsContext): LibraryOp[]
  /** Operations that create something: what undoes it, once the new id is known. */
  undoCreated?(created: string): LibraryOp
  libCheck?(args: Args, ctx: OpsContext): string | null
}

export interface OpCall {
  id: string
  op: string
  args: Args
}

export interface Batch {
  v: number
  label: string
  ops: OpCall[]
}

export interface OpOutcome {
  id: string
  op: string
  ok: boolean
  error?: string
  effect?: Effect
}

export interface Plan {
  ok: boolean
  target: 'project' | 'library' | null
  outcomes: OpOutcome[]
  risk: Risk
  /** True when the source may not apply this without a person approving exactly this plan. */
  needsApproval: boolean
  /** Hash of the canonical batch plus the project revision the plan was made on. */
  hash: string
  /** Montage length before and after (project batches). */
  durationBefore: number
  durationAfter: number
  errors: string[]
}
