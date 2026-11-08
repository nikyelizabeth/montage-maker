// Reports the visible state: lock screen / setup / main window, and whether the cloud status is readable.
const s = await window.api.cloud.status().catch((e) => 'ERR ' + e)
return { status: s, buttons: [...document.querySelectorAll('button')].slice(0, 25).map((b) => (b.textContent || b.getAttribute('aria-label') || '').trim()), title: document.title }
