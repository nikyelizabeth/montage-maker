# Go Live (in development)

Go Live sends the Live program to a streaming server you choose. It is part of Live Studio, which is switched off for everyone except developers running test builds, so this page describes what it does today.

![Go Live, off air (Mirage)](images/live-go-live-off-mirage-1366x768.png)

![Go Live, on air (Mirage)](images/live-go-live-live-mirage-1366x768.png)

![Go Live reconnecting after the local listener was stopped (Mirage)](images/live-go-live-reconnecting-mirage-1366x768.png)

## What you need

- A server address that starts with `rtmp://` or `rtmps://`. Your streaming service shows it in its stream settings. Montage Mirage has no built-in servers and never fills one in for you.
- Your stream key, from the same place. Treat it like a password.

## How to go live

1. Open the Live page and find **Go Live**.
2. Type the **Server address**. Do not put the key in the address.
3. Type the **Stream key** and press **Save key**. The key is stored with your system's data protection and is never shown again; the box only says it is saved. **Remove key** deletes it.
4. Pick a **Size**.
5. Press **Go Live**. Nothing is sent over the network before you press it.
6. While you are live, **● LIVE** and **Stop broadcast** stay on screen. Press **Stop broadcast** to end it with one click.

## What happens if the connection drops

Live tries again by itself, waiting 1, 2, 4, 8, 16 and then 30 seconds between tries, and shows **Reconnecting**. If you typed a **Backup server address** (optional), Live switches to it after three failed tries and shows that it is using it. After eight tries in a row it stops and tells you it could not connect. Frames that cannot be sent in time are dropped rather than queued, so the broadcast stays current and memory stays small.

## Recording and the privacy curtain

- Your local recording is separate. Stopping or losing the broadcast does not stop **Record program**, and recording does not wait for the network.
- The **Privacy curtain** applies to the broadcast. While it is on, only the safe slate is sent; the program picture is not read at all.

## Limits today

- Sound is a silent track for now, so services that need audio accept the stream. Your microphone is not sent yet.
- The picture is the Live preview scaled to the chosen size, so it is not sharper than the preview.
- The connection is checked against local test servers (including an encrypted `rtmps://` one with a test certificate). A real streaming service has not been tried here. Do not rely on Go Live for something important yet.
- [Stream health](health.md) shows bitrate, dropped/skipped frames and load while you are live.
- [Live setup](setup.md) can test the address you type and suggest size/bitrate before you go live (Apply never starts the stream).

## What it will never do without you

- Connect before you press **Go Live**.
- Send your key anywhere except the server you typed, or write it into a project, a log or a command line.
