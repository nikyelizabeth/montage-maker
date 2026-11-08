const all = [...document.querySelectorAll('[aria-label],[title]')].map(e => (e.getAttribute('aria-label') || '') + '|' + (e.title || '')).filter(t => /Undo/.test(t))
return { all, unsaved: /unsaved/i.test(document.body.innerText) }
