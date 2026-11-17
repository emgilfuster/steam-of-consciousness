# Steam of Consciousness (working title)

A steampunk deckbuilder roguelike on Risk rules — conquer knowledge, not land. See [DESIGN.md](DESIGN.md).

## Play
Open `index.html` in a browser (works offline, no build step). Add `?seed=your-seed` to the URL to fix a seed,
or type one on the title screen.

## Controls
Mouse, plus: `1-9` play card · `R` roll · `B` roll all · `Esc` end or take back an action · `E` end turn ·
`D` deck · `H` help · `Enter` confirm a move · right-click also ends an action.

## Code
Plain JS, no dependencies, loaded as classic scripts so `file://` works.
- `js/rng.js` — seeded RNG (separate streams for map, loot, dice, AI, deck)
- `js/data.js` — cards, relics, disciplines, principles, wards, enemy kinds
- `js/mapgen.js` — procedural cluster graph
- `js/game.js` — rules: turns, cards, dice, conquest, rewards, enemy AI
- `js/ui.js` — SVG map, panels, modals, input
