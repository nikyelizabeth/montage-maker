/**
 * UI component audit counter (UX-audit-and-feature-inventory cp2). Read-only scan of src/renderer; prints JSON
 * (counts and per-file rankings) that planning/reports/UI-AUDIT.md quotes. Run: npm run ui:audit
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'src/renderer/src'
const files: string[] = []
const walk = (d: string): void => {
  for (const e of readdirSync(d)) {
    const p = join(d, e)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(tsx|ts|css)$/.test(e)) files.push(p.replace(/\\/g, '/'))
  }
}
walk(ROOT)

const count = (s: string, re: RegExp): number => (s.match(re) ?? []).length
const tot: Record<string, number> = {}
const add = (k: string, n: number): void => void (tot[k] = (tot[k] ?? 0) + n)
const rawColour: Record<string, number> = {}
const rawPx: Record<string, number> = {}
const inlineStyle: Record<string, number> = {}
const btnClasses = new Map<string, number>()
const noLabelButtons: Record<string, number> = {}
const cssStates: { cls: string; hover: boolean; focus: boolean; disabled: boolean; active: boolean }[] = []

for (const f of files) {
  const s = readFileSync(f, 'utf8')
  if (f.endsWith('.tsx')) {
    add('button', count(s, /<button\b/g))
    add('Menu/ContextMenu usage', count(s, /<(Menu|ContextMenu|PanelMenu)\b/g))
    add('input range (slider)', count(s, /type=["']range["']/g))
    add('input checkbox (toggle)', count(s, /type=["']checkbox["']/g))
    add('input number', count(s, /type=["']number["']/g))
    add('input text', count(s, /<input\b(?![^>]*type=)/g))
    add('select (dropdown)', count(s, /<select\b/g))
    add('role=tab', count(s, /role=["']tab["']/g))
    add('role=dialog', count(s, /role=["']dialog["']/g))
    add('role=slider', count(s, /role=["']slider["']/g))
    // Literal role="switch" plus <Switch> uses (the library Switch renders role=switch); the gallery's demo switches are not product usage.
    add('role=switch', count(s, /role=["']switch["']/g) + (f.endsWith('ui/Gallery.tsx') ? 0 : count(s, /<Switch\b/g)))
    add('aria-label', count(s, /aria-label=/g))
    add('title= (tooltip attr)', count(s, /\btitle=\{?["'`]/g))
    add('InfoTip', count(s, /<InfoTip\b/g))
    add('style={{ inline', count(s, /style=\{\{/g))
    inlineStyle[f] = count(s, /style=\{\{/g)
    for (const m of s.matchAll(/<button\b[^>]*className=["'{`]([^"'}`]+)/g)) {
      for (const c of m[1].split(/\s+/)) if (c && !c.includes('$')) btnClasses.set(c, (btnClasses.get(c) ?? 0) + 1)
    }
    // icon-only buttons without aria-label/title: <button ...>{<Icon/>}</button> heuristic
    let n = 0
    for (const m of s.matchAll(/<button\b([^>]*)>\s*<(\w*Icon\w*|svg)\b/g)) if (!/aria-label|title=/.test(m[1])) n++
    noLabelButtons[f] = n
  }
  const hexes = count(s, /#[0-9a-fA-F]{3,8}\b/g) + count(s, /\brgba?\(/g)
  const inVarDefs = f.endsWith('.css') ? count(s, /^\s*--[\w-]+\s*:\s*[^;]*(#[0-9a-fA-F]{3,8}\b|rgba?\()/gm) : 0
  rawColour[f] = Math.max(0, hexes - inVarDefs)
  rawPx[f] = count(s, /\b\d+(\.\d+)?px\b/g)
  if (f.endsWith('.css')) {
    for (const m of s.matchAll(/^\s*(\.[\w-]+)(?:[^{,]*)\{/gm)) {
      const cls = m[1]
      if (!/btn|button|tab|chip|toggle|slider/i.test(cls) || cls.includes(':')) continue
      if (cssStates.some((x) => x.cls === cls)) continue
      const esc = cls.replace(/[.\-]/g, (c) => '\\' + c)
      cssStates.push({
        cls,
        hover: new RegExp(esc + '[^{,]*:hover').test(s),
        focus: new RegExp(esc + '[^{,]*:focus').test(s),
        disabled: new RegExp(esc + '[^{,]*(:disabled|\\[disabled|\\.disabled)').test(s),
        active: new RegExp(esc + '[^{,]*(:active|\\.active|\\.on|\\[aria-)').test(s)
      })
    }
  }
}
const top = (r: Record<string, number>, n = 12): [string, number][] => Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, n)
const sum = (r: Record<string, number>): number => Object.values(r).reduce((a, b) => a + b, 0)
const tokenVars = readFileSync(join(ROOT, 'styles.css'), 'utf8').match(/--[\w-]+(?=\s*:)/g) ?? []
const varUse = files.reduce((a, f) => a + count(readFileSync(f, 'utf8'), /var\(--/g), 0)

console.log(
  JSON.stringify(
    {
      files: files.length,
      totals: tot,
      tokens: { definedCustomProps: new Set(tokenVars).size, varUses: varUse },
      rawColourLiterals: { total: sum(rawColour), topFiles: top(rawColour) },
      pxLiterals: { total: sum(rawPx), topFiles: top(rawPx) },
      inlineStyleObjects: { total: sum(inlineStyle), topFiles: top(inlineStyle) },
      iconButtonsWithoutLabel: { total: sum(noLabelButtons), topFiles: top(noLabelButtons, 8) },
      buttonClassVariants: { distinct: btnClasses.size, top: [...btnClasses.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25) },
      interactiveCssClasses: {
        total: cssStates.length,
        withoutHover: cssStates.filter((c) => !c.hover).map((c) => c.cls),
        withoutFocus: cssStates.filter((c) => !c.focus).length,
        withoutDisabled: cssStates.filter((c) => !c.disabled).length,
        withoutFocusSample: cssStates.filter((c) => !c.focus).slice(0, 30).map((c) => c.cls)
      }
    },
    null,
    1
  )
)
