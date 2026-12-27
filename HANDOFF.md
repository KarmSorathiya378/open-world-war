# Development handoff

## Current milestone

The desktop browser prototype contains one deterministic landscape, one animated house design, a complete solo round against five bots and an in-memory multiplayer arena. All textures and fonts ship locally. There are no external asset calls during play. This build targets keyboard and mouse.

The downloadable handoff ZIP includes a source folder, a portable solo HTML file and a Git bundle. The source folder is a snapshot. The bundle preserves main and the full commit history. Save data lives in the browser and does not transfer with the code.

To resume with history, extract the ZIP and run these commands from the folder containing OpenWorldWar.bundle. Use a new folder name for the clone to keep the snapshot unchanged.

```sh
git clone -b main OpenWorldWar.bundle OpenWorldWar-dev
cd OpenWorldWar-dev
npm ci
npm test
npm run dev
```

The first clone of a bundle points origin at the local bundle file. Before pushing, check `git remote -v` and update origin to the intended repository. Use an account with write access. Never put a token in the source or remote URL.

After the owner creates the empty public repository, a restored clone can publish through normal GitHub authentication. Check that the remote is empty before the first push. If it contains commits, fetch and review those changes first.

```sh
git remote set-url origin https://github.com/KarmSorathiya378/OpenWorldWar.git
git ls-remote origin
git push -u origin main
```

## How it works

| File | Responsibility |
| --- | --- |
| `src/land.js` | Deterministic height sampling, road, lake, valley bounds, oriented coordinates and village cover |
| `src/environment.js` | Four terrain detail levels with shared edges, mountain ring, water shader, instanced forest, animated grass and windmills |
| `src/rig.js` | Geometry baking, modular panels, turrets, ornaments, alternating foot placement and telescoping knee joints |
| `src/game.js` | Shared movement, 3.4-second deployment, bots, salvage, purchases, armor, wear, hits, reloads and damage |
| `src/main.js` | Input, view rays, camera clearance, saves, rendering and network client |
| `src/effects.js` | Procedural Web Audio effects, impact particles, smoke and projectile visuals |
| `src/ui.js` and `src/ui.css` | HUD, terrain radar, maps, controls, workshop and session dialogs |
| `arena.js` | Node simulation at 40 Hz, snapshots at 20 Hz, up to eight pilots per room and 32 concurrent rooms per process |
| `server.js` and `vite.config.js` | Production and development servers |
| `portable.js` | Embeds scripts, fonts, styles, textures and notices in the portable solo HTML |

World units are metres. Positive Y is up and a heading of zero travels toward negative Z. The playable boundary has a radius of 395 m. Every run uses the same layout. The initial world contains 56 salvage caches on land. They respawn after 95 seconds of simulation time. All five rivals use simplified pursuit and timed fire. Tuning constants are in `src/game.js`.

The solo save key is `oww:solo:1`. Saves exclude transient projectiles and events. Settings use `oww:settings`. An arena connection retains the solo world in memory and restores it on leaving. Rooms disappear when their last client leaves. Anyone with the code and access to the same server can join. Treat codes as a way to meet up, not as credentials.

## What has been checked

- Production build and standalone packaging with Node 24 and npm.
- Ten automated tests cover deployment, materials, directional damage, resource accounting, weapon swaps, projectiles, reloads, salvage, retaliation, leg damage, repairs, village cover, cosmetics and isolated WebSocket rooms.
- The WebSocket test runs two pilots in one room and a third in another. It checks movement, upgrades, damage and disconnects.
- The browser test serves only the portable HTML on loopback. It checks the initial standing state, purchases, weapon swapping, flower removal, saving, folding, map and sight. Chromium uses software WebGL and controlled animation frames for repeatability. It does not measure frame rate or validate a complete human playthrough.
- The Cloud browser policy blocks direct file URLs. Test double-click launch separately on the intended competition computer. Browser persistence for local files varies.

## Remaining work in priority order

1. **Competition readiness.** Confirm the actual organizer's asset, AI, networking, packaging and browser rules. Run the complete solo round on the competition machine. Check whether the submission platform allows WebSockets or requires the portable solo build. There has been no competition submission.
2. **Performance.** Measure actual frame times, startup, GPU memory and input latency in Chrome, Edge and Firefox on representative integrated and discrete GPUs. Profile near a forest and during rocket fire. Stream smaller grass patches, pool particles and add distant walker models if those paths dominate. No 60 FPS claim has been verified.
3. **Visual realism.** The current look is stylized 3D with photographic textures. Add authored high-detail PBR geometry, better foliage, contact shadows, articulated dampers and foot orientation on slopes, physically consistent lighting and richer water reflections. The daylight and sunset presets are manual.
4. **Structural simulation.** Current damage uses simplified hit volumes, five wear zones and shared hull health. Add individual leg and turret hitboxes, physically detached pieces, geometry-aware firing arcs and better feedback for angled hits. Trees, fences and most rock props remain visual. Village buildings have approximate collision volumes. The weapon values are game balance parameters.
5. **Construction.** The workshop has three fixed mounts and four decor options. Add snap points with clearance and weight checks, multiple chassis, interchangeable roofs, editable layouts and a walkable interior. The current gun sight is a camera mode.
6. **Exploration and progression.** Add map seeds, distinct biomes, smarter pathfinding around obstacles, more encounter types, objectives, accessibility options, remappable controls, localization and playtesting with different experience levels.
7. **Online operation.** Run latency and eight-client load tests. Add interpolation, reconnects, authoritative input expiry, persistent identity, abuse controls, stronger validation, telemetry with consent, regional hosting and room discovery before opening a public service. GitHub Pages alone cannot run the Node arena.

## Suggested next session

Start with `npm ci`, `npm test`, `npm run portable` and `npm run test:browser`. Review the two images under `docs/`, play a full solo round, record frame timings on the target machine and use those results to prioritize the next iteration. The repository does not contain credentials, an account database or deployment secrets.
