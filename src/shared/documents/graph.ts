/**
 * Documents graph helpers (DOC-graph-versions): wiki backlinks, task checkboxes, cycle-safe link sync.
 * Pure: no I/O. Index and wiki targets stay inside the project documents block (encrypted with protected
 * projects). Never compares equality across profiles (S1). Reuses SA4 `wouldCreateCycle` / `addLink`.
 */
import {
  addLink,
  wouldCreateCycle,
  type AssetLink,
  type DocumentRecord,
  type DocumentSet,
  type LinkMode
} from './model'
import type { ProjectDocumentsBlock } from './projectDocuments'

/** Wiki note link: `[[doc]]`, `[[doc#heading]]`, optional `@pinned=N` / `@live`, optional `|label`. Skips `[[tc:…]]` / `[[sec:…]]` / `[[chord:…]]`. */
export interface WikiLink {
  index: number
  length: number
  /** Raw target token (id or display name). */
  target: string
  heading?: string
  mode: LinkMode
  pinnedVersion?: number
  label: string
}

const WIKI =
  /\[\[(?!tc:|sec:|chord:)([^\]|#\n]{1,120})(?:#([^\]|\n]{1,120}))?(?:@(live|pinned|frozen)(?:=(\d{1,6}))?)?(?:\|([^\]\n]{0,120}))?\]\]/g

export function extractWikiLinks(text: string): WikiLink[] {
  const out: WikiLink[] = []
  for (const m of text.matchAll(WIKI)) {
    const target = (m[1] ?? '').trim()
    if (!target) continue
    const heading = (m[2] ?? '').trim() || undefined
    const mode = (m[3] as LinkMode | undefined) ?? 'live'
    const pinnedVersion = m[4] !== undefined ? Number(m[4]) : undefined
    const label = (m[5] ?? '').trim() || (heading ? `${target}#${heading}` : target)
    out.push({
      index: m.index ?? 0,
      length: m[0].length,
      target,
      ...(heading ? { heading } : {}),
      mode,
      ...(pinnedVersion !== undefined ? { pinnedVersion } : {}),
      label
    })
  }
  return out
}

export function buildWikiLink(target: string, opts?: { heading?: string; mode?: LinkMode; pinnedVersion?: number; label?: string }): string {
  const t = target.replace(/[\]|#\n]/g, ' ').trim()
  const heading = (opts?.heading ?? '').replace(/[\]|\n]/g, ' ').trim()
  const mode = opts?.mode ?? 'live'
  const modePart =
    mode === 'live' ? '' : mode === 'pinned' && opts?.pinnedVersion !== undefined ? `@pinned=${opts.pinnedVersion}` : `@${mode}`
  const label = (opts?.label ?? '').replace(/[\]\n|]/g, ' ').trim()
  return `[[${t}${heading ? `#${heading}` : ''}${modePart}${label ? `|${label}` : ''}]]`
}

/** Resolve a wiki target to a document in the same profile (id first, then case-insensitive name). */
export function resolveWikiTarget(
  set: DocumentSet,
  from: DocumentRecord,
  target: string
): DocumentRecord | undefined {
  const byId = set.documents.find((d) => d.id === target)
  if (byId) {
    if (byId.profileId !== from.profileId && !(byId.shared && byId.kind === 'preset-template')) return undefined
    return byId
  }
  const want = target.trim().toLowerCase()
  return set.documents.find(
    (d) =>
      d.profileId === from.profileId &&
      d.id !== from.id &&
      d.name.trim().toLowerCase() === want
  )
}

export interface BacklinkHit {
  fromId: string
  fromName: string
  toId: string
  heading?: string
  mode: LinkMode
  /** True when the hit came from a wiki mention in text (may not yet be an AssetLink). */
  viaWiki: boolean
  /** Offset in the source document body when viaWiki. */
  index?: number
}

/** Inbound links for one document, same profile only. Built in memory from the project block — never a shared disk cache. */
export function backlinksFor(block: ProjectDocumentsBlock, documentId: string): BacklinkHit[] {
  const target = block.set.documents.find((d) => d.id === documentId)
  if (!target) return []
  const hits: BacklinkHit[] = []
  const seen = new Set<string>()

  for (const d of block.set.documents) {
    if (d.profileId !== target.profileId) continue
    for (const l of d.links) {
      if (l.to !== documentId) continue
      const key = `asset:${l.id}`
      if (seen.has(key)) continue
      seen.add(key)
      hits.push({
        fromId: d.id,
        fromName: d.name,
        toId: documentId,
        mode: l.mode,
        viaWiki: l.id.startsWith('wiki:')
      })
    }
  }

  for (const d of block.set.documents) {
    if (d.profileId !== target.profileId) continue
    if (d.kind !== 'text-document' && d.kind !== 'script-document') continue
    const body = block.bodies[d.id]
    if (!body) continue
    for (const w of extractWikiLinks(body.text)) {
      const resolved = resolveWikiTarget(block.set, d, w.target)
      if (!resolved || resolved.id !== documentId) continue
      const key = `wiki:${d.id}:${w.index}`
      if (seen.has(key)) continue
      seen.add(key)
      hits.push({
        fromId: d.id,
        fromName: d.name,
        toId: documentId,
        ...(w.heading ? { heading: w.heading } : {}),
        mode: w.mode,
        viaWiki: true,
        index: w.index
      })
    }
  }
  return hits
}

const WIKI_LINK_PREFIX = 'wiki:'

/** Stable AssetLink id for a wiki edge (rename-safe: uses document ids). */
export function wikiLinkId(fromId: string, toId: string, heading?: string): string {
  return `${WIKI_LINK_PREFIX}${fromId}>${toId}${heading ? `#${heading}` : ''}`
}

/**
 * Replace wiki-derived AssetLinks on `fromId` from its body. Refuses cycle-forming edges
 * (existing SA4 validators). Non-wiki links on the document are preserved.
 */
export function syncWikiLinks(
  block: ProjectDocumentsBlock,
  fromId: string
): { block: ProjectDocumentsBlock; refused: string[] } {
  const doc = block.set.documents.find((d) => d.id === fromId)
  const body = block.bodies[fromId]
  if (!doc || !body || (doc.kind !== 'text-document' && doc.kind !== 'script-document')) {
    return { block, refused: ['missing-document'] }
  }
  const keep = doc.links.filter((l) => !l.id.startsWith(WIKI_LINK_PREFIX))
  let set: DocumentSet = {
    ...block.set,
    documents: block.set.documents.map((d) => (d.id === fromId ? { ...d, links: keep } : d))
  }
  const refused: string[] = []
  const added = new Set<string>()
  for (const w of extractWikiLinks(body.text)) {
    const target = resolveWikiTarget(set, doc, w.target)
    if (!target) {
      refused.push(`missing:${w.target}`)
      continue
    }
    if (w.mode === 'pinned' && w.pinnedVersion === undefined) {
      refused.push(`invalid-pinned:${w.target}`)
      continue
    }
    const id = wikiLinkId(fromId, target.id, w.heading)
    if (added.has(id)) continue
    if (wouldCreateCycle(set, fromId, target.id, w.mode)) {
      refused.push(`cycle:${fromId}->${target.id}`)
      continue
    }
    const link: AssetLink = {
      id,
      from: fromId,
      to: target.id,
      mode: w.mode,
      ...(w.mode === 'pinned' && w.pinnedVersion !== undefined ? { pinnedVersion: w.pinnedVersion } : {})
    }
    const r = addLink(set, link)
    if ('refused' in r) {
      refused.push(`${r.refused}:${fromId}->${target.id}`)
      continue
    }
    set = r.set
    added.add(id)
  }
  return { block: { ...block, set }, refused }
}

// ---------------------------------------------------------------------------------------------- tasks

export type TaskPriority = 'low' | 'medium' | 'high'

export interface DocTask {
  index: number
  length: number
  line: number
  done: boolean
  text: string
  due?: string
  assignee?: string
  priority?: TaskPriority
}

const TASK_LINE = /^(\s*)- \[([ xX])\] (.+)$/

/** Parse GitHub-style checkboxes; optional trailing `{due:YYYY-MM-DD}` `{assignee:…}` `{priority:low|medium|high}`. */
export function extractTasks(text: string): DocTask[] {
  const out: DocTask[] = []
  let offset = 0
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const m = TASK_LINE.exec(line)
    if (m) {
      const raw = m[3]
      const meta = parseTaskMeta(raw)
      out.push({
        index: offset,
        length: line.length,
        line: i,
        done: m[2].toLowerCase() === 'x',
        text: meta.text,
        ...(meta.due ? { due: meta.due } : {}),
        ...(meta.assignee ? { assignee: meta.assignee } : {}),
        ...(meta.priority ? { priority: meta.priority } : {})
      })
    }
    offset += line.length + 1
  }
  return out
}

function parseTaskMeta(raw: string): { text: string; due?: string; assignee?: string; priority?: TaskPriority } {
  let text = raw
  let due: string | undefined
  let assignee: string | undefined
  let priority: TaskPriority | undefined
  text = text.replace(/\s*\{due:(\d{4}-\d{2}-\d{2})\}\s*/gi, (_, d: string) => {
    due = d
    return ' '
  })
  text = text.replace(/\s*\{assignee:([^}]{1,80})\}\s*/gi, (_, a: string) => {
    assignee = a.trim()
    return ' '
  })
  text = text.replace(/\s*\{priority:(low|medium|high)\}\s*/gi, (_, p: string) => {
    priority = p.toLowerCase() as TaskPriority
    return ' '
  })
  return { text: text.replace(/\s+/g, ' ').trim(), ...(due ? { due } : {}), ...(assignee ? { assignee } : {}), ...(priority ? { priority } : {}) }
}

function formatTaskLine(task: Pick<DocTask, 'done' | 'text' | 'due' | 'assignee' | 'priority'>, indent = ''): string {
  const bits = [task.text]
  if (task.due) bits.push(`{due:${task.due}}`)
  if (task.assignee) bits.push(`{assignee:${task.assignee.replace(/[{}]/g, '')}}`)
  if (task.priority) bits.push(`{priority:${task.priority}}`)
  return `${indent}- [${task.done ? 'x' : ' '}] ${bits.join(' ')}`
}

/** Toggle the checkbox at task index (0-based among extracted tasks). */
export function toggleTaskInText(text: string, taskIndex: number): string | { refused: string } {
  const tasks = extractTasks(text)
  const t = tasks[taskIndex]
  if (!t) return { refused: 'missing-task' }
  const indent = /^\s*/.exec(text.slice(t.index, t.index + t.length))?.[0] ?? ''
  const next = formatTaskLine({ ...t, done: !t.done }, indent)
  return text.slice(0, t.index) + next + text.slice(t.index + t.length)
}

/** Insert a new open task after `atOffset` (or at end). */
export function insertTaskInText(text: string, title: string, atOffset?: number): string {
  const clean = title.replace(/\n/g, ' ').trim() || 'Task'
  const line = formatTaskLine({ done: false, text: clean })
  if (atOffset === undefined || atOffset >= text.length) {
    const sep = !text ? '' : text.endsWith('\n') ? '' : '\n'
    return `${text}${sep}${line}\n`
  }
  const before = text.slice(0, atOffset)
  const after = text.slice(atOffset)
  const nl = before.endsWith('\n') || before.length === 0 ? '' : '\n'
  return `${before}${nl}${line}\n${after}`
}

/** Project-wide open/done tasks (same profile as `profileId`). */
export function aggregateTasks(
  block: ProjectDocumentsBlock,
  profileId: string
): Array<DocTask & { documentId: string; documentName: string }> {
  const out: Array<DocTask & { documentId: string; documentName: string }> = []
  for (const d of block.set.documents) {
    if (d.profileId !== profileId) continue
    if (d.kind !== 'text-document' && d.kind !== 'script-document') continue
    const body = block.bodies[d.id]
    if (!body) continue
    for (const t of extractTasks(body.text)) {
      out.push({ ...t, documentId: d.id, documentName: d.name })
    }
  }
  return out
}
