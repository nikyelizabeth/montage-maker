/**
 * Synced sample preview (1.6.14): window side. Session toggles + E9 derive audition
 * without mutating the open project (no setClipStretch / undo). Protected refs stay
 * on the sealed derive path when the engine renders them.
 */
import { useSyncExternalStore } from 'react'
import { readMusic, emptyMusicSection } from '../../../shared/music/model'
import { sectionRefs } from '../../../shared/audioPlayback'
import { planStretch, type StretchSettings } from '../../../shared/music/clipStretch'
import type { MusicSource } from '../../../shared/music/sources'
import {
  DEFAULT_SAMPLE_PREVIEW_TOGGLES,
  planSyncedSamplePreview,
  projectBpmAtZero,
  projectKeyRoot,
  sanitizeSamplePreviewToggles,
  type SamplePreviewPlan,
  type SamplePreviewSourceMeta,
  type SamplePreviewToggles
} from '../../../shared/music/samplePreview'
import { getState } from './project'
import { mediaUrl } from '../util'

export {
  SAMPLE_PREVIEW_LABS_ID,
  DEFAULT_SAMPLE_PREVIEW_TOGGLES,
  sanitizeSamplePreviewToggles,
  planSyncedSamplePreview
} from '../../../shared/music/samplePreview'

const TOGGLE_KEY = 'montage.samplePreview.toggles'

let toggles: SamplePreviewToggles = loadToggles()
const listeners = new Set<() => void>()

function loadToggles(): SamplePreviewToggles {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SAMPLE_PREVIEW_TOGGLES }
    return sanitizeSamplePreviewToggles(JSON.parse(localStorage.getItem(TOGGLE_KEY) ?? 'null'))
  } catch {
    return { ...DEFAULT_SAMPLE_PREVIEW_TOGGLES }
  }
}

function emit(): void {
  listeners.forEach((l) => l())
}

export function getSamplePreviewToggles(): SamplePreviewToggles {
  return toggles
}

export function setSamplePreviewToggles(next: SamplePreviewToggles): void {
  const clean = sanitizeSamplePreviewToggles(next)
  if (clean.syncTempo === toggles.syncTempo && clean.syncKey === toggles.syncKey) return
  toggles = clean
  try {
    localStorage.setItem(TOGGLE_KEY, JSON.stringify(clean))
  } catch {
    /* ignore quota */
  }
  emit()
}

export function useSamplePreviewToggles(): SamplePreviewToggles {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    getSamplePreviewToggles
  )
}

/** Current project tempo + key for sync planning. */
export function readSamplePreviewProjectContext(): { bpm: number; keyRoot: number | null } {
  const read = readMusic(getState().project.music)
  if (read.status !== 'ok') return { bpm: 120, keyRoot: null }
  return {
    bpm: projectBpmAtZero(read.section.tempoMap),
    keyRoot: projectKeyRoot(read.section.keySig)
  }
}

export function planCurrentSamplePreview(source: SamplePreviewSourceMeta): SamplePreviewPlan {
  return planSyncedSamplePreview(getSamplePreviewToggles(), source, readSamplePreviewProjectContext())
}

type DeriveReply = { ok?: boolean; error?: string; made?: { source: MusicSource }; cached?: string; reset?: boolean } | undefined

export type SamplePreviewAudition =
  | { ok: true; src: string; usedStretch: boolean; summary: string }
  | { ok: false; problem: string }

/**
 * Resolve an audition URL for a loop. When sync toggles need stretch, build a throwaway
 * music section and call derive.stretch without applying setClipStretch to the project.
 */
export async function resolveSamplePreviewAudition(
  fileRef: string,
  source: SamplePreviewSourceMeta,
  opts?: { durationSec?: number; sampleRate?: number; channels?: number; name?: string }
): Promise<SamplePreviewAudition> {
  const plan = planCurrentSamplePreview(source)
  if (!plan.ok) return { ok: false, problem: plan.reason }
  if (!plan.needsStretch) {
    return { ok: true, src: mediaUrl(fileRef), usedStretch: false, summary: plan.summary }
  }
  try {
    const sr = opts?.sampleRate && opts.sampleRate > 0 ? opts.sampleRate : 48000
    const duration = opts?.durationSec && opts.durationSec > 0 ? opts.durationSec : 2
    const channels = opts?.channels && opts.channels > 0 ? opts.channels : 2
    const length = Math.max(1, Math.round(duration * sr))
    const section = emptyMusicSection(sr)
    const sourceId = 'mm-preview-src'
    const clipId = 'mm-preview-clip'
    const trackId = 'mm-preview-track'
    section.sources = [
      {
        id: sourceId,
        ref: fileRef,
        name: (opts?.name ?? 'preview').slice(0, 200),
        duration,
        channels,
        sampleRate: sr
      }
    ]
    section.tracks = [
      {
        id: trackId,
        type: 'audio',
        name: 'Preview',
        gainDb: 0,
        pan: 0,
        mute: false,
        solo: false,
        clips: [
          {
            id: clipId,
            media: { kind: 'music', id: sourceId },
            sourceStart: 0,
            length,
            start: 0,
            fadeIn: 0,
            fadeOut: 0,
            gainDb: 0,
            anchor: 'absolute'
          }
        ]
      }
    ]
    const settings: StretchSettings = plan.settings
    const planned = planStretch(section, clipId, settings)
    if (!planned.ok) return { ok: false, problem: planned.reason }
    if (planned.plan.reset) {
      return { ok: true, src: mediaUrl(fileRef), usedStretch: false, summary: plan.summary }
    }
    if (planned.plan.cached?.ref) {
      return { ok: true, src: mediaUrl(planned.plan.cached.ref), usedStretch: true, summary: plan.summary }
    }
    const reply = (await window.api.audio.derive.stretch(
      section,
      clipId,
      settings,
      sectionRefs(planned.plan.renderSection)
    )) as DeriveReply
    if (!reply?.ok) {
      return { ok: false, problem: reply?.error ?? 'The synced preview could not be rendered.' }
    }
    const made = reply.made?.source
    if (!made?.ref) return { ok: false, problem: 'The synced preview could not be rendered.' }
    return { ok: true, src: mediaUrl(made.ref), usedStretch: true, summary: plan.summary }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'The synced preview could not be rendered.'
    return { ok: false, problem: msg }
  }
}

/** Test hook: reset session toggles without touching localStorage persistence mid-test when needed. */
if (typeof window !== 'undefined') {
  const w = window as unknown as {
    __mmSamplePreview?: {
      getToggles: () => SamplePreviewToggles
      setToggles: (t: SamplePreviewToggles) => void
      plan: (source: SamplePreviewSourceMeta) => SamplePreviewPlan
    }
  }
  w.__mmSamplePreview = {
    getToggles: getSamplePreviewToggles,
    setToggles: setSamplePreviewToggles,
    plan: planCurrentSamplePreview
  }
}
