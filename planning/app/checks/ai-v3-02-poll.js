// AI-V3: poll the assistant downloads.
await new Promise((r) => setTimeout(r, 20000))
const st = await window.api.models.status()
const pct = (p) => (p && p.total ? Math.round((p.done / p.total) * 100) + '%' : null)
return {
  states: st.models.filter((m) => /llama-b6000-cpu|qwen3/.test(m.id)).map((m) => `${m.id}:${m.state}`),
  progress: Object.fromEntries(Object.entries(window.__v3last ?? {}).map(([k, p]) => [k, `${pct(p)} ${p.note ?? ''}`])),
  res: window.__v3res
}
