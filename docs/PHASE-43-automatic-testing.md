# Phase 43: no evaluation bar while playing, and an automatic browser test

## No evaluation bar while playing a bot

The Play page no longer shows the evaluation bar, not even in assisted games or practice: it would give
the game away. Assisted games keep takebacks and hints.

## Automatic browser test: `frontend/e2e/smoke.mjs`

```bash
node frontend/e2e/smoke.mjs http://localhost:8081 edward_nova
```

It drives headless Chrome through the whole app (20 steps: My games, the sidebar's sub-menus, the game
review with Explain and the graph, the analysis board and its tabs/menus/Review, openings explore and
practise, every Play mode, puzzles, stats, import, settings and reset, sign-up and log-out, the other layouts,
and a 390 px phone) and fails a step when:

- something expected doesn't appear or doesn't work (a timeout or a broken check),
- the page throws a JavaScript error or logs `console.error`,
- a server call answers 4xx/5xx (except the few a step expects, e.g. 401 for a guest),
- the page scrolls sideways, or a board page scrolls at all on a 1440×900 screen.

No test library: it speaks Chrome's DevTools protocol over a WebSocket (built into Node 22).

### Bug it found (fixed)

The **Games** tab of the analysis board / opening explorer asked the Lichess database first. Without a
Lichess token on the server that always fails (503) and showed an error. Now:
- `GET /api/openings/stats/sources` tells the page which databases work (`{"lichess": false, "games": true}`),
- without a token the panel shows **App games** straight away, with a note on how to switch Lichess on.
