const hits = [...document.querySelectorAll('button, label, input')].filter((e) => /delete|keep the|scene|every/i.test(e.textContent + (e.title ?? ''))).map((e) => ({ tag: e.tagName, t: e.textContent.trim().slice(0, 80), cls: e.className, within: e.closest('.panel-card') ? 'card' : (e.closest('.modal, [role=dialog]') ? 'dlg' : e.parentElement?.className) }))
const pv = document.querySelector('.panel-card')
const el = [...document.querySelectorAll('.panel-card *')].find((e) => /will be|Delete from|remove/i.test(e.textContent) && e.children.length === 0)
return { hits: hits.slice(0, 30), cardText: pv?.textContent?.slice(0, 900) }
