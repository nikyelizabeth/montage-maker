const p = window.__mmPreview?.project
return { media: p?.media?.length ?? null, names: (p?.media ?? []).map((m) => m.path?.split(/[\\/]/).pop()), title: document.title, header: document.querySelector('.panel-header h2')?.innerText ?? null, undo: !!document.querySelector('button[title^="Undo"]:not([disabled])') }
