// check: oneoff owner=rt-bounce retire-after=never
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
// DAW-D16b + FIX-UX-DAW-D16b-review: real-time bounce in the app. Compact Mode list (short labels, tooltip), Recording + Cancel,
// cancel keeps nothing, a full real-time bounce adds the audio track, keyboard walk (Tab/Enter/Esc, focus to Cancel and back),
// Ctrl K finds and runs "Cancel real-time bounce", shots in Mirage / light / high contrast at 1366x768, 1280x800 and 125 %.
// FIX-UX-DAW-D16b-review2: every shot asserts the More popover is fully visible in the window without scrolling (N1), Sampler on its
// own row (N2); a remount (Mix page and back) during a real-time bounce keeps status + Cancel (N6).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/rt-bounce.mjs (npm run build first)
const results = [], check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const THEMES = [{ id: 'mirage', skin: 'mirage', contrast: false }, { id: 'light', skin: 'light', contrast: false }, { id: 'hc', skin: 'mirage', contrast: true }]
const setThemeJs = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`

async function session({ port, size, dpr, tag }, body) {
  const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-rtb-ui-')), file = path.join(scratch, 'rtb.montage.json')
  const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_SAVEAS_PATH: file }
  if (dpr) env.MM_TEST_DPR = String(dpr)
  const app = await startFresh({ port, env })
  const poll = async (js, n = 60) => { for (let i = 0; i < n; i++) { const v = await app.ev(js); if (v) return v; await wait(150) } return null }
  const click = async t => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(150) }
  const focus = t => app.ev(`document.querySelector('[data-testid="${t}"]').focus();return true`)
  const key = (k, extra = {}) => app.ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)},bubbles:true,cancelable:true,...${JSON.stringify(extra)}}));return true`)
  // A real key press through DevTools (activates buttons, moves focus with Tab), unlike a synthetic KeyboardEvent.
  const VK = { Enter: 13, Tab: 9, Escape: 27 }
  const realKey = async (k) => {
    const t = (await app.targets()).find((x) => !/picker|#view|#popout|[?&]view=/i.test(x.url))
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    let id = 0; const pending = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
    await new Promise((r) => { ws.onopen = r })
    const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
    const base = { key: k, code: k, windowsVirtualKeyCode: VK[k], nativeVirtualKeyCode: VK[k] }
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base })
    if (k === 'Enter') await send('Input.dispatchKeyEvent', { type: 'char', ...base, text: '\r' })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
    ws.close(); await wait(200)
  }
  const activeId = () => app.ev(`return document.activeElement?.dataset?.testid ?? document.activeElement?.tagName`)
  const save = async () => { await focus('piano-scroll'); await key('s', { ctrlKey: true }); await wait(1200) }
  const kinds = () => (JSON.parse(readFileSync(file, 'utf8')).music?.tracks ?? []).map(t => t.type + (t.mute ? ':muted' : ''))
  // FIX-UX-DAW-D16b-review2 N1: open More WITHOUT the harness scrolling anything; the popover must place itself inside the window
  // (review3 N8: the app itself may scroll the More button back into view, the shared usePopoverPlace does that).
  const openMore = () => app.ev(`const m=document.querySelector('[data-testid="piano-more"]');if(m&&m.tagName==='DETAILS'&&!m.open)m.open=true;await new Promise(r=>setTimeout(r,400));return !!m`)
  // Popover fully visible: inside the window, every section inside it without its own scrolling, on top (hit test), Sampler on its own row,
  // and no scroll container around the piano roll scrolled.
  const popFit = () => app.ev(`const body=document.querySelector('.piano-more-body');if(!body)return {ok:false,why:'no body'};const b=body.getBoundingClientRect();const W=innerWidth,H=innerHeight;
    const inWindow=b.left>=0&&b.top>=0&&b.right<=W+0.5&&b.bottom<=H+0.5;const noScroll=body.scrollHeight<=body.clientHeight+1;
    const kids=[...body.children].filter(k=>k.getClientRects().length).map(k=>{const r=k.getBoundingClientRect();const x=r.left+Math.min(12,r.width/2),y=r.top+r.height/2;const hit=document.elementFromPoint(x,y);return {t:(k.dataset.testid||k.className||k.tagName).toString().slice(0,30),inside:r.top>=b.top-0.5&&r.bottom<=b.bottom+0.5&&r.left>=b.left-0.5&&r.right<=b.right+0.5,onTop:!!hit&&body.contains(hit)}});
    const f=document.querySelector('[data-testid="instrument-freeze"]')?.getBoundingClientRect(),s=document.querySelector('.piano-more-body > [data-testid="sampler-editor"]')?.getBoundingClientRect();
    const samplerOwnRow=!f||!s||s.top>=f.bottom-1;
    const scrolled=[];for(let p=body.parentElement;p;p=p.parentElement){if(p.scrollTop||p.scrollLeft)scrolled.push((p.dataset?.testid||p.className||p.tagName).toString().slice(0,30)+':'+p.scrollTop)}
    return {ok:inWindow&&noScroll&&kids.every(k=>k.inside&&k.onTop)&&samplerOwnRow,inWindow,noScroll,samplerOwnRow,box:[b.left,b.top,b.width,b.height].map(Math.round),win:[W,H],kids,scrolled}`)
  // The harness's own Ctrl+S shows "Saved <temp path>"; dismiss it so no temp path lands in a shot (help images included).
  const dismissToast = () => app.ev(`for(const t of document.querySelectorAll('.toast:not([data-notice])'))t.click();await new Promise(r=>setTimeout(r,200));return true`)
  // FIX-UX-DAW-D16b-review3 N8/N10: the More button is inside the visible part of its scroll area (lower panel), the popover edge
  // is within 8 px of it (below: top edge under the button; above: bottom edge over it) and overlaps it horizontally, and the
  // popover does not cover the lower panel's Collapse button (below or above). Covered tab labels are logged.
  const anchorFit = () => app.ev(`await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const m=document.querySelector('[data-testid="piano-more"] > summary'),body=document.querySelector('.piano-more-body');if(!m||!body)return {ok:false,why:'missing'};
    const a=m.getBoundingClientRect(),b=body.getBoundingClientRect();let L=0,T=0,R=innerWidth,B=innerHeight;
    for(let p=m.parentElement;p&&p!==document.body;p=p.parentElement){const cs=getComputedStyle(p);if(cs.overflowX==='visible'&&cs.overflowY==='visible')continue;const r=p.getBoundingClientRect();L=Math.max(L,r.left+p.clientLeft);T=Math.max(T,r.top+p.clientTop);R=Math.min(R,r.left+p.clientLeft+p.clientWidth);B=Math.min(B,r.top+p.clientTop+p.clientHeight)}
    const anchorVisible=a.left>=L-1&&a.top>=T-1&&a.right<=R+1&&a.bottom<=B+1&&a.width>0;
    const side=b.top>=a.bottom-1?'below':b.bottom<=a.top+1?'above':'overlap';const gap=side==='below'?b.top-a.bottom:side==='above'?a.top-b.bottom:-1;
    const hOverlap=b.left<=a.right&&b.right>=a.left;const c=document.querySelector('[data-testid="lower-collapse"]')?.getBoundingClientRect();
    const hit=(c)=>!!c&&b.left<c.right&&b.right>c.left&&b.top<c.bottom&&b.bottom>c.top;
    // Collapse stays visible and clickable: its centre is not under the popover and at most an 8 px edge strip is overlapped.
    // (geometry, not a hit test: the Ctrl K overlay is on top of everything in that shot).
    const cx=c&&c.left+c.width/2,cy=c&&c.top+c.height/2;const centreCovered=!!c&&cx>b.left&&cx<b.right&&cy>b.top&&cy<b.bottom;
    const overlapW=c&&hit(c)?Math.min(b.right,c.right)-Math.max(b.left,c.left):0;const coversCollapse=!!c&&(overlapW>8||centreCovered);
    const coveredTabs=[...document.querySelectorAll('.lower-tabs [role="tab"]')].filter(t=>hit(t.getBoundingClientRect())).map(t=>t.textContent.trim());
    const inWindow=b.left>=0&&b.top>=0&&b.right<=innerWidth+0.5&&b.bottom<=innerHeight+0.5;
    return {ok:anchorVisible&&side!=='overlap'&&gap>=0&&gap<=8&&hOverlap&&inWindow&&!coversCollapse,anchorVisible,side,gap:Math.round(gap),hOverlap,coversCollapse,collapseOverlapPx:Math.round(overlapW),coveredTabs,inWindow,collapse:c&&[c.left,c.top,c.width,c.height].map(Math.round),
      anchor:[a.left,a.top,a.width,a.height].map(Math.round),area:[L,T,R-L,B-T].map(Math.round),box:[b.left,b.top,b.width,b.height].map(Math.round)}`)
  const anchorCheck = async (name) => { const af = await anchorFit(); check(`${name}: More button visible in the lower panel, popover attached (gap <= 8 px), Collapse uncovered`, af.ok, af); return af }
  const shoot = async (name) => {
    await dismissToast(); await openMore()
    const fit = await popFit()
    check(`${name}: More popover fully visible inside the window (no clipped row, Sampler own row)`, fit.ok, fit)
    await anchorCheck(name)
    await app.shot(path.join(shotsDir, name)); console.log('shot', name)
  }
  const setMode = v => app.ev(`const s=document.querySelector('[data-testid="instrument-bounce-mode"]');const set=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set;set.call(s,${JSON.stringify(v)});s.dispatchEvent(new Event('change',{bubbles:true}));return s.value`)
  const recording = () => poll(`return document.querySelector('[data-testid="instrument-bounce-cancel"]') && document.body.textContent.includes('Recording in real time')`, 60)
  const idle = () => poll(`const b=document.querySelector('[data-testid="instrument-bounce-btn"]');return b&&!b.disabled`, 300)
  const h = { app, poll, click, focus, key, realKey, activeId, save, kinds, shoot, setMode, recording, idle, openMore, dismissToast, anchorCheck, anchorFit, file, tag }
  try {
    await app.ev(`document.querySelector('[data-hub="new-music"]').click();return true`); await wait(300); await click('nm-create'); await wait(1000)
    await poll(`return !!document.querySelector('[data-testid="piano-roll"]')`)
    await click('midi-new-clip'); await click('midi-add-note'); await click('midi-add-note')
    // Move the selected note 32 grid steps later so a real-time bounce records for a few seconds (time for shots and Cancel).
    await focus('piano-scroll')
    for (let i = 0; i < 32; i++) { await key('ArrowRight'); await wait(30) }
    await poll(`return document.querySelector('[data-testid="instrument-bounce-mode"]')?.value`)
    await body(h)
  } catch (error) { check(`${tag}: harness completed`, false, { error: String(error) }); await app.shot(path.join(shotsDir, `rt-bounce-failure-${tag}.png`)).catch(() => {}) }
  finally { await app.stop() }
}

// 1) 1366x768: layout, themes, keyboard walk, Ctrl K, full bounce.
await session({ port: 9413, size: '1366x768', tag: '1366' }, async (h) => {
  const { app, poll, click, focus, realKey, activeId, save, kinds, shoot, setMode, recording, idle, openMore, dismissToast } = h
  await openMore()
  const lay = await app.ev(`const q=(t)=>document.querySelector('[data-testid="'+t+'"]');const s=q('instrument-bounce-mode'),f=q('instrument-freeze-btn'),b=q('instrument-bounce-btn');const r=(e)=>e.getBoundingClientRect();
    return { value:s.value, options:[...s.options].map(o=>o.textContent), title:s.title, listW:Math.round(r(s).width), buttonsW:Math.round(r(f).width+r(b).width), sameRow:Math.abs((r(s).top+r(s).height/2)-(r(b).top+r(b).height/2))<4,
      rawButtons:[...q('instrument-freeze').querySelectorAll('button')].filter(x=>!x.classList.contains('ui-btn')).length }`)
  console.log('layout', JSON.stringify(lay))
  check('Mode list: Offline by default, short labels', lay.value === 'offline' && JSON.stringify(lay.options) === '["Offline","Real-time"]', lay.options)
  check('Mode list: explanation in its tooltip', /cannot render offline/.test(lay.title), lay.title)
  check('Mode list on the same row as the buttons, no wider than both buttons', lay.sameRow && lay.listW <= lay.buttonsW, lay)
  check('Freeze/Bounce/Cancel are shared ui-btn buttons', lay.rawButtons === 0, lay.rawButtons)
  // V3: anything showing the temp project path over the editor (cause logged).
  const stray = await app.ev(`return [...document.querySelectorAll('body *')].filter(e=>e.children.length===0&&/mm-rtb-ui/.test(e.textContent||'')&&e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();const chain=[];for(let p=e;p&&chain.length<6;p=p.parentElement)chain.push((p.dataset?.testid||p.className||p.tagName).toString().slice(0,40));return {text:e.textContent.slice(0,80),r:[r.x,r.y,r.width,r.height].map(Math.round),chain}})`)
  console.log('temp path elements:', JSON.stringify(stray))
  check('Mode list offers Real-time', (await setMode('realtime')) === 'realtime')
  await save()
  const before = kinds()
  check('baseline project saved', existsSync(h.file), before)
  const stray2 = await app.ev(`return [...document.querySelectorAll('body *')].filter(e=>e.children.length===0&&/mm-rtb-ui/.test(e.textContent||'')&&e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();const chain=[];for(let p=e;p&&chain.length<6;p=p.parentElement)chain.push((p.dataset?.testid||p.className||p.tagName).toString().slice(0,40));return {text:e.textContent.slice(0,80),r:[r.x,r.y,r.width,r.height].map(Math.round),chain}})`)
  console.log('temp path elements after save:', JSON.stringify(stray2))
  // V3 cause: the "Saved <path>" toast of the harness's Ctrl+S. It must be on top of the open More popover and the mixer, not under them.
  const onTop = await app.ev(`const t=document.querySelector('.toast');if(!t)return null;const r=t.getBoundingClientRect();const pts=[[r.left+8,r.top+r.height/2],[r.left+r.width/2,r.top+r.height/2],[r.right-8,r.top+r.height/2]];return pts.every(([x,y])=>t.contains(document.elementFromPoint(x,y)))`)
  check('the Saved toast is drawn above the More popover and the mixer', onTop === true, onTop)
  check('only the Saved toast shows the project path, nothing else', stray.length === 0 && stray2.every((s) => s.chain[0] === 'toast'), { stray, stray2 })
  await dismissToast()
  check('after dismissing the toast no temp path is on screen', (await app.ev(`return [...document.querySelectorAll('body *')].some(e=>e.children.length===0&&/mm-rtb-ui/.test(e.textContent||'')&&e.getClientRects().length)`)) === false)
  // Idle and recording shots per theme (each recording is cancelled).
  for (const t of THEMES) {
    await app.ev(setThemeJs(t))
    await shoot(`rt-bounce-idle-${t.id}-1366x768.png`)
    await click('instrument-bounce-btn')
    check(`${t.id}: recording shows status and Cancel`, await recording())
    await shoot(`rt-bounce-recording-${t.id}-1366x768.png`)
    check(`${t.id}: still recording after the shot (Cancel present)`, await app.ev(`return !!document.querySelector('[data-testid="instrument-bounce-cancel"]')`))
    await app.ev(`document.querySelector('[data-testid="instrument-bounce-cancel"]')?.click();return true`); await idle(); await wait(800)
  }
  await app.ev(setThemeJs(THEMES[0]))
  await save()
  check('three cancelled bounces add nothing', JSON.stringify(kinds()) === JSON.stringify(before), kinds())
  // N6: the piano roll is unmounted (Mix page) and mounted again (Arrange) while a real-time bounce records: status + Cancel come back and Cancel works.
  await click('instrument-bounce-btn')
  check('N6: real-time bounce started before the remount', await recording())
  await click('music-view-mix'); await wait(500)
  const unmounted = await app.ev(`return !document.querySelector('[data-testid="instrument-freeze"]')`)
  await click('music-view-arrange'); await poll(`return !!document.querySelector('[data-testid="piano-roll"]')`); await openMore()
  const back = await recording()
  check('N6: after Mix -> Arrange (pane remounted) the status and Cancel are shown again', unmounted && back, { unmounted, back: !!back })
  await shoot('rt-bounce-remount-recording-1366x768.png')
  await click('instrument-bounce-cancel')
  check('N6: Cancel after the remount stops the bounce', await idle())
  await wait(800); await save()
  check('N6: no track added after cancel', JSON.stringify(kinds()) === JSON.stringify(before), kinds())
  const keptMode = await app.ev(`return document.querySelector('[data-testid="instrument-bounce-mode"]')?.value`)
  check('N6: the chosen Mode (Real-time) survives the remount', keptMode === 'realtime', keptMode)
  // U2 keyboard walk: Tab to Bounce to audio, Enter, focus on Cancel, Enter cancels, focus back on Bounce to audio.
  await focus('instrument-freeze-btn'); await realKey('Tab')
  check('Tab from Freeze track reaches Bounce to audio', (await activeId()) === 'instrument-bounce-btn', await activeId())
  await realKey('Enter')
  check('Enter starts a real-time bounce', await recording())
  const onCancel = await poll(`return document.activeElement?.dataset?.testid==='instrument-bounce-cancel'`, 20)
  check('focus moves to Cancel', onCancel, await activeId())
  await realKey('Enter'); await idle(); await wait(500)
  check('Enter on Cancel cancels; focus returns to Bounce to audio', (await activeId()) === 'instrument-bounce-btn', await activeId())
  await realKey('Enter')
  check('second keyboard bounce starts', await recording())
  await poll(`return document.activeElement?.dataset?.testid==='instrument-bounce-cancel'`, 20)
  await realKey('Escape'); const escIdle = await idle(); await wait(500)
  check('Esc on Cancel cancels', escIdle && (await activeId()) === 'instrument-bounce-btn', await activeId())
  await save()
  check('keyboard-cancelled bounces add nothing', JSON.stringify(kinds()) === JSON.stringify(before), kinds())
  // U1: Ctrl K finds "Cancel real-time bounce" only enabled while one runs, and runs it.
  const openSearch = async (q) => {
    await app.ev(`(document.querySelector('[data-testid="studio-search"]')||document.querySelector('[data-testid="topbar-search"]')).click();return true`); await wait(400)
    return app.ev(`const i=document.querySelector('.cmd-search input');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(i,${JSON.stringify(q)});i.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,300));
      return [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')].map(o=>({text:o.textContent,disabled:o.getAttribute('aria-disabled')==='true'}))`)
  }
  const idleHits = await openSearch('Cancel real-time bounce')
  const idleRow = idleHits.find((o) => o.text.includes('Cancel real-time bounce'))
  check('Ctrl K: Cancel real-time bounce is listed but disabled while idle', idleRow && idleRow.disabled, idleHits.slice(0, 3))
  const fz = await openSearch('Freeze track')
  check('Ctrl K: Freeze track and Bounce to audio are enabled for the open track', fz.some((o) => o.text.includes('Freeze track') && !o.disabled), fz.slice(0, 3))
  await realKey('Escape'); await wait(300)
  await click('instrument-bounce-btn')
  check('bounce for Ctrl K started', await recording())
  const hits = await openSearch('Cancel real-time bounce')
  check('Ctrl K finds Cancel real-time bounce enabled while one runs', hits[0]?.text.includes('Cancel real-time bounce') && !hits[0].disabled, hits.slice(0, 3))
  const stillRunning = await app.ev(`return document.body.textContent.includes('Recording in real time')`)
  await realKey('Enter')
  check('running it from Ctrl K cancels the bounce', stillRunning && await idle(), { stillRunning })
  await wait(800); await save()
  check('Ctrl K-cancelled bounce adds nothing', JSON.stringify(kinds()) === JSON.stringify(before), kinds())
  // A full real-time bounce (Ctrl K shot taken while it records, closed with Esc): one new audio track.
  await dismissToast()
  await click('instrument-bounce-btn')
  await recording()
  await openSearch('Cancel real-time bounce')
  await h.anchorCheck('rt-bounce-ctrlk-cancel-1366x768.png')
  await app.shot(path.join(shotsDir, 'rt-bounce-ctrlk-cancel-1366x768.png')); console.log('shot rt-bounce-ctrlk-cancel-1366x768.png')
  await realKey('Escape')
  const finished = await idle()
  await wait(500); await save()
  const after = kinds()
  check('real-time Bounce finishes and adds exactly one audio track', finished && after.length === before.length + 1 && after.filter(k => k.startsWith('audio')).length === before.filter(k => k.startsWith('audio')).length + 1, after)
  await shoot('rt-bounce-done-1366x768.png')
})

// 2) 1280x800 Mirage: the recording + done shots of the original review (and the help image source).
await session({ port: 9414, size: '1280x800', tag: '1280' }, async (h) => {
  const { setMode, save, click, recording, idle, shoot } = h
  await setMode('realtime'); await save()
  await click('instrument-bounce-btn')
  check('1280: recording shows status and Cancel', await recording())
  await shoot('rt-bounce-recording-1280x800.png')
  check('1280: bounce finishes', await idle())
  await wait(500)
  await shoot('rt-bounce-done-1280x800.png')
  // N10: open "Scale and chords…" inside the popover so it grows and flips above its More button (the lower panel is already at
  // its minimum height), then start a real-time bounce: the status + Cancel row grows it again; it must be re-measured and stay
  // inside the window, attached above the button.
  const { app, anchorCheck, anchorFit, openMore } = h
  await openMore()
  await click('midi-scale-open'); await wait(300)
  const flipped = await anchorFit()
  check('N10: the grown popover flips above its More button (idle), attached', flipped.ok && flipped.side === 'above', flipped)
  const h0 = await app.ev(`return Math.round(document.querySelector('.piano-more-body').getBoundingClientRect().height)`)
  await click('instrument-bounce-btn')
  check('N10: real-time bounce started in the flip-above position', await recording())
  await wait(300)
  const h1 = await app.ev(`return Math.round(document.querySelector('.piano-more-body').getBoundingClientRect().height)`)
  const af = await anchorCheck('rt-bounce-flip-recording-1280x800.png')
  check('N10: popover re-measured after the status row appeared: still above, inside the window, attached', af.ok && af.side === 'above', { h0, h1, ...af })
  await app.shot(path.join(shotsDir, 'rt-bounce-flip-recording-1280x800.png')); console.log('shot rt-bounce-flip-recording-1280x800.png')
  await app.ev(`document.querySelector('[data-testid="instrument-bounce-cancel"]')?.click();return true`); await idle()
})

// 3) 1366x768 at 125 %: the row still fits.
await session({ port: 9415, size: '1366x768', dpr: 1.25, tag: '125' }, async (h) => {
  const { app, setMode, save, click, recording, shoot, openMore } = h
  await setMode('realtime'); await save()
  await click('instrument-bounce-btn')
  check('125%: recording shows status and Cancel', await recording())
  await openMore()
  const fit = await app.ev(`const e=document.querySelector('[data-testid="instrument-freeze"]');const body=document.querySelector('.piano-more-body');const r=e.getBoundingClientRect(),b=body.getBoundingClientRect();return {row:[r.x,r.width].map(Math.round),body:[b.x,b.width].map(Math.round),inside:r.right<=b.right+1}`)
  check('125%: the bounce controls stay inside the More panel', fit.inside, fit)
  await shoot('rt-bounce-recording-mirage-1366x768-125.png')
  await app.ev(`document.querySelector('[data-testid="instrument-bounce-cancel"]')?.click();return true`); await h.idle(); await wait(500)
  await shoot('rt-bounce-idle-mirage-1366x768-125.png')
})

// 4) N9 help image source, 1920x1080: at 1280x800 / 1366x768 the visible lower panel (about 120-143 px, clipped by the page
// layout) has no room under More for the recording popover, so it flips above over the tab row. At full HD it hangs below.
await session({ port: 9416, size: '1920x1080', tag: 'help' }, async (h) => {
  const { setMode, save, click, recording, idle, shoot, anchorFit, app } = h
  await setMode('realtime'); await save()
  await click('instrument-bounce-btn')
  check('help: recording shows status and Cancel', await recording())
  await shoot('rt-bounce-help-recording-1920x1080.png')
  const hf = await anchorFit()
  check('N9: help shot popover hangs below its visible More button and covers no lower-panel tab', hf.ok && hf.side === 'below' && hf.coveredTabs.length === 0, hf)
  await app.ev(`document.querySelector('[data-testid="instrument-bounce-cancel"]')?.click();return true`); await idle()
})

for (const r of results.filter(x => !x.pass)) console.log('FAILED:', r.name, JSON.stringify(r.detail ?? ''))
console.log(`${results.filter(r => r.pass).length}/${results.length} passed`); process.exit(results.every(r => r.pass) ? 0 : 1)
