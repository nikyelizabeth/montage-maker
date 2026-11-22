# Chat and alerts (Live Studio, in development)

Chat and alerts are off unless Live Studio is enabled, and no chat service is connected yet in this build.

## What is built
- A chat overlay can only show plain text. Markup, scripts, hidden characters and links are removed; a link is shown as `[link: host]` and is never clickable.
- Messages are limited in size, rate and history. You can block names and words.
- Chat connects only when you press Connect for an account you signed in to yourself. It never connects when you go live.
- Your sign-in token is kept in the Windows protected store. It is never saved in a project, a log or the overlay.
- Disconnect or Revoke stops chat and deletes the token. A chat outage never stops or slows your stream.

## Not available yet
Services that need Montage Mirage to register an app, ship a secret or pay for an API tier are not connected. They stay off until that is decided.
