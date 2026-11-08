const q = (s) => document.querySelector(s)
q('[aria-label="Focus preview"]').click()
await new Promise((r) => setTimeout(r, 600))
return { focus: q('.preview').classList.contains('focus'), rd: q('.zoom-readout').textContent }
