const p = window.__mmPreview.project
return { bg: p.render.effects?.background, media: p.media.map((m) => [m.id.slice(0, 6), m.name]), layerMedia: (p.layerMedia ?? []).length, name: p.name ?? null }
