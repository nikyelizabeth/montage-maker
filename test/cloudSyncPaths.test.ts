import test from 'node:test'
import assert from 'node:assert/strict'
import { CLOUD_SYNC_WARNING, cloudRootsFromEnv, matchCloudSyncPath } from '../src/shared/cloudSyncPaths'
import { scanCloudSyncLocations, MOVE_LIBRARY_HINT } from '../src/main/library/cloudSyncCheck'

test('OneDrive env root matches Library under it', () => {
  const env = { OneDrive: 'C:\\Users\\a\\OneDrive', USERPROFILE: 'C:\\Users\\a' }
  const hit = matchCloudSyncPath('C:\\Users\\a\\OneDrive\\Montage Maker Dev Library', env)
  assert.ok(hit)
  assert.equal(hit!.provider, 'onedrive')
  assert.equal(hit!.via, 'path')
})

test('Dropbox / Google Drive / iCloud folder-name markers', () => {
  assert.equal(matchCloudSyncPath('D:\\Dropbox\\clips\\x', {})!.provider, 'dropbox')
  assert.equal(matchCloudSyncPath('C:\\Users\\a\\Google Drive\\lib', { USERPROFILE: 'C:\\Users\\a' })!.provider, 'google-drive')
  assert.equal(matchCloudSyncPath('C:\\Users\\a\\iCloud Drive\\Projects\\p.montage', { USERPROFILE: 'C:\\Users\\a' })!.provider, 'icloud')
})

test('ordinary Documents path is not a cloud hit', () => {
  assert.equal(matchCloudSyncPath('C:\\Users\\a\\Documents\\Montage Maker Dev Library', { USERPROFILE: 'C:\\Users\\a' }), null)
})

test('cloudRootsFromEnv includes OneDrive variants', () => {
  const roots = cloudRootsFromEnv({
    OneDrive: 'C:\\Od',
    OneDriveCommercial: 'C:\\OdBiz',
    USERPROFILE: 'C:\\Users\\a'
  })
  assert.ok(roots.some((r) => r.root === 'c:\\od'))
  assert.ok(roots.some((r) => r.provider === 'onedrive' && r.root.includes('onedrive')))
})

test('scanCloudSyncLocations reports warning + move hint; never empty warning when hit', async () => {
  const report = await scanCloudSyncLocations(
    { library: 'C:\\Users\\a\\OneDrive\\Lib', appData: 'C:\\Users\\a\\AppData\\Roaming\\x' },
    { env: { OneDrive: 'C:\\Users\\a\\OneDrive', USERPROFILE: 'C:\\Users\\a' }, attrsOf: async () => null }
  )
  assert.ok(report.findings.some((f) => f.role === 'library'))
  assert.equal(report.warning, CLOUD_SYNC_WARNING)
  assert.equal(report.moveLibraryHint, MOVE_LIBRARY_HINT)
})

test('reparse/placeholder attributes produce a via=reparse finding', async () => {
  const report = await scanCloudSyncLocations(
    { library: 'C:\\Local\\Lib' },
    { env: { USERPROFILE: 'C:\\Users\\a' }, attrsOf: async () => 0x00400000 }
  )
  assert.equal(report.findings.length, 1)
  assert.equal(report.findings[0]!.hit.via, 'reparse')
  assert.ok(report.warning)
})
