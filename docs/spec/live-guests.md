# Live remote guests (SF-19) — written design

**Release:** 1.8.6  
**Companion report:** `planning/reports/LP-contract.md`  
**Downstream Id:** LP-guests (`2250a14`)  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** draft `504019` P-guests-session + `504020` P-guests-media; queue-hold P-guests-*

## Goal

Ship **remote guests**: short-lived scoped invitations + signalling **without** a mandatory paid relay; encrypted transport where used; explicit join approval; guest media + recording notice. Merge session + media into one Id. If licence blocks the media plane: ship invite UI + **honest unavailable** (90-DEFERRED **1.8.6b**). Behind `liveStudio`.

## Already ships (reuse — do not rebuild)

| Piece | Paths / symbols |
|---|---|
| Live scenes / program compose | `LiveWorkspace`; compositor — guests appear as sources when media plane allowed |
| Go Live network gate | Network to streaming servers only after user Go Live to **user-typed** URL; guest plane is **separate** and also user-started |
| Stream keys sealed | `liveCredentials.ts` / `sealText` — guest tokens never in project/argv/logs |
| Decoy / locked handlers | `liveIpc.ts` registered through guarded `handle` (locked app / decoy rules) |
| Recording notice pattern | Program record + Capture indicators — guest session needs visible LIVE/guest indicator + Stop |

**Note:** `startGuestSession` in `pickerRole.ts` is the **profile picker guest/role** path — **not** Live SF-19 remote guests. Do not overload it.

## Model

```
GuestInvite { id, scope, expiresAt, createdByUser }
GuestSession { state: idle|inviting|connected|stopping, peers[], recordingNotified }
startGuests(userInitiated) -> session   // refuses if !userInitiated
stopGuests() -> ends ALL guest channels
```

| Rule | Detail |
|---|---|
| Explicit start | No guest network until the person starts; visible indicator while connected |
| Join approval | Accept each guest before their media is composited; show recording notice before program record includes them |
| One-click Stop | Ends all guest channels; composes with Live Stop / curtain |
| No purchases | No mandatory paid relay; no agent-created cloud accounts |
| Not picker guest | **Never** call `pickerRole.startGuestSession` — that is profile-picker role, not SF-19 |
| Secrets | Join/session tokens are **memory-only** until expiry or Stop; never project fields; never stored in `liveCredentials` |
| Hidden vs decoy | Decoy: do not add channels to `DECOY_PASS` / `DECOY_REPLIES`. Hidden profile: refuse when `readPrivacy(userData).hidden` (same as profile-guest refuse in `index.ts`) |
| Media plane | Encrypted transport **or** honest stub with **no** plaintext fallback — "encrypted where used" is not a gate |
| Licence | WebRTC/signalling stack must pass DEPENDENCIES + proprietary-safe policy; else stub → 1.8.6b |
| OWNER-PRESENT | Real network guest calls only with dated OWNER-PRESENT |

## Out of scope

Paid relay purchase; OBS guest plugins; auto-connect; exiting `liveStudio` dark flag.

## Tests (downstream)

`test/live-guests*.test.ts`: explicit start, visible indicator, one-click Stop, recording notice, protected refuse, decoy no new channels. Real network only OWNER-PRESENT.
