// Headless simulation: plays many seeded games with the bot and prints a summary.
//   npm run sim                 → 100 games
//   npm run sim -- 500 my-run   → 500 games, seeds my-run-0 … my-run-499
import { runBotGame } from './bot';

const count = Number(process.argv[2] ?? 100);
const prefix = process.argv[3] ?? 'sim';

const t0 = performance.now();
const phases = { 1: 0, 2: 0, 3: 0 };
let wins = 0,
  losses = 0,
  turns = 0,
  conquered = 0,
  lost = 0;
for (let i = 0; i < count; i++) {
  const g = runBotGame(`${prefix}-${i}`);
  phases[g.phase]++;
  if (g.over === 'win') wins++;
  if (g.over === 'lose') losses++;
  turns += g.turn;
  conquered += g.stats.conquered;
  lost += g.stats.lost;
}
const pct = (n: number) => `${((100 * n) / count).toFixed(0)}%`;
console.log(`${count} games in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
console.log(`won ${pct(wins)} · lost ${pct(losses)} · unfinished ${pct(count - wins - losses)}`);
console.log(`ended in phase I ${pct(phases[1])} · II ${pct(phases[2])} · III ${pct(phases[3])}`);
console.log(
  `avg turns ${(turns / count).toFixed(1)} · nodes conquered ${(conquered / count).toFixed(1)} · nodes lost ${(lost / count).toFixed(1)}`,
);
