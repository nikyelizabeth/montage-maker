// check: oneoff owner=ui1-css-tokens retire-after=never
// UI-1 one-off: mechanical colour -> token replacement in styles.css (run once: node planning/app/checks/ui1-css-tokens.mjs).
import { readFileSync, writeFileSync } from 'node:fs'
const f = 'src/renderer/src/styles.css'
let css = readFileSync(f, 'utf8')
const crlf = css.includes('\r\n')
css = css.replace(/\r\n/g, '\n')
const before = css
const pct = (a) => `${Math.round(parseFloat(a) * 100)}%`
// accent-tinted translucent fills
css = css.replace(/rgba\(124, 92, 255, ([0-9.]+)\)/g, (_m, a) => `color-mix(in srgb, var(--accent) ${pct(a)}, transparent)`)
css = css.replace(/rgba\(74, 158, 255, ([0-9.]+)\)/g, (_m, a) => `color-mix(in srgb, var(--accent) ${pct(a)}, transparent)`)
// fallbacks of defined tokens
css = css.replace(/var\(--(accent|accent-2|bg|panel|panel-2|border|text|muted|danger|warn|audio),\s*(?:#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))\)/g, 'var(--$1)')
// accent gradients
css = css.replace(/linear-gradient\(90deg, var\(--accent\), #b04bff\)/g, 'linear-gradient(90deg, var(--accent), var(--accent-2))')
// text on accent fills
css = css.replace(/(background: var\(--accent\);\n\s*color: )#fff;/g, '$1var(--accent-fg);')
css = css.replace(/(background: var\(--accent\);\n\s*border-color: var\(--accent\);\n\s*color: )#fff;/g, '$1var(--accent-fg);')
css = css.replace(/background: var\(--accent\); color: #fff; -webkit-text-fill-color: #fff;/g, 'background: var(--accent); color: var(--accent-fg); -webkit-text-fill-color: var(--accent-fg);')
css = css.replace(/background: var\(--accent\); color: #fff;/g, 'background: var(--accent); color: var(--accent-fg);')
// status colours
const status = { '#e0a030': 'var(--warn)', '#e0b030': 'var(--warn)', '#f0b44c': 'var(--warn)', '#d69e2e': 'var(--warn)', '#b7791f': 'var(--warn)', '#e05050': 'var(--danger)', '#c53030': 'var(--danger)', '#fc8181': 'var(--danger)', '#2f855a': 'var(--ok)' }
css = css.replace(/#(e0a030|e0b030|f0b44c|d69e2e|b7791f|e05050|c53030|fc8181|2f855a)\b/gi, (m) => status[m.toLowerCase()])
// chrome hover tints (not over the Preview)
css = css.replace('background: rgba(255, 255, 255, 0.12);\n}', 'background: var(--hover-strong);\n}')
css = css.replace(/background: rgba\(255, 255, 255, 0\.07\);/g, 'background: var(--hover);')
css = css.replace('background: radial-gradient(circle at 50% 30%, #1d1a33, var(--bg) 70%);', 'background: radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--accent) 14%, var(--bg)), var(--bg) 70%);')
if (crlf) css = css.replace(/\n/g, '\r\n')
writeFileSync(f, css)
console.log(before === css.replace(/\r\n/g, '\n') ? 'unchanged' : 'changed')
