// Renders the picker page's CSS/markup (copied from src/main/pickerPage.ts) in the app window to look at it.
const css = `:root{color-scheme:dark;--bg:#0f1115;--panel:#171a21;--panel2:#1e222b;--line:#2a2f3a;--fg:#e6e8ee;--muted:#8a91a3;--acc:#7c5cff;--acc2:#a48bff;--danger:#ff5c6c}
html,body{background:var(--bg)}
body{margin:0;color:var(--fg);font:14px/1.4 'Segoe UI',system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:20px}
h1{font-size:22px;font-weight:600;margin:0}
.grid{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;max-width:720px;padding:0 16px}
.card{width:130px;padding:16px 8px;background:var(--panel);border:1px solid var(--line);border-radius:10px;display:flex;flex-direction:column;align-items:center;gap:8px;text-decoration:none;color:inherit}
.card:hover,.card:focus-visible{border-color:var(--acc);background:var(--panel2);outline:2px solid var(--acc);outline-offset:1px}
.card img,.ini{width:72px;height:72px;border-radius:50%;object-fit:cover;background:var(--acc);color:#fff;display:flex;align-items:center;justify-content:center;font-size:30px}
.nm{font-weight:600;text-align:center;overflow-wrap:anywhere}.sub{font-size:12px;color:var(--muted)}
.auto{font-size:13px;margin:0}.auto a{color:var(--acc2)}`
const doc = document.documentElement
doc.innerHTML = `<head><style>${css}</style></head><body><h1>Who is using Montage Maker?</h1><div class="grid"><a class="card" href="#"><span class="ini">N</span><span class="nm">Niky</span><span class="sub">Last used</span></a><a class="card" href="#"><span class="ini">G</span><span class="nm">Guest</span></a></div><p class="auto"><a href="#">Open this profile automatically next time</a></p><p class="auto"><a href="#">Sign in with a username</a></p></body>`
return 'ok'
