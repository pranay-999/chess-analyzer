# Phase 29: game rating ("played like ~1550")

The review now estimates how strong each side played **in this game**: in the Report tab ("Game rating")
and next to each player's accuracy ("plays like ~1550").

## How it's worked out (`analysis/GameRating.java`)

Big chess sites keep their own formula secret, so this one is simple and documented:

```
ACPL   = average centipawn loss of the player's moves (each move counted at most 500)
rating ≈ 3100 × e^(−0.01 × ACPL), rounded to 50, between 100 and 3000
```

| ACPL | ≈ rating |
|---|---|
| 20 | 2550 |
| 50 | 1900 |
| 70 | 1550 |
| 100 | 1150 |
| 150 | 700 |

- The exponential curve is a commonly used rough fit between average centipawn loss and rating.
- Capping a move at 500 (5 pawns) stops one blunder from wiping out an otherwise good game.
- Under 8 moves there's too little to judge, so no estimate.
- It's an estimate of one game's play, not a rating: it doesn't know the opponent or the clock.

On the Toneo007 game: White's ACPL 92 → **~1250**, Black's (yours) 68 → **~1550**.

The numbers are calculated when the analysis is read (`AnalysisView`), from the centipawn losses already
stored, so every analysed game shows a game rating without re-analysing.
