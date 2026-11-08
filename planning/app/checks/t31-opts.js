const s = document.querySelector('select[aria-label=Size]')
return { opts: [...s.options].map((o) => o.value + ' | ' + o.textContent), orient: [...document.querySelectorAll('[aria-label=Orientation]')].length, parent: s.parentElement.outerHTML.slice(0, 400) }
