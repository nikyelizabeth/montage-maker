/**
 * "Send timeline to…" (FEATURE-timeline-interchange): finds editors and encoders installed in their
 * standard Windows locations. Pure: the caller passes directory listing and existence checks, so the
 * search is testable and never runs anything. Paths come only from this list, never from the window.
 */
import path from 'node:path'
import type { InterchangeFormat } from './index'

export type SendAppId = 'resolve' | 'premiere' | 'mediaEncoder' | 'handbrake'

export interface SendApp {
  id: SendAppId
  name: string
  /** Editors take a timeline file; encoders take a finished video (not offered yet). */
  kind: 'editor' | 'encoder'
  exe: string
  /** The timeline format this editor imports best. */
  format?: InterchangeFormat
  /** Where the user finds the import in that app. */
  importHint?: string
}

export interface FsProbe {
  exists: (p: string) => boolean
  /** Folder names inside a folder ([] when it doesn't exist). */
  list: (dir: string) => string[]
}

/** Newest first: "Adobe Premiere Pro 2025" before "… 2024" (a year or version number at the end). */
function newest(names: string[], prefix: string): string[] {
  const num = (n: string): number => Number(/(\d+(?:\.\d+)?)\s*$/.exec(n)?.[1] ?? 0)
  return names.filter((n) => n.toLowerCase().startsWith(prefix.toLowerCase())).sort((a, b) => num(b) - num(a))
}

export function findSendApps(env: Record<string, string | undefined>, fs: FsProbe): SendApp[] {
  const roots = [...new Set([env['ProgramFiles'], env['ProgramW6432'], 'C:\\Program Files'].filter((r): r is string => !!r))]
  const out: SendApp[] = []
  const first = (cands: string[]): string | undefined => cands.find((c) => fs.exists(c))
  const adobe = (prefix: string, exe: string): string | undefined =>
    first(roots.flatMap((r) => newest(fs.list(path.win32.join(r, 'Adobe')), prefix).map((d) => path.win32.join(r, 'Adobe', d, exe))))

  const resolve = first(roots.map((r) => path.win32.join(r, 'Blackmagic Design', 'DaVinci Resolve', 'Resolve.exe')))
  if (resolve)
    out.push({ id: 'resolve', name: 'DaVinci Resolve', kind: 'editor', exe: resolve, format: 'otio', importHint: 'File › Import › Timeline…' })
  const premiere = adobe('Adobe Premiere Pro', 'Adobe Premiere Pro.exe')
  if (premiere)
    out.push({ id: 'premiere', name: 'Adobe Premiere Pro', kind: 'editor', exe: premiere, format: 'fcpxml', importHint: 'File › Import…' })
  const ame = adobe('Adobe Media Encoder', 'Adobe Media Encoder.exe')
  if (ame) out.push({ id: 'mediaEncoder', name: 'Adobe Media Encoder', kind: 'encoder', exe: ame })
  const hb = first(roots.map((r) => path.win32.join(r, 'HandBrake', 'HandBrake.exe')))
  if (hb) out.push({ id: 'handbrake', name: 'HandBrake', kind: 'encoder', exe: hb })
  return out
}

export const isSendAppId = (v: unknown): v is SendAppId => v === 'resolve' || v === 'premiere' || v === 'mediaEncoder' || v === 'handbrake'
