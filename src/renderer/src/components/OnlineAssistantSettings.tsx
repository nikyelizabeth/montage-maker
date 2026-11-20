import { useCallback, useEffect, useState } from 'react'
import { PrefsBooleanRow } from './PrefsBooleanRow'
import { Badge, Button, Dialog, Notice, Select, TextField } from '../ui'
import { CLOUD_ADAPTERS, destinationHost, type CloudProviderId, type CloudStatus } from '../../../shared/assistant/cloud'
import { CLOUD_CHANGED_EVENT, cloudOfflineReason, defaultCloudForm, showCloudSettings, validateCloudForm, type CloudForm } from '../../../shared/assistant/cloudUi'
import type { OpenAiCompatiblePresetId } from '../../../shared/assistant/cloud'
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
  openAiPresetOptions,
  providerLabel,
  providerPrivacyNotice,
  shippedProviderRows,
  sortSavedProviders,
  spendConfirmCopy
} from './onlineAssistantProviderUi'
import { hideCloudSendUi, profileIdentityCopy } from './localAiControlsUi'

/** Single `window.api` site (UI-layer ratchet); all cloud IPC goes through this. */
const cloud = (): typeof window.api.cloud => window.api.cloud

/**
 * Preferences > Advanced > "Online AI (optional)" (AI plan L7b / AI-provider-ui-ipc).
 * Off by default, per profile. Key goes to main through `cloud:saveKey` and is wiped from the field.
 * Hidden when cloud cannot be used (guest, decoy, locked). Unfinished controls stay hidden — not stubbed.
 */
export function OnlineAssistantSettings({ onEnabled }: { onEnabled: (on: boolean) => void }): React.JSX.Element | null {
  const [status, setStatus] = useState<CloudStatus | null>(null)
  const [savedProviders, setSavedProviders] = useState<CloudProviderId[]>([])
  const [form, setForm] = useState<CloudForm>(defaultCloudForm())
  const [openAiPreset, setOpenAiPreset] = useState<OpenAiCompatiblePresetId>('openai')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [spendAsk, setSpendAsk] = useState(false)
  const [toolMsg, setToolMsg] = useState('')
  const [modelIds, setModelIds] = useState<string[]>([])

  const load = useCallback((): void => {
    const c = cloud()
    c.status()
      .then((s) => {
        setStatus(s)
        if (s.config) {
          setForm((f) => ({ ...f, provider: s.config!.provider, baseUrl: s.config!.baseUrl, model: s.config!.model }))
          if (s.config.provider === 'openai-compatible') setOpenAiPreset(inferOpenAiPreset(s.config.baseUrl))
        }
      })
      .catch(() => setStatus(null))
    c.listProviders()
      .then((ids) => setSavedProviders(sortSavedProviders(ids)))
      .catch(() => setSavedProviders([]))
  }, [])
  useEffect(load, [load])

  if (!showCloudSettings(status) || !status) return null

  const changed = (): void => {
    window.dispatchEvent(new Event(CLOUD_CHANGED_EVENT))
    load()
  }

  const setProvider = (provider: CloudProviderId): void => {
    const preset = provider === 'openai-compatible' ? openAiPreset : 'openai'
    setForm((f) => ({ ...f, provider, baseUrl: defaultBaseUrlFor(provider, preset), key: '' }))
    setError('')
    setToolMsg('')
    setModelIds([])
  }

  const setPreset = (preset: OpenAiCompatiblePresetId): void => {
    setOpenAiPreset(preset)
    setForm((f) => ({ ...f, baseUrl: defaultBaseUrlFor('openai-compatible', preset), key: '' }))
    setToolMsg('')
    setModelIds([])
  }

  const save = async (): Promise<void> => {
    const v = validateCloudForm(form)
    if (!v.ok) return setError(v.error)
    setBusy(true)
    setError('')
    try {
      const r = await cloud().saveKey(v.config, v.key)
      if (r.ok) {
        setForm((f) => ({ ...f, key: '' }))
        changed()
      } else setError(r.error)
    } catch {
      setError('The key could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const removeAllKeys = async (): Promise<void> => {
    setBusy(true)
    try {
      await cloud().removeKey()
      setForm((f) => ({ ...f, key: '' }))
      setToolMsg('')
      setModelIds([])
      changed()
    } finally {
      setBusy(false)
    }
  }

  const removeThisProvider = async (): Promise<void> => {
    setBusy(true)
    try {
      await cloud().removeKey(form.provider)
      setForm((f) => ({ ...f, key: '' }))
      setToolMsg('')
      setModelIds([])
      changed()
    } finally {
      setBusy(false)
    }
  }

  const applyLocalOnly = async (localOnly: boolean): Promise<void> => {
    const online = !localOnly
    const ok = await cloud().setEnabled(online).catch(() => false)
    if (ok) onEnabled(online)
    changed()
  }

  const requestOnline = (): void => {
    if (!status.enabled) setSpendAsk(true)
  }

  const confirmOnline = (): void => {
    setSpendAsk(false)
    void applyLocalOnly(false)
  }

  const showOpenAiTools = canShowOpenAiTools(form.provider, savedProviders, form.key)
  const thisProviderSaved = savedProviders.includes(form.provider)

  const testConnection = async (): Promise<void> => {
    if (!showOpenAiTools) return
    setBusy(true)
    setToolMsg('')
    setError('')
    try {
      const r = await cloud().testOpenAiCompatible(openAiCompatIpcOpts(form))
      setToolMsg(formatOpenAiTestMessage(r))
      if (r.ok) setModelIds(modelsForUi(r.models))
    } catch {
      setToolMsg('The connection test could not run.')
    } finally {
      setBusy(false)
    }
  }

  const refreshModels = async (): Promise<void> => {
    if (!showOpenAiTools) return
    setBusy(true)
    setToolMsg('')
    setError('')
    try {
      const r = await cloud().listOpenAiModels({ ...openAiCompatIpcOpts(form), refresh: true })
      setToolMsg(formatOpenAiModelsMessage(r))
      if (r.ok) setModelIds(modelsForUi(r.models))
      else setModelIds([])
    } catch {
      setToolMsg('The model list could not be refreshed.')
      setModelIds([])
    } finally {
      setBusy(false)
    }
  }

  const reason = cloudOfflineReason(status)
  const privacy = providerPrivacyNotice(form.provider, openAiPreset)
  const providerOptions = shippedProviderRows().map((r) => ({ value: r.id, label: r.label }))
  const localOnly = isLocalOnly(status.enabled)
  const cloudSendHidden = hideCloudSendUi(localOnly)

  return (
    <section data-testid="online-assistant-settings" data-setting="assistant-panel" aria-label="Online AI (optional)">
      <p className="hint">
        Off by default. When online AI is on, you can send a question to a provider you choose, using your own key. Media and
        protected text are never sent. Every request first shows the exact text that would leave this PC, with Cancel as the
        default.
      </p>

      <Notice tone="neutral" testId="online-assistant-identity">
        {profileIdentityCopy(localOnly)}
      </Notice>

      <PrefsBooleanRow
        testId="online-assistant-use-online"
        label="Use online AI"
        checked={status.enabled}
        onChange={(on) => {
          if (on) requestOnline()
          else void applyLocalOnly(true)
        }}
        title="Adds Ask online to the AI panel (needs a saved key). Off = local AI only for this profile. Turning on asks you to confirm that your provider may bill you."
        hint={localOnly ? 'Local AI only: Ask online is hidden until you turn this on.' : 'Ask online is offered when a key is saved.'}
      />

      <Notice tone="neutral" testId="online-assistant-usage-estimate">
        {honestUsageEstimateCopy()}
      </Notice>

      <div className="field" data-testid="online-assistant-saved-providers">
        <span>Saved providers</span>
        <span className="prefs-actions" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          {savedProviders.length === 0 ? (
            <span className="hint" data-testid="online-assistant-saved-empty">
              No keys saved yet for this profile.
            </span>
          ) : (
            savedProviders.map((id) => (
              <Badge key={id} tone={!cloudSendHidden && id === form.provider ? 'accent' : 'neutral'}>
                <span data-testid={`online-assistant-saved-${id}`}>{providerLabel(id)}</span>
              </Badge>
            ))
          )}
        </span>
      </div>
      {cloudSendHidden && savedProviders.length > 0 ? (
        <p className="hint" data-testid="online-assistant-keys-kept">
          Cloud send controls are hidden while local-only is on. Sealed keys above stay stored until you turn online AI on and
          remove them.
        </p>
      ) : null}

      {!cloudSendHidden ? (
        <>
          <Select
            label="Provider"
            testId="online-assistant-provider"
            value={form.provider}
            options={providerOptions}
            onChange={setProvider}
            disabled={busy}
            hint="Only shipped adapters are listed. Unfinished providers stay hidden."
          />

          {form.provider === 'openai-compatible' ? (
            <Select
              label="OpenAI-compatible host"
              testId="online-assistant-openai-preset"
              value={openAiPreset}
              options={openAiPresetOptions()}
              onChange={setPreset}
              disabled={busy}
            />
          ) : null}

          <Notice tone="warn" testId="online-assistant-privacy">
            {privacy}
          </Notice>

          <TextField
            label="Address"
            value={form.baseUrl}
            spellCheck={false}
            onChange={(baseUrl) => setForm({ ...form, baseUrl })}
            disabled={busy || (form.provider === 'openai-compatible' && openAiPreset !== 'custom')}
            aria-label="Provider address"
            data-testid="online-assistant-address"
            hint={
              form.provider === 'openai-compatible' && openAiPreset !== 'custom'
                ? 'Preset address. Choose Custom to paste your own https (or localhost) base.'
                : 'Public https or this computer (localhost) only.'
            }
          />

          <TextField
            label="Model"
            value={form.model}
            spellCheck={false}
            placeholder="model name"
            onChange={(model) => setForm({ ...form, model })}
            disabled={busy}
            aria-label="Model name"
            data-testid="online-assistant-model"
          />

          <TextField
            label="Key"
            type="password"
            value={form.key}
            autoComplete="off"
            spellCheck={false}
            placeholder={status.hasKey ? 'A key is saved (not shown)' : 'Paste your key'}
            onChange={(key) => setForm({ ...form, key })}
            disabled={busy}
            aria-label="Provider key"
            data-testid="online-assistant-key"
            hint="The key is sealed by the app and never shown again. The field is cleared after Save."
          />

          <div className="field">
            <span />
            <span className="prefs-actions">
              <Button kind="primary" onClick={() => void save()} disabled={busy || !form.key} data-testid="online-assistant-save">
                {status.hasKey ? 'Save / replace key' : 'Save key'}
              </Button>{' '}
              <Button
                onClick={() => void removeThisProvider()}
                disabled={busy || !thisProviderSaved}
                data-testid="online-assistant-remove-provider"
              >
                Remove this provider
              </Button>{' '}
              <Button onClick={() => void removeAllKeys()} disabled={busy || savedProviders.length === 0} data-testid="online-assistant-remove">
                Remove all keys
              </Button>
            </span>
          </div>
          <p className="hint" data-testid="online-assistant-remove-note">
            Remove this provider clears only the selected adapter’s key. Remove all keys clears every saved provider key for this
            profile.
          </p>

          {showOpenAiTools ? (
            <div className="field" data-testid="online-assistant-openai-tools">
              <span />
              <span className="prefs-actions">
                <Button onClick={() => void testConnection()} disabled={busy} data-testid="online-assistant-test">
                  Test connection
                </Button>{' '}
                <Button onClick={() => void refreshModels()} disabled={busy} data-testid="online-assistant-refresh-models">
                  Refresh models
                </Button>
              </span>
            </div>
          ) : null}

          {toolMsg ? (
            <p className="hint" role="status" data-testid="online-assistant-tool-msg">
              {toolMsg}
            </p>
          ) : null}

          {modelIds.length > 0 ? (
            <div className="field" data-testid="online-assistant-model-list">
              <span>Discovered models</span>
              <span className="prefs-actions" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                {modelIds.map((id) => (
                  <Button
                    key={id}
                    onClick={() => setForm((f) => ({ ...f, model: id }))}
                    disabled={busy}
                    data-testid={`online-assistant-model-id-${id}`}
                  >
                    {id}
                  </Button>
                ))}
              </span>
            </div>
          ) : null}

          {error ? (
            <p className="hint" role="alert" data-testid="online-assistant-error">
              {error}
            </p>
          ) : null}

          <p className="hint" data-testid="online-assistant-state">
            {status.hasKey && status.config
              ? `Active: ${CLOUD_ADAPTERS[status.config.provider]?.label ?? status.config.provider} at ${destinationHost(status.config.baseUrl)}. `
              : ''}
            {reason ? `“Ask online” is not offered yet: ${reason}` : '“Ask online” is available in the AI panel.'}
          </p>
        </>
      ) : null}

      {spendAsk ? (
        <Dialog
          title="Allow online AI?"
          icon="warn"
          dismissible={false}
          size="S"
          onClose={() => setSpendAsk(false)}
          actions={
            <>
              <Button autoFocus onClick={() => setSpendAsk(false)} data-testid="online-assistant-spend-cancel">
                Cancel
              </Button>
              <Button kind="primary" onClick={confirmOnline} data-testid="online-assistant-spend-confirm">
                Turn on online AI
              </Button>
            </>
          }
        >
          <p data-testid="online-assistant-spend-copy">{spendConfirmCopy()}</p>
        </Dialog>
      ) : null}
    </section>
  )
}
