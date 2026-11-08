// Where the app is: home/lock page or editor, mode, project, security state.
const s = await window.api.getSettings()
const sec = await window.api.security.get()
const e = window.__mmPreview
return {
  home: !!document.querySelector('.home-page'),
  lock: !!document.querySelector('.lock-box'),
  mode: s?.ui?.mode,
  recent: s?.ui?.recent?.slice(0, 5),
  security: { mode: sec?.mode, locked: sec?.locked },
  project: e ? { scenes: e.project.arrangement.scenes.length, texts: (e.project.arrangement.texts ?? []).length, duration: e.project.arrangement.duration, res: e.project.render.resolution } : null,
  modeBtns: [...document.querySelectorAll('button')].filter((b) => /^(Quick|Advanced)$/.test(b.textContent.trim())).map((b) => [b.textContent.trim(), b.getAttribute('aria-pressed')]),
  projectMenu: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter((t) => /^Project/.test(t))
}
