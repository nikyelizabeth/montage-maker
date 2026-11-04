import { useCallback, useEffect, useState } from 'react'
import { CLOUD_ADAPTERS, destinationHost, type CloudProviderId, type CloudStatus } from '../../../shared/assistant/cloud'
import { CLOUD_CHANGED_EVENT, cloudOfflineReason, defaultCloudForm, showCloudSettings, validateCloudForm, type CloudForm } from '../../../shared/assistant/cloudUi'

/**
 * Preferences > "Online assistant (optional)" (AI plan L7b). Off by default, per profile. The key goes to main through
 * `cloud:saveKey` and is never shown again. Hidden when the online assistant cannot be used in this session (guest, decoy, locked).
 */
export function OnlineAssistantSettings({ onEnabled }: { onEnabled: (on: boolean) => void }): React.JSX.Element | null {
  const [status, setStatus] = useState<CloudStatus | null>(null)
  const [form, setForm] = useState<CloudForm>(defaultCloudForm())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback((): void => {
    window.api.cloud
      .status()
      .then((s) => {
        setStatus(s)
        if (s.config) setForm((f) => ({ ...f, provider: s.config!.provider, baseUrl: s.config!.baseUrl, model: s.config!.model }))
      })
      .catch(() => setStatus(null))
  }, [])
  useEffect(load, [load])

  if (!showCloudSettings(status) || !status) return null

  const changed = (): void => {
    window.dispatchEvent(new Event(CLOUD_CHANGED_EVENT))
    load()
  }
  const setProvider = (provider: CloudProviderId): void => setForm((f) => ({ ...f, provider, baseUrl: CLOUD_ADAPTERS[provider].defaultBaseUrl }))
  const save = async (): Promise<void> => {
    const v = validateCloudForm(form)
    if (!v.ok) return setError(v.error)
    setBusy(true)
    setError('')
    try {
      const r = await window.api.cloud.saveKey(v.config, v.key)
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
  const remove = async (): Promise<void> => {
    setBusy(true)
    try {
      await window.api.cloud.removeKey()
      setForm((f) => ({ ...f, key: '' }))
      changed()
    } finally {
      setBusy(false)
    }
  }
  const toggle = async (on: boolean): Promise<void> => {
    const ok = await window.api.cloud.setEnabled(on).catch(() => false)
    if (ok) onEnabled(on)
    changed()
  }
  const reason = cloudOfflineReason(status)

  return (
    <section data-testid="online-assistant-settings">
      <h3>Online assistant (optional)</h3>
      <p className="hint">
        Off by default. When on, you can send a question to an online provider you choose, using your own key. Media and protected text are never sent, and every request first shows you the exact text that would leave this PC, with Cancel as the default.
      </p>
      <label className="field">
        <span>Use the online assistant</span>
        <input type="checkbox" checked={status.enabled} onChange={(e) => void toggle(e.target.checked)} title="Adds an “Ask online” switch to the assistant panel (needs a saved key)" />
      </label>
      <label className="field">
        <span>Provider</span>
        <select value={form.provider} onChange={(e) => setProvider(e.target.value as CloudProviderId)} disabled={busy}>
          {(Object.keys(CLOUD_ADAPTERS) as CloudProviderId[]).map((id) => (
            <option key={id} value={id}>
              {CLOUD_ADAPTERS[id].label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Address</span>
        <input type="text" value={form.baseUrl} spellCheck={false} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} disabled={busy} aria-label="Provider address" />
      </label>
      <label className="field">
        <span>Model</span>
        <input type="text" value={form.model} spellCheck={false} placeholder="model name" onChange={(e) => setForm({ ...form, model: e.target.value })} disabled={busy} aria-label="Model name" />
      </label>
      <label className="field">
        <span>Key</span>
        <input
          type="password"
          value={form.key}
          autoComplete="off"
          spellCheck={false}
          placeholder={status.hasKey ? 'A key is saved (not shown)' : 'Paste your key'}
          onChange={(e) => setForm({ ...form, key: e.target.value })}
          disabled={busy}
          aria-label="Provider key"
        />
      </label>
      <div className="field">
        <span />
        <span>
          <button onClick={() => void save()} disabled={busy || !form.key}>
            {status.hasKey ? 'Replace key' : 'Save key'}
          </button>{' '}
          <button onClick={() => void remove()} disabled={busy || !status.hasKey}>
            Remove key
          </button>
        </span>
      </div>
      {error && (
        <p className="hint" role="alert" data-testid="online-assistant-error">
          {error}
        </p>
      )}
      <p className="hint" data-testid="online-assistant-state">
        {status.hasKey && status.config ? `A key is saved for ${destinationHost(status.config.baseUrl)}. ` : ''}
        {reason ? `“Ask online” is not offered yet: ${reason}` : '“Ask online” is available in the assistant panel.'}
      </p>
    </section>
  )
}
