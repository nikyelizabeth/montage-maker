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

export function allowNetwork(s: SandboxSubject): SandboxSubject { return { ...s, network: { binaryHash: s.binaryHash } } }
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
