# Remote guests (in development)

**Guests** lets you invite remote people into a Live session. Live Studio stays behind the development flag. In this build the **media plane is unavailable**: the panel says so, Accept stays disabled, and nothing is composited or recorded from a guest.

No screenshot yet: the in-app harness is paused for this build.

## How the panel works today

1. Open the Live page and find **Guests**.
2. Press **Start guests**. Nothing starts unless you press it. Locked, protected-source, hidden-profile and disabled sessions refuse with a plain reason.
3. While guests are on, you can **Create invite** (audio-video) or **Audio-only invite**. The invite code is shown **once** in the panel and can be copied; it is never written into a project, a log or a serialisable snapshot.
4. Each guest must be **accepted** individually before their media could be composited (when a licensed encrypted transport exists).
5. Before a program recording may include a guest, acknowledge **I told them** (recording notice).
6. **Stop guests** ends every channel and clears every token and peer in one step. Live / Go Live **Stop** also composes with guests stop.

## Hidden / blocked paths

- Guest video is **not available in this build** (`mediaPlane` stays unavailable). There is no plaintext media fallback.
- Protected sources on screen refuse starting guests.
- Hidden profiles never show guests.
- Licence / transport gates keep Accept disabled until an encrypted plane is bound.

## Limits today

- Invites and peer list UI are real; live guest picture and sound are not.
- Hardware and real remote sessions are **untested**.
- Live Studio is not on in ordinary installed apps.

## What it will never do without you

- Start guests, mint an invite, accept a peer, or include a guest in a recording without your click and the recording notice.
- Store join tokens on disk or in a project field.
- Fall back to an unencrypted guest media path.
