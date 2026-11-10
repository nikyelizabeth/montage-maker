import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkShellPath } from '../src/main/shellOpen'

test('accepts drive-absolute output folders and media files', () => {
  for (const p of ['C:\\Users\\a\\Videos\\Montage', 'D:/exports/song.mp4', 'C:\\out\\Mix.wav', 'C:\\out\\stem 01.flac.mmenc', 'C:\\out\\folder\\']) {
    assert.equal(checkShellPath(p, true).ok, true, p)
  }
})

test('refuses non-strings, URLs, UNC/device and relative paths', () => {
  for (const p of [undefined, 42, '', 'x'.repeat(5000), 'http://evil/x.mp4', 'file:///C:/x.mp4', 'ms-settings:privacy', '\\\\server\\share\\x.mp4',
    '\\\\?\\C:\\x.mp4', '//server/x', 'C:relative.mp4', '\\rooted\\x.mp4', 'out\\x.mp4', 'C:\\a\u0000b.mp4']) {
    assert.equal(checkShellPath(p, true).ok, false, String(p))
    assert.equal(checkShellPath(p, false).ok, false, String(p))
  }
})

test('openPath refuses runnable types, including trailing dot/space and streams; reveal allows them', () => {
  for (const p of ['C:\\x\\payload.exe', 'C:\\x\\a.BAT', 'C:\\x\\link.lnk', 'C:\\x\\run.hta', 'C:\\x\\s.ps1', 'C:\\x\\a.exe.', 'C:\\x\\a.cmd  ', 'C:\\x\\v.mp4:evil.exe', 'C:\\x\\v.mp4:stream']) {
    assert.equal(checkShellPath(p, true).ok, false, p)
  }
  assert.equal(checkShellPath('C:\\x\\payload.exe', false).ok, true)
})
