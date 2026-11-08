const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const snap = () => {
  const p = window.__mmPreview.project
  const ids = new Set(p.media.map((m) => m.id))
  const clips = p.arrangement.scenes.flatMap((s) => (s.panels || []).flatMap((q) => q.clips))
  return { media: p.media.length, clips: clips.length, orphan: clips.filter((c) => c.sourceId && !ids.has(c.sourceId)).length, names: p.media.map((m) => m.name).filter((n) => /copy|again|clip01|clip05|photo03|photo07/.test(n)) }
}
out.before = snap()
const d = document.querySelector('[role=dialog],.modal,.dialog')
const radios = [...d.querySelectorAll('input[type=radio]')]
radios[1].click() // keep clip01-copy.mp4 instead of clip01.mp4
await sleep(400)
out.radiosAfterChoice = radios.map((r) => r.checked)
const all = [...d.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Remove exact duplicates')
all.click()
await sleep(2500)
out.after = snap()
out.dialogNow = (document.querySelector('[role=dialog],.modal,.dialog')?.innerText || '').replace(/\n+/g, ' | ').slice(0, 400)
return out
