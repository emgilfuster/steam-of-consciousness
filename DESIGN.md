# Steam of Consciousness — design notes (working title)

A steampunk deckbuilder roguelike built on the rules of Risk. You don't conquer land, you conquer *knowledge*.

## Vocabulary
| Risk            | Here                                   |
|-----------------|----------------------------------------|
| Troops (yours)  | **Inquiries**                          |
| Troops (enemy)  | **Doubts**                             |
| Territory       | **Node** (a piece of knowledge)        |
| Continent       | **Cluster**                            |
| Continent bonus | **Synthesis** (bonus while fully held) |
| Gold            | **Brass**                              |

## Map
- Procedural graph (seeded): a small starting cluster (*The Fog of Ignorance*), 5 middle clusters
  (disciplines, chosen from Optics / Thermodynamics / Mechanics / Alchemy / Electromagnetism / Cartography),
  and a large central cluster (*The Grand Synthesis*).
- Bridges between clusters are **gated**: start→middle and middle↔middle gates open in Phase II,
  middle→center gates open in Phase III.
- Node types: normal (card pick + brass), elite (relic + card), shop (undefended; buy/remove cards),
  treasure (undefended; relic), keystone (cluster boss; big reward).

## Phases & win/loss
1. **Phase I** — conquer every node of the Fog. Lose if you hold no nodes.
2. **Phase II** — *master* (hold every node at once) 2 middle clusters. Each mastered discipline grants a **Principle**.
   From now on the Fog is your **Foundation**: lose if you lose all of its nodes.
3. **Phase III** — capture *The Theory of Everything* (center keystone). Win.

## Turn
- Draw 5. Gain Inquiries: `max(3, nodes/3)` + Synthesis bonuses + cards + relics.
- **No energy** (Star Realms style): play any cards in any order. Decisions are *when* and *where*.
  Cards have a discipline tag; **Ally** abilities fire when another card of the same tag is played this turn.
  Some cards can be **Scrapped** (removed from your deck permanently) for a one-time bonus.
- Place Inquiries, attack (Risk dice: attacker up to 3, defender up to 2, ties go to defender), fortify once.
- Card draw is rare and precious.

## Enemies
Asymmetric. Each active cluster reinforces every turn (more as Entropy rises) and some kinds attack:
- **Misconception** — attacks when it has 3+ more Doubts than your node.
- **Dogma** — +1 to its highest defense die, never attacks, grows slowly.
- **Confusion** — attacks whenever it outnumbers you.
- **Paradigm** (keystones) — defends with 3 dice, grows every turn.
- Center nodes carry **Wards** (one per discipline). The matching Principle neutralizes them —
  this is what makes the Phase II choice matter.

## Pressure
**Entropy** rises by 1 per turn. Every 6 Entropy enemies reinforce +1 more. Every 8 Entropy you
**forget** something: a dead *Forgotten Fact* card is shuffled into your deck (removable at shops).

## Prototype scope / not yet
- In: map gen + seeds, full turn loop, dice, ~30 cards, 13 relics, 6 principles, 6 wards, shops, card removal, all phases.
- Not yet: card upgrades, events, more enemy kinds, sound, balancing pass, meta-progression (none planned: true rogue).
