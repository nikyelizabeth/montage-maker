# Chat and alerts (Live Studio, in development)

Chat and alerts are off unless Live Studio is enabled. This build has **no chat service registered**, so the panel says services are unavailable. The Connect / Disconnect / **Revoke** row appears when a provider is listed later.

![Chat panel empty / deferred (Mirage)](images/live-chat-empty-mirage-1366x768.png)

![Chat panel hidden under the privacy curtain (Mirage)](images/live-chat-curtain-mirage-1366x768.png)

## What is built
- A chat overlay can only show plain text. Markup, scripts, hidden characters and links are removed; a link is shown as `[link: host]` and is never clickable.
- Messages are limited in size, rate and history.
- **Block names** and **Block words** fields on the Live **Chat and alerts** panel save a session block list (Apply block lists). Matching messages are dropped before they reach the overlay.
- Chat connects only when you press **Connect** for an account you signed in to yourself. It never connects when you go live.
- Your sign-in token is kept in the Windows protected store. It is never saved in a project, a log or the overlay.
- **Disconnect** stops the chat session. **Revoke** (when a provider row is present) also deletes the sealed token. A chat outage never stops or slows your stream.

## Not available yet
Services that need Montage Mirage to register an app, ship a secret or pay for an API tier are not connected. They stay off until that is decided.
