// AI-SUG: start the assistant downloads (CPU runtime + Qwen3-4B) and report; re-running polls.
const st = await window.api.models.status()
const pct = (p) => (p && p.total ? Math.round((p.done / p.total) * 100) + '%' : null)
if (!window.__sgdl) {
  window.__sgdl = []
  window.api.models.onProgress((p) => { window.__sglast = { ...(window.__sglast ?? {}), [p.id]: p } })
  for (const m of st.models) {
    if ((m.id === 'llama-b6000-cpu' || m.role === 'llm') && m.state !== 'installed') {
      window.__sgdl.push(m.id)
      window.api.models.download(m.id).then((r) => { window.__sgres = { ...(window.__sgres ?? {}), [m.id]: r } })
    }
  }
} else {
  await new Promise((r) => setTimeout(r, 20000))
}
const st2 = await window.api.models.status()
return {
  started: window.__sgdl,
  states: st2.models.filter((m) => /llama-b6000-cpu|qwen3/.test(m.id)).map((m) => `${m.id}:${JSON.stringify(m.state)}`),
  progress: Object.fromEntries(Object.entries(window.__sglast ?? {}).map(([k, p]) => [k, `${pct(p)} ${p.note ?? ''}`])),
  res: window.__sgres
}
