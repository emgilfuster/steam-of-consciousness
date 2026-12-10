# Architecture

How the code is organized, and the rules that keep it that way as the game grows.
For the game design itself see [DESIGN.md](DESIGN.md); for what comes next, [ROADMAP.md](ROADMAP.md).

## Goals

- **The rules don't know about the screen.** The engine runs the same in a browser, in tests, in a bot, and later
  inside a desktop or mobile shell.
- **Deterministic.** A seed plus the player's commands fully determine a run.
- **Serializable.** The whole game state is plain JSON data, so saves, replays and undo are cheap to add.
- **Content is data.** Cards, relics, disciplines, enemies and every balance number live in one folder.
- **Typed and tested.** TypeScript in strict mode; rules changes show up in tests before they show up in play.

## Layers

```
src/content   static data: what exists           (no state, no DOM)
    ↑
src/core      the rules engine: how it behaves    (no DOM, no clock, no Math.random)
    ↑
src/ui        the browser front end               (reads state, sends Commands)
tools/, tests/  drive src/core headlessly
```

Imports only point **up** this list. `src/ui` imports the engine through `src/core/index.ts`, never deeper.

## Data flow

```
click / key ──▶ Command ──▶ dispatch(state, command) ──▶ state mutated
                                                              │
screen ◀── render(state, uiState) ◀── effects drained ◀──────┘
```

- **`Command`** (`src/core/commands.ts`) is the complete list of things a player can do: play a card, click a node,
  roll, confirm a move, pick a reward, buy, … Commands that don't fit the moment are ignored.
- **`GameState`** (`src/core/types.ts`) holds everything the rules need, including the RNG streams.
- **Prompts** (`state.prompts`) are things the rules wait on: phase notices, rewards, shops, game over.
- **Effects** (`state.effects`) are one-shot cues for the presentation (node flashes, toasts). The UI drains them
  after each render; the rules never read them.
- **UI state** (`src/ui/state.ts`) is presentation-only: hover, help/deck overlays, the shop's removal list. It never
  affects the rules, so it is not in `GameState`.

## Directory map

| Path | What lives there |
|------|------------------|
| `src/content/` | `cards.ts`, `relics.ts`, `disciplines.ts` (colours, principles, wards), `enemies.ts`, `text.ts` (narrative strings), **`balance.ts` (every tunable number)**, `types.ts` |
| `src/core/state.ts` | `createGame(seed)` |
| `src/core/commands.ts` | `Command` and `dispatch()` — the only way to change a game |
| `src/core/actions/` | playing cards (`queue.ts`), attack, move, muster/weaken/shield, and read-only `targeting.ts` |
| `src/core/turn.ts` | turn flow, entropy, win/loss |
| `src/core/conquest.ts` | rewards on conquest, mastery, phase changes |
| `src/core/loot.ts` | card rewards, relics, shops, card removal |
| `src/core/combat.ts` | Risk dice with modifiers |
| `src/core/economy.ts` | income and hand size |
| `src/core/ai/` | the enemy turn |
| `src/core/mapgen/` | `layout.ts` (geometry, bridges, tunnels), `populate.ts` (garrisons, specials, wards) |
| `src/core/queries.ts`, `labels.ts` | read-only helpers, names for nodes and clusters |
| `src/core/rng.ts` | seeded RNG; streams are plain objects stored in the state |
| `src/ui/app.ts` | owns the current run and UI state; `send(command)` = dispatch + render |
| `src/ui/input.ts` | mouse and keyboard → Commands or UI-state changes |
| `src/ui/render/` | one file per screen region: map, top bar, side panel, hand, modal, toast |
| `src/ui/symbols.ts` | card faces, symbol tokens, gears, dice |
| `src/ui/styles/` | CSS split by region; `index.css` imports them |
| `tools/bot.ts` | a naive deterministic player (tests and simulation) |
| `tools/sim.ts` | `npm run sim` — plays many games headlessly and prints a summary |
| `tests/` | Vitest suites (see below) |

## Rules of the road

1. **`src/core` never touches the DOM, the clock or `Math.random`.** All randomness comes from `state.rng.*`.
   Separate streams (map, loot, dice, ai, deck) mean that, e.g., an extra dice roll doesn't change the next card reward.
2. **`GameState` stays JSON.** No classes, Maps, Sets, functions or object identity in it (cards are referred to by `uid`).
   A test round-trips the state through JSON mid-game and checks the game continues identically.
3. **The UI changes the game only through `dispatch`.** It may read anything exported from `src/core/index.ts`.
4. **New content goes in `src/content`.** A new card is data; a new card *part* type needs a handler in
   `src/core/actions/`, a symbol in `src/ui/symbols.ts`, and a legend line in the help.
5. **Numbers go in `balance.ts`**, not inline in the rules.
6. Relic and Principle effects are currently `hasRelic(g, 'id')` checks at the point where they apply — search for the
   id. When there are many more of them, replace these with an effect/hook system (see below).

## Tests

`npm test` runs:

- **rng** — determinism, ranges, serializable stream state.
- **mapgen** — 150 seeds: cluster counts, Phase I/II/III reachability, keystones never on bridges, contents.
- **content** — every card does something, each colour has ≥ 3 roles (needed for fair rewards), ids match.
- **engine** — prompts gate commands, determinism, JSON round trip, invariants checked after *every* bot command over
  25 full games, and **golden runs**: a snapshot of three full bot games. Any change to rules, balance or content
  changes the snapshot. If the change is intended, accept it with `npx vitest -u` and commit the snapshot.

`npm run check` = typecheck + formatting + tests (what CI runs). `npm run sim -- 500` gives rough balance numbers;
the bot is naive and rarely clears Phase II, so compare runs against each other, not against human play.

## Build & deploy

`npm run build` writes a static site to `dist/` with relative paths, so it works from any sub-path. Fonts are bundled
(no network needed). `.github/workflows/ci.yml` checks every push and, on `main`, publishes `dist/` to GitHub Pages
(repo **Settings → Pages → Source: GitHub Actions**). Opening `index.html` straight from disk no longer works
(browsers block ES modules on `file://`); use `npm run dev` or `npm run preview`.

## Toward a desktop / mobile app

The front end is a static bundle, which both common shells consume directly:

- **Desktop:** [Tauri](https://tauri.app) (small, native webview) or Electron — point it at `dist/`.
- **Mobile:** [Capacitor](https://capacitorjs.com) — same bundle.

Saves then only need the shell to store `JSON.stringify(state)` somewhere; the engine needs no changes.

## Likely next structural steps

- **Effect hooks** for relics, Principles and wards (`onConquer`, `modifyDice`, `income`, …) instead of scattered checks.
- **Enemy planners** per enemy kind in `src/core/ai/` (ROADMAP §1), with intents stored in the state so the UI can
  telegraph them.
- **Command log** in the state → replays, undo of the last action, and bug reports that reproduce exactly.
- **Strings** in `src/content/text.ts` (and log messages) behind a lookup, if translation is ever wanted.
- **Renderer**: the UI re-renders everything from state on each command, which is plenty fast at this size. If
  animations grow (enemy-turn playback), the effects queue is the place to drive them from.
