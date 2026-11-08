// AI-GUIDED-total: project state and assistant panel.
const a = window.__mmPreview?.project?.arrangement
return {
  dur: a?.duration,
  scenes: a?.scenes?.map((s) => [s.id, s.name ?? null, !!s.card, s.panels.reduce((n, p) => n + p.clips.length, 0), Math.round(s.duration * 10) / 10]),
  panel: !!document.querySelector('.assistant-input textarea'),
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40)
}
