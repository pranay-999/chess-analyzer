<div align="center">

# ♞ Chess Analyzer

**Review your own chess games, learn from your mistakes, and study openings.**
A full-stack app with a Spring Boot backend, PostgreSQL, Stockfish, and a chess engine written from scratch in Java.

[![CI](https://github.com/pranay-999/chess-analyzer/actions/workflows/ci.yml/badge.svg)](https://github.com/pranay-999/chess-analyzer/actions/workflows/ci.yml)
![Java 21](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot 4.1](https://img.shields.io/badge/Spring%20Boot-4.1-6DB33F?logo=springboot&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)
![Tests](https://img.shields.io/badge/tests-181-brightgreen)

<!-- Live demo: add the badge here once it's deployed on Render, e.g.
[![Live demo](https://img.shields.io/badge/Live%20demo-open-success?style=for-the-badge)](https://YOUR-APP.onrender.com) -->

[Features](#features) · [Quick start](#quick-start) · [Screenshots](#screenshots) · [Architecture](#architecture) · [Run it locally](#run-it-locally) · [What I learned](#what-i-learned)

![Game review](docs/images/game-review.png)

</div>

## In one minute

1. **Import your games**: type your Chess.com username, or paste a Chess.com / Lichess link, a PGN or a FEN.
2. **Review a game**: Stockfish rates every move, from **Brilliant !!** to **Blunder ??**, and the app explains *why*. At any mistake you can **Retry** to find the better move.
3. **Train**: your own mistakes become puzzles, your openings get a practice schedule, and the stats show where you lose points.

## Features

### Game review
- **Every move labelled**: Book, Brilliant !!, Great !, Best, Good, Inaccuracy ?!, Mistake ?, Miss ✗, Blunder ??, with a sentence explaining *why* and the better move.
- **Coach-style review**: the label on the board itself, label-coloured squares, an evaluation bar and a clickable evaluation graph.
- **Retry** any miss, mistake or blunder; Stockfish judges your new try.
- **Report**: accuracy overall and per phase (opening / middlegame / endgame), an estimated **game rating** for each side ("played like ~1550"), plus the 3 key moments of the game.
- **Automatic reviews**: opening *My games* fetches your new Chess.com games and Stockfish reviews them straight away (the newest 10 per sync).
- **Arrows like Chess.com**: after a mistake, green = the better move and red = the punishment; after a good move, red = what it threatens.
- **💡 Explain**: what the opponent does next and what it wins (red arrow), and the move you should have played with its line (green arrow). The evaluation graph sits under the moves and can be hidden.
- **Stockfish's top 3 lines** with full continuations; click any move to explore it.
- **Two engines**: Stockfish over the UCI protocol, and **my own engine** (negamax, alpha-beta, quiescence search, move ordering, piece-square tables).

### Learning
- **Openings**: explore about 3,500 named lines as a tree, **practise** them from memory (the app plays the other side), and keep a **repertoire** that comes back on a spaced-repetition schedule.
- **Move statistics** for any position, like an opening database: times played, White / Draw / Black, average rating, and Stockfish's eval of each move, from **Lichess** (by rating and speed), **master games**, or **your own games**.
- **Where you leave the book**: for each opening you play, the moves where *you* first leave theory, with the book move to learn instead.
- **Puzzles from your own mistakes**, scheduled with spaced repetition (1, 2, 4, 8… days).
- **Stats dashboard** computed in PostgreSQL: score by colour, time control and opening, plus rating and accuracy by month.

### Play
- **10 bots** with clocks, from ~400 (my own engine looking 1 move ahead) to ~2900 (full-strength Stockfish, depth 18). **Every bot game is saved** when it ends and listed under *My games → Bot games*, already reviewed by Stockfish.
- **Accounts** (or guest play): your opening repertoire and your look settings are saved with your account, so they follow you to another browser or your phone.
- **Practice with a bot**: assisted games (takebacks, hints, eval bar), play out any position, replay the positions before *your* mistakes, and 7 classic endgame drills.
- **Look back during a game**: step through earlier moves (buttons, move list or arrow keys) while the bot game goes on.
- **Pre-moves**, drag or tap to move, your own arrows (right-drag) and marked squares (right-click), move sounds.
- **Android app** (`mobile/`): an installable APK with its own icon and splash screen; it connects to your server and opens Chess Analyzer full screen (see `mobile/README.md`).
- **Layouts**: 6 presets (Classic, Top bar, Focus, Left-handed, Tournament, Scoresheet) plus separate choices for navigation, panel side, spacing, corners and font.
- **Looks**: textured boards (Ice, Marble, Wood) drawn in code, 3 piece sets ([credits](frontend/public/pieces/CREDITS.md)), legal-move dots while dragging, and **time spent on every move** from the game's clock data.

### Everywhere
- **Analysis board** with an evaluation bar and a menu: paste & load, **set up any position** (board editor), **game search**
  over every stored game, **game collections** and **saved analyses** (with an account), and "load previous".
  The side panel has **Analysis / Games / Explore** tabs, compact engine lines, and **New · Save · Review · ⋯** buttons.
- **Phone-ready web app** (PWA): on Android it appears in the Chess.com app's *Share* menu; on iPhone, a one-tap *Paste*.
- **Browser extension** (`extension/`): an *Analyse* button on Chess.com and Lichess game pages.
- **Fair play**: only finished games can be imported, and the server checks this with each site.

## A real review

From one of my games (Toneo007 vs Edward_nova, 0-1, Scandinavian Defense: Mieses-Kotrč Variation), Stockfish depth 16:

```
                 White (Toneo007)   Black (Edward_nova)
Accuracy              82.8%               86.7%
  Opening             82%                 82%
  Middlegame          83%                 89%
!! Brilliant           0                   2      18… Nd3, 25… f5 (sacrifices)
 ★ Best                6                   7
 📖 Book               2                   2
 ?! Inaccuracy         2                   0
 ?  Mistake            1                   1
 ✗  Miss               0                   1
 ?? Blunder            2                   1

Key moments
  11. Re1   ?? cost White 31% winning chance
  13… Nb4   ?? cost Black 60% (best was 13… Qe5)
  14. Qb3   ?? cost White 74%
```

## Screenshots

| Analysis board: engine lines + games database | Where my games leave the book |
|---|---|
| ![Analysis board](docs/images/analysis-board.png) | ![Openings from my games](docs/images/openings-from-my-games.png) |
| **Stats dashboard (SQL)** | **Game review** |
| ![Stats](docs/images/stats.png) | ![Game review](docs/images/game-review.png) |

## Quick start

Only Docker is needed:

```bash
docker compose --profile app up --build
```

Open http://localhost:8080, type a Chess.com username and click **Sync**. The image includes Stockfish; the first build takes a few minutes.

**Live demo:** the app is set up for one-click deployment on Render (`render.yaml`); see [docs/DEPLOY.md](docs/DEPLOY.md).

## Architecture

```mermaid
flowchart LR
    UI["React + TypeScript<br/>(Vite, react-chessboard)"] -- "REST / JSON" --> SEC

    subgraph Spring Boot
        SEC["Spring Security<br/>sessions + CSRF"] --> API["Controllers<br/>ProblemDetail errors"]
        API --> SVC["Services"]
        SVC --> REPO["Spring Data JPA"]
        SVC --> JDBC["JdbcClient<br/>(stats, move statistics)"]
        SVC -- "@Async job" --> RUN["AnalysisRunner"]
        RUN --> ENG{{"Engine interface"}}
        SVC --> CORE["Chess core + opening book<br/>(plain Java)"]
    end

    REPO --> DB[("PostgreSQL<br/>Flyway V1–V11")]
    JDBC --> DB
    SVC -- RestClient --> EXT["Chess.com, Lichess<br/>public APIs"]
    ENG --> SF["Stockfish process<br/>(UCI over stdin/stdout)"]
    ENG --> ME["MyEngine<br/>(alpha-beta, Java)"]
```

| Design decision | Why |
|---|---|
| The chess core has **no Spring** | Fast, simple unit tests; reused by import, analysis, engines and the opening book. |
| Analysis is an **async job** (`POST` → 202, then poll) | A game takes 20–60 s; requests stay fast and the page shows progress. |
| Engine work runs **outside database transactions** | No connection is held for 30 s; results are saved in one short transaction. |
| `Engine` **interface + factory** | Stockfish and my engine are interchangeable; adding a third touches one class. |
| **Flyway** owns the schema; Hibernate only validates | Versioned, reviewable SQL instead of generated tables. |
| Labels based on **winning chance**, not centipawns | Losing 2 pawns at +10 doesn't matter; at 0.0 it loses the game. |
| Bot moves are **checked on the server** | The browser asks; the Java rules engine decides what's legal and when the game is over. |
| Statistics in **SQL** with an **expression index** | PostgreSQL counts over 400,000 moves in ~30 ms instead of loading them into Java. |
| At most **2 live engine searches** (`Semaphore`) | Clicking quickly through moves can't start dozens of Stockfish processes. |
| Session cookie + `csrf.spa()` instead of JWT | Less code, and an HttpOnly cookie can't be stolen by XSS. |

## Tech stack

| | |
|---|---|
| **Backend** | Java 21, Spring Boot 4.1 (Web MVC, Data JPA, Security, Async), Hibernate 7, Flyway, JdbcClient, RestClient |
| **Database** | PostgreSQL 17 (CTEs, `FILTER`, `DISTINCT ON`, expression indexes) |
| **Engines** | Stockfish (UCI, MultiPV), my own engine in Java |
| **Frontend** | React 19, TypeScript, Vite, react-chessboard, Web Audio API |
| **Testing** | JUnit 5, Mockito, MockMvc, MockRestServiceServer, Testcontainers, perft |
| **Delivery** | Docker (multi-stage build), GitHub Actions CI, Render blueprint |

## Run it locally

Needs Java 21, Maven, Node 22, Docker and Stockfish (`sudo apt install stockfish`).

```bash
docker compose up -d                          # PostgreSQL only (port 5433)
mvn spring-boot:run                           # backend on :8080
cd frontend && npm install && npm run dev     # UI with hot reload on :5173 (proxies /api to :8080)
```

`npm run build` writes the UI into `src/main/resources/static`, so Spring then serves everything on :8080.

**Optional, Lichess move statistics:** create a free personal token at lichess.org/account/oauth/token (no permissions needed) and start the backend with `LICHESS_TOKEN=lip_… mvn spring-boot:run`. Without it, the statistics still work from your own games.

## API (main endpoints)

| Area | Endpoints |
|---|---|
| Games | `POST /api/players/{user}/sync` · `GET /api/players/{user}/games` · `GET /api/games/{id}` · `POST /api/games/import` |
| Analysis | `POST /api/games/{id}/analysis?engine=stockfish&depth=16` (202) · `GET /api/games/{id}/analysis` |
| Positions | `GET /api/positions/moves` · `/eval` · `/lines?lines=3` (top lines) · `/play` |
| Openings | `GET /api/openings?q=` · `/replay` · `/position` · `/stats?source=lichess\|masters\|games` · `/report?player=` |
| Repertoire | `GET/POST /api/repertoire` · `DELETE /api/repertoire/{id}` · `POST /api/repertoire/{id}/practised` (login) |
| Training | `GET /api/puzzles/next` · `POST /api/puzzles/{id}/attempt` · `GET /api/players/{user}/stats` |
| Play | `GET /api/bots` · `POST /api/bots/move` |
| Accounts | `GET /api/auth/me` · `POST /api/auth/signup` · `/login` · `/guest` · `/logout` · `GET/PUT /api/auth/settings` (login) |

Errors use the standard `application/problem+json` format (RFC 9457).

## Testing

```bash
mvn test        # 181 tests; needs Docker running (Testcontainers)
```

- **Perft tests**: move generation matches published node counts exactly (also checked once by hand on 463 real Chess.com games, 40,964 moves).
- **Unit tests**: SAN/PGN, move labels, the opening book, spaced repetition, UCI parsing, engine tactics.
- **HTTP clients** tested against `MockRestServiceServer` (Chess.com, Lichess), no internet needed.
- **Integration tests** with a real PostgreSQL in **Testcontainers**: import → analyse → poll, accounts and saved settings, the repertoire with login and CSRF.
- **CI**: GitHub Actions runs the Java tests and the frontend lint and build on every push.

## Project structure

```
src/main/java/com/chessanalyzer/
├── chess/        rules: Board, MoveGenerator, San, PgnParser, OpeningBook, Sacrifice (no Spring)
├── engine/       Engine interface, StockfishEngine (UCI), EngineFactory
│   └── myengine/ my alpha-beta engine + evaluation
├── analysis/     async analysis jobs, move labels (MoveAnalyzer)
├── game/         games, moves, import from Chess.com / PGN / FEN
├── opening/      opening explorer, move statistics, repertoire, "from my games" report
├── puzzle/       puzzles from your mistakes (spaced repetition)
├── stats/        dashboard numbers in SQL
├── play/        bots (moves checked on the server)
├── user/         accounts (sessions, BCrypt)
├── chesscom/ lichess/   HTTP clients
└── web/          REST controllers + one global error handler
frontend/src/     React pages, components, typed API client
extension/        browser extension (Manifest V3)
docs/             a write-up for every phase of the project
```

## What I learned

I built this to learn Java and Spring Boot properly. Every phase has a write-up in [`docs/`](docs/), covering:
- **Spring:** dependency injection, the proxy behind `@Transactional` and `@Async` (and the self-invocation trap), Spring Security sessions and CSRF.
- **Databases:** JPA relationships and lazy loading, Flyway migrations, hand-written SQL with CTEs and expression indexes.
- **Chess programming:** the UCI protocol, alpha-beta search, quiescence search.
- **Frontend and testing:** React state and effects, and testing with Testcontainers.

## Roadmap

- My engine: bitboards, a transposition table and null-move pruning
- Count Misses in the stats dashboard
