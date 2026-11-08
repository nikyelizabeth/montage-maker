const e = window.__mmPreview
const p = e?.project
return {
  title: document.title,
  hasEngine: !!e,
  media: p?.media?.map((m) => ({ kind: m.kind, name: m.originalName ?? m.path, nat: m.naturalDuration })) ?? null,
  scenes: p?.arrangement?.scenes?.length ?? null,
  state: e?.getState?.() ?? null,
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40)
}
