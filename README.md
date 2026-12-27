# Open World War

Pilot an armed timber lodge across Stonepine Valley. Scavenge crates, brace the house under fire, change the armor on individual walls and take down five rival walkers. Or invite friends to a room on the same Node server.

![In-game view of Stonepine Valley](docs/game.jpg)

## Play

Use a desktop browser with hardware acceleration and WebGL 2, a keyboard and a mouse. The **portable HTML** contains the whole solo game. Download it and open it in a modern browser. If your browser blocks local pages, serve the file over HTTP.

For the full game with room multiplayer, install Node 22.12 or newer and run the following in the repository.

```sh
npm ci
npm run build
npm start
```

Open [localhost on port 3000](http://localhost:3000). Choose the two-person icon to create or join a room with a 4–8 character alphanumeric code. Players need access to the same server address. Two tabs on one computer work for a quick test. A remote pilot needs a reachable host with WebSocket support. A static server only supports solo play.

## First expedition

1. Follow the gold diamonds. Passing within 6.6 metres of a crate collects timber, metal and gears.
2. Open the workshop and reinforce your exposed pine panels. Your sides and leg assembly start with steel.
3. Look for red markers, or open the map to find distant houses. The initial camera is offset. It follows your heading as you drive.
4. Aim at an enemy wall and click. Lead moving targets, or aim lower to damage the legs. High ground and buildings can intercept shots.
5. Press Space to sit behind cover. Folding and unfolding take 3.4 seconds each. A fully seated house takes 26% less damage and can still fire.
6. Defeat all five opponents to finish the expedition. Solo progress saves in the current browser. Opening menus pauses solo play. Arena combat continues with menus open.

| Control | Action |
| --- | --- |
| W / S | Forward / reverse |
| A / D | Steer |
| Shift | Boost stride |
| Space | Fold legs or stand |
| Right drag / wheel | Orbit or aim / adjust chase distance |
| Left click or hold | Fire toward the cursor, or down the sight |
| C | Toggle gun sight |
| 1 / 2 / 3 | Crown, starboard or port weapon |
| R | Reload early |
| B | Workshop |
| M | Valley map |
| H | Hide or show the HUD |
| Esc | Settings, controls or back |

![Armor fitting and material costs](docs/workshop.jpg)

## Combat and construction

The four wall directions and the leg assembly each have an armor material and wear value. Pine, hardwood, steel and titanium absorb 0%, 23%, 55% and 72% of base damage before weapon penetration. A worn-out section loses much of its protection. Destroyed leg armor cuts walking speed until repaired. Replacing a panel restores that section. Repairs restore up to 320 hull points and reduce wear across the house.

| Weapon | Base hit | Magazine | Reload | Role |
| --- | ---: | ---: | ---: | --- |
| Siege cannon | 92 | 5 | 3.4 s | Heavy impacts and small blast radius |
| Rotary gun | 13 | 60 | 3 s | Rapid fire against exposed timber |
| Rocket pod | 62 | 6 | 4.8 s | Wide splash damage |
| Rail cannon | 142 | 3 | 4 s | Unlockable, high penetration |

Use **Workshop → Weapons** to pick a mount and swap an installed weapon, or unlock and fit the rail cannon. Ammunition and reload state travel with the existing module. Each weapon and the stride drive have three upgrades above stock. Flower boxes, lanterns, a pennant and cargo crates can be fitted or removed separately.

## Development

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite development server with the arena attached |
| `npm test` | Node simulation tests and real WebSocket integration checks |
| `npm run build` | Optimized client in `dist/` |
| `npm run portable` | Build the client and a self-contained `dist/OpenWorldWar.html` |
| `npm run test:browser` | Exercise the portable build in Chromium after running the portable command |

The browser test uses `/usr/bin/chromium` by default. Set `CHROMIUM_PATH` to your installed Chromium executable. Set `CAPTURES` to an existing directory to save two screenshots. For a hosted deployment, forward the same hostname and the `/arena` WebSocket upgrade to the Node server. It listens on `PORT` or 3000. Use HTTPS and WSS on the public internet.

See [the development handoff](HANDOFF.md) for architecture, remaining work and verification details. See [credits](CREDITS.md) for asset provenance.
