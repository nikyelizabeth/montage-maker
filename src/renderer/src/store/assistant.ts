import { useSyncExternalStore } from 'react'
import type { AssistantStatus } from '../../../shared/ai'
import { projectKey, type ChangeRec, type ChangeStatus, type ChatProject, type ChatSummary } from '../../../shared/assistant/chats'
import { buildProjectDigest } from '../../../shared/assistant/digest'
import { cloudErrorText, cloudTooLarge } from '../../../shared/assistant/cloudUi'
import { mayAutoApply, runSuggestLoop, subsetBatch } from '../../../shared/assistant/suggest'
import { describeGuided, isExportCheckRequest, isGuidedRequest, lengthIntent, parseLength, planGuidedOptions, planShorten, type SceneBrief } from '../../../shared/assistant/guided'
import type { MontageStyle } from '../../../shared/assistant/montagePlan'
import { hasBlocker, phraseFindings } from '../../../shared/assistant/preExport'
import { applyProjectBatch, planBatch } from '../../../shared/oplayer/plan'
import type { Batch, Plan } from '../../../shared/oplayer/types'
import { produce } from 'immer'
import { runExportChecks } from './exportChecks'
import { librarySnapshot, onForgetLibrary } from './library'
import { applyOps, approveOps, opsContext, previewOps, refreshOpsPolicy, undoLibraryOps, type OpsResult } from './ops'
import * as store from './project'
import { readMusic } from '../../../shared/music/model'
import { NO_BEATS_REASON, withGuidedCutToBeat } from './musicVideo/cutToBeatRun'
import { songBeats } from './musicVideo/songBeats'

/**
 * The assistant conversation: ONE assistant, many chats. The model decides per reply whether to answer or to propose
 * changes; a proposal is always an inline change card (Approve / Reject / Undo). The open chat lives here; every
 * finished exchange is also stored by main (the profile's data folder, encrypted when encryption is on). Everything here
 * is dropped whenever the Library is forgotten (lock, sign-out, decoy), the same moment main ends its side.
 */

export type ProposalStatus = 'pending' | 'applied' | 'rejected' | 'undone' | 'failed'

/** A proposed change shown under an assistant message: what the person ticked and what became of it. */
export interface ProposalView {
  proposal: Proposal
  status: ProposalStatus
  /** Ids of the operations still ticked. */
  selected: string[]
  /** Applied without a click ("Apply small, safe changes automatically"). */
  auto: boolean
  error?: string
  /** Guided creation in a project with content: the ways to meet the length; `option` is the chosen one (default: the first). */
  options?: { label: string; proposal: Proposal }[]
  option?: number
}

export interface ChatMessage {
  id: number
  role: 'user' | 'assistant' | 'error'
  text: string
  /** A change proposed in this session: can still be ticked, approved and undone. */
  change?: ProposalView
  /** A change from an earlier session (display only; it can no longer be applied). */
  stored?: ChangeRec
  /** The id main gave this message in the stored chat. */
  sid?: number
}

interface State {
  messages: ChatMessage[]
  busy: boolean
  chats: ChatSummary[]
  activeId: string | null
  /** The project the open chat was about (null for a new chat). */
  activeProject: ChatProject | null
  /** Title search text of the chat list. */
  query: string
}

const fresh = (): State => ({ messages: [], busy: false, chats: [], activeId: null, activeProject: null, query: '' })
let state: State = fresh()
let nextId = 1
const subs = new Set<() => void>()
const set = (s: State): void => {
  state = s
  subs.forEach((f) => f())
}

export const useAssistantChat = (): State =>
  useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => subs.delete(f)
    },
    () => state
  )

onForgetLibrary(() => set(fresh()))

/** The project the assistant is looking at now, as a chat label. */
export function currentProject(): ChatProject | null {
  const s = store.getState()
  if (!s.ready) return null
  const file = s.filePath
  const name = s.name || (file ? file.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '') : 'Untitled project')
  return { key: projectKey(file), name: name.slice(0, 80) }
}

/** True when the open chat was about another project than the one open now. */
export function chatIsAboutOther(chatProject: ChatProject | null, now: ChatProject | null): boolean {
  if (!chatProject || !now) return false
  return chatProject.key !== now.key || (!chatProject.key && chatProject.name !== now.name)
}

// ---- the chat list ----

export async function refreshChats(query = state.query): Promise<void> {
  const chats = await window.api.chats.list(query).catch(() => [] as ChatSummary[])
  set({ ...state, chats, query })
}

/** Starts an empty chat; it is stored when the first message is sent. */
export function newChat(): void {
  void window.api.assistant.clear().catch(() => {})
  set({ ...state, messages: [], busy: false, activeId: null, activeProject: null })
}
/** Kept for the lock paths and older callers. */
export const clearChat = newChat

export async function openChat(id: string): Promise<void> {
  if (state.busy || id === state.activeId) return
  const c = await window.api.chats.open(id).catch(() => null)
  if (!c) return
  void window.api.assistant.clear().catch(() => {})
  const messages: ChatMessage[] = c.messages.map((m) => ({ id: nextId++, role: m.role, text: m.text, sid: m.id, ...(m.change ? { stored: m.change } : {}) }))
  set({ ...state, messages, busy: false, activeId: c.id, activeProject: c.project })
}

export async function renameChat(id: string, title: string): Promise<void> {
  await window.api.chats.rename(id, title).catch(() => {})
  await refreshChats()
}

export async function deleteChat(id: string): Promise<void> {
  await window.api.chats.remove(id).catch(() => {})
  if (id === state.activeId) newChat()
  await refreshChats()
}

/** Stores a finished exchange in the open chat (creating the chat first when this is its first message). */
async function persist(user: string, msg: ChatMessage, change?: ChangeRec): Promise<void> {
  try {
    const project = currentProject() ?? undefined
    let id = state.activeId
    if (!id) {
      id = await window.api.chats.create(project)
      if (!id) return
      set({ ...state, activeId: id, activeProject: project ?? null })
    }
    const ids = await window.api.chats.append(id, { user, assistant: msg.text, ...(change ? { change } : {}), ...(project ? { project } : {}) })
    if (ids) set({ ...state, messages: state.messages.map((m) => (m.id === msg.id ? { ...m, sid: ids.assistant } : m)) })
    await refreshChats()
  } catch {
    /* the chat could not be stored; the conversation on screen is unaffected */
  }
}

const changeRec = (p: ProposalView): ChangeRec => ({
  label: p.proposal.batch.label || 'Proposed change',
  notes: p.proposal.plan.outcomes.map((o) => o.effect?.note ?? o.op).slice(0, 20),
  status: p.status,
  ...(p.auto ? { auto: true } : {})
})

/** The project digest for this question: protected Library items are left out unless main says the profile allows them. */
export function currentDigest(status: AssistantStatus | null): string | undefined {
  const s = store.getState()
  if (!s.ready) return undefined
  const assets = new Map((librarySnapshot()?.assets ?? []).map((a) => [a.id, a]))
  return buildProjectDigest(s.project, {
    allowProtected: status?.allowProtected === true,
    libraryItem: (id) => {
      const a = assets.get(id)
      return a ? { protected: !!a.domain || (a.storage.type === 'object' && a.storage.encrypted) } : null
    }
  })
}

/** One message to the assistant. It answers, or answers and proposes changes (shown as a change card). */
export async function sendQuestion(text: string, status: AssistantStatus | null, autoApply = false): Promise<void> {
  const q = text.trim()
  if (!q || state.busy) return
  // Two requests are handled by the app itself: "make a montage ..." (guided creation) and "is this ready to export?".
  if (isExportCheckRequest(q)) return sendExportCheck(q)
  if (isGuidedRequest(q)) return sendGuidedRequest(q, status)
  const mine = state.activeId
  set({ ...state, messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: true })
  let msg: ChatMessage
  try {
    const r = await suggestChanges(q, status, autoApply, mine)
    if (!r.ok) msg = { id: nextId++, role: 'error', text: r.message }
    else {
      const p = r.proposal
      const change: ProposalView | undefined = p ? { proposal: p, status: p.autoApplied ? 'applied' : 'pending', selected: p.batch.ops.map((o) => o.id), auto: p.autoApplied } : undefined
      if (change && p?.applied && !p.applied.ok) change.error = p.applied.error
      msg = { id: nextId++, role: 'assistant', text: r.answer, change }
    }
  } catch {
    msg = { id: nextId++, role: 'error', text: 'The assistant is not available.' }
  }
  // A lock that happened meanwhile already emptied the list; the late answer is dropped with it.
  if (!state.busy) return
  set({ ...state, messages: [...state.messages, msg], busy: false })
  if (msg.role === 'assistant') await persist(q, msg, msg.change ? changeRec(msg.change) : undefined)
}

/**
 * One question to the optional online assistant (L7b). Text only: the digest is always built WITHOUT protected items,
 * and main shows the exact outgoing text in a native dialog (Cancel is the default) before anything leaves the PC.
 */
export async function sendCloudQuestion(text: string): Promise<void> {
  const q = text.trim()
  if (!q || state.busy) return
  const digest = currentDigest(null)
  const problem = cloudTooLarge(q, digest)
  if (problem) {
    set({ ...state, messages: [...state.messages, { id: nextId++, role: 'user', text: q }, { id: nextId++, role: 'error', text: problem }], busy: false })
    return
  }
  set({ ...state, messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: true })
  let msg: ChatMessage
  try {
    const r = await window.api.cloud.ask(q, digest)
    msg = r.ok ? { id: nextId++, role: 'assistant', text: `${r.answer}\n\n(Answered online.)` } : { id: nextId++, role: 'error', text: cloudErrorText(r) }
  } catch {
    msg = { id: nextId++, role: 'error', text: 'The online assistant is not available.' }
  }
  if (!state.busy) return
  set({ ...state, messages: [...state.messages, msg], busy: false })
  if (msg.role === 'assistant') await persist(q, msg)
}

/** A change the assistant proposed that passed the dry run (shown as a change card; a safe one may be applied alone if the person allowed it). */
export interface Proposal {
  answer: string
  batch: Batch
  plan: Plan
  /** The plan is small, low risk and destructive-free and "apply automatically" is on: it was applied without a click. */
  autoApplied: boolean
  applied?: OpsResult
  /** Guided creation: the planner's batches, applied in order as one undo step. */
  guided?: GuidedExtra
}

/** `batch` of a guided proposal is a display copy of all parts (ids renumbered, not a valid single batch); `parts` is what is applied. */
export interface GuidedExtra {
  parts: Batch[]
}

export type SuggestOutcome = { ok: true; answer: string; proposal: Proposal | null } | { ok: false; message: string }

/**
 * Asks main for a reply with an optional batch, dry-runs it here, and sends back codes for up to two corrections.
 * Nothing is applied except, when the person switched on automatic applying, a small safe batch (`mayAutoApply`);
 * the rest waits for `approveChange`.
 */
export async function suggestChanges(text: string, status: AssistantStatus | null, autoApply: boolean, chatId: string | null = state.activeId): Promise<SuggestOutcome> {
  const q = text.trim()
  if (!q) return { ok: false, message: 'Type a request first.' }
  await refreshOpsPolicy()
  const api = window.api.assistant
  try {
    const r = await runSuggestLoop({
      first: () => api.suggest(chatId, q, currentDigest(status)),
      repair: (f) => api.repair(f),
      plan: (b) => previewOps(b, 'assistant')
    })
    void api.finish().catch(() => {})
    if (!r.ok) return { ok: false, message: r.message }
    if (!r.batch || !r.plan) return { ok: true, answer: r.answer, proposal: null }
    const proposal: Proposal = { answer: r.answer, batch: r.batch, plan: r.plan, autoApplied: false }
    if (mayAutoApply(r.plan, r.batch, autoApply)) {
      proposal.applied = await applyProposal(proposal)
      proposal.autoApplied = proposal.applied.ok
    }
    return { ok: true, answer: r.answer, proposal }
  } catch {
    return { ok: false, message: 'The assistant is not available.' }
  }
}

/** The person approved this proposal (or the safe-auto rule may apply it alone): main mints a single-use token, the editor redeems it and applies one undo step. */
export async function applyProposal(p: Proposal, confirmed = false): Promise<OpsResult> {
  const token = await approveOps(p.batch, 'assistant', confirmed)
  if (!token) return { ok: false, code: 'not-approved', plan: p.plan, error: 'This change could not be approved.' }
  return applyOps(p.batch, 'assistant', token)
}

// ---- guided creation (L5) and the export check (L6) ----

/** The planner's batches dry-run in order on a copy (each sees the ones before); one merged plan for the card, or the first error. */
export function mergedGuidedPlan(parts: Batch[]): { ok: true; plan: Plan; batch: Batch } | { ok: false; error: string } {
  const s = store.getState()
  const ctx = opsContext('assistant')
  let project = s.project
  const outcomes: Plan['outcomes'] = []
  const ops: Batch['ops'] = []
  let risk: Plan['risk'] = 'safe'
  const hashes: string[] = []
  for (const b of parts) {
    const p = planBatch(project, b, 'assistant', ctx, s.revision)
    if (!p.ok) return { ok: false, error: p.errors[0] ?? 'The plan does not fit the project.' }
    if (p.risk === 'review') risk = 'review'
    hashes.push(p.hash)
    for (const [i, o] of p.outcomes.entries()) {
      const id = `g${outcomes.length + 1}`
      outcomes.push({ ...o, id })
      ops.push({ ...b.ops[i], id })
    }
    project = produce(project, (d) => applyProjectBatch(d, b, ctx))
  }
  const label = parts[0]?.label.replace(/, part 1 of \d+$/, '') ?? 'Create montage'
  const plan: Plan = { ok: true, target: 'project', outcomes, risk, needsApproval: true, hash: hashes.join('+'), durationBefore: s.project.arrangement.duration, durationAfter: project.arrangement.duration, errors: [] }
  return { ok: true, plan, batch: { v: parts[0].v, label, ops } }
}

export interface GuidedForm {
  /** Seconds. */
  seconds: number
  pace: MontageStyle['pace']
  /** null: sized to the material. */
  panels: number | null
  intro: string
  outro: string
  /** Words the material must match (empty: everything). */
  only: string
  /** Snap planned scene joins (and cuts after Apply) onto the song beat grid. */
  cutToBeat?: boolean
}

const mmss = (s: number): string => (s >= 90 ? `${(s / 60).toFixed(1).replace(/\.0$/, '')} min` : `${Math.round(s)} s`)

/** Builds the plan from Library items and puts it in the chat as a change card (nothing is applied). */
function sceneBriefs(): SceneBrief[] {
  return store.getState().project.arrangement.scenes.map((x) => ({
    id: x.id,
    start: x.start,
    duration: x.duration,
    card: !!x.card,
    hasClips: x.panels.some((p) => p.clips.length > 0),
    name: x.name,
    template: x.card?.template,
    locked: !!x.card?.owner?.lock.includes('remove')
  }))
}

function guidedMessage(request: string, status: AssistantStatus | null, g: { modelSeconds?: number | null; style?: Partial<MontageStyle>; onlyTags?: string[] }): ChatMessage {
  const s = store.getState()
  if (!s.ready) return { id: nextId++, role: 'error', text: 'Open a project first; the montage is added to it.' }
  const items = librarySnapshot()?.assets ?? []
  const a = s.project.arrangement
  const scenes = sceneBriefs()
  const input = { request, ...g, items, allowProtected: status?.allowProtected === true, existing: { cardIds: a.scenes.map((x) => x.id), duration: a.duration, scenes } }
  const intent = lengthIntent(request)
  if (intent === 'shorter') {
    const secs = parseLength(request) ?? 0
    const r = planShorten(scenes, secs)
    if (!r.ok) return { id: nextId++, role: 'error', text: r.message }
    const merged = mergedGuidedPlan(r.batches)
    if (!merged.ok) return { id: nextId++, role: 'error', text: `The change could not be built: ${merged.error}` }
    const proposal: Proposal = { answer: '', batch: merged.batch, plan: merged.plan, autoApplied: false, guided: { parts: r.batches } }
    return { id: nextId++, role: 'assistant', text: r.text, change: { proposal, status: 'pending', selected: merged.batch.ops.map((o) => o.id), auto: false } }
  }
  // "N longer" = N more seconds in the whole: rebuild to current + N, or add N at the end.
  const more = parseLength(request) ?? undefined
  const res = planGuidedOptions(input, intent, intent === 'longer' && more ? { total: a.duration + more, more } : {})
  if (!res.ok) return { id: nextId++, role: 'error', text: res.message }
  const options: { label: string; proposal: Proposal; text: string }[] = []
  for (const o of res.options) {
    const merged = mergedGuidedPlan(o.plan.batches)
    if (!merged.ok) {
      if (options.length === 0 && o === res.options[0] && res.options.length === 1) return { id: nextId++, role: 'error', text: `The montage could not be built: ${merged.error}` }
      continue
    }
    options.push({ label: o.label, text: describeGuided(o.plan), proposal: { answer: '', batch: merged.batch, plan: merged.plan, autoApplied: false, guided: { parts: o.plan.batches } } })
  }
  if (!options.length) return { id: nextId++, role: 'error', text: 'The montage could not be built for the project as it is.' }
  const first = options[0]
  const multi = options.length > 1
  const text = multi ? `The project is ${a.duration.toFixed(1)} s now. Choose how to meet the length below; the length line shows the result. Either choice is one undo step.` : first.text
  return {
    id: nextId++,
    role: 'assistant',
    text,
    change: { proposal: first.proposal, status: 'pending', selected: first.proposal.batch.ops.map((o) => o.id), auto: false, ...(multi ? { options: options.map(({ label, proposal }) => ({ label, proposal })), option: 0 } : {}) }
  }
}

/** Picks one of the card's options (before Apply). */
export function chooseOption(msgId: number, index: number): void {
  patchChange(msgId, (c) => {
    const o = c.options?.[index]
    return c.status !== 'pending' || !o ? c : { ...c, proposal: o.proposal, option: index, selected: o.proposal.batch.ops.map((x) => x.id), error: undefined }
  })
}

async function finishGuided(userText: string, msg: ChatMessage): Promise<void> {
  if (!state.busy) return // a lock meanwhile emptied the chat
  set({ ...state, messages: [...state.messages, msg], busy: false })
  if (msg.role === 'assistant') await persist(userText, msg, msg.change ? changeRec(msg.change) : undefined)
}

/** "Make it about 10 minutes from my beach clips": the model chooses the style (JSON only); the app picks material and builds the plan. */
export async function sendGuidedRequest(text: string, status: AssistantStatus | null): Promise<void> {
  const q = text.trim()
  if (!q || state.busy) return
  set({ ...state, messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: true })
  let msg: ChatMessage
  try {
    await refreshOpsPolicy()
    if (lengthIntent(q) === 'shorter') {
      await finishGuided(q, guidedMessage(q, status, {}))
      return
    }
    const r = await window.api.assistant.guidedStyle(q)
    // Without a usable model reply the plan still works from the person's own words (length) with the default style.
    msg = guidedMessage(q, status, r.ok ? { modelSeconds: r.targetSeconds, style: r.style, onlyTags: r.onlyTags } : {})
    if (!r.ok && msg.role === 'assistant') msg = { ...msg, text: `${msg.text} (The assistant could not choose a style, so the default one was used.)` }
  } catch {
    msg = { id: nextId++, role: 'error', text: 'The montage could not be planned.' }
  }
  await finishGuided(q, msg)
}

/** Song tempo-map beats for guided cut-to-beat (same source as the Music Video assists bar). Empty without a song map. */
function projectSongBeats(): { beats: number[]; perBar: number } {
  const p = store.getState().project
  const r = readMusic(p.music)
  if (r.status !== 'ok') return { beats: [], perBar: 4 }
  return songBeats(r.section, Math.max(p.arrangement.duration, 1))
}

/** The no-model path: a small form (length, style, panels) straight to the planner. Works before the model is downloaded. */
export async function sendGuidedForm(f: GuidedForm, status: AssistantStatus | null): Promise<void> {
  if (state.busy) return
  const only = f.only.split(/[,;]/).map((x) => x.trim()).filter(Boolean).slice(0, 6)
  const q = `Make a ${mmss(f.seconds)} montage, ${f.pace} pace${f.panels ? `, ${f.panels} panel${f.panels === 1 ? '' : 's'}` : ''}${only.length ? `, from “${only.join(', ')}”` : ''}${f.cutToBeat ? ', cut to the beat' : ''}.`
  set({ ...state, messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: true })
  let msg: ChatMessage
  try {
    await refreshOpsPolicy()
    const style: Partial<MontageStyle> = { pace: f.pace, panels: f.panels, intro: f.intro.trim().slice(0, 60), outro: f.outro.trim().slice(0, 60) }
    msg = guidedMessage(`${f.seconds} seconds`, status, { style, onlyTags: only })
    if (f.cutToBeat && msg.role === 'assistant' && msg.change) {
      const { beats, perBar } = projectSongBeats()
      if (!beats.length) {
        msg = { id: nextId++, role: 'error', text: `${NO_BEATS_REASON} Turn off “Cut to the beat”, or add a song with a tempo map first.` }
      } else {
        const fps = store.getState().project.render.fps || 30
        const patch = (parts: Batch[]): Batch[] => withGuidedCutToBeat(parts, beats, perBar, fps)
        const c = msg.change
        const parts = c.proposal.guided?.parts ? patch(c.proposal.guided.parts) : patch([c.proposal.batch])
        const merged = mergedGuidedPlan(parts)
        if (!merged.ok) msg = { id: nextId++, role: 'error', text: `The beat-aligned montage could not be built: ${merged.error}` }
        else {
          const proposal = { ...c.proposal, batch: merged.batch, plan: merged.plan, guided: { parts } }
          msg = {
            ...msg,
            text: `${msg.text} Scene joins snap to the song beats; Apply is still one undo step.`,
            change: { ...c, proposal, selected: merged.batch.ops.map((o) => o.id) }
          }
        }
      }
    }
  } catch {
    msg = { id: nextId++, role: 'error', text: 'The montage could not be planned.' }
  }
  await finishGuided(q, msg)
}

/** "Is this ready to export?": the L6 checks in plain words (no model; the facts come from the project). */
export async function sendExportCheck(text: string): Promise<void> {
  const q = text.trim()
  if (!q || state.busy) return
  set({ ...state, messages: [...state.messages, { id: nextId++, role: 'user', text: q }], busy: true })
  let msg: ChatMessage
  const s = store.getState()
  if (!s.ready) msg = { id: nextId++, role: 'error', text: 'Open a project first.' }
  else {
    try {
      const r = await runExportChecks(s.project)
      msg = { id: nextId++, role: 'assistant', text: `${phraseFindings(r.findings)}${hasBlocker(r.findings) ? '' : '\nYou can fix some of these in the export dialog (Before you export).'}` }
    } catch {
      msg = { id: nextId++, role: 'error', text: 'The checks could not be run.' }
    }
  }
  await finishGuided(q, msg)
}

/** Applies a guided proposal: each part is approved (by this click) and applied in order; all parts share one undo step, and a failure takes back what was applied. */
async function applyGuided(p: Proposal): Promise<OpsResult> {
  const parts = p.guided!.parts
  const group = `guided-${Date.now()}-${nextId}`
  let last: OpsResult | null = null
  for (const [i, b] of parts.entries()) {
    const token = await approveOps(b, 'assistant', true)
    const r = token ? await applyOps(b, 'assistant', token, group) : ({ ok: false, code: 'not-approved', plan: p.plan, error: 'This change could not be approved.' } as OpsResult)
    if (!r.ok) {
      if (i > 0) store.undo()
      return r
    }
    last = r
  }
  return last ?? { ok: false, code: 'invalid', plan: p.plan, error: 'The plan is empty.' }
}

const patchChange = (id: number, f: (c: ProposalView) => ProposalView): void =>
  set({ ...state, messages: state.messages.map((m) => (m.id === id && m.change ? { ...m, change: f(m.change) } : m)) })

/** Tells main how the change ended (the stored card shows it after a restart). */
function saveStatus(msgId: number, status: ChangeStatus): void {
  const m = state.messages.find((x) => x.id === msgId)
  if (m?.sid !== undefined && state.activeId) void window.api.chats.setChange(state.activeId, m.sid, status).catch(() => {})
}

export function toggleOp(msgId: number, opId: string): void {
  patchChange(msgId, (c) => (c.status !== 'pending' ? c : { ...c, selected: c.selected.includes(opId) ? c.selected.filter((x) => x !== opId) : [...c.selected, opId] }))
}

export function rejectChange(msgId: number): void {
  patchChange(msgId, (c) => (c.status === 'pending' ? { ...c, status: 'rejected' } : c))
  saveStatus(msgId, 'rejected')
}

/** Applies the ticked operations: the subset is dry-run again here (an unticked op may have been needed by a later one), then approved by main and applied as one undo step. */
export async function approveChange(msgId: number): Promise<void> {
  const m = state.messages.find((x) => x.id === msgId)
  const c = m?.change
  if (!c || c.status !== 'pending') return
  const fail = (error: string): void => patchChange(msgId, (x) => ({ ...x, error }))
  if (c.proposal.guided) {
    await refreshOpsPolicy()
    const re = mergedGuidedPlan(c.proposal.guided.parts)
    if (!re.ok) return fail('The project changed since this was planned. Ask again to plan it for the project as it is now.')
    const r = await applyGuided(c.proposal)
    if (r.ok) {
      patchChange(msgId, (x) => ({ ...x, status: 'applied', error: undefined, proposal: { ...x.proposal, plan: re.plan, applied: r } }))
      saveStatus(msgId, 'applied')
    } else fail(r.error)
    return
  }
  const sub = subsetBatch(c.proposal.batch, new Set(c.selected))
  if (!sub) return fail('Tick at least one change, or reject all.')
  await refreshOpsPolicy()
  const plan = previewOps(sub, 'assistant')
  if (!plan.ok) return fail('These changes do not work without the ones you unticked, or the project changed meanwhile.')
  const r = await applyProposal({ ...c.proposal, batch: sub, plan }, true) // the person clicked Apply on exactly these operations
  if (r.ok) {
    patchChange(msgId, (x) => ({ ...x, status: 'applied', error: undefined, proposal: { ...x.proposal, batch: sub, plan, applied: r } }))
    saveStatus(msgId, 'applied')
  } else fail(r.error)
}

/** Takes back an applied proposal: project batches with the normal undo, Library batches with their inverse journal. */
export async function undoChange(msgId: number): Promise<void> {
  const c = state.messages.find((x) => x.id === msgId)?.change
  if (!c || c.status !== 'applied') return
  let ok = true
  if (c.proposal.plan.target === 'library') ok = await undoLibraryOps()
  else store.undo()
  patchChange(msgId, (x) => (ok ? { ...x, status: 'undone', error: undefined } : { ...x, error: 'This could not be undone.' }))
  if (ok) saveStatus(msgId, 'undone')
}

export function stopAnswer(): void {
  void window.api.assistant.cancel().catch(() => {})
}
