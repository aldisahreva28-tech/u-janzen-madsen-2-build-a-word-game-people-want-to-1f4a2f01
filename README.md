# Word Loom

[![Word Game bounty](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/aldisahreva28-tech/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![Reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/aldisahreva28-tech/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Word Loom** is a small, original browser word game. Serve `game/` with any
static server (`node serve.ts`, then open http://localhost:8080) and play in
desktop Chrome — no install, no network.

## The twist

Every word must **chain**: each new word starts with the last letter of the
word before it. *LOOM → MAZE → EMBER → ROSE…* The loom only ever deals 12
tiles, so the puzzle is always "what can I spell next that starts with this
letter?" — and every accepted word reshuffles the loom, so the chain keeps
changing under you.

## Rules

- Build words of **3 or more letters** from the 12 tiles on the loom.
- A real word scores **length² × 10 × chain multiplier** — the multiplier grows
  with every consecutive accepted word, so long chains pay off fast.
- Every accepted word adds **+3 seconds** to the clock; a refused word breaks
  the chain (and says plainly why: too short, chain broken, or not in the list).
- Every 5 words you **level up** and the clock drains faster.
- From level 2 a **★ wild tile** can appear: click it, then type any letter.
- Used tiles are replaced, and the loom always keeps the letter your chain needs.
- You have **90 seconds**. How long can you keep the chain alive?

## Controls

- **Type letters** or **click tiles** to build a word.
- **Enter** (or Submit) to weave the word in.
- **Backspace** removes the last letter; **Esc** clears the word.
- **Space** starts a round / plays again. Mouse works for everything too.

## Files

- `game/index.html` — the page, rules and screens.
- `game/src/words.js` — the word list and validation.
- `game/src/state.js` — game state, scoring, timer, levels, the loom.
- `game/src/render.js` — DOM rendering.
- `game/src/input.js` — keyboard and mouse input.
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|end`).
- `game/src/main.js` — boot and the game loop.
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `dossier.json` with the vendored make.fun library.
