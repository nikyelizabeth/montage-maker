# Local automation protocol (phase 1)

Lets scripts, a CLI and local AI agents drive Montage Mirage by command id. **Off by default**, local only, permissioned. Security model: `docs/SECURITY.md` > "Local automation API".

## Turning it on
Phase 1: only for test runs: unpackaged app, `MM_TEST_HOOKS=1`, an isolated `MONTAGE_USER_DATA` folder and `MM_AUTOMATION=1` (the harness helper `planning/app/checks/lib/automation.mjs` passes it through `startFresh({ env: { MM_AUTOMATION: '1' } })`). A Preferences switch is planned.

While on, the app writes `<data folder>\automation\session.json`:

```json
{ "version": 1, "endpoint": "\\\\.\\pipe\\mirage-automation-<random>", "pid": 1234, "tokens": { "read": "<64 hex>", "edit": "<64 hex>" }, "started": "<iso>" }
```

Connect to `endpoint` (a named pipe) and exchange UTF-8 JSON lines: one request object per line, one response object per line, in order.

### Token file protection and connection limits
- **ACL (Windows).** At start the `automation` folder's ACL is replaced (`icacls /inheritance:r`, grant only the current user's SID and SYSTEM, inherited by `session.json` and `audit.log`) and read back (`icacls /save`, SDDL). Any other trustee (Everyone, Users, Administrators) or any deny ACE fails verification, and the app then does **not** start the listener and leaves no `session.json`. On other platforms the folder is `0700` and the file `0600`. The tools are called by absolute `System32` path with fixed arguments.
- **Stale file.** A leftover `session.json` is deleted at start; it is removed on close, `will-quit` and process exit.
- **Pipe peer.** Node cannot read the client identity of a named-pipe connection (no peer pid/SID), and the default pipe descriptor cannot be narrowed without native code. The control is therefore the token: a peer that is not the current user cannot read `session.json`, so it cannot authenticate. Anyone can still open the pipe, which is why the limits below exist.
- **Limits.** A connection must send a valid-token request within 5 s or it is closed; a started line must complete within 5 s (trickling bytes does not extend it); 60 s idle between completed requests; 10 min absolute lifetime; at most 4 connections.

## Request
| field | type | notes |
|---|---|---|
| `id` | string, 1-64 chars | echoed in the reply |
| `token` | string | the read or the edit token |
| `op` | `ping` `list` `state` `run` `screenshot` | |
| `command` | command id (`area.verb`) | `run` only |
| `params` | `{}` | commands take no params in phase 1; anything else is rejected |
| `destructive` | boolean | must be `true` to run a destructive-scope command |

Unknown fields are rejected. A line may be at most 16 KB.

## Response
`{"id":"…","ok":true,"result":…}` or `{"id":"…","ok":false,"error":{"code":"…","message":"…"}}`.

| op | result |
|---|---|
| `ping` | `{ "pong": true, "protocol": 1 }` |
| `list` | `{ "commands": [ { id, label, description, category, scope, exposed, hiddenReason?, needs[], params } ] }`: every registry command |
| `state` | `{ "locked": false, "version": "…", "focused": bool }` (refused while locked) |
| `run` | `{ "dispatched": "<id>", "scope": "read|edit|destructive" }`: the editor window accepted the id; the command then runs in the renderer like a menu click |
| `screenshot` | `{ "mime": "image/png", "base64": "…" }` of the editor window (works while it is hidden or on another desktop) |

## Scopes
- **read**: views, navigation, playback. **edit**: changes the project or app data through the normal, undoable paths. **destructive**: removes or replaces data (delete, clear, restore, new/open project, freeze/bounce...).
- Read token: `list`, `state`, `screenshot`, read-scope `run`. Edit token: also edit-scope `run`; destructive also needs `"destructive": true`.
- `exposed: false` commands are never run.

## Exposure table (allow-list, closed by default)
A command is exposed only if its registry category is **View, Window, Help, Playback, Timeline or Edit** and it is not held back. The reviewed list is checked in as `docs/automation/exposed-commands.json`; `test/automation.test.ts` fails when the registry's exposed set differs from it, so a newly added command id has to be reviewed and added there.

| not exposed | why |
|---|---|
| Security category, `profile.*`, `security.*`, `prefs.*` | keys, passwords, recovery, settings surfaces |
| File, Media, Tools (all `browser.*`, `file.newBrowserWindow`), AI categories | file/network/browser actions stay human |
| export, send-timeline, unencrypted save, updates, feedback ids | data leaves the app or uses the network |
| `music.insertPlugin`, `music.plugin*`, `music.fxOpenEditor/SavePreset/ImportIr` | plugin load/relink/preset: held until reviewed |
| `music.record/deviceSetup/talkback/armTrack/punch*`, `timecodeSync.*`, `output.*`, `player.captureFrame` | recording, microphone, devices, picture output, frame capture: held until reviewed |

`browser.privateToggle` and any `wipe`/`discard` id are destructive scope (need `"destructive": true`).

## Screenshot gate
`screenshot` is refused with `disabled` (and no capture is made, so the CLI writes no file) whenever protected content may be visible: the profile is encrypted or has a lock configured, or the open project is protected. The main process cannot see renderer-only surfaces (an open Security page, a section unlocked in the UI), so the rule fails closed on the profile lock instead.

## Context
`run` evaluates the registry's visibility rules with the main process's facts (`projectLocked`, `projectProtected`, `projectEncrypted`, `windowsOpen`). A command that needs `project-writable` is refused with `disabled` while the project is locked. Needs that only the renderer knows (selection, open track, bounce) are checked by the renderer when the command arrives. The command is sent to the editor window only, never broadcast to pop-outs or the browser window.

## Hidden/decoy session
Indistinguishable from a normal one by response shape: `ping`, `list` (real catalogue), `state` (`focused` is always false), `run` (same validation and refusals, then `{ "dispatched", "scope" }`) and `screenshot` (a blank 1x1 PNG) all answer like a normal session, while nothing is run, read or captured.

## Limits and audit
- At most 32 requests queued per connection (more closes it), and a connection whose unsent responses exceed 256 KiB is closed. The 16 KB line limit is measured in bytes.
- `audit.log` is appended asynchronously and rotated at 1 MiB, keeping `audit.log` plus `audit.log.1` ... `.5`. Failures from callers that never authenticated are folded to at most one line per second per outcome, with `count` = further identical failures not written. Lifecycle lines `start`, `connect` and `stop` are recorded. No line contains a token or params.

## Errors
`bad-request`, `too-large`, `unauthorized`, `forbidden-scope`, `destructive-flag-required`, `unknown-command`, `command-not-exposed`, `locked`, `disabled`, `rate-limited` (20 requests per second per connection), `unavailable` (off, or no window).

## CLI
`npm run mirage -- <cmd>` (needs `MONTAGE_USER_DATA` of the running app, or `--session <file>`):

```
ping | commands | state | run <command id> [--destructive] | screenshot <out.png> | mcp [--scope read|edit]
npm run mirage:catalogue        offline JSON catalogue of all registry commands (no app needed)
```

`run` uses the edit token; everything else the read token.

## MCP bridge
`npm run mirage -- mcp [--scope read|edit]` speaks MCP over stdio (newline-delimited JSON-RPC) and exposes `mirage_list_commands`, `mirage_state`, `mirage_run_command {command, destructive?}`, `mirage_screenshot`. It uses the same session file, the token of the chosen scope (default `read`) and the same refusals; a refusal comes back as a tool error naming the code (e.g. `forbidden-scope`).

## Harness
Checks drive the app by command id: `const auto = await automation(app)` then `auto.run('workspace.library')`, `auto.screenshot(file)`, `auto.tryRun(id)` for refusal checks (`planning/app/checks/lib/automation.mjs`).
