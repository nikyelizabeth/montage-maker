# Live setup (in development)

**Live setup** tests the streaming server address you type and suggests a size, frame rate, bitrate and encoder preset for this computer. It is part of Live Studio, which is switched off for everyone except developers running test builds.

![Live setup wizard open (Mirage)](images/live-setup-opened-mirage-1366x768.png)

![Live setup with a recommendation (Mirage)](images/live-setup-recommend-mirage-1366x768.png)

## How to use it

1. Open the Live page and click **Setup…**.
2. Type the **Server address** (`rtmp://` or `rtmps://`). Montage Mirage never fills a platform URL for you.
3. Press **Test connection**. You can use **labelled simulated capacity** (for checks without a real network) or a real reachability check to the address you typed.
4. Review the suggestion. Change size, bitrate or preset if you want, then press **Apply** to save it for Go Live — or **Cancel** to leave settings unchanged.
5. Press **Recheck** any time to run the test again.

![After Apply (Mirage)](images/live-setup-applied-mirage-1366x768.png)

![Setup reopened with saved suggestion (Mirage)](images/live-setup-reopened-mirage-1366x768.png)

## What Apply does — and does not do

Apply only stores the advisory settings (size, fps, bitrate, preset) used by **Go Live**. It does **not** start a public stream. Going on air still needs your stream key and a separate **Go Live** click. See [Go Live](go-live.md).

## Capacity labels

- **Simulated** — fixture numbers for CI and offline checks; the UI says so.
- **Measured** — the app reached the host you typed (and uses this computer’s hardware info for the tier). Upload bitrate may still be unknown until a fuller probe exists; suggestions stay conservative.

## Limits today

- Suggestions are generic safe caps, not a streaming platform’s private rules.
- Go Live still uses the software encoder path (`libx264`).
- Real streaming-service evidence needs an owner-present run. Automated checks use a local address or simulated capacity only.
