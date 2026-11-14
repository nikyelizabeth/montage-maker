// check: oneoff owner=UX-public-safe-gif-convert retire-after=1.6.12
// Public-safe build (npm run build:public-safe first): Convert lists GIF disabled with the build reason, the GIF
// Also-make chip is disabled, and a help shot of the Convert picker is saved.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-public-safe-gif-convert.mjs
import path from 'node:path'
import { mkdirSync } from 'node:fs'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const outDir = path.join(shotsDir, 'ux-public-safe-gif-convert')
mkdirSync(outDir, { recursive: true })

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}

const app = await startFresh({ port: 9493, env: { MM_BUILD_PROFILE: 'public-safe', MM_TEST_WINDOW_SIZE: '1440x900' } })

try {
  await wait(1500)
  const reached = await app.ev(`
    const tab = [...document.querySelectorAll('.home-tabs button, [role="tab"]')].find((b) => /\\bConvert\\b/i.test(b.textContent));
    if (tab) { tab.click(); await new Promise((r) => setTimeout(r, 1000)); return 'home-tab'; }
    const pill = document.querySelector('[aria-label^="Page:"]');
    if (pill) {
      pill.click();
      await new Promise((r) => setTimeout(r, 500));
      const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((b) => b.textContent.trim().replace(/^●\\s*/, '').startsWith('Convert'));
      if (it) { it.click(); await new Promise((r) => setTimeout(r, 1000)); return 'pill'; }
    }
    return null;
  `)
  check('opened Convert', !!reached, { reached })

  const state = await app.ev(`
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const root = document.querySelector('[data-testid="media-tools"]');
    // Output step + Convert mode shows the Convert picker and the Also-make chips.
    const steps = [...(root?.querySelectorAll('.media-tools-step') ?? [])];
    steps[2]?.click();
    await sleep(300);
    const convertSeg = [...(root?.querySelectorAll('button, [role="radio"]') ?? [])].find((b) => /^Convert$/i.test(b.textContent.trim()));
    convertSeg?.click();
    await sleep(400);
    const gifOpt = document.querySelector('option[value="videoToGif"]');
    const sel = gifOpt?.closest('select');
    sel?.scrollIntoView({ block: 'center' });
    const chip = [...document.querySelectorAll('[data-testid="media-tools-also"] button')].find((b) => /^GIF$/.test(b.textContent.trim()));
    return {
      mediaTools: !!root,
      gifOption: gifOpt ? { disabled: gifOpt.disabled, text: gifOpt.textContent, title: gifOpt.title } : null,
      selected: sel?.value ?? null,
      enabledOps: sel ? [...sel.options].filter((o) => !o.disabled).length : 0,
      chip: chip ? { disabled: chip.disabled, title: chip.title } : null
    };
  `)
  check('GIF conversion listed but disabled', state.gifOption?.disabled === true && /not in this build/.test(state.gifOption.text), state)
  check('GIF option carries the build reason', /isn't available in this build/.test(state.gifOption?.title ?? ''), state.gifOption)
  check('other conversions stay enabled', state.enabledOps >= 10, { enabledOps: state.enabledOps })
  check('GIF Also-make chip disabled with reason', state.chip == null || (state.chip.disabled && /isn't available in this build/.test(state.chip.title)), state.chip)

  await app.shot(path.join(outDir, 'convert-public-safe-gif-disabled.png'))
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
}

const pass = results.every((r) => r.pass)
console.log(JSON.stringify({ pass, results }, null, 2))
process.exit(pass ? 0 : 1)
