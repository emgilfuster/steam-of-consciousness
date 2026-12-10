# Steam of Consciousness

*A steampunk deckbuilding roguelike on the rules of Risk — where you conquer knowledge, not land.*

**▶ [Play online](https://emgilfuster.codeberg.page/steam-of-consciousness/)** — runs in your browser, nothing to install.

![Gameplay: an attack into the Boiler Halls during Phase II](docs/gameplay.jpg)

You wake up in the **Fog of Ignorance** with nothing but Curiosity. Push your Inquiries across a
procedurally generated knowledge graph, master the disciplines of natural philosophy, and seize
**The Theory of Everything** at its heart. A winning run takes roughly 20 minutes.

## Play

Online: see the link above. To run it locally you need [Node.js](https://nodejs.org) 20.19 or newer:

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints. To replay a specific map, add `?seed=your-seed` to the URL, or open the *seed*
toggle on the title screen.

## How it plays

- **Three phases.** Dispel the Fog → master two of the four disciplines → take the centre.
- **Cards are your actions.** Each card in your hand is one thing you can do this turn: attack with a budget of
  Risk dice rolls, move Inquiries, Muster troops from your Reserve, weaken enemies, shield nodes, draw.
- **Income vs. deployment.** Territory and Synthesis bonuses fill your Reserve every turn, but only Muster cards
  bring it onto the map — build a deck that balances growth and action.
- **Four schools, four colours.** Red (Thermodynamics) hits hard, Blue (Optics) bends the dice,
  Yellow (Mechanics) moves and fortifies, Green (Alchemy) grows. Mastering a discipline grants a Principle
  that neutralizes the matching Wards guarding the centre — so which two you pick matters.
- **Asymmetric enemies.** Misconceptions, Dogmas and Confusions each behave differently; Entropy keeps rising,
  making them stronger and making you forget.
- **Roguelike.** Seeded maps, relics, card rewards, one-visit bookshops, card removal. No saves — true rogue.

Press **H** in game for the full rules and a legend of the card symbols.

| Key | Action |
|-----|--------|
| `1`–`9` | Play a card |
| `R` / `B` | Roll once / roll all remaining |
| `Enter` | Confirm a move |
| `Esc` / right-click | End the current action (or take the card back if unused) |
| `E` | End turn |
| `D` / `H` | View deck / help |

![Title screen](docs/title.jpg)

## Project

TypeScript, built with [Vite](https://vite.dev), tested with [Vitest](https://vitest.dev). The rules engine is
independent of the browser, so the same code can later run inside a desktop or mobile app.

| Path | What it is |
|------|------------|
| `src/content/` | Cards, relics, disciplines, enemies, text, and every balance number |
| `src/core/` | The rules engine: map generation, turns, cards, dice, rewards, enemy AI |
| `src/ui/` | The browser front end: SVG map, panels, modals, input, styles |
| `tests/` | Engine, map and content tests, including golden full-game runs |
| `tools/` | A simple bot and a headless simulator for balance checks |

| Command | Does |
|---------|------|
| `npm run dev` | Development server with live reload |
| `npm run build` | Static site in `dist/` (works from any sub-path, fully offline) |
| `npm run preview` | Serve the built site |
| `npm test` | Run the tests |
| `npm run check` | Typecheck, formatting and tests (what CI runs) |
| `npm run sim -- 200` | Play 200 bot games headlessly and print a summary |
| `npm run format` | Format the code with Prettier |

- [ARCHITECTURE.md](ARCHITECTURE.md) — how the code is organized and the rules that keep it that way
- [DESIGN.md](DESIGN.md) — the current rules and design decisions
- [ROADMAP.md](ROADMAP.md) — ideas for what comes next (smarter, scheming enemies first)

## Status

A playable prototype. Balance is based on a handful of playtests; feedback welcome.

The fonts (Cinzel and IM Fell English, both under the SIL Open Font License) are bundled, so the game runs fully offline.

## Credits

Designed in collaboration between a human game designer and Claude (Anthropic), which wrote the code.

## License

Copyright © 2026 the Steam of Consciousness authors.

This program is free software: you can redistribute it and/or modify it under the terms of the
GNU General Public License as published by the Free Software Foundation, either version 3 of the License,
or (at your option) any later version. It is distributed in the hope that it will be useful, but WITHOUT ANY
WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
See [LICENSE](LICENSE) for the full text.
