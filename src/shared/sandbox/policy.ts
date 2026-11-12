// RH-2 untrusted-code boundary policy (docs/security/plugin-threat-model.md). Pure: no I/O, no Electron, no Node.
// One contract for VST3 plugins, OpenFX, extensions and browser sources: trust level, revocable network allow,
// grants, quarantine and the protected-project restriction. launchPolicy() is the exact request the native
// launcher/broker (native/audio-service/src/Sandbox.h) consumes; browser sources map it onto their session instead.

export type SandboxSubjectKind = 'vst3' | 'ofx' | 'extension' | 'browser-source'
export type TrustLevel = 'sandboxed' | 'trusted' | 'blocked'
/** Project setting. Protected projects default to 'sandboxed-only'; 'any' is refused for protected projects. */
export type ProjectPluginPolicy = 'sandboxed-only' | 'built-in-only' | 'any'

export interface Quarantine { reason: 'crash' | 'violation'; at: string; detail: string }

export interface SandboxSubject {
  id: string
  kind: SandboxSubjectKind
  name: string
  /** Shown as "unknown" / "unsigned" when absent; never hidden. */
  vendor?: string
  signer?: string
  /** Hash of the loaded binary; a network allow is bound to it (an updated binary asks again). */
  binaryHash: string
  trust: TrustLevel
  network: { binaryHash: string } | null
  /** The plugin's own data/preset folders. */
  dataRoots: string[]
  /** Folders the user explicitly granted (e.g. a sample library). */
  grants: string[]
  quarantine: Quarantine | null
  memoryLimitMb: number
}

export const DEFAULT_MEMORY_LIMIT_MB = 2048
export const MIN_MEMORY_LIMIT_MB = 64
export const MAX_MEMORY_LIMIT_MB = 16384
export const TRUSTED_WARNING =
  'Trusted plugins run without the sandbox: they can read your files and use the network. Only trust plugins from vendors you trust.'

export function newSubject(input: { id: string; kind: SandboxSubjectKind; name: string; binaryHash: string; vendor?: string; signer?: string; dataRoots?: string[]; memoryLimitMb?: number }): SandboxSubject {
  if (!input.id || !input.binaryHash) throw new Error('sandbox subject needs an id and a binary hash')
  return {
    id: input.id,
    kind: input.kind,
    name: input.name,
    vendor: input.vendor,
    signer: input.signer,
    binaryHash: input.binaryHash,
    trust: 'sandboxed',
    network: null,
    dataRoots: (input.dataRoots ?? []).map(normalizeWinPath).filter((p): p is string => p !== null),
    grants: [],
    quarantine: null,
    memoryLimitMb: clampMemory(input.memoryLimitMb ?? DEFAULT_MEMORY_LIMIT_MB),
  }
}

export function clampMemory(mb: number): number {
  if (!Number.isFinite(mb)) return DEFAULT_MEMORY_LIMIT_MB
  return Math.min(MAX_MEMORY_LIMIT_MB, Math.max(MIN_MEMORY_LIMIT_MB, Math.round(mb)))
}

/** Explicit elevation: refused unless the caller passes back the exact warning the user confirmed. */
export function elevateToTrusted(s: SandboxSubject, confirmedWarning: string): SandboxSubject {
  if (confirmedWarning !== TRUSTED_WARNING) throw new Error('elevating to Trusted needs the confirmed warning')
  return { ...s, trust: 'trusted' }
}
export function setSandboxed(s: SandboxSubject): SandboxSubject { return { ...s, trust: 'sandboxed' } }
export function setBlocked(s: SandboxSubject): SandboxSubject { return { ...s, trust: 'blocked' } }

/**
 * Network-allow prompt (threat model 5/5.1, RH-2c). Must say local services are reachable: a network-allowed plugin runs
 * as a plain AppContainer + internetClient, which reaches loopback listeners on this computer. The launcher's WFP
 * loopback block needs an administrator token (measured 2026-11-11: refused unelevated, code 5), so Mirage cannot
 * promise it. Show `loopbackStatusText(launched.loopbackBlocked)` from the actual launch result, never an assumption.
 */
export const NETWORK_ALLOW_WARNING =
  'This plugin will be able to send data anywhere on the internet and to reach services running on this computer (local web servers, developer tools, other apps’ local connections). It still cannot read your files. Only allow plugins from vendors you trust. You can turn this off at any time.'
export function loopbackStatusText(loopbackBlocked: boolean): string {
  return loopbackBlocked ? 'Services on this computer are blocked for this plugin.' : 'Services on this computer are reachable by this plugin.'
}
/** Explicit allow: refused unless the caller passes back the exact prompt the user confirmed. Bound to the current binary. */
export function allowNetwork(s: SandboxSubject, confirmedWarning: string): SandboxSubject {
  if (confirmedWarning !== NETWORK_ALLOW_WARNING) throw new Error('allowing network needs the confirmed warning')
  return { ...s, network: { binaryHash: s.binaryHash } }
}
export function revokeNetwork(s: SandboxSubject): SandboxSubject { return { ...s, network: null } }
/** True only while the remembered allow belongs to the current binary. */
export function networkAllowed(s: SandboxSubject): boolean { return s.network !== null && s.network.binaryHash === s.binaryHash }
/** A new binary (update) keeps trust settings but drops the network allow and clears nothing else. */
export function updateBinary(s: SandboxSubject, binaryHash: string): SandboxSubject {
  if (!binaryHash) throw new Error('binary hash required')
  return { ...s, binaryHash, network: s.network && s.network.binaryHash === binaryHash ? s.network : null }
}

/** Refused at grant time when the folder is a drive root, or is inside / contains a deny root (Mirage data, keys, projects). */
export function grantFolder(s: SandboxSubject, folder: string, denyRoots: string[]): SandboxSubject {
  const p = normalizeWinPath(folder)
  if (p === null) throw new Error('not an absolute local path')
  if (isDriveRoot(p)) throw new Error('a whole drive cannot be granted')
  if (denyRoots.some((d) => isPathInside(d, p) || isPathInside(p, d))) throw new Error('this folder holds or is inside Montage Mirage data or a project folder')
  return s.grants.includes(p) ? s : { ...s, grants: [...s.grants, p] }
}
export function revokeFolder(s: SandboxSubject, folder: string): SandboxSubject {
  const p = normalizeWinPath(folder)
  return { ...s, grants: s.grants.filter((g) => g !== p) }
}

export function recordCrash(s: SandboxSubject, detail: string, at: string): SandboxSubject {
  return { ...s, quarantine: { reason: 'crash', at, detail } }
}
export function recordViolation(s: SandboxSubject, detail: string, at: string): SandboxSubject {
  return { ...s, quarantine: { reason: 'violation', at, detail } }
}
export function releaseQuarantine(s: SandboxSubject): SandboxSubject { return { ...s, quarantine: null } }

export interface LoadContext {
  protectedProject: boolean
  projectPolicy: ProjectPluginPolicy
  /** A profile with protected media is unlocked in this session: keys/protected audio live in host memory, so Trusted is refused. */
  protectedSessionUnlocked: boolean
  /** Never reachable through the broker: Mirage user data (profiles, keys), project folders, staging. */
  denyRoots: string[]
}

export interface LaunchPolicy {
  sandboxed: boolean
  /** AppContainer name (sandboxed only); stable per subject id, <= 64 chars, [A-Za-z0-9.]. */
  containerName: string | null
  capabilities: Array<'internetClient'>
  /**
   * Less-Privileged AppContainer (sandboxed only). Measured 2026-11-11 (mm-sandbox-test, Windows 11 build 26300): an
   * LPAC token cannot even create a socket, with or without internetClient, so a network-allowed plugin runs as a plain
   * AppContainer + internetClient. That mode also reaches 127.0.0.1 listeners (threat model T3 gap); files, host
   * process, children and memory stay contained. Offline sandboxed plugins always run LPAC. The native launcher tries a
   * dynamic WFP loopback block in that mode and reports `loopbackBlocked` (RH-2c; needs admin, see NETWORK_ALLOW_WARNING).
   */
  lessPrivileged: boolean
  /**
   * Named capabilities added to an LPAC token (DAW-E3c/E3c2, threat model 5.3): a plugin DLL with an embedded manifest
   * makes the loader read HKLM SideBySide, which an LPAC cannot without `registryRead`. Only sandboxed LPAC vst3
   * subjects get it (plugin host and scanner child); never Trusted, never the plain-AppContainer network mode. The native
   * allow-list in Sandbox.h (registryRead only, LPAC only) remains the enforcement.
   */
  lpacCapabilities: Array<'registryRead'>
  grantRoots: string[]
  denyRoots: string[]
  memoryLimitMb: number
  allowChildProcesses: boolean
}

export type LoadDecision = { load: true; launch: LaunchPolicy } | { load: false; reason: string }

/** Effective policy for a project: protected projects can never be 'any'. */
export function effectiveProjectPolicy(protectedProject: boolean, policy: ProjectPluginPolicy | undefined): ProjectPluginPolicy {
  if (!protectedProject) return policy ?? 'any'
  return policy === 'built-in-only' ? 'built-in-only' : 'sandboxed-only'
}

export function loadDecision(s: SandboxSubject, ctx: LoadContext): LoadDecision {
  if (s.trust === 'blocked') return { load: false, reason: 'blocked' }
  if (s.quarantine) return { load: false, reason: `quarantined after ${s.quarantine.reason}` }
  const policy = effectiveProjectPolicy(ctx.protectedProject, ctx.projectPolicy)
  if (policy === 'built-in-only') return { load: false, reason: 'this project allows built-in processors only' }
  if (policy === 'sandboxed-only' && s.trust !== 'sandboxed') return { load: false, reason: 'Trusted plugins are not allowed in this protected project' }
  if (s.trust === 'trusted' && ctx.protectedSessionUnlocked) return { load: false, reason: 'Trusted plugins are not loaded while a protected profile is unlocked' }
  return { load: true, launch: launchPolicy(s, ctx) }
}

export function launchPolicy(s: SandboxSubject, ctx: LoadContext): LaunchPolicy {
  const denyRoots = uniq(ctx.denyRoots.map(normalizeWinPath).filter((p): p is string => p !== null))
  // A grant inside (or equal to) a deny root is dropped; the broker also checks deny first.
  const grantRoots = uniq([...s.dataRoots, ...s.grants]).filter((g) => !denyRoots.some((d) => isPathInside(d, g)))
  const sandboxed = s.trust === 'sandboxed'
  const net = networkAllowed(s) && !ctx.protectedProject
  return {
    sandboxed,
    containerName: sandboxed ? containerNameFor(s.id, s.binaryHash) : null,
    capabilities: sandboxed && net ? ['internetClient'] : [],
    lessPrivileged: sandboxed && !net,
    lpacCapabilities: sandboxed && !net && s.kind === 'vst3' ? ['registryRead'] : [],
    grantRoots,
    denyRoots,
    memoryLimitMb: clampMemory(s.memoryLimitMb),
    allowChildProcesses: !sandboxed,
  }
}

/** Broker decision for Electron-side consumers (browser sources, extensions). The native broker re-checks the final path of the opened handle. */
export function brokerAllows(policy: Pick<LaunchPolicy, 'grantRoots' | 'denyRoots'>, requested: string): boolean {
  const p = normalizeWinPath(requested)
  if (p === null) return false
  if (policy.denyRoots.some((d) => isPathInside(d, p))) return false
  return policy.grantRoots.some((g) => isPathInside(g, p))
}

/** One container per plugin AND binary: an update never inherits the previous binary's container storage or network allow. */
export function containerNameFor(id: string, binaryHash: string): string {
  // FNV-1a 64-bit over UTF-16 code units: stable, pure, no crypto dependency (naming only, not a security property).
  const key = `${id}\u0000${binaryHash}`
  let h = 0xcbf29ce484222325n
  for (let i = 0; i < key.length; i++) {
    h ^= BigInt(key.charCodeAt(i))
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn
  }
  return `MontageMirage.Plugin.${h.toString(16).padStart(16, '0')}`
}

// ---- Stale containers ----
// Windows cannot list one app's AppContainer profiles, so the store remembers every container name it launched
// (`knownContainers`). Names of current subjects are kept whatever their trust or quarantine state (their container
// storage holds the plugin's settings); everything else is stale: an older binary hash (update) or a removed plugin.

export const MAX_KNOWN_CONTAINERS = 4096
const CONTAINER_NAME = /^MontageMirage\.[A-Za-z0-9.]{1,50}$/

/** Remembered names that no current subject uses; pass them to the native removeStaleContainers. */
export function staleContainerNames(subjects: SandboxSubject[], previousNames: string[]): string[] {
  const keep = new Set(subjects.map((s) => containerNameFor(s.id, s.binaryHash)))
  return uniq(previousNames.filter((n) => CONTAINER_NAME.test(n) && !keep.has(n)))
}

/** The list to persist BEFORE a launch: previous names plus every current subject's name (so nothing leaks unremembered). */
export function rememberContainerNames(subjects: SandboxSubject[], previousNames: string[]): string[] {
  const all = uniq([...previousNames.filter((n) => CONTAINER_NAME.test(n)), ...subjects.map((s) => containerNameFor(s.id, s.binaryHash))])
  // Over the cap: keep current subjects' names first (never forget a live container), then the newest remembered.
  if (all.length <= MAX_KNOWN_CONTAINERS) return all
  const live = new Set(subjects.map((s) => containerNameFor(s.id, s.binaryHash)))
  const old = all.filter((n) => !live.has(n))
  return [...old.slice(Math.max(0, old.length - (MAX_KNOWN_CONTAINERS - live.size))), ...live].slice(-MAX_KNOWN_CONTAINERS)
}

// ---- Persisted store (hostile/corrupt input) ----
// Format: { version: 1, subjects: SandboxSubject[], knownContainers: string[], ...unknown fields kept }.
// Rules: bounded sizes; an entry without a usable id, kind or binary hash is dropped; any other bad field falls back to
// the Sandboxed default for that field; trust is never upgraded (only the exact string 'trusted' gives Trusted, an
// unreadable quarantine record stays a quarantine); a network allow is kept only when it names the current binary hash.

export const MAX_STORE_CHARS = 8 * 1024 * 1024
export const MAX_SUBJECTS = 4096
export const MAX_ROOTS_PER_SUBJECT = 256
const MAX_TEXT = 1024
const KINDS: readonly SandboxSubjectKind[] = ['vst3', 'ofx', 'extension', 'browser-source']
const KNOWN_FIELDS = new Set(['id', 'kind', 'name', 'vendor', 'signer', 'binaryHash', 'trust', 'network', 'dataRoots', 'grants', 'quarantine', 'memoryLimitMb'])

export interface SandboxStore {
  version: 1
  subjects: SandboxSubject[]
  knownContainers: string[]
  [extra: string]: unknown
}

function isObj(v: unknown): v is Record<string, unknown> { return typeof v === 'object' && v !== null && !Array.isArray(v) }
function text(v: unknown): string | undefined { return typeof v === 'string' && v.length > 0 && v.length <= MAX_TEXT && !v.includes('\0') ? v : undefined }
function roots(v: unknown, grants: boolean): string[] {
  if (!Array.isArray(v)) return []
  const out = v.slice(0, MAX_ROOTS_PER_SUBJECT)
    .map((p) => (typeof p === 'string' ? normalizeWinPath(p) : null))
    .filter((p): p is string => p !== null && !(grants && isDriveRoot(p)))
  return uniq(out)
}

function normalizeSubject(raw: unknown): SandboxSubject | null {
  if (!isObj(raw)) return null
  const id = text(raw.id)
  const binaryHash = typeof raw.binaryHash === 'string' && raw.binaryHash.length <= 128 && /^[\x21-\x7e]+$/.test(raw.binaryHash) ? raw.binaryHash : undefined
  const kind = KINDS.find((k) => k === raw.kind)
  if (!id || !binaryHash || !kind) return null
  const extra: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(raw)) if (!KNOWN_FIELDS.has(k) && k !== '__proto__') extra[k] = v
  const trust: TrustLevel = raw.trust === 'trusted' ? 'trusted' : raw.trust === 'blocked' ? 'blocked' : 'sandboxed'
  const net = isObj(raw.network) && raw.network.binaryHash === binaryHash ? { binaryHash } : null
  let quarantine: Quarantine | null = null
  if (raw.quarantine !== null && raw.quarantine !== undefined) {
    const q = raw.quarantine
    quarantine = isObj(q) && (q.reason === 'crash' || q.reason === 'violation')
      ? { reason: q.reason, at: text(q.at) ?? '', detail: text(q.detail) ?? '' }
      : { reason: 'violation', at: '', detail: 'unreadable quarantine record' }
  }
  const s: SandboxSubject = {
    ...extra,
    id,
    kind,
    name: text(raw.name) ?? id,
    vendor: text(raw.vendor),
    signer: text(raw.signer),
    binaryHash,
    trust,
    network: net,
    dataRoots: roots(raw.dataRoots, false),
    grants: roots(raw.grants, true),
    quarantine,
    memoryLimitMb: typeof raw.memoryLimitMb === 'number' ? clampMemory(raw.memoryLimitMb) : DEFAULT_MEMORY_LIMIT_MB,
  }
  if (s.vendor === undefined) delete s.vendor
  if (s.signer === undefined) delete s.signer
  return s
}

/** Subjects from a stored array or store object (or its JSON text). Duplicated ids: the first entry wins. */
export function normalizeSubjects(json: unknown): SandboxSubject[] {
  const data = parseBounded(json)
  const list = Array.isArray(data) ? data : isObj(data) && Array.isArray(data.subjects) ? data.subjects : []
  const seen = new Set<string>()
  const out: SandboxSubject[] = []
  for (const raw of list.slice(0, MAX_SUBJECTS)) {
    const s = normalizeSubject(raw)
    if (!s || seen.has(s.id)) continue
    seen.add(s.id)
    out.push(s)
  }
  return out
}

/** Whole store; unknown top-level fields are kept. Garbage in = an empty store (every plugin is re-found as Sandboxed). */
export function normalizeStore(json: unknown): SandboxStore {
  const data = parseBounded(json)
  const extra: Record<string, unknown> = {}
  if (isObj(data)) for (const [k, v] of Object.entries(data)) if (k !== 'version' && k !== 'subjects' && k !== 'knownContainers' && k !== '__proto__') extra[k] = v
  const known = isObj(data) && Array.isArray(data.knownContainers)
    ? uniq(data.knownContainers.slice(0, MAX_KNOWN_CONTAINERS).filter((n): n is string => typeof n === 'string' && CONTAINER_NAME.test(n)))
    : []
  return { ...extra, version: 1, subjects: normalizeSubjects(data), knownContainers: known }
}

function parseBounded(json: unknown): unknown {
  if (typeof json !== 'string') return json
  if (json.length > MAX_STORE_CHARS) return null
  try { return JSON.parse(json) } catch { return null }
}

/**
 * Lexical Windows path normalisation: absolute drive paths only ("C:\..."), "/" -> "\", strips a "\\?\" prefix,
 * resolves "." and "..", lower-cases, no trailing separator except the drive root. UNC, device paths, relative paths,
 * alternate data streams and "..." segments are refused (null).
 */
export function normalizeWinPath(input: string): string | null {
  if (typeof input !== 'string' || input.length === 0 || input.length > 32767 || input.includes('\0')) return null
  let p = input.replace(/\//g, '\\')
  if (p.startsWith('\\\\?\\')) p = p.slice(4)
  if (!/^[a-zA-Z]:\\/.test(p)) return null
  const drive = p.slice(0, 2).toLowerCase()
  const out: string[] = []
  for (const seg of p.slice(3).split('\\')) {
    if (seg === '' || seg === '.') continue
    if (seg === '..') { if (out.length === 0) return null; out.pop(); continue }
    if (seg.includes(':') || /^\.+$/.test(seg) || /[<>"|?*]/.test(seg)) return null
    // Windows ignores trailing dots/spaces: "keys." and "keys " name the same file as "keys".
    out.push(seg.replace(/[. ]+$/, '').toLowerCase())
  }
  return out.length ? `${drive}\\${out.join('\\')}` : `${drive}\\`
}

export function isDriveRoot(normalized: string): boolean { return /^[a-z]:\\$/.test(normalized) }

/** Separator-bounded containment on normalised paths ("c:\a" does not contain "c:\ab"). */
export function isPathInside(root: string, path: string): boolean {
  const r = normalizeWinPath(root)
  const p = normalizeWinPath(path)
  if (r === null || p === null) return false
  if (p === r) return true
  return p.startsWith(r.endsWith('\\') ? r : `${r}\\`)
}

function uniq(a: string[]): string[] { return [...new Set(a)] }
