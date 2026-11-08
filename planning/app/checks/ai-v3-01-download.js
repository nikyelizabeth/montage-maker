// AI-V3: start the assistant downloads (runtime + model) through the models API and report status.
const st = await window.api.models.status()
const out = { available: st.available, canManage: st.canManage, models: st.models.map((m) => `${m.id}:${m.role}:${JSON.stringify(m.state)}`) }
if (!window.__v3dl?.length) {
  window.__v3dl = []
  window.api.models.onProgress((p) => { window.__v3last = { ...(window.__v3last ?? {}), [p.id]: p } })
  for (const m of st.models) {
    if ((m.id === 'llama-b6000-cpu' || m.role === 'llm') && m.state !== 'installed') {
      window.__v3dl.push(m.id)
      window.api.models.download(m.id).then((r) => { window.__v3res = { ...(window.__v3res ?? {}), [m.id]: r } })
    }
  }
}
out.started = window.__v3dl
out.last = window.__v3last
out.res = window.__v3res
return out
