// B5 probe: what project the preview has, and its background rule.
const e = window.__mmPreview
const p = e?.project
return {
  title: document.title,
  bg: p?.render?.effects?.background ?? null,
  layerMedia: (p?.layerMedia ?? []).map((m) => m.id),
  sceneBg: (p?.arrangement?.scenes ?? []).map((s) => (s.bg ?? []).length),
  events: (e?.events ?? []).map((x) => x.channel)
}
