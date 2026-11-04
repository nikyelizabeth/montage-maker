import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BRAND_NAME } from '../src/shared/brand'
import { RELEASE_SOURCE } from '../src/shared/updates'
import { browserHostTitle, NEUTRAL_BROWSER_TITLE } from '../src/shared/browserTitle'
import { trayText, doneText } from '../src/shared/background'

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('BR-1: the display name is one constant and reaches the shared texts', () => {
  assert.equal(BRAND_NAME, 'Montage Mirage')
  assert.equal(NEUTRAL_BROWSER_TITLE, 'Browser · Montage Mirage')
  assert.equal(browserHostTitle({ pageTitle: 'X', concealed: false, neutral: false }), 'X · Montage Mirage')
  assert.equal(trayText([], false, false), 'Montage Mirage')
  assert.equal(doneText('done', 'render', true).title, 'Montage Mirage')
})

test('BR-1: identifiers that must not change are unchanged (appId, productName, update feed, data folders, schema)', () => {
  const pkg = JSON.parse(read('package.json')) as {
    build: { appId: string; productName: string; win: { artifactName: string }; nsis: { artifactName: string }; publish: Array<{ provider: string; owner: string; repo: string }> }
  }
  assert.equal(pkg.build.appId, 'com.montagemaker.app')
  assert.equal(pkg.build.productName, 'Montage Maker')
  assert.equal(pkg.build.win.artifactName, '${productName} ${version} win-x64.${ext}')
  assert.equal(pkg.build.nsis.artifactName, 'Montage-Maker-Setup-${version}.${ext}')
  assert.equal(pkg.build.publish[0].provider, 'github')
  assert.equal(pkg.build.publish[0].owner, 'nikyelizabeth')
  assert.equal(pkg.build.publish[0].repo, 'montage-maker-releases')
  assert.deepEqual({ ...RELEASE_SOURCE }, { provider: 'github', owner: 'nikyelizabeth', repo: 'montage-maker-releases' })
  const ch = read('src/main/channel.ts')
  assert.ok(ch.includes("'Montage Maker Stable' : 'Montage Maker Dev'"), 'data folder names keep their 1.6.1 values')
  assert.ok(ch.includes("export const OUTPUT_FOLDER = CHANNEL === 'stable' ? 'Montage Maker' : 'Montage Maker Dev'"))
  assert.ok(ch.includes("export const APP_TITLE = CHANNEL === 'stable' ? 'Montage Maker' : 'Montage Maker Dev'"), 'app.setName input is not rebranded')
  assert.ok(read('src/main/library/service.ts').includes("'Montage Maker Library' : 'Montage Maker Dev Library'"))
})
