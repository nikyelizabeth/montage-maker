# Activity centre (Music Studio)

The **Activity** strip in Music Studio lists mix, stems, bounce, stretch, reverse and consolidate jobs from the **same** Jobs queue the rest of the app uses. It is not a second queue.

## What you see

- **In progress** — waiting and running music jobs, with progress when known and a queue place (for example *Queue 1 of 2*).
- **History** — finished, failed and cancelled music jobs (archives stay on the Jobs page).
- **Errors** — failure text when a job failed (generic wording while Jobs is locked).

## Controls

- **Cancel** — stops a waiting or running music render. Partial files are removed; the project is unchanged. Audio renders do **not** offer Pause or Resume (cancel and start again).
- **Retry** — after a failed or cancelled music job, queues it again from the start.
- **Open Jobs** — opens the Jobs workspace for archive, other job types (video convert/export, downloads) and full cleanup.

Switching studio or opening another panel never cancels an Activity job. Closing the Mix as audio file dialog also does not cancel a job that already started.

## Privacy

- While **recording**, completion alerts stay quiet until you stop (the Activity strip still updates).
- Protected / encrypted outputs are described as encrypted; paths are not shown as ordinary folders.
- When the Jobs section is locked, titles appear as **Locked job** and details stay hidden.

## Related

- [Mix as audio file](export-wav.md) — how mix and stems jobs are started
- [Jobs header and the media player](../video/jobs-and-player.md) — the shared Jobs workspace
- [Notification centre](../settings/notification-centre.md) — bell alerts for finished exports
