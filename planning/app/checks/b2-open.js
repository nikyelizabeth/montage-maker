// DAW-B2: the dialog lists devices and shows the opened state. Read-only: no clicks.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 40 && document.querySelector('[data-testid=audio-status]')?.textContent?.startsWith('Looking'); i++) await sleep(250)
const sel = [...document.querySelectorAll('.mu-audio-grid select')]
return {
  view: location.search,
  status: document.querySelector('[data-testid=audio-status]')?.textContent,
  selects: sel.map((s) => ({ value: s.value, options: [...s.options].map((o) => o.text) })),
  latency: document.querySelector('[data-testid=audio-latency]')?.textContent,
  buffer: document.querySelector('[data-testid=audio-buffer]')?.textContent,
  xruns: document.querySelector('[data-testid=audio-xruns]')?.textContent,
  errors: [...document.querySelectorAll('[role=alert]')].map((e) => e.textContent),
  diag: document.querySelector('textarea')?.value.split('\n').slice(0, 14)
}
