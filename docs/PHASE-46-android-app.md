# Phase 46: Chess Analyzer as an Android app

A real installable Android app (APK) made with Capacitor 8, in `mobile/` — see `mobile/README.md`
for installing it, building it and how it works.

- **Connect screen** in the app: type the server's address once (your computer on the same Wi-Fi, or
  Render), it's checked and remembered, and the app opens Chess Analyzer full screen.
- **Like an app**: its own icon (adaptive), a splash screen, no browser bar, and Android's back button
  goes back inside the app (and backgrounds the app on the first page).
- **⚙ Settings → General** shows "📱 Connected to …" and **Change server** when running inside the app.

## Bugs found by testing it on the Android emulator (and fixed)

1. The address box refused `10.0.2.2:8081` (the browser's strict URL check wants `http://`): it's a plain
   text box now, and the app adds `http://` itself.
2. Back closed the app from a game review: Capacitor's web view doesn't count the web app's own page
   changes (`history.pushState`) as history, so `canGoBack()` was false. The app now asks the page to go
   back and checks whether the address changed.
3. Pages slid under the status bar (Android 15+ draws edge to edge). With `viewport-fit=cover` Capacitor
   leaves the edges to the page; without it, it keeps the web view between the status and navigation bars.

Checked on the emulator (Android 17 image, 1080×2400): connect, game list, a game review, Settings, back
button through the pages and out of the app; and the desktop automatic test still passes 20/20.
