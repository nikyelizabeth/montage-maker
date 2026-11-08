import { test } from 'node:test'
import assert from 'node:assert/strict'
import { friendlyError } from '../src/shared/friendlyError'

const cases: Array<[string, unknown, string, string | undefined]> = [
  ['audio', 'Audio device disconnected', 'audio-device-lost', 'switch-audio-device'],
  ['disk', Object.assign(new Error('write failed'), { code: 'ENOSPC' }), 'disk-full', 'choose-export-folder'],
  ['media', "ENOENT: no such file 'C:\\clips\\a.mp4'", 'media-missing', 'relink-media'],
  ['perm', 'EACCES: permission denied', 'permission-denied', 'check-permissions'],
  ['busy', 'EBUSY: resource busy', 'file-busy', 'retry'],
  ['codec', 'Unsupported codec', 'codec-unsupported', 'open-settings-codecs'],
  ['locked', 'Project is locked by another instance', 'project-locked', 'unlock-project'],
  ['corrupt', 'Unexpected end of JSON input', 'project-corrupt', 'restore-backup'],
  ['net', 'getaddrinfo ENOTFOUND example.com', 'network', 'retry'],
  ['ffmpeg', 'ffmpeg exited with code 1', 'export-failed', 'retry'],
  ['unknown', 'zzz', 'unknown', 'retry']
]

for (const [name, raw, id, fix] of cases) {
  test(`friendlyError: ${name}`, () => {
    const r = friendlyError(raw)
    assert.equal(r.id, id)
    assert.equal(r.fix?.id, fix)
    assert.ok(r.title.length > 0 && r.why.length > 0)
  })
}
