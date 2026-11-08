const e = window.__mmPreview
const btns = [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 40)
return { hasEngine: !!e, scenes: e?.project?.arrangement?.scenes?.length ?? null, title: document.title, btns }
