# Chess Analyzer for Android

An installable Android app (APK) made with [Capacitor](https://capacitorjs.com). It opens Chess Analyzer
full screen, like any app: its own icon, splash screen, Android's back button goes back inside the app.

The app doesn't contain the server: Chess Analyzer (Spring Boot + Postgres + Stockfish) runs on a computer
or on Render, and the app connects to it.

```
Phone: Chess Analyzer app ──Wi-Fi / internet──▶ server (your computer :8080, or Render)
         └─ Connect screen (in the app) remembers the address, then opens the server's pages full screen
```

## Install it on your phone

1. Copy `mobile/dist/ChessAnalyzer.apk` to the phone (USB, Google Drive, e-mail…) and open it.
   Android asks to allow installing apps from that source once: allow it. (Or, with USB debugging on:
   `adb install mobile/dist/ChessAnalyzer.apk`.)
2. On your computer, start the server: `mvn spring-boot:run` (Docker Desktop must be running for Postgres).
3. Open the app and type your computer's address, e.g. `http://192.168.1.20:8080`
   (find the IP with `hostname -I`; the phone must be on the same Wi-Fi). Tap **Connect**.
   The app remembers it. To switch later: ⚙ Settings → General → **Change server**.

If it can't connect: is the server running, is the phone on the same Wi-Fi, and is a firewall blocking
port 8080 on the computer (e.g. `sudo ufw allow 8080/tcp`)?

Once the app is deployed on Render, use that address instead (`https://….onrender.com`): then it works
anywhere, not just at home. Build with `CHESS_SERVER_URL=https://….onrender.com npm run apk` and the
Connect screen suggests it.

## Build the APK

Needs Node 22, Java 21 and the Android SDK (`ANDROID_HOME`, e.g. `~/Android/Sdk`, with platform 36).

```bash
cd mobile
npm install
export ANDROID_HOME=~/Android/Sdk
npm run apk          # → android/app/build/outputs/apk/debug/app-debug.apk
```

This is a **debug** build (signed with Android's debug key): fine for your own phone. The Play Store
needs a release build signed with your own key (`./gradlew bundleRelease` plus a signing config).

## How it works

| Part | What it does |
|---|---|
| `www/index.html` | The **Connect** screen bundled in the app (shown at `https://localhost`). Checks the server answers (`/api/health`), stores the address, then opens it. Opens it straight away next time. |
| `capacitor.config.json` | App id `com.chessanalyzer.app`; may open any server (`allowNavigation`), plain `http://` allowed on your Wi-Fi (`cleartext`); adds `ChessAnalyzerApp` to the user agent so the web app knows it's inside the app; the page stays between the status bar and the navigation bar (`SystemBars.insetsHandling`). |
| `android/…/MainActivity.java` | Android's back button: asks the page to go back (`history.back()`), and if there was nowhere to go, sends the app to the background like other apps. |
| `android/…/res/mipmap-*`, `drawable*/splash.png` | The launcher icon (the white knight on blue, also as an adaptive icon) and the splash screen, made from `frontend/public/icon-512.png`. |
| `scripts/config.mjs` | Writes `www/config.js` from `CHESS_SERVER_URL` (the address the Connect screen suggests). |

The web app itself (in `frontend/`) only knows one thing about the app: when the user agent contains
`ChessAnalyzerApp`, ⚙ Settings → General shows the server it's connected to and **Change server**.
