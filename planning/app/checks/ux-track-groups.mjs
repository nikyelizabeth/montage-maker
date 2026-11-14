// check: oneoff owner=ux-track-groups retire-after=never
// FIX-track-group-headers-music-same-as-video: Music/MV headers match Video GROUP_HEADER_H (14px);
// multi-purpose fixture (Audio+MIDI+Drums); collapse-state shots with Music visible.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-track-groups.mjs
import { writeFileSync, mkdirSync, readFileSync, copyFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const { GROUP_HEADER_H } = await import('../../../src/shared/timelineLayout.ts')
const EXPECT_H = GROUP_HEADER_H // 14 — Video canvas group header height

/** Same rule as src/shared/combinedTimelineLayout.collapsedVideoHeaderVisible (kept local so the harness never depends on a stale transform). */
function videoHeaderVisible(bodyTop, bodyHeight, musicTop, headerH = EXPECT_H, tol = 2) {
  if (![bodyTop, bodyHeight, musicTop, headerH].every((n) => Number.isFinite(n))) return false
  if (headerH <= 0) return false
  if (bodyHeight + tol < headerH) return false
  return bodyTop + headerH <= musicTop + tol
}

const fixtureDir = path.join(os.tmpdir(), `mm-ux-track-groups-${Date.now()}`)
mkdirSync(fixtureDir, { recursive: true })

/** Temp multi-purpose music: Audio + MIDI + Drums so sub-group headers are shown. */
function multiPurposeMusic() {
  const music = starterMusicSection({})
  const base = { gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
  music.tracks = [
    { id: 'trk-a1', type: 'audio', name: 'Audio 1', ...base },
    { id: 'trk-a2', type: 'audio', name: 'Audio 2', ...base },
    { id: 'trk-m1', type: 'midi', name: 'MIDI 1', ...base },
    { id: 'trk-d1', type: 'drum', name: 'Drums 1', ...base }
  ]
  return music
}

const results = []
const rec = (name, pass, detail) => {
  results.push({ name, pass, detail })
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 600)}`)
}

const measureScript = `
  const EXPECT = ${EXPECT_H};
  const rect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: r.top, left: r.left, bottom: r.bottom, right: r.right, width: r.width, height: r.height };
  };
  const intersect = (a, b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const heads = [...document.querySelectorAll('[data-testid="track-group-head-section"], [data-testid="track-group-head-group"]')];
  const rows = [...document.querySelectorAll('[data-testid="music-section-row"], [data-testid="music-group-row"]')];
  const toggles = [...document.querySelectorAll('[data-testid="track-group-toggle"]')];
  const headRs = heads.map((el) => {
    const r = rect(el);
    return { title: el.getAttribute('data-group-title'), level: el.getAttribute('data-testid'), top: r.top, left: r.left, bottom: r.bottom, right: r.right, width: r.width, height: r.height };
  });
  const rowRs = rows.map((el) => {
    const r = rect(el);
    return {
      testid: el.getAttribute('data-testid'),
      group: el.getAttribute('data-group'),
      collapsed: el.getAttribute('data-collapsed'),
      top: r.top, left: r.left, bottom: r.bottom, right: r.right, width: r.width, height: r.height,
      headers: el.querySelectorAll('[data-testid^="track-group-head-"]').length,
      summaryLabels: el.querySelectorAll('.track-group-summary-label').length
    };
  });
  let overlap = false;
  for (let i = 0; i < headRs.length; i++) {
    for (let j = i + 1; j < headRs.length; j++) {
      if (intersect(headRs[i], headRs[j])) overlap = true;
    }
  }
  const lanes = [...document.querySelectorAll('[data-testid="music-lane"]')].map((el) => rect(el));
  let headLaneOverlap = false;
  for (const h of headRs) {
    for (const l of lanes) {
      if (intersect(h, l)) headLaneOverlap = true;
    }
  }
  const heights = headRs.map((h) => Math.round(h.height));
  const toggleHs = toggles.map((el) => Math.round(rect(el).height));
  const allH = [...heights, ...toggleHs];
  const heightOk = allH.length > 0 && allH.every((h) => Math.abs(h - EXPECT) <= 1);
  const equalOk = heights.length <= 1 || heights.every((h) => Math.abs(h - heights[0]) <= 1);
  const collapsedRows = rowRs.filter((r) => r.collapsed === 'true');
  // Timeline viewport for collapsed-header visibility (expanded subgroups may scroll out — that is fine).
  const tlEl = document.querySelector('[data-testid="combined-timeline"]') || document.querySelector('[data-testid="arrangement"]') || document.querySelector('.tl-editor');
  const tl = tlEl?.getBoundingClientRect();
  const collapsedOk = collapsedRows.every((r) => {
    if (r.headers !== 1 || r.summaryLabels !== 0) return false;
    if (Math.abs(Math.round(r.height) - EXPECT) > 2) return false;
    // Collapsed header must stay inside the timeline viewport (never removed / scrolled away).
    if (!tl) return false;
    return r.top >= tl.top - 1 && r.bottom <= tl.bottom + 1 && r.height >= EXPECT - 1;
  });
  const oneHeaderPerRow = rowRs.every((r) => r.headers === 1);
  const prefsGone = toggles.every((t) => !t.classList.contains('prefs-group-toggle') && !t.classList.contains('section-toggle'));
  const titles = headRs.map((h) => h.title);
  const hasMusic = titles.includes('Music');
  const hasSub = titles.some((t) => /Audio|MIDI|Drums/i.test(t || ''));
  return {
    headCount: heads.length,
    rowCount: rows.length,
    heights,
    toggleHs,
    expectH: EXPECT,
    heightOk,
    equalOk,
    collapsedOk,
    collapsedCount: collapsedRows.length,
    oneHeaderPerRow,
    overlap,
    headLaneOverlap,
    prefsGone,
    titles,
    hasMusic,
    hasSub,
    headRs,
    rowRs
  };
`

const runMeasure = `return (() => { ${measureScript} })()`

const revealMusic = `
  const el = document.querySelector('[data-testid="music-section-row"], [data-testid="combined-music"]');
  el?.scrollIntoView({ block: 'start', inline: 'nearest' });
  const band = document.querySelector('[data-testid="combined-music"] .arrangement, [data-testid="arrangement"]');
  band?.scrollTo?.(0, 0);
  await new Promise((r) => setTimeout(r, 300));
  return !!document.querySelector('[data-testid="track-group-head-section"]');
`

const collapseVideoCmd = `
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
  await w(500);
  const inp = document.querySelector('.cmd-search input[role="combobox"]');
  if (!inp) return 'no-palette';
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  set.call(inp, 'timeline groups');
  inp.dispatchEvent(new Event('input', { bubbles: true }));
  await w(500);
  const it = [...document.querySelectorAll('.cmd-search [role="option"]')].find((x) => /Collapse\\/Expand all timeline groups/i.test(x.textContent));
  if (!it) return 'no-command';
  it.click();
  await w(800);
  return 'ok';
`

const openCombined = `
  let b = document.querySelector('[data-studio="combined"]');
  if (!b) {
    const t = [...document.querySelectorAll('button')].find((x) => /Music Video|Combined/.test(x.textContent || '') && /studio/i.test(x.getAttribute('aria-label') || x.textContent || ''));
    if (t) {
      t.click();
      await new Promise((r) => setTimeout(r, 300));
      b = [...document.querySelectorAll('[role^="menuitem"], [data-studio="combined"]')].find((x) => /Music Video|Combined/.test(x.textContent || '') || x.dataset?.studio === 'combined');
    }
  }
  if (b) b.click();
  await new Promise((r) => setTimeout(r, 600));
  ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click();
  await new Promise((r) => setTimeout(r, 1200));
  return {
    ok: !!document.querySelector('[data-testid="combined-timeline"]') && !!document.querySelector('[data-testid="combined-music"]'),
    heads: document.querySelectorAll('[data-testid="combined-music"] [data-testid^="track-group-head-"]').length,
    groups: [...document.querySelectorAll('[data-testid="combined-music"] [data-testid="music-group-row"]')].map((el) => el.getAttribute('data-group'))
  };
`

let app
try {
  // --- Music studio: temp copy of f1 + multi-purpose music (Audio/MIDI/Drums). ---
  app = await startFresh({ port: 9388, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
  await new Promise((r) => setTimeout(r, 1200))
  const mfile = path.join(fixtureDir, 'track-groups-music.montage.json')
  {
    copyFileSync('planning/spikes/tm/f1.montage.json', mfile)
    const mproj = JSON.parse(readFileSync(mfile, 'utf8'))
    mproj.music = multiPurposeMusic()
    writeFileSync(mfile, JSON.stringify(mproj))
  }
  await app.open(mfile, { music: true })
  await new Promise((r) => setTimeout(r, 1500))
  await app.ev(`
    const sw = document.querySelector('[data-studio="music"]');
    if (sw) sw.click();
    else {
      document.querySelector('[aria-label$="(switch Studio)"]')?.click();
      await new Promise((r) => setTimeout(r, 300));
      [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music$/i.test(x.textContent.trim()) || /Music Studio/i.test(x.textContent))?.click();
    }
    await new Promise((r) => setTimeout(r, 1200));
    return {
      arr: !!document.querySelector('[data-testid="arrangement"]'),
      groups: [...document.querySelectorAll('[data-testid="music-group-row"]')].map((el) => el.getAttribute('data-group'))
    };
  `).then((r) => rec('music studio open multi-purpose', !!r?.arr && (r.groups?.length ?? 0) >= 2, r))

  for (const theme of ['mirage', 'light']) {
    await app.ev(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme === 'mirage' ? 'dark' : 'light')}); await new Promise((r) => setTimeout(r, 400)); return 1`)
    await app.ev(revealMusic)
    const ui = await app.ev(`return {
      arrangement: !!document.querySelector('[data-testid="arrangement"]'),
      section: !!document.querySelector('[data-testid="music-section-row"]'),
      groups: [...document.querySelectorAll('[data-testid="music-group-row"]')].map((el) => el.getAttribute('data-group')),
      toggles: document.querySelectorAll('[data-testid="track-group-toggle"]').length,
      prefs: document.querySelectorAll('.prefs-group-toggle, .track-group-toggle.section-toggle').length
    }`)
    rec(`music multi-purpose chrome (${theme})`, ui.arrangement && ui.section && ui.groups.length >= 2 && ui.prefs === 0, ui)

    // all expanded
    const m1 = await app.ev(runMeasure)
    rec(`music all-expanded measure (${theme})`, m1.heightOk && m1.equalOk && m1.oneHeaderPerRow && !m1.overlap && !m1.headLaneOverlap && m1.prefsGone && m1.hasMusic && m1.hasSub, m1)
    await app.shot(path.join(shotsDir, `ux-track-groups-music-all-expanded-${theme}-1366.png`))
    // Keep legacy names for manager comparison
    await app.shot(path.join(shotsDir, `ux-track-groups-music-expanded-${theme}-1366.png`))

    // one sub-group collapsed
    await app.ev(`
      const btn = document.querySelector('[data-testid="music-group-row"] [data-testid="track-group-toggle"]');
      btn?.click();
      await new Promise((r) => setTimeout(r, 400));
      return btn?.getAttribute('aria-expanded');
    `).then((aria) => rec(`music one sub-group collapse (${theme})`, aria === 'false', { aria }))
    const mSub = await app.ev(runMeasure)
    rec(`music one-subgroup-collapsed measure (${theme})`, mSub.collapsedCount >= 1 && mSub.collapsedOk && mSub.heightOk && mSub.oneHeaderPerRow && !mSub.overlap, mSub)
    await app.shot(path.join(shotsDir, `ux-track-groups-music-subgroup-collapsed-${theme}-1366.png`))

    // Music section collapsed
    await app.ev(`
      // re-expand subgroup first
      const g = document.querySelector('[data-testid="music-group-row"][data-collapsed="true"] [data-testid="track-group-toggle"]');
      if (g?.getAttribute('aria-expanded') === 'false') g.click();
      await new Promise((r) => setTimeout(r, 200));
      const btn = document.querySelector('[data-testid="music-section-row"] [data-testid="track-group-toggle"]');
      if (btn?.getAttribute('aria-expanded') !== 'false') btn?.click();
      await new Promise((r) => setTimeout(r, 400));
      return btn?.getAttribute('aria-expanded');
    `).then((aria) => rec(`music section collapse (${theme})`, aria === 'false', { aria }))
    const m2 = await app.ev(runMeasure)
    rec(`music section-collapsed measure (${theme})`, m2.collapsedCount >= 1 && m2.collapsedOk && m2.heightOk && m2.oneHeaderPerRow && !m2.overlap, m2)
    await app.shot(path.join(shotsDir, `ux-track-groups-music-collapsed-${theme}-1366.png`))
    await app.shot(path.join(shotsDir, `ux-track-groups-music-section-collapsed-${theme}-1366.png`))

    // all collapsed (section already collapsed — also collapse any open groups after re-expand then Alt isn't needed)
    await app.ev(`
      const sec = document.querySelector('[data-testid="music-section-row"] [data-testid="track-group-toggle"]');
      if (sec?.getAttribute('aria-expanded') === 'false') { sec.click(); await new Promise((r) => setTimeout(r, 300)); }
      for (const btn of [...document.querySelectorAll('[data-testid="music-group-row"] [data-testid="track-group-toggle"]')]) {
        if (btn.getAttribute('aria-expanded') !== 'false') btn.click();
      }
      await new Promise((r) => setTimeout(r, 200));
      if (sec?.getAttribute('aria-expanded') !== 'false') sec?.click();
      await new Promise((r) => setTimeout(r, 400));
      return true;
    `)
    const mAll = await app.ev(runMeasure)
    rec(`music all-collapsed measure (${theme})`, mAll.collapsedCount >= 1 && mAll.collapsedOk && mAll.heightOk && !mAll.overlap, mAll)
    await app.shot(path.join(shotsDir, `ux-track-groups-music-all-collapsed-${theme}-1366.png`))

    // Restore expanded for next theme
    await app.ev(`
      const sec = document.querySelector('[data-testid="music-section-row"] [data-testid="track-group-toggle"]');
      if (sec?.getAttribute('aria-expanded') === 'false') sec.click();
      await new Promise((r) => setTimeout(r, 300));
      for (const btn of [...document.querySelectorAll('[data-testid="music-group-row"] [data-testid="track-group-toggle"]')]) {
        if (btn.getAttribute('aria-expanded') === 'false') btn.click();
      }
      await new Promise((r) => setTimeout(r, 300));
      return 1;
    `)
  }

  // --- Music Video ---
  await app.stop()
  app = await startFresh({ port: 9390, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
  await new Promise((r) => setTimeout(r, 1200))
  const cfile = path.join(fixtureDir, 'track-groups-combined.montage.json')
  {
    copyFileSync('planning/spikes/tm/f1.montage.json', cfile)
    const cproj = JSON.parse(readFileSync(cfile, 'utf8'))
    cproj.music = multiPurposeMusic()
    writeFileSync(cfile, JSON.stringify(cproj))
  }
  await app.open(cfile, { music: true })
  await new Promise((r) => setTimeout(r, 1500))
  await app.ev(openCombined).then((r) => rec('music video open', !!r?.ok && (r.groups?.length ?? 0) >= 2, r))

  for (const theme of ['mirage', 'light']) {
    await app.ev(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme === 'mirage' ? 'dark' : 'light')}); await new Promise((r) => setTimeout(r, 400)); return 1`)

    // Ensure video expanded, music expanded, reveal music band
    await app.ev(`
      const sec = document.querySelector('[data-testid="combined-music"] [data-testid="music-section-row"] [data-testid="track-group-toggle"]');
      if (sec?.getAttribute('aria-expanded') === 'false') sec.click();
      await new Promise((r) => setTimeout(r, 200));
      for (const btn of [...document.querySelectorAll('[data-testid="combined-music"] [data-testid="music-group-row"] [data-testid="track-group-toggle"]')]) {
        if (btn.getAttribute('aria-expanded') === 'false') btn.click();
      }
      await new Promise((r) => setTimeout(r, 200));
      return 1;
    `)
    await app.ev(revealMusic)

    const mv = await app.ev(`
      const video = document.querySelector('.combined-video')?.getBoundingClientRect();
      const music = document.querySelector('.combined-music, [data-testid="combined-music"]')?.getBoundingClientRect();
      const heads = [...document.querySelectorAll('[data-testid="combined-music"] [data-testid^="track-group-head-"]')].map((el) => {
        const r = el.getBoundingClientRect();
        return { title: el.getAttribute('data-group-title'), top: r.top, bottom: r.bottom, height: r.height };
      });
      const videoCovered = !!(video && music && music.top < video.bottom - 2 && heads.some((h) => h.top < video.bottom - 2));
      const m = (() => { ${measureScript} })();
      const musicVisible = heads.some((h) => h.top >= 0 && h.bottom <= (window.innerHeight || 768) && h.height >= 8);
      return { videoCovered, musicVisible, videoH: video ? Math.round(video.height) : null, musicTop: music ? Math.round(music.top) : null, videoBottom: video ? Math.round(video.bottom) : null, heads, ...m };
    `)
    rec(`music video all-expanded (${theme})`, !mv.videoCovered && mv.heightOk && mv.equalOk && mv.oneHeaderPerRow && !mv.overlap && mv.prefsGone && mv.hasSub, mv)
    await app.shot(path.join(shotsDir, `ux-track-groups-musicvideo-all-expanded-${theme}-1366.png`))
    await app.shot(path.join(shotsDir, `ux-track-groups-musicvideo-expanded-${theme}-1366.png`))

    // Video collapsed → Music moves up; Video header (canvas) must remain visible above Music
    await app.ev(collapseVideoCmd).then((c1) => rec(`music video collapse-video cmd (${theme})`, c1 === 'ok', { c1 }))
    await app.ev(revealMusic)
    const mvVid = await app.ev(`
      const host = document.querySelector('.combined-video');
      const video = host?.getBoundingClientRect();
      const body = host?.querySelector('.tl-body')?.getBoundingClientRect();
      const music = document.querySelector('[data-testid="combined-music"]')?.getBoundingClientRect();
      const m = (() => { ${measureScript} })();
      const musicVisible = (m.headRs || []).some((h) => h.top > 40 && h.bottom < 760);
      return {
        videoH: video ? Math.round(video.height) : null,
        musicTop: music ? Math.round(music.top) : null,
        musicVisible,
        panelsOpen: host?.dataset.panelsOpen ?? null,
        contentH: host?.dataset.contentH ? Number(host.dataset.contentH) : null,
        chromeH: host?.dataset.chromeH ? Number(host.dataset.chromeH) : null,
        groupHeaderH: host?.dataset.groupHeaderH ? Number(host.dataset.groupHeaderH) : null,
        headerStackH: host?.dataset.headerStackH ? Number(host.dataset.headerStackH) : null,
        panelsHdrY: host?.dataset.panelsHdrY ? Number(host.dataset.panelsHdrY) : null,
        panelsBodyH: host?.dataset.panelsBodyH ? Number(host.dataset.panelsBodyH) : null,
        contentBottomH: host?.dataset.contentBottomH ? Number(host.dataset.contentBottomH) : null,
        packCollapsed: host?.dataset.packCollapsed ?? null,
        groupHdrs: host?.dataset.groupHdrs ? Number(host.dataset.groupHdrs) : null,
        bottomH: host?.dataset.bottomH ? Number(host.dataset.bottomH) : null,
        bodyTop: body ? body.top : null,
        bodyHeight: body ? body.height : null,
        ...m
      };
    `)
    const videoHdrOk = videoHeaderVisible(mvVid.bodyTop, mvVid.bodyHeight, mvVid.musicTop, mvVid.groupHeaderH || EXPECT_H)
    // Collapsed Video *group* height (from panelsHdrY to Music, or content after header stack) == Music header (±1).
    const musicHead = (mvVid.headRs || []).find((h) => h.title === 'Music')
    const musicCollapsedH = musicHead ? Math.round(musicHead.height) : EXPECT_H
    const expectVideoH = mvVid.groupHeaderH || EXPECT_H
    const videoCollapsedH = Number.isFinite(mvVid.bodyTop) && Number.isFinite(mvVid.musicTop) && Number.isFinite(mvVid.panelsHdrY)
      ? Math.round(mvVid.musicTop - (mvVid.bodyTop + mvVid.panelsHdrY))
      : (Number.isFinite(mvVid.panelsBodyH) && Number.isFinite(mvVid.contentBottomH)
        ? Math.round(expectVideoH + mvVid.panelsBodyH + mvVid.contentBottomH)
        : null)
    const heightMatchOk = videoCollapsedH != null
      && mvVid.panelsBodyH === 0
      && Math.abs(videoCollapsedH - musicCollapsedH) <= 1
      && Math.abs(videoCollapsedH - expectVideoH) <= 1
    rec(
      `music video video-collapsed (${theme})`,
      mvVid.panelsOpen === '0' && videoHdrOk && heightMatchOk && mvVid.heightOk && mvVid.oneHeaderPerRow && !mvVid.overlap && mvVid.hasMusic,
      { videoHdrOk, heightMatchOk, videoCollapsedH, musicCollapsedH, expectH: EXPECT_H, ...mvVid }
    )
    await app.shot(path.join(shotsDir, `ux-track-groups-musicvideo-video-collapsed-${theme}-1366.png`))

    // Music section collapsed (video still collapsed)
    await app.ev(`
      const btn = document.querySelector('[data-testid="combined-music"] [data-testid="music-section-row"] [data-testid="track-group-toggle"]');
      if (btn?.getAttribute('aria-expanded') !== 'false') btn?.click();
      await new Promise((r) => setTimeout(r, 400));
      return btn?.getAttribute('aria-expanded');
    `).then((aria) => rec(`music video music-section collapse (${theme})`, aria === 'false', { aria }))
    const mvc = await app.ev(runMeasure)
    const mvcVid = await app.ev(`
      const host = document.querySelector('.combined-video');
      const body = host?.querySelector('.tl-body')?.getBoundingClientRect();
      const music = document.querySelector('[data-testid="combined-music"]')?.getBoundingClientRect();
      return {
        panelsOpen: host?.dataset.panelsOpen ?? null,
        bodyTop: body ? body.top : null,
        bodyHeight: body ? body.height : null,
        musicTop: music ? Math.round(music.top) : null,
        groupHeaderH: host?.dataset.groupHeaderH ? Number(host.dataset.groupHeaderH) : null
      };
    `)
    const mvcHdrOk = videoHeaderVisible(mvcVid.bodyTop, mvcVid.bodyHeight, mvcVid.musicTop, mvcVid.groupHeaderH || EXPECT_H)
    const mvcHost = await app.ev(`
      const host = document.querySelector('.combined-video');
      return {
        panelsHdrY: host?.dataset.panelsHdrY ? Number(host.dataset.panelsHdrY) : null,
        panelsBodyH: host?.dataset.panelsBodyH ? Number(host.dataset.panelsBodyH) : null,
        contentBottomH: host?.dataset.contentBottomH ? Number(host.dataset.contentBottomH) : null,
        groupHeaderH: host?.dataset.groupHeaderH ? Number(host.dataset.groupHeaderH) : null
      };
    `)
    const mvcMusicRow = (mvc.rowRs || []).find((r) => r.collapsed === 'true' && r.testid === 'music-section-row')
    const mvcMusicH = mvcMusicRow ? Math.round(mvcMusicRow.height) : ((mvc.headRs || []).find((h) => h.title === 'Music')?.height ?? EXPECT_H)
    const mvcExpect = mvcHost.groupHeaderH || EXPECT_H
    const mvcVideoH = Number.isFinite(mvcVid.bodyTop) && Number.isFinite(mvcVid.musicTop) && Number.isFinite(mvcHost.panelsHdrY)
      ? Math.round(mvcVid.musicTop - (mvcVid.bodyTop + mvcHost.panelsHdrY))
      : null
    const mvcHeightMatchOk = mvcVideoH != null && mvcHost.panelsBodyH === 0
      && Math.abs(mvcVideoH - mvcMusicH) <= 1
      && Math.abs(mvcVideoH - mvcExpect) <= 1
    rec(
      `music video music-collapsed measure (${theme})`,
      mvc.collapsedCount >= 1 && mvc.collapsedOk && mvc.heightOk && mvc.oneHeaderPerRow && !mvc.overlap && mvcVid.panelsOpen === '0' && mvcHdrOk && mvcHeightMatchOk,
      { mvcHdrOk, mvcHeightMatchOk, mvcVideoH, mvcMusicH, ...mvcHost, ...mvcVid, ...mvc }
    )
    await app.shot(path.join(shotsDir, `ux-track-groups-musicvideo-collapsed-${theme}-1366.png`))
    await app.shot(path.join(shotsDir, `ux-track-groups-musicvideo-music-collapsed-${theme}-1366.png`))

    // Expand music, collapse one sub-group
    await app.ev(`
      const sec = document.querySelector('[data-testid="combined-music"] [data-testid="music-section-row"] [data-testid="track-group-toggle"]');
      if (sec?.getAttribute('aria-expanded') === 'false') sec.click();
      await new Promise((r) => setTimeout(r, 300));
      for (const btn of [...document.querySelectorAll('[data-testid="combined-music"] [data-testid="music-group-row"] [data-testid="track-group-toggle"]')]) {
        if (btn.getAttribute('aria-expanded') === 'false') btn.click();
      }
      await new Promise((r) => setTimeout(r, 200));
      const first = document.querySelector('[data-testid="combined-music"] [data-testid="music-group-row"] [data-testid="track-group-toggle"]');
      first?.click();
      await new Promise((r) => setTimeout(r, 400));
      return first?.getAttribute('aria-expanded');
    `).then((aria) => rec(`music video subgroup collapse (${theme})`, aria === 'false', { aria }))
    const mvSub = await app.ev(runMeasure)
    rec(`music video subgroup-collapsed measure (${theme})`, mvSub.collapsedCount >= 1 && mvSub.collapsedOk && mvSub.heightOk && !mvSub.overlap, mvSub)
    await app.shot(path.join(shotsDir, `ux-track-groups-musicvideo-subgroup-collapsed-${theme}-1366.png`))

    // all collapsed
    await app.ev(`
      for (const btn of [...document.querySelectorAll('[data-testid="combined-music"] [data-testid="music-group-row"] [data-testid="track-group-toggle"]')]) {
        if (btn.getAttribute('aria-expanded') !== 'false') btn.click();
      }
      await new Promise((r) => setTimeout(r, 200));
      const sec = document.querySelector('[data-testid="combined-music"] [data-testid="music-section-row"] [data-testid="track-group-toggle"]');
      if (sec?.getAttribute('aria-expanded') !== 'false') sec?.click();
      await new Promise((r) => setTimeout(r, 400));
      return 1;
    `)
    const mvAll = await app.ev(runMeasure)
    rec(`music video all-collapsed measure (${theme})`, mvAll.collapsedOk && mvAll.heightOk && !mvAll.overlap, mvAll)
    await app.shot(path.join(shotsDir, `ux-track-groups-musicvideo-all-collapsed-${theme}-1366.png`))

    // Restore: expand video groups + music for next theme
    await app.ev(collapseVideoCmd) // toggles back to expanded
    await app.ev(`
      const sec = document.querySelector('[data-testid="combined-music"] [data-testid="music-section-row"] [data-testid="track-group-toggle"]');
      if (sec?.getAttribute('aria-expanded') === 'false') sec.click();
      await new Promise((r) => setTimeout(r, 300));
      for (const btn of [...document.querySelectorAll('[data-testid="combined-music"] [data-testid="music-group-row"] [data-testid="track-group-toggle"]')]) {
        if (btn.getAttribute('aria-expanded') === 'false') btn.click();
      }
      await new Promise((r) => setTimeout(r, 300));
      return 1;
    `)
  }

  // --- Video studio ---
  await app.stop()
  app = await startFresh({ port: 9389, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
  await new Promise((r) => setTimeout(r, 1200))
  const vfile = path.join(fixtureDir, 'track-groups-video.montage.json')
  {
    copyFileSync('planning/spikes/tm/f1.montage.json', vfile)
    const vproj = JSON.parse(readFileSync(vfile, 'utf8'))
    vproj.music = multiPurposeMusic()
    writeFileSync(vfile, JSON.stringify(vproj))
  }
  await app.open(vfile)
  await new Promise((r) => setTimeout(r, 2500))

  for (const theme of ['mirage', 'light']) {
    await app.ev(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme === 'mirage' ? 'dark' : 'light')}); await new Promise((r) => setTimeout(r, 400)); return 1`)
    await app.ev(`
      const sw = document.querySelector('[data-studio="video"]');
      if (sw) sw.click();
      else {
        document.querySelector('[aria-label$="(switch Studio)"]')?.click();
        await new Promise((r) => setTimeout(r, 300));
        [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /Video/i.test(x.textContent))?.click();
      }
      await new Promise((r) => setTimeout(r, 1000));
      return 1;
    `)
    await app.shot(path.join(shotsDir, `ux-track-groups-video-expanded-${theme}-1366.png`))
    const c1 = await app.ev(collapseVideoCmd)
    rec(`video collapse-all command (${theme})`, c1 === 'ok', { c1 })
    await app.shot(path.join(shotsDir, `ux-track-groups-video-collapsed-${theme}-1366.png`))
    await app.ev(collapseVideoCmd)
    rec(`video shots (${theme})`, true, { theme })
  }
} catch (e) {
  rec('harness', false, String(e))
  console.error(e)
} finally {
  try { await app?.stop() } catch { /* */ }
}

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
