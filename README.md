# lantern-drift-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/guardianbyebye/lantern-drift-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/guardianbyebye/lantern-drift-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Lantern Drift Grand Prix** — eight karts, three laps, one lantern-festival
night market. You are the panda in the red kart, racing Miso, Bao, Pepper,
Mochi, Noodle, Plum and Tofu around a lake circuit strung with glowing
lanterns, food stalls and a very loud grandstand.

- **Drive** with ↑↓←→ or WASD. **Drift** with SHIFT + steer and release for a
  mini-turbo (blue sparks = the big one). **Use items** with SPACE.
- **Gift boxes** on the racing line hand out comeback-weighted items: a chili
  boost, a firecracker to drop behind you, a tea-cup shield that eats one
  hit, and a sugar rocket. Hits spin you exactly once.
- **Boost pads** reward the brave line; a signed **dirt shortcut** cuts the
  top hairpin if you can hold it on the loose surface.
- Rivals follow their own racing lines, drift the hairpins, use their items
  and rubber-band gently. HUD shows position, lap, timer, item, standings,
  speed, drift charge and a live minimap. Synthesized engine + pentatonic
  festival music, no assets, plays offline.

## Run it

```sh
node main.ts            # writes the hand-in dossier to /output
# or just play: serve this folder statically and open game/index.html
python3 -m http.server 8000   # then http://localhost:8000/game/
```

The game is static files under `game/` (canvas vector art, WebAudio sound, no
network requests), split by job: `track.js` (circuit + scenery), `karts.js`
(physics + rival AI), `items.js`, `render.js` (world + HUD), `audio.js`,
`main.js` (race flow). Screenshot poses live behind `?shot=cover|drift|items|finish`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
