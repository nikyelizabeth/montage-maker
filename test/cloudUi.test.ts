import test from 'node:test'
import assert from 'node:assert/strict'
import { CLOUD_MAX_TOKENS, NEUTRAL_CLOUD_STATUS, type CloudStatus } from '../src/shared/assistant/cloud'
import { canAskOnline, cloudErrorText, cloudOfflineReason, cloudTooLarge, defaultCloudForm, showCloudSettings, validateCloudForm } from '../src/shared/assistant/cloudUi'
import {
  canShowOpenAiTools,
  defaultBaseUrlFor,
  formatOpenAiModelsMessage,
  formatOpenAiTestMessage,
  honestUsageEstimateCopy,
  inferOpenAiPreset,
  isLocalOnly,
  modelsForUi,
  openAiCompatIpcOpts,
  OPENAI_MODELS_UI_CAP,
  providerLabel,
  providerPrivacyNotice,
  shippedProviderRows,
  sortSavedProviders,
  spendConfirmCopy
} from '../src/renderer/src/components/onlineAssistantProviderUi'
import {
  externalRuntimeAbsentRows,
  formatDiscoverSummary,
  formatLocalRuntimeTestMessage,
  hideCloudSendUi,
  isQwenOrDeepSeekCompatibleLocalId,
  mergeLocalListIds,
  preferredDiscoveredLocalIds,
  enhanceCatalogueRows,
  enhancePackLabel,
  preferredLocalLlmRows,
  profileIdentityCopy,
  runtimeRowFromDiscover,
  vramWarningCopy
} from '../src/renderer/src/components/localAiControlsUi'
import type { ModelInfo } from '../src/shared/ai'

const st = (o: Partial<CloudStatus>): CloudStatus => ({ available: true, enabled: true, hasKey: true, config: null, ...o })

test('Ask online needs available + enabled + key', () => {
  assert.equal(canAskOnline(st({})), true)
  assert.equal(canAskOnline(st({ enabled: false })), false)
  assert.equal(canAskOnline(st({ hasKey: false })), false)
  assert.equal(canAskOnline(NEUTRAL_CLOUD_STATUS), false)
  assert.equal(canAskOnline(null), false)
})

test('settings section is hidden when cloud is not available (guest, decoy, locked)', () => {
  assert.equal(showCloudSettings(NEUTRAL_CLOUD_STATUS), false)
  assert.equal(showCloudSettings(null), false)
  assert.equal(showCloudSettings(st({ enabled: false, hasKey: false })), true)
  assert.equal(cloudOfflineReason(st({ hasKey: false })), 'Add a key first.')
  assert.equal(cloudOfflineReason(st({})), null)
})

test('error texts', () => {
  assert.match(cloudErrorText({ ok: false, code: 'nokey', message: 'x' }), /No key/)
  assert.equal(cloudErrorText({ ok: false, code: 'declined', message: 'Nothing was sent.' }), 'Nothing was sent.')
  assert.equal(cloudErrorText({ ok: false, code: 'server', message: 'The online assistant did not answer.' }), 'The online assistant did not answer.')
})

test('too large / empty questions are caught before the dialog', () => {
  assert.equal(cloudTooLarge('How long is scene 2?', 'scene 1\nscene 2'), null)
  assert.match(cloudTooLarge('', undefined) ?? '', /Type a question/)
  assert.match(cloudTooLarge('q'.repeat(1500), undefined) ?? '', /too large/i)
  assert.equal(cloudTooLarge('q', 'x'.repeat(100000)), null) // the digest is cut to a size that fits the dialog
})

test('form validation', () => {
  const f = { ...defaultCloudForm('anthropic'), model: 'claude-sonnet-5-5', key: 'sk-test-12345678' }
  const ok = validateCloudForm(f)
  assert.equal(ok.ok, true)
  assert.equal(validateCloudForm({ ...f, baseUrl: 'http://example.com' }).ok, false)
  assert.equal(validateCloudForm({ ...f, key: 'short' }).ok, false)
  assert.equal(validateCloudForm({ ...f, model: '' }).ok, false)
  assert.equal(validateCloudForm({ ...f, baseUrl: 'http://127.0.0.1:9/v1', provider: 'openai-compatible' }).ok, true)
})

test('shipped provider rows include openai-compatible, anthropic and gemini', () => {
  const ids = shippedProviderRows().map((r) => r.id)
  assert.deepEqual(ids.sort(), ['anthropic', 'gemini', 'openai-compatible'].sort())
})

test('local-only is the inverse of cloud enabled', () => {
  assert.equal(isLocalOnly(false), true)
  assert.equal(isLocalOnly(true), false)
})

test('privacy notices are provider-specific and never empty', () => {
  assert.match(providerPrivacyNotice('openai-compatible', 'openai'), /OpenAI/)
  assert.match(providerPrivacyNotice('openai-compatible', 'deepseek'), /DeepSeek/)
  assert.match(providerPrivacyNotice('openai-compatible', 'custom'), /custom|trust/i)
  assert.match(providerPrivacyNotice('anthropic', 'openai'), /Anthropic/)
  assert.match(providerPrivacyNotice('gemini', 'openai'), /Gemini|Google/)
})

test('honest usage copy names the token cap and denies a fake meter', () => {
  const t = honestUsageEstimateCopy()
  assert.match(t, new RegExp(String(CLOUD_MAX_TOKENS)))
  assert.match(t, /does not meter|never shows a fake/i)
})

test('spend confirm copy requires an explicit continue', () => {
  assert.match(spendConfirmCopy(), /charge|billing|spending/i)
})

test('OpenAI preset inference and default base URLs', () => {
  assert.equal(inferOpenAiPreset('https://api.openai.com/v1'), 'openai')
  assert.equal(inferOpenAiPreset('https://api.deepseek.com/v1'), 'deepseek')
  assert.equal(inferOpenAiPreset('https://my-gateway.example/v1'), 'custom')
  assert.equal(defaultBaseUrlFor('openai-compatible', 'deepseek'), 'https://api.deepseek.com/v1')
  assert.equal(defaultBaseUrlFor('gemini', 'openai'), 'https://generativelanguage.googleapis.com/v1beta')
})

test('saved-provider chips helpers never invent keys', () => {
  assert.equal(providerLabel('anthropic'), 'Anthropic')
  // Labels: Anthropic, Google Gemini, OpenAI-compatible → alpha by label
  assert.deepEqual(sortSavedProviders(['gemini', 'openai-compatible', 'anthropic']), [
    'anthropic',
    'gemini',
    'openai-compatible'
  ])
})

test('OpenAI tools show only for openai-compatible with sealed or pasted key', () => {
  assert.equal(canShowOpenAiTools('anthropic', ['anthropic'], 'sk-long-enough'), false)
  assert.equal(canShowOpenAiTools('openai-compatible', [], 'short'), false)
  assert.equal(canShowOpenAiTools('openai-compatible', [], 'sk-long-enough'), true)
  assert.equal(canShowOpenAiTools('openai-compatible', ['openai-compatible'], ''), true)
})

test('openAiCompatIpcOpts always sets optIn and omits empty paste', () => {
  assert.deepEqual(openAiCompatIpcOpts({ baseUrl: ' https://api.openai.com/v1 ', key: '' }), {
    optIn: true,
    baseUrl: 'https://api.openai.com/v1'
  })
  assert.deepEqual(openAiCompatIpcOpts({ baseUrl: '', key: 'sk-paste-me-now' }), {
    optIn: true,
    key: 'sk-paste-me-now'
  })
})

test('OpenAI tool message formatters and model list cap', () => {
  assert.match(formatOpenAiTestMessage({ ok: true, status: 200, models: ['a', 'b'] }), /Connection ok \(200\).*2 model/)
  assert.equal(formatOpenAiTestMessage({ ok: false, code: 'nokey', message: 'No key saved.' }), 'No key saved.')
  assert.match(formatOpenAiModelsMessage({ ok: true, models: ['m'], fromCache: true, baseUrl: 'https://x' }), /from cache/)
  assert.equal(modelsForUi(Array.from({ length: OPENAI_MODELS_UI_CAP + 5 }, (_, i) => `m${i}`)).length, OPENAI_MODELS_UI_CAP)
})

test('LA-2: local-only hides cloud send UI and keeps identity copy honest', () => {
  assert.equal(hideCloudSendUi(true), true)
  assert.equal(hideCloudSendUi(false), false)
  assert.match(profileIdentityCopy(true), /Local only/i)
  assert.match(profileIdentityCopy(false), /Online AI on/i)
  assert.match(profileIdentityCopy(true), /keys stay|sealed/i)
})

test('LA-2: preferred local rows favour Qwen/DeepSeek-compatible ids', () => {
  assert.equal(isQwenOrDeepSeekCompatibleLocalId('qwen3-4b-instruct-2507-q4km'), true)
  assert.equal(isQwenOrDeepSeekCompatibleLocalId('deepseek-r1'), true)
  assert.equal(isQwenOrDeepSeekCompatibleLocalId('clip-b32'), false)
  const models: ModelInfo[] = [
    { id: 'clip-b32', role: 'embed', state: 'installed', size: 1, licence: 'MIT', licenceUrl: 'https://x', identity: 'local' },
    { id: 'qwen3-4b-instruct-2507-q4km', role: 'llm', state: 'missing', size: 2, licence: 'Apache-2.0', licenceUrl: 'https://x', identity: 'local' },
    { id: 'llama-b1234-cpu', role: 'llm-runtime', state: 'missing', size: 3, licence: 'MIT', licenceUrl: 'https://x', identity: 'local' }
  ]
  const rows = preferredLocalLlmRows(models)
  assert.deepEqual(
    rows.map((m) => m.id),
    ['qwen3-4b-instruct-2507-q4km', 'llama-b1234-cpu']
  )
})

test('AE-download: enhance catalogue rows are opt-in packs by id', () => {
  const models: ModelInfo[] = [
    { id: 'qwen3-4b-instruct-2507-q4km', role: 'llm', state: 'missing', size: 2, licence: 'Apache-2.0', licenceUrl: 'https://x', identity: 'local' },
    { id: 'real-esrgan-x4', role: 'llm', state: 'missing', size: 67_040_989, licence: 'BSD-3-Clause', licenceUrl: 'https://x', identity: 'local' },
    { id: 'rife49', role: 'llm', state: 'installed', size: 21_458_882, licence: 'MIT', licenceUrl: 'https://x', identity: 'local' }
  ]
  assert.deepEqual(
    enhanceCatalogueRows(models).map((m) => m.id),
    ['real-esrgan-x4', 'rife49']
  )
  assert.match(enhancePackLabel('real-esrgan-x4'), /Real-ESRGAN/)
  assert.match(enhancePackLabel('rife49'), /RIFE/)
})

test('LA-2: VRAM warning is advisory and never claims a live gauge', () => {
  const t = vramWarningCopy({ llmInstalled: false, llmSizeBytes: 2497281120 })
  assert.match(t, /2\.5 GB|2\.3 GB/)
  assert.match(t, /does not read GPU VRAM|never shows a fake VRAM/i)
  assert.match(t, /never blocks export or recording/i)
  assert.match(t, /advisory/i)
})

test('LA-2: external runtimes report honest absent-scan state', () => {
  const rows = externalRuntimeAbsentRows()
  assert.ok(rows.some((r) => r.kind === 'ollama'))
  assert.ok(rows.some((r) => r.kind === 'lmstudio'))
  for (const r of rows) assert.match(r.stateLabel, /Not scanned|Discover|loopback/i)
})

test('LA-controls-discovery-ipc: merge prefers Qwen/DeepSeek-compatible discovered ids', () => {
  const merged = mergeLocalListIds(
    ['qwen3-4b-instruct-2507-q4km'],
    [
      { id: 'qwen2.5:3b', runtime: 'ollama' },
      { id: 'clip-other', runtime: 'ollama' },
      { id: 'deepseek-r1', runtime: 'lmstudio' }
    ]
  )
  assert.deepEqual(
    merged.map((m) => `${m.source}:${m.id}`),
    ['catalogue:qwen3-4b-instruct-2507-q4km', 'ollama:qwen2.5:3b', 'lmstudio:deepseek-r1']
  )
  const preferred = preferredDiscoveredLocalIds([
    { id: 'clip-other', runtime: 'ollama' },
    { id: 'qwen2.5:3b', runtime: 'ollama' }
  ])
  assert.deepEqual(
    preferred.map((m) => m.id),
    ['qwen2.5:3b']
  )
})

test('LA-controls-discovery-ipc: discover/test copy stays honest', () => {
  const ok = runtimeRowFromDiscover({
    ok: true,
    kind: 'ollama',
    baseUrl: 'http://127.0.0.1:11434',
    models: [{ id: 'qwen2.5:3b', runtime: 'ollama' }]
  })
  assert.match(ok.stateLabel, /Found on http:\/\/127\.0\.0\.1:11434/)
  const fail = runtimeRowFromDiscover({
    ok: false,
    kind: 'lmstudio',
    code: 'unreachable',
    message: 'LM Studio is not reachable on this computer.'
  })
  assert.match(fail.stateLabel, /not reachable/i)
  assert.match(
    formatDiscoverSummary(
      { ok: false, kind: 'ollama', code: 'unreachable', message: 'Ollama is not reachable on this computer.' },
      { ok: false, kind: 'lmstudio', code: 'unreachable', message: 'LM Studio is not reachable on this computer.' }
    ),
    /Ollama:.*LM Studio:/
  )
  assert.match(
    formatLocalRuntimeTestMessage({
      ok: true,
      kind: 'ollama',
      baseUrl: 'http://127.0.0.1:11434',
      modelCount: 2
    }),
    /connected \(2 models/
  )
})
