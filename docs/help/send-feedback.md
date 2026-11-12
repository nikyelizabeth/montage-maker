# Send feedback
Write a short note and save a feedback file on your own computer. Nothing is sent anywhere. You decide whether to pass the file on.

## Use it
1. Choose **Help > Send feedback…** or press **Ctrl+Alt+F**.
2. Type your note. Tick **Include a screenshot of this window** only if you want one; it is off by default.
3. Select **Review what will be saved**. The list shows every file in the zip: `feedback.txt` (your note and the workspace you were in), versions, hardware summary, recent redacted logs, and the screenshot only if you ticked it. Open any entry to read it. **Back** returns to your note.
4. Select **Save feedback…**, pick a folder, and pass the file on. If the owner collects feedback in `planning/feedback/`, put it there.

![The Send feedback dialog with a note typed and the screenshot box unticked](images/send-feedback.png)

## What is left out
- No media, project text, file names, keys or tokens. Paths and addresses typed into your note are redacted.
- The screenshot option is not offered while a protected profile or a protected project is open, and the app refuses to take one there even if asked.
- Protected profile content is never included. Private Browsing adds nothing that identifies visited pages or media.
- No automatic upload, no network use.

## Shortcuts
Ctrl+Alt+F. Also in command search.

## Limits and troubleshooting
- If "The report could not be prepared" or "could not be saved" appears, choose another folder and try again.
- The screenshot shows the main window as it is on screen, so close anything private first.

## Interface levels
The same in every mode. No data is hidden by a level.

## Evidence
Release 1.6.9 (PQ-6), unit tests: diagnosticsBundle (feedback entries, redaction, screenshot only when supplied), diagnosticsSafety (zero network, protected-profile scan), commands and uiReachability (menu, shortcut, Ctrl K). In-app check `planning/app/checks/pq6b-send-feedback.mjs` (PQ-6b, 11/11): Ctrl+Alt+F, box unticked by default, review with and without screenshot, saved zip entries equal the preview, no box and no screenshot in an encrypted profile even when forced, no http(s) requests.
