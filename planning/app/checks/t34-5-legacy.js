// P4: legacy start (no profile flags) shows the normal app; returns title and visible text start.
return { title: document.title, text: (document.body.innerText || '').slice(0, 300) }
