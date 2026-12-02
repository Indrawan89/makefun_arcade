# Meteor Mail — Courier of the Night Sky

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Indrawan89/makefun_arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Indrawan89/makefun_arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

You are Pip, a courier ship flying the night sky. Shoot the meteors, catch
the star parcels, and never let a rock touch your hull. A near miss pays:
grazing a meteor feeds your combo, and every wave comes faster than the last.

## How to play

- **Arrows / WASD** — fly (hold the mouse to steer instead)
- **SPACE / CLICK** — shoot
- **R** — restart after game over
- Catch the ★ parcels: +50 × combo. Shoot a meteor: +25 (small) / +50 (big).
  Big meteors split in two. Graze a rock without touching it: +10 and combo +1.
- 3 lives. Clear a wave's rocks to advance — each wave is faster and denser.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Plain static files under `game/` — Canvas 2D, no libraries, no network, no
build step. Sounds are synthesized with WebAudio; all art is drawn in code.
