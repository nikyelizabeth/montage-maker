const t = window.__t33
const out = {}
for (const v of ['Library', 'Convert', 'Split / Trim', 'Jobs', 'Montage']) {
  await t.clickText(v)
  await t.sleep(900)
  const a = t.audit()
  out[v] = a.doc || a.scrollers.length || a.clipped.length ? a : 'clean'
}
// Quick mode
await t.clickText('Quick')
await t.sleep(900)
const q = t.audit()
out.Quick = q.doc || q.scrollers.length || q.clipped.length ? q : 'clean'
await t.clickText('Advanced')
return out
