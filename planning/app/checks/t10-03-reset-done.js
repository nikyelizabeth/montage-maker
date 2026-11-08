// (Framing open on a clip that has a crop.) Reset framing removes the crop (back to the panel's Fit,
// zoom 1, the Fit hint shows); Done closes framing and keeps it as one undo step "Frame clip".
const H = window.__t10
if (!H.layer()) return { pass: false, why: 'framing not open' }
const crop = () => H.clip0(H.eng().now()).crop ?? null
const before = crop()
H.barBtn('Reset framing').click()
await H.wait(250)
const afterReset = { crop: crop(), bar: H.bar(), hint: H.badge(), focused: document.activeElement === H.layer() }
H.barBtn('Done').click()
await H.wait(250)
const res = { before, afterReset, open: !!H.layer(), crop: crop(), undo: H.undoLabel() }
res.pass = !!before && afterReset.crop === null && /1\.00×/.test(afterReset.bar ?? '') && afterReset.hint.some((t) => /nothing to pan/.test(t)) && !res.open && res.crop === null && res.undo === 'Undo Frame clip (1 clip) (Ctrl+Z)'
return res
