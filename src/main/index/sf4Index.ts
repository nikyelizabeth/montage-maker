/**
 * SF-4 index builders (semantic / attribute hooks over the shared analysis-cache).
 * Pure: MediaAnalysis + registry → index entry / search terms. No Electron, no models, no identity inference.
 * Heavy ONNX packs stay reserved; unavailable analysers are reported honestly (never silent empty as “searched”).
 */
import {
  ensureBuiltinAnalysers,
  sf4AnalyserReports,
  type MediaAnalysis,
  type Sf4AnalyserReport,
  type Sf4Signal
} from '../../shared/mediaIndex'

/** Indexed signals for one Library asset (only where the analyser is available and data exists). */
export interface Sf4IndexSignals {
  semanticTags?: string[]
  scenes?: number[]
  colour?: string
  motion?: string
  /** Present only when the objects analyser is active (reserved today). */
  objects?: string[]
  /** Present only when OCR is active (reserved today). */
  ocr?: string
  /** Transcript text when a speech hook has produced segments. */
  speech?: string
  /** User-chosen face group names only (never biometric ids). */
  faceGroups?: string[]
}

export interface Sf4IndexEntry {
  assetId: string
  signals: Sf4IndexSignals
  /** Per-signal honesty from the shared analysis-cache registry. */
  reports: Sf4AnalyserReport[]
  /** Signals that contributed at least one term for this asset. */
  contributed: Sf4Signal[]
  /** Signals that are unavailable (must not be treated as “no match”). */
  unavailable: Sf4Signal[]
}

const available = (reports: Sf4AnalyserReport[], signal: Sf4Signal): boolean => reports.some((r) => r.signal === signal && r.available)

/**
 * Builds the SF-4 index entry for one asset from its MediaAnalysis and the shared analyser registry.
 * Does not invent OCR/objects/speech when those analysers are reserved/unhooked.
 */
export function buildSf4IndexEntry(assetId: string, analysis: MediaAnalysis | undefined): Sf4IndexEntry {
  ensureBuiltinAnalysers()
  const reports = sf4AnalyserReports()
  const signals: Sf4IndexSignals = {}
  const contributed: Sf4Signal[] = []

  if (analysis && !analysis.error && !analysis.skipped) {
    if (available(reports, 'semantic') && analysis.semantic && !analysis.semantic.failed && analysis.semantic.tags.length) {
      signals.semanticTags = [...analysis.semantic.tags]
      contributed.push('semantic')
    }
    if (available(reports, 'scenes') && analysis.scenes?.length) {
      signals.scenes = [...analysis.scenes]
      contributed.push('scenes')
    }
    if (available(reports, 'colour') && analysis.brightness?.label) {
      signals.colour = analysis.brightness.label
      contributed.push('colour')
    }
    if (available(reports, 'motion') && (analysis.pace || analysis.activity?.length)) {
      signals.motion = analysis.pace ?? 'activity'
      contributed.push('motion')
    }
    // objects / ocr: only when their analysers are available (reserved → never invent)
    if (available(reports, 'objects')) {
      // Placeholder path for a future active objects pack; no data field yet on MediaAnalysis.
    }
    if (available(reports, 'ocr')) {
      // Placeholder for future OCR text on the asset.
    }
    if (available(reports, 'speech') && analysis.transcript?.segments.length) {
      signals.speech = analysis.transcript.segments
        .map((s) => s.text)
        .join(' ')
        .slice(0, 20_000)
      contributed.push('speech')
    }
    if (available(reports, 'faces') && analysis.faceGroups?.length) {
      // Labels only — never embeddings or identity scores.
      signals.faceGroups = analysis.faceGroups.map((g) => g.trim()).filter(Boolean)
      if (signals.faceGroups.length) contributed.push('faces')
      else delete signals.faceGroups
    }
  }

  const unavailable = reports.filter((r) => !r.available).map((r) => r.signal)
  return { assetId, signals, reports, contributed, unavailable }
}

/** Flattened search terms from an SF-4 index entry (attribute + semantic tags + user face groups). */
export function sf4IndexTerms(entry: Sf4IndexEntry): string {
  const t: string[] = []
  const s = entry.signals
  if (s.semanticTags?.length) t.push(s.semanticTags.join(' '))
  if (s.scenes?.length) t.push(s.scenes.length >= 10 ? 'many scenes scene changes' : 'scene changes')
  if (s.colour && s.colour !== 'normal') t.push(s.colour)
  if (s.motion) {
    t.push(s.motion === 'busy' ? 'busy fast cuts' : s.motion === 'calm' ? 'calm slow' : s.motion === 'moderate' ? 'moderate' : 'motion activity')
  }
  if (s.objects?.length) t.push(s.objects.join(' '))
  if (s.ocr) t.push(s.ocr)
  if (s.speech) t.push(s.speech)
  if (s.faceGroups?.length) t.push(s.faceGroups.map((g) => `face-group:${g}`).join(' '))
  return t.join(' ').trim()
}

/**
 * In-memory SF-4 query/result cache for one Embedder/Suggester session.
 * Cleared on lock / decoy / profile switch (same rule as QueryCache).
 */
export class Sf4ResultCache {
  private readonly byQuery = new Map<string, string[]>()
  private reports: Sf4AnalyserReport[] | null = null

  get(query: string): string[] | undefined {
    return this.byQuery.get(query)
  }

  set(query: string, ids: string[]): void {
    this.byQuery.set(query, ids)
  }

  setReports(r: Sf4AnalyserReport[]): void {
    this.reports = r
  }

  getReports(): Sf4AnalyserReport[] | null {
    return this.reports
  }

  clear(): void {
    this.byQuery.clear()
    this.reports = null
  }

  get size(): number {
    return this.byQuery.size
  }
}
