// B9 probe: media and scene 1's clips (sources) after the ripple check.
const p = window.__t16.proj()
const name = (id) => p.media.find((m) => m.id === id)?.name ?? id
return {
  media: p.media.map((m) => `${m.id}:${m.name}:${m.missing ? 'missing' : ''}:${m.kind}:${m.durationOverride ?? ''}`),
  s: p.arrangement.scenes.map((s) => s.panels.map((x) => x.clips.map((c) => `${c.id}=${name(c.sourceId)}@${c.start.toFixed(2)}+${c.duration.toFixed(2)}`))),
  auto: p.render.autoLayout
}
