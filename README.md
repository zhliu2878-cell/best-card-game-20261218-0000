# best-card-game-20261218-0000

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/zhliu2878-cell/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/zhliu2878-cell/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Emberfall Duels** — an original card battler in three duels. Summon imps, golems and a solar
dragon, cast tempest and aegis spells, and out-trade three AI duelists of rising skill:
Pell the Novice, Vexa the Adept and Archon Malach.

## How to play

- You gain one mana crystal per turn (up to 10) and draw a card each turn.
- Click a glowing card (or press `1`–`7`) to summon a creature or cast a spell.
  Targeted spells ask you to click a creature or hero next.
- Creatures wait a turn before attacking unless they have **Swift**. Click a green-ringed
  creature, then click an enemy creature or the enemy hero. **Guard** creatures must be
  attacked first; **Shield** ignores the first damage; **Drain** heals your hero as it hits.
- `Space` ends your turn, `Esc` cancels or pauses, `M` mutes, `R` restarts the duel.
- First hero to 0 health loses. Win all three rounds to take the Emberfall crown.
  Score rewards hero damage, creatures felled and finishing healthy.

## Features

- 19 original cards (13 creatures, 6 spells) with cost, attack/health, tribe, effect text
  and keywords; shared 26-card decks, hand/deck/discard piles, fatigue, summoning sickness.
- Three-opponent ladder with distinct health and AI skill (greedy trades, lethal checks,
  spell holding), battle log, score/turn/kill tracking, pause, help and restart.
- Pure CSS/SVG card art, combat floaters and shake, synthesized WebAudio sound effects,
  mouse + keyboard controls, seeded matches via `?seed=`, zero network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in / verify the dossier exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
