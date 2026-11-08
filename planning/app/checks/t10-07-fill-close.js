// (Framing open from t10-06 under Fill.) Esc cancels (no crop, no step), then Undo puts Fit back.
const H = window.__t10
const crop = () => H.clip0(H.eng().now()).crop ?? null
const open = !!H.layer()
if (open) H.key(H.layer(), 'Escape')
await H.wait(250)
const res = { open, closed: !H.layer(), crop: crop(), undo: H.undoLabel() }
if (/Fill|framing|Fit/i.test(res.undo ?? '') && !/Frame clip/.test(res.undo ?? '')) await H.undo()
res.fitAfter = H.proj().render.fitMode
res.pass = open && res.closed && res.crop === null && !/Frame clip/.test(res.undo ?? '') && res.fitAfter === 'contain'
return res
