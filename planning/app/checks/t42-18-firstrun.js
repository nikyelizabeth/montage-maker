// First run on a fresh profile: window is fullscreen (header shows the Exit-fullscreen control) and window-state is being recorded.
await new Promise((r) => setTimeout(r, 1500))
const full = window.innerWidth === screen.width && window.innerHeight === screen.height
const exitBtn = [...document.querySelectorAll('button')].some((b) => /exit full/i.test((b.title || '') + (b.getAttribute('aria-label') || '') + b.textContent))
return { innerW: window.innerWidth, innerH: window.innerHeight, screenW: screen.width, screenH: screen.height, full, exitBtn }
