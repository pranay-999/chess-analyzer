# Chess Analyzer for Android

An installable Android app (APK) made with [Capacitor](https://capacitorjs.com). Open it and it's
Chess Analyzer: type your Chess.com username, tap **Get my games**. Nothing to set up.

The app opens the live site (`https://chess-analyzer-vosh.onrender.com`, set in `scripts/config.mjs`) full
screen, with its own icon and splash screen; Android's back button goes back inside the app.
On Render's free plan the server sleeps when nobody uses it, so the first open can take up to a minute:
the app shows "Waking up the server…" meanwhile, and "Try again" if there's no internet.

## Install it on your phone

Copy `mobile/dist/ChessAnalyzer.apk` to the phone and open it (allow installing from that source once),
or with USB debugging on: `adb install mobile/dist/ChessAnalyzer.apk`.

## Build the APK

Needs Node 22, Java 21 and the Android SDK (`ANDROID_HOME`, e.g. `~/Android/Sdk`, with platform 36).

```bash
cd mobile
npm install
export ANDROID_HOME=~/Android/Sdk
npm run apk          # → android/app/build/outputs/apk/debug/app-debug.apk (opens the live site)
CHESS_SERVER_URL=http://192.168.1.20:8080 npm run apk   # a test build that opens a server on your computer
```

This is a **debug** build (signed with Android's debug key): fine for your own phone. The Play Store
needs a release build signed with your own key (`./gradlew bundleRelease` plus a signing config).

## How it works

| Part | What it does |
|---|---|
| `www/index.html` | The **start screen** bundled in the app: the logo while it reaches the server (`/api/health`, retrying while a sleeping server wakes up), then it opens the site. |
| `capacitor.config.json` | App id `com.chessanalyzer.app`; may open any server (`allowNavigation`), plain `http://` allowed on your Wi-Fi (`cleartext`); adds `ChessAnalyzerApp` to the user agent so the web app knows it's inside the app; the page stays between the status bar and the navigation bar (`SystemBars.insetsHandling`). |
| `android/…/MainActivity.java` | Android's back button: asks the page to go back (`history.back()`), and if there was nowhere to go, sends the app to the background like other apps. |
| `android/…/res/mipmap-*`, `drawable*/splash.png` | The launcher icon (the white knight on blue, also as an adaptive icon) and the splash screen, made from `frontend/public/icon-512.png`. |
| `scripts/config.mjs` | Writes `www/config.js`: the live address, or `CHESS_SERVER_URL` for a test build. |
