const s = await window.api.security.get()
return { mode: s.mode, locked: s.locked, text: document.body.innerText.slice(0, 300) }
