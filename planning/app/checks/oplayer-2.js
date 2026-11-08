const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const snap0 = await window.api.library.snapshot()
const id = snap0.assets.find((a) => a.originalName === 'v1.mp4').id
const titleOf = async () => (await window.api.library.snapshot()).assets.find((a) => a.id === id).title ?? null
out.titleBefore = await titleOf()
const lib = { v: 1, label: 'Title it', ops: [{ id: 'a', op: 'library.setTitle', args: { ids: [id], title: 'Beach day' } }] }
out.libPlan = (({ ok, risk, needsApproval, errors }) => ({ ok, risk, needsApproval, errors }))(window.__mmOps.plan(lib, 'user'))
out.libApply = (await window.__mmOps.apply(lib, 'user')).ok
await wait(400)
out.titleAfter = await titleOf()
out.undoLib = await window.__mmOps.undoLibrary()
await wait(400)
out.titleUndone = await titleOf()
const bad = await window.__mmOps.apply({ v: 1, label: 'x', ops: [{ id: 'a', op: 'library.setTitle', args: { ids: ['nope'], title: 'x' } }] }, 'user')
out.badRefused = bad.ok === false ? bad.error : 'APPLIED?'
const assistant = await window.__mmOps.apply(lib, 'assistant')
out.assistantRefused = assistant.ok === false ? assistant.code : 'APPLIED?'
const proj = { v: 1, label: 'Add scene', ops: [{ id: 'a', op: 'scene.add', args: { duration: 2, color: '#112233' } }] }
const plan = window.__mmOps.plan(proj, 'user')
out.projPlan = { ok: plan.ok, before: plan.durationBefore, after: plan.durationAfter, errors: plan.errors }
const r = await window.__mmOps.apply(proj, 'user')
out.projApply = r.ok ? r.plan.outcomes.map((o) => o.effect && o.effect.note) : r
await wait(300)
const undoBtn = [...document.querySelectorAll('button')].find((b) => /^Undo/i.test(b.getAttribute('title') || b.getAttribute('aria-label') || b.textContent || ''))
out.undoTitle = undoBtn && (undoBtn.getAttribute('title') || undoBtn.textContent)
out.audit = (await window.__mmOps.audit()).map((e) => [e.source, e.outcome, e.target, e.code, e.ops.join('+')].join(':'))
return out
