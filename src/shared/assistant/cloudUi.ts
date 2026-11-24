// Renderer-side state logic for the online assistant UI (AI plan L7b). Pure: no Electron or React imports.
// Main stays the authority (it re-checks everything and shows the consent dialog); this only decides what the UI offers and says.

import { buildCloudMessages, CLOUD_ADAPTERS, CLOUD_DIALOG_MAX, MAX_CLOUD_QUESTION, cleanApiKey, cleanCloudConfig, outgoingText, type CloudAskResult, type CloudConfig, type CloudProviderId, type CloudStatus } from './cloud'

/** Window event the Preferences section fires after it changes the cloud settings, so an open assistant panel re-reads the status. */
export const CLOUD_CHANGED_EVENT = 'mm-cloud-changed'

/** "Ask online" is offered only when the online assistant is possible, switched on, and a key is saved. */
export const canAskOnline = (s: CloudStatus | null): boolean => !!s && s.available && s.enabled && s.hasKey

/** The Settings section is hidden when cloud is not possible at all (guest, decoy, locked, assistant switched off). */
export const showCloudSettings = (s: CloudStatus | null): boolean => !!s && s.available

/** Why "Ask online" is not offered, for a hint in the Settings section. Null when it is offered. */
export function cloudOfflineReason(s: CloudStatus | null): string | null {
  if (!s || !s.available) return 'Not available.'
  if (!s.enabled) return 'Switched off.'
  if (!s.hasKey) return 'Add a key first.'
  return null
}

/** Plain-language text for each refusal main can return. */
export function cloudErrorText(r: Extract<CloudAskResult, { ok: false }>): string {
  switch (r.code) {
    case 'nokey':
      return 'No key is saved for the online assistant. Add one in Preferences.'
    case 'disabled':
      return 'The online assistant is switched off in Preferences.'
    case 'declined':
      return 'Nothing was sent.'
    case 'busy':
      return 'Still answering the last question.'
    case 'protected':
    case 'unavailable':
    case 'empty':
    case 'server':
    case 'format':
    case 'routing':
      return r.message
  }
}

/** Whether what would go out is usable and fits the consent dialog (anything longer is never sent; the digest is cut to a safe size). Null when fine. */
export function cloudTooLarge(question: string, digest: string | undefined): string | null {
  if (question.trim().length > MAX_CLOUD_QUESTION) return 'That question is too large to send online. Shorten it.'
  const messages = buildCloudMessages(question, digest)
  if (!messages) return 'Type a question first.'
  if (outgoingText(messages).length > CLOUD_DIALOG_MAX) return 'That is too large to send online. Shorten the question.'
  return null
}

export interface CloudForm {
  provider: CloudProviderId
  baseUrl: string
  model: string
  key: string
}

export const defaultCloudForm = (provider: CloudProviderId = 'openai-compatible'): CloudForm => ({ provider, baseUrl: CLOUD_ADAPTERS[provider].defaultBaseUrl, model: '', key: '' })

/** Checks the Settings form before it goes to `cloud:saveKey`. */
export function validateCloudForm(f: CloudForm): { ok: true; config: CloudConfig; key: string } | { ok: false; error: string } {
  const config = cleanCloudConfig({ provider: f.provider, baseUrl: f.baseUrl, model: f.model })
  if (!config) return { ok: false, error: 'Enter an https address (for example https://api.openai.com/v1) and a model name.' }
  const key = cleanApiKey(f.key)
  if (!key) return { ok: false, error: 'Paste the key exactly as the provider gave it (one line, no spaces).' }
  return { ok: true, config, key }
}
