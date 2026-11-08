const H = window.__t11
const p = H.proj()
return {
  texts: (p.arrangement.texts ?? []).map((t) => ({ id: t.id, target: t.target, scene: t.scene ?? null, panel: t.panel ?? null, text: JSON.stringify(t).slice(0, 160) })),
  layers: (p.arrangement.layers ?? []).map((l) => ({ id: l.id, target: l.target, scene: l.scene ?? null, panel: l.panel ?? null, kind: l.kind }))
}
