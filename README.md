# GHSS Naseer Killi Offline Attendance PWA

This repository contains a separate teacher-facing Progressive Web App. It connects to the existing Google Apps Script backend. It does not replace the existing `Code.gs` or `Index.html`.

## Backend already required in Apps Script

The existing Apps Script deployment must include:
- `doPost(e)` accepting `payload` form data and returning the iframe `postMessage` response
- `login(username, password)`
- `getClasses(token)`
- `getStudents(token, className, date)`
- `syncOfflineAttendance(token, batch)`

The supplied existing backend source has these functions. Keep its current deployment URL configured in `index.html`.

## Publish with GitHub Pages

1. Open repository Settings → Pages.
2. Under Build and deployment, choose Deploy from a branch.
3. Select `main` and `/ (root)`, then Save.
4. Wait for GitHub Pages to publish the site.
5. Open the Pages URL on each teacher's device while online.
6. Login using the teacher's existing login credentials.
7. Set a separate 6–8 digit Offline PIN.
8. Select a class and date, then press DOWNLOAD / REFRESH ONLINE to cache that class roster.

## Daily use

- Download the class roster while online before the school day/offline period.
- Open the installed PWA and unlock using the Offline PIN if there is no internet.
- Select the same class and date and load the cached roster.
- Mark Present, Absent, or C/Leave.
- Press SAVE ATTENDANCE. The batch is stored in IndexedDB on the device.
- When internet returns, the app attempts sync. You can also press SYNC NOW.

## Important limitations and precautions

- First login and the initial roster download require internet.
- The app stores cached student roster and queued attendance on that browser/device. Do not clear browser/site data or uninstall the app until all queued batches have synced.
- The Offline PIN encrypts the saved Apps Script session token; it is not a replacement for server authentication.
- The Apps Script session expires after the configured session period. If it expires before sync, login online again and retry SYNC NOW. Queued attendance remains on the device.
- Automatic background sync is not guaranteed by every mobile browser. The app syncs when opened, when connectivity returns while it is open, and when SYNC NOW is pressed.
- Test with one teacher and one test class/date before school-wide use.
- The backend's existing class/date duplicate lock remains in force. If a class/date is already saved on the server, the PWA displays it as locked.
- Attendance values are sent exactly as `Present`, `Absent`, and `C/Leave`.
