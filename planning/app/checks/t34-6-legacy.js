// Legacy start must be unchanged by the launcher wiring: the normal window loads (no picker, no dialog).
const text = (document.body.innerText || '').slice(0, 200)
return { title: document.title, hasRoot: !!document.getElementById('root'), text }
