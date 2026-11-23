/**
 * AI music licence gate (SF-26, AU-ai-music). Pure: no I/O, Electron or React.
 *
 * Deny by default. A provider is only `allow` when its manifest carries dated
 * official evidence that (a) the licence is permissive, (b) the user owns/may use
 * the OUTPUT commercially, (c) it is not GPL/AGPL/non-commercial/paid-account.
 * Otherwise the feature is `hide` with a recorded reason. This is a terms check
 * for the engineering gate, not a legal conclusion.
 */

export type AiMusicSource = 'local-model' | 'user-provider';

export interface AiMusicLicenceManifest {
  id: string;
  source: AiMusicSource;
  /** SPDX-like licence id of weights/runtime/service terms as recorded. */
  licence: string;
  /** Official URL the terms were read from. */
  evidenceUrl: string;
  /** ISO date (YYYY-MM-DD) the terms were verified. */
  verifiedOn: string;
  /** Terms explicitly grant the user commercial use of generated output. */
  outputCommercialUse: boolean;
  /** Licence is permissive (MIT/BSD/Apache-class), not copyleft/non-commercial. */
  permissive: boolean;
  /** Needs a purchase or account Mirage would have to create/pay for. */
  requiresPurchase: boolean;
  /** ISO date after which the evidence must be re-verified (optional). */
  expiresOn?: string;
}

export type AiMusicGateReason =
  | 'no-provider'
  | 'missing-evidence'
  | 'expired'
  | 'copyleft'
  | 'not-permissive'
  | 'output-not-commercial'
  | 'requires-purchase';

export interface AiMusicGateDecision {
  providerId: string | null;
  verdict: 'allow' | 'hide';
  reason: AiMusicGateReason | 'ok';
}

const COPYLEFT = /^(a?gpl|lgpl|cc-by-nc|cc-by-sa|openrail-?nc|non-?commercial|research-only)/i;

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function evaluateAiMusicLicence(m: AiMusicLicenceManifest | null | undefined, today: string): AiMusicGateDecision {
  if (!m) return { providerId: null, verdict: 'hide', reason: 'no-provider' };
  const hide = (reason: AiMusicGateReason): AiMusicGateDecision => ({ providerId: m.id, verdict: 'hide', reason });
  if (!m.licence || !/^https:\/\//.test(m.evidenceUrl ?? '') || !ISO_DAY.test(m.verifiedOn ?? '')) {
    return hide('missing-evidence');
  }
  if (m.expiresOn !== undefined && (!ISO_DAY.test(m.expiresOn) || m.expiresOn < today)) return hide('expired');
  if (m.requiresPurchase) return hide('requires-purchase');
  if (COPYLEFT.test(m.licence.trim())) return hide('copyleft');
  if (!m.permissive) return hide('not-permissive');
  if (!m.outputCommercialUse) return hide('output-not-commercial');
  return { providerId: m.id, verdict: 'allow', reason: 'ok' };
}

/** Recorded in the project beside any generated clip (label + provenance). */
export interface AiMusicProvenance {
  aiGenerated: true;
  providerId: string;
  source: AiMusicSource;
  licence: string;
  evidenceUrl: string;
  verifiedOn: string;
  generatedAt: string;
  prompt: string;
  seed: number | null;
}

/** Providers shipped in this build. Empty: none has verified commercial-output terms yet. */
export const AI_MUSIC_PROVIDERS: readonly AiMusicLicenceManifest[] = [];

/** Network/download is never allowed before explicit opt-in; protected media needs per-use consent. */
export function canStartAiMusicNetwork(opts: { optedIn: boolean; usesProtectedMedia: boolean; perUseConsent: boolean }): boolean {
  if (!opts.optedIn) return false;
  if (opts.usesProtectedMedia && !opts.perUseConsent) return false;
  return true;
}

export function aiMusicFeatureVisible(today: string, providers: readonly AiMusicLicenceManifest[] = AI_MUSIC_PROVIDERS): boolean {
  return providers.some((p) => evaluateAiMusicLicence(p, today).verdict === 'allow');
}
