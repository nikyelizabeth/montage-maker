// (Framing open from t10-02 with a crop.) Esc puts the clip back as it was before this session and
// leaves no undo step of its own: the step underneath is still the earlier, kept session (t10-03).
const H = window.__t10
if (!H.layer()) return { pass: false, why: 'framing not open' }
const crop = () => H.clip0(H.eng().now()).crop ?? null
const during = crop()
H.key(H.layer(), 'Escape')
await H.wait(250)
const res = { during, open: !!H.layer(), crop: crop(), undo: H.undoLabel(), redo: !!document.querySelector('button[title^="Redo"]:not([disabled])') }
// The earlier session (Reset framing) undoes next: its crop comes back. Then redo it.
await H.undo()
res.afterUndo = crop()
document.querySelector('button[title^="Redo"]').click()
await H.wait(300)
res.afterRedo = crop()
res.pass = !!during && !res.open && res.crop === null && res.undo === 'Undo Frame clip (1 clip) (Ctrl+Z)' && !res.redo && res.afterUndo?.w === 0.7513 && res.afterRedo === null
return res
