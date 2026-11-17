# Steam of Consciousness — design notes (working title)

A steampunk deckbuilder roguelike built on the rules of Risk. You don't conquer land, you conquer *knowledge*.

## Vocabulary
| Risk            | Here                                   |
|-----------------|----------------------------------------|
| Troops (yours)  | **Inquiries**                          |
| Troops (enemy)  | **Doubts**                             |
| Territory       | **Node**                               |
| Continent       | **Cluster**                            |
| Continent bonus | **Synthesis** (income while fully held)|
| Gold            | **Brass** (only from conquering)       |

## Map
- Procedural graph: the start cluster (*The Fog of Ignorance*, 5 nodes, left), 4 discipline clusters (8 nodes each),
  and the central *Grand Synthesis* (12 nodes).
- Expander-ish connectivity: the Fog reaches every discipline and every discipline reaches every other one.
  Distant pairs are joined by **tunnels** (dashed curves), which light up when you hover an endpoint.
- Gates: Fog→disciplines and discipline↔discipline open in Phase II; discipline→centre opens in Phase III.
- Nodes are identified by symbols, not names: ☼ origin, ◆ hard problem, ⚖ bookshop, ✦ cabinet (treasure), ★ keystone.

## Four schools = four colours
| Colour | Discipline       | Cards lean toward      | Principle (on mastery)                          | Ward it neutralizes |
|--------|------------------|------------------------|-------------------------------------------------|---------------------|
| Red    | Thermodynamics   | raw attack             | +2 income                                       | Self-Sustaining     |
| Blue   | Optics           | dice precision, draw   | your 1s are rerolled                            | Obscured            |
| Yellow | Mechanics        | movement, shields      | all moves travel along chains                   | Ironclad            |
| Green  | Alchemy          | Muster / growth        | every Muster deploys +1                         | Volatile            |

## Turn
- Income (`max(4, nodes/2)` + Synthesis + bonuses) goes into the **Reserve**. Only **Muster** cards bring the
  Reserve onto the map — so the deck must balance deployment against actions.
- Draw 5. **Cards are your actions**: attack (a budget of rolls), move, muster, weaken, shield, draw.
  No energy; the hand is the action budget. Unplayed cards are discarded.
- Attack budgets carry over within a card: after a conquest you can keep attacking with the remaining rolls.
- Undefended nodes (shops, cabinets) are claimed by moving or attacking into them.
- Starter deck: 3× Probe (1 roll), 2× Line of Inquiry (3 rolls), 2× Relocate (1 move), 3× Muster (4).
- Card rewards: 3 options, always of different colours **and** different roles, so none is strictly better.
- Shops: buy cards, remove cards, view your deck. One visit only.
- Cards show symbols only; hover for text, Help (H) has a legend.

## Phases & win/loss
1. **Phase I** — conquer the Fog. Lose if you hold no nodes.
2. **Phase II** — master 2 disciplines. Untouched disciplines grow faster (the trade-off).
   The Fog is now your **Foundation**: lose if you lose all of its nodes.
3. **Phase III** — capture *The Theory of Everything*. The Synthesis counterattacks. Win on capture.

## Enemies & pressure
- **Misconception** attacks at +2, **Confusion** attacks whenever it outnumbers you, **Dogma** defends +1 and feeds
  border neighbours, **Paradigm** keystones defend with 3 dice.
- Entropy +1/turn; every 5: +1 enemy reinforcement and +1 max enemy attacks; every 8: a dead *Forgotten Fact* card.
- Nodes don't grow past `6 + entropy/3` on their own.

## Not yet
Card upgrades, events, more enemy kinds, sound, a proper balancing pass (needs playtesting).
