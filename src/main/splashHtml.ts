/** Splash page: static, script-free, no network, no user data. Colours are the Mirage dark tokens (docs/design-system). */
export function splashHtml(brand: string, background: string): string {
  const safe = brand.replace(/[&<>"']/g, '')
  const bg = /^#[0-9a-fA-F]{3,8}$/.test(background) ? background : '#14161a'
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${safe}</title><style>
html,body{margin:0;height:100%;background:${bg};color:#e8eaee;font-family:"Segoe UI",system-ui,sans-serif;overflow:hidden;user-select:none}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px}
h1{margin:0;font-size:26px;font-weight:600;letter-spacing:.02em}
.bar{width:160px;height:3px;background:rgba(255,255,255,.12);border-radius:2px;overflow:hidden}
.bar i{display:block;width:40%;height:100%;background:#6aa9ff;border-radius:2px;animation:s 1.2s ease-in-out infinite}
@keyframes s{0%{margin-left:-40%}100%{margin-left:100%}}
@media (prefers-reduced-motion:reduce){.bar i{animation:none;width:100%;opacity:.6}}
</style></head><body role="status" aria-label="${safe} is starting"><h1>${safe}</h1><div class="bar"><i></i></div></body></html>`
}
