/**
 * Shared-menu HTML for Browser chrome overlays above the live page (UX-browser-window-menus-match-app).
 * Pure markup/CSS matching renderer `.menu` tokens — no Electron. Main loads this in a parented overlay window.
 */

import { MENU_IDLE_CLOSE_MS } from './menuDismiss'
import type { OverlayMenuItem } from './browserOverlay'

/** CSS custom properties mirrored from the host window so light/mirage/hc match the app menu. */
export type OverlayMenuTheme = Record<string, string>

export const OVERLAY_MENU_THEME_KEYS = [
  '--bg',
  '--panel',
  '--panel-2',
  '--border',
  '--text',
  '--muted',
  '--accent',
  '--accent-2',
  '--accent-fg',
  '--hover',
  '--hover-strong',
  '--surface-raised',
  '--radius-lg',
  '--border-thin',
  '--font-xs',
  '--font-sm',
  '--font-md',
  '--font-family-ui',
  '--elevation-3',
  '--row-height'
] as const

export const OVERLAY_MENU_DEFAULT_THEME: OverlayMenuTheme = {
  '--bg': '#0f1115',
  '--panel': '#171a21',
  '--panel-2': '#1e222b',
  '--border': '#2a2f3a',
  '--text': '#e6e8ee',
  '--muted': '#9ca2b2',
  '--accent': '#7c5cff',
  '--accent-2': '#a48bff',
  '--accent-fg': '#000000',
  '--hover': 'rgba(255, 255, 255, 0.07)',
  '--hover-strong': 'rgba(255, 255, 255, 0.12)',
  '--surface-raised': '#252a35',
  '--radius-lg': '10px',
  '--border-thin': '1px',
  '--font-xs': '11px',
  '--font-sm': '12px',
  '--font-md': '13px',
  '--font-family-ui': "Inter, 'Segoe UI', system-ui, sans-serif",
  '--elevation-3': '0 12px 32px rgba(0, 0, 0, 0.45)',
  '--row-height': '28px'
}

/** Sentinel URLs intercepted by the overlay window (never navigated). */
export const OVERLAY_MENU_SELECT_PREFIX = 'mm-menu://select/'
export const OVERLAY_MENU_DISMISS_PREFIX = 'mm-menu://dismiss/'

export function parseOverlayMenuNavigate(url: string): { type: 'select'; id: string } | { type: 'dismiss'; reason: string } | null {
  if (url.startsWith(OVERLAY_MENU_SELECT_PREFIX)) {
    const id = decodeURIComponent(url.slice(OVERLAY_MENU_SELECT_PREFIX.length))
    return id ? { type: 'select', id } : null
  }
  if (url.startsWith(OVERLAY_MENU_DISMISS_PREFIX)) {
    const reason = decodeURIComponent(url.slice(OVERLAY_MENU_DISMISS_PREFIX.length)) || 'escape'
    return { type: 'dismiss', reason }
  }
  return null
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function themeStyle(theme: OverlayMenuTheme): string {
  const merged = { ...OVERLAY_MENU_DEFAULT_THEME, ...theme }
  return OVERLAY_MENU_THEME_KEYS.map((k) => `${k}:${merged[k] ?? OVERLAY_MENU_DEFAULT_THEME[k]};`).join('')
}

/**
 * CSS for `.menu` / rows — same tokens as renderer styles.css.
 * Overlay windows size to content (main measures + setBounds). Do NOT use max-height:70vh here:
 * vh is the overlay window itself, so a small first paint permanently clamps measurement and
 * leaves a scrollbar (FIX-browser-overlay-menus-too-small). Scroll only when main sets
 * data-mm-menu-scroll="1" after clamping to the host work area.
 */
export function overlayMenuCss(): string {
  return `
html,body{margin:0;background:transparent;overflow:hidden;color:var(--text);font:var(--font-md)/1.4 var(--font-family-ui)}
.menu{
  position:relative;z-index:200;min-width:200px;max-width:420px;max-height:none;overflow:hidden;
  padding:4px;background:var(--surface-raised);border:var(--border-thin) solid var(--border);
  border-radius:var(--radius-lg);box-shadow:var(--elevation-3);box-sizing:border-box
}
.menu[data-mm-menu-scroll="1"]{overflow-y:auto}
.menu button{
  display:flex;width:100%;gap:24px;justify-content:space-between;align-items:center;border:none;background:none;
  text-align:left;padding:0 12px;min-height:var(--row-height);border-radius:5px;color:inherit;font:inherit;cursor:default
}
.menu button:disabled{opacity:0.6}
.menu button:hover:not(:disabled),.menu button:focus:not(:disabled){background:var(--accent);outline:none}
.menu-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.menu-shortcut{margin-left:auto;text-align:right;color:var(--muted);font-size:var(--font-xs)}
.menu button:focus .menu-shortcut,.menu button:hover:not(:disabled) .menu-shortcut{color:inherit}
.menu-sep{height:1px;margin:4px 6px;background:var(--border)}
.menu-check{flex:none;width:14px;margin-right:-16px;text-align:center;font-size:var(--font-xs)}
.menu-row{position:relative}
.menu-flyout{
  position:absolute;left:100%;top:0;margin-left:2px;min-width:200px;max-width:420px;max-height:none;overflow:hidden;
  padding:4px;background:var(--surface-raised);border:var(--border-thin) solid var(--border);
  border-radius:var(--radius-lg);box-shadow:var(--elevation-3);display:none;z-index:3
}
.menu-row[data-open="1"] > .menu-flyout{display:block}
`.trim()
}

function rowHtml(it: OverlayMenuItem, index: number, hasCheck: boolean): string {
  if (it.separator) return `<div class="menu-sep" role="separator" data-i="${index}"></div>`
  const sub = !!(it.items && it.items.length)
  const role = it.checked === undefined ? 'menuitem' : it.radio ? 'menuitemradio' : 'menuitemcheckbox'
  const disabled = it.enabled === false
  const check = hasCheck ? `<span class="menu-check" aria-hidden="true">${it.checked ? (it.radio ? '●' : '✓') : ''}</span>` : ''
  const trail = sub
    ? `<span class="menu-shortcut" aria-hidden="true">▸</span>`
    : it.shortcut
      ? `<span class="menu-shortcut">${esc(it.shortcut)}</span>`
      : ''
  const fly =
    sub && it.items
      ? `<div class="menu-flyout" role="menu" data-mm-overlay-layer="browser-chrome-overlay">${itemsHtml(it.items)}</div>`
      : ''
  return `<div class="menu-row" role="none" data-i="${index}" data-id="${esc(it.id)}" data-sub="${sub ? '1' : '0'}">
<button type="button" data-row role="${role}" tabindex="-1" ${disabled ? 'disabled' : ''} ${it.checked !== undefined ? `aria-checked="${it.checked ? 'true' : 'false'}"` : ''} ${sub ? 'aria-haspopup="menu"' : ''}>
${check}<span class="menu-label">${esc(it.label)}</span>${trail}
</button>${fly}</div>`
}

function itemsHtml(items: OverlayMenuItem[]): string {
  const hasCheck = items.some((it) => it.checked !== undefined)
  return items.map((it, i) => rowHtml(it, i, hasCheck)).join('')
}

/** Idle ms used by the overlay script (same as shared dismiss). */
export const OVERLAY_MENU_IDLE_MS = MENU_IDLE_CLOSE_MS

/** Full document for the overlay menu window. */
export function buildOverlayMenuHtml(kind: 'context-menu' | 'bookmarks-panel', items: OverlayMenuItem[], theme: OverlayMenuTheme = {}): string {
  const idle = OVERLAY_MENU_IDLE_MS
  const body = itemsHtml(items)
  const script = `
(function(){
  var IDLE=${idle};
  var root=document.getElementById('menu');
  if(!root)return;
  var rows=[].slice.call(root.querySelectorAll(':scope > .menu-row'));
  var focus=-1;
  var idleTimer=null;
  var paused=false;
  function go(url){ location.href=url; }
  function select(id){ go(${JSON.stringify(OVERLAY_MENU_SELECT_PREFIX)}+encodeURIComponent(id)); }
  function dismiss(reason){ go(${JSON.stringify(OVERLAY_MENU_DISMISS_PREFIX)}+encodeURIComponent(reason||'escape')); }
  function arm(){
    if(paused){ idleTimer=null; return; }
    if(idleTimer) clearTimeout(idleTimer);
    idleTimer=setTimeout(function(){ dismiss('idle'); }, IDLE);
  }
  function setPaused(p){ paused=p; if(p){ if(idleTimer) clearTimeout(idleTimer); idleTimer=null; } else arm(); }
  function closeFlyouts(){ rows.forEach(function(r){ r.setAttribute('data-open','0'); }); }
  function focusRow(i){
    var selectable=[];
    rows.forEach(function(r,idx){
      var b=r.querySelector('[data-row]');
      if(b && !b.disabled) selectable.push(idx);
    });
    if(!selectable.length) return;
    var pos=selectable.indexOf(i);
    if(pos<0){
      if(i<selectable[0]) i=selectable[selectable.length-1];
      else {
        var best=selectable[selectable.length-1];
        for(var s=0;s<selectable.length;s++){ if(selectable[s]>=i){ best=selectable[s]; break; } }
        i=best;
      }
    }
    focus=i;
    var btn=rows[i].querySelector('[data-row]');
    if(btn) btn.focus();
  }
  function activate(row){
    if(!row) return;
    var btn=row.querySelector('[data-row]');
    if(!btn || btn.disabled) return;
    if(row.getAttribute('data-sub')==='1'){
      var open=row.getAttribute('data-open')==='1';
      closeFlyouts();
      row.setAttribute('data-open', open?'0':'1');
      return;
    }
    select(row.getAttribute('data-id'));
  }
  root.addEventListener('mouseenter', function(){ setPaused(true); });
  root.addEventListener('mouseleave', function(){ setPaused(false); });
  root.addEventListener('mousemove', function(){ if(!paused) arm(); });
  root.addEventListener('keydown', function(e){
    arm();
    if(e.key==='Escape'){ e.preventDefault(); dismiss('escape'); return; }
    if(e.key==='ArrowDown'){ e.preventDefault(); focusRow(focus<0?0:focus+1); return; }
    if(e.key==='ArrowUp'){ e.preventDefault(); focusRow(focus<0?rows.length-1:focus-1); return; }
    if(e.key==='Home'){ e.preventDefault(); focusRow(0); return; }
    if(e.key==='End'){ e.preventDefault(); focusRow(rows.length-1); return; }
    if(e.key==='Enter' || e.key===' '){ e.preventDefault(); if(focus>=0) activate(rows[focus]); return; }
    if(e.key==='ArrowRight' && focus>=0 && rows[focus].getAttribute('data-sub')==='1'){ e.preventDefault(); rows[focus].setAttribute('data-open','1'); return; }
    if(e.key==='ArrowLeft'){ e.preventDefault(); closeFlyouts(); return; }
  });
  root.addEventListener('click', function(e){
    var btn=e.target && e.target.closest ? e.target.closest('[data-row]') : null;
    if(!btn || btn.disabled) return;
    e.preventDefault();
    activate(btn.closest('.menu-row'));
  });
  window.addEventListener('blur', function(){ dismiss('blur'); });
  focusRow(0);
  arm();
})();`
  return `<!doctype html><html><head><meta charset="utf-8"><style>:root{${themeStyle(theme)}}${overlayMenuCss()}</style></head><body>
<div id="menu" class="menu" role="menu" data-mm-overlay-layer="browser-chrome-overlay" data-mm-overlay-kind="${esc(kind)}" data-mm-shared-menu="1">${body}</div>
<script>${script}</script>
</body></html>`
}

/** Top-level row / separator heights used by the estimate (matches overlay CSS). */
export const OVERLAY_MENU_ROW_PX = 28
export const OVERLAY_MENU_SEP_PX = 9
export const OVERLAY_MENU_PAD_PX = 8

/**
 * Rough size so the overlay window fits the panel before first paint.
 * Counts top-level rows only (flyouts are position:absolute and do not grow the root box).
 */
export function estimateOverlayMenuSize(items: OverlayMenuItem[]): { width: number; height: number } {
  let height = OVERLAY_MENU_PAD_PX
  for (const it of items) {
    height += it.separator ? OVERLAY_MENU_SEP_PX : OVERLAY_MENU_ROW_PX
  }
  height = Math.min(520, Math.max(48, height))
  const width = Math.min(420, Math.max(220, ...items.map((it) => (it.label?.length ?? 0) * 7 + 80), 220))
  return { width, height }
}

/**
 * Script body for the overlay page: measure the menu at natural size (no max-height clamp).
 * Returns { width, height } CSS pixels for the BrowserWindow content size.
 */
export function overlayMenuMeasureScript(): string {
  return `(() => {
    const el = document.getElementById('menu');
    if (!el) return null;
    const keepMax = el.style.maxHeight;
    const keepOverflow = el.style.overflow;
    el.style.maxHeight = 'none';
    el.style.overflow = 'visible';
    el.removeAttribute('data-mm-menu-scroll');
    const r = el.getBoundingClientRect();
    const width = Math.ceil(Math.max(r.width, el.scrollWidth, el.offsetWidth)) + 4;
    const height = Math.ceil(Math.max(r.height, el.scrollHeight, el.offsetHeight)) + 4;
    el.style.maxHeight = keepMax;
    el.style.overflow = keepOverflow;
    return { width, height };
  })()`
}

/** Mark the root menu as scrollable when the host had to clamp the overlay height. */
export function overlayMenuEnableScrollScript(): string {
  return `(() => {
    const el = document.getElementById('menu');
    if (!el) return false;
    el.setAttribute('data-mm-menu-scroll', '1');
    el.style.maxHeight = '100%';
    return true;
  })()`
}
