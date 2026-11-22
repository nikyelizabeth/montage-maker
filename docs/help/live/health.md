# Stream health (in development)

While you are live, **Stream health** shows how the broadcast is doing: bitrate, frames sent, dropped and skipped frames, encoder and CPU load, and short network warnings. It is part of Live Studio, which is switched off for everyone except developers running test builds.

![Stream health, off air (Mirage)](images/live-health-off-mirage-1366x768.png)

![Stream health while live (Mirage)](images/live-health-live-mirage-1366x768.png)

## What the numbers mean

- **Bitrate** — how fast the app is sending right now, next to the target you set for the stream. A blank (—) means it is not measured yet.
- **Dropped** — frames discarded while live because the encoder was behind. Live prefers a current picture over a long queue.
- **Skipped** — frames not taken while connecting or reconnecting.
- **Encoder load** — how full the short encoder queue is.
- **CPU** — overall computer CPU use while you are on air.
- **GPU** — only when a measurable hardware encoder is in use. Today's Go Live path uses a software encoder, so GPU usually shows as not measured.

Unknown values show as **—**. Zeroes are never invented for missing readings.

## Warnings and Stop

If the connection is struggling, Stream health shows a short warning (for example reconnecting, or frames being dropped). Your stream key and full server address never appear here.

Press **Stop broadcast** on Go Live to end the stream. Health then returns to **Off air**; the local **Record program** control is separate and is not stopped by that.

## Limits today

- GPU load is usually unavailable for the current software encoder path.
- Adaptive bitrate (automatic quality steps) is not shipped yet; the health panel already keeps a short change log for that work.
- Checked against a local test server only. A real streaming service has not been tried here.
