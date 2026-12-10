# Notes for AI assistants

Read [ARCHITECTURE.md](ARCHITECTURE.md) first: it explains the layers (`src/content` → `src/core` → `src/ui`) and the
rules that keep the engine deterministic and serializable.

- Run `npm run check` before calling a change done (typecheck, Prettier, tests).
- Rules, balance or content changes alter the golden snapshot in `tests/__snapshots__/`. That is expected: review the
  diff, then accept with `npx vitest -u`. An unexpected snapshot change means the change did more than intended.
- Balance numbers belong in `src/content/balance.ts`; game text in `src/content/text.ts`.
- `src/core` must not use the DOM, `Date`, or `Math.random`; the UI changes the game only via `dispatch()`.
- In the dev server, `window.__app` exposes the running app (`__app.game` is the state) for debugging.
