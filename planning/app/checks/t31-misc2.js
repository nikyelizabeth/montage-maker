const p = window.__mmPreview?.project
const x = p.panels[1]
return { src: x.source, rest: JSON.stringify(x, (k, v) => (k === 'source' ? undefined : v)).slice(0, 900), p0src: p.panels[0].source, res: p.render.resolution, adding: !!document.querySelector('.layer-handles.adding') }
