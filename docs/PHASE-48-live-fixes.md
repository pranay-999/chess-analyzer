# Phase 48: fixes found on the live server and a real phone

Checked the app on a real phone (Android 16, over USB with Chrome's remote debugging of the app's web view)
against the live Render server.

## Game reviews failed on Render

Every automatic review on the live server had status FAILED: "The server restarted before this analysis
finished". Render's free plan puts the server to sleep after 15 minutes without visitors, and background
work (the 10 automatic reviews after an import, slow on a small CPU) doesn't count as a visitor, so the
server was stopped in the middle of them; on waking, the old startup code marked them failed.

Now, when the app starts, `AnalysisService.resumeInterruptedAnalyses()` finds reviews still PENDING/RUNNING
(cut off) plus ones failed with that old message, resets them and queues them again. A review only saves its
results when it finishes, so starting again from the first move is safe. The ten already failed on the live
server are picked up by the first start after this deploy.

Test: `AppIntegrationTest.reviewsCutOffByARestartCarryOnAfterwards`.

## Pasting moves without headers gave a 500

`1. e4 e5 2. Nf3 *` (no `[Result "…"]` header) crashed the import: the missing result was checked with
`Set.of(...).contains(null)`, which throws in Java instead of returning false. Found by the new test.

## The app without any "server" step

- The Android app no longer asks for a server: it opens the live site straight away. Its start screen
  only shows the logo and "Starting…" / "Waking up the server…" (Render's free plan sleeps), retrying for
  up to two minutes, then "Try again". *Change server* is gone from ⚙ Settings.
- My games: one button, **Get my games**: it shows what's stored and fetches anything new from Chess.com
  (for a new user, the whole history). The separate *Show games* / *Sync from Chess.com* buttons are gone.
