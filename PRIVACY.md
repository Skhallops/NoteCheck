# Privacy policy

NoteCheck is a local-first notes app. It does not collect, transmit or sell any personal data.

## What we collect
Nothing. There are no accounts, no analytics, no crash reporting, no advertising SDKs and no tracking.

## Where your notes live
Notes and settings are stored locally on your device (WebView local storage). They are not uploaded anywhere. The app works fully offline.

Deleted items stay in the in-app trash for 30 days, then they are removed.

## Network access
The app makes no requests to the internet. The Android `INTERNET` permission is declared only because the WebView loads the app's own bundled files from a local origin (`https://localhost`). No external host is contacted.

## Backups
You can export your data to a JSON file and import it again. Those files are created and handled only by you, and go wherever you choose to save them. Tapping Share on a note sends only that note's text through the Android share sheet, or copies it to the clipboard as Markdown — nothing is uploaded by the app.

## Android system backup
Cloud backup is disabled for this app (`allowBackup="false"`), so your notes are not copied to Google Drive by the operating system.

## Permissions
- `INTERNET` - required by the WebView for its local asset server only.

The app requests no camera, microphone, location, contacts or storage permissions.

## Children
The app collects no data from anyone, including children.

## Changes
If this policy changes, the updated version will ship with the app.

## Contact
Open an issue on the project repository for privacy questions.
