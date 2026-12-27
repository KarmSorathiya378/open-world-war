# Development handoff

## Current milestone

Version 0.2 runs in a desktop WebGL 2 browser. Three sizes of walking lodge share an animated four-leg rig. The cabin has a moving wheel, third-person and first-person character views, gun stations, a pantry and an ammunition locker. The world has a solo expedition, a shared-house expedition for two to four people, and a separate PvP arena. Textures and fonts ship locally. See [the play guide](README.md) for controls and lobby setup.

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
| `src/cabin.js` | Interior, wheel, instruments, pilot models and local cameras |
| `src/crew.js` | Cabin movement, station ownership, permission checks and gun inputs |
| `src/launch.js` and `src/deck.css` | Expedition setup, open and private crew lobbies, shared supplies and station HUD |
| `src/main.js` | Input, view rays, camera clearance, saves, rendering and network client |
| `src/effects.js` | Procedural Web Audio effects, impact particles, smoke and projectile visuals |
| `src/ui.js` and `src/ui.css` | HUD, terrain radar, maps, controls, workshop and session dialogs |
| `arena.js` | Node simulation at 40 Hz, snapshots at 20 Hz, up to four crew or eight independent pilots, 32 rooms per process |
| `server.js` and `vite.config.js` | Production and development servers |
| `portable.js` | Embeds scripts, fonts, styles, textures and notices in the portable solo HTML |

World units are metres. Positive Y is up and a heading of zero travels toward negative Z. The playable boundary has a radius of 920 m. Every run uses the same layout. The initial world contains 150 salvage caches on land. They respawn after 95 seconds of simulation time. All eight rivals use simplified pursuit and timed fire. Tuning constants are in `src/game.js`.

The solo save key is `oww:solo:2`. Version 1 saves remain separate because they lack crew data and supplies. Saves exclude transient projectiles and events. Settings use `oww:settings`. The client keeps the solo world while connected and offers it again at selection. Online state is held in memory. Rooms disappear when the last client leaves. Invite codes are for grouping players. They are visible to the crew and are unsuitable for authenticating accounts.

Each connected crew member has a distinct ID, while the shared house keeps ID 1 even after a change of leader. The Node server processes helm movement and each gunner's aim separately. Inputs expire after 450 ms. The client receives a full initial snapshot and subsequent updates include timers for collected caches. An open-crew search only covers the selected size and mode on this server. There is no cross-server directory.

## What has been checked

- Production build and standalone packaging with Node 24 and npm.
- Fourteen automated tests cover deployment, materials, directional damage, resource accounting, weapon swaps, projectiles, reloads, salvage, retaliation, leg damage, repairs, village cover, cosmetics and isolated WebSocket rooms.
- WebSocket tests cover movement, firing, room isolation, open matching, invite codes, capacity checks, readiness, crew roles, shared provisions, leadership transfer and disconnects.
- The browser test serves only the portable HTML on loopback. It checks the house selection, wheel, avatar, provisions, initial standing state, purchases, weapon swapping, flower removal, saving, folding, map and sight. Chromium uses software WebGL and controlled animation frames for repeatability. It does not measure frame rate or validate a complete human playthrough.
- The full browser test starts a production HTTP and WebSocket server with two isolated Chromium sessions. It creates an Ironcrest lobby, joins by invite, readies the member, launches, enters the rotary gun sight, shares a meal, disconnects the leader and checks that the other pilot takes the wheel.
- The Cloud browser policy blocks direct file URLs. Test double-click launch separately on the intended competition computer. Browser persistence for local files varies.

## Remaining work in priority order

1. **Competition readiness.** Confirm the actual organizer's asset, AI, networking, packaging and browser rules. Run the complete solo round on the competition machine. Check whether the submission platform allows WebSockets or requires the portable solo build. There has been no competition submission.
2. **Performance.** Measure actual frame times, startup, GPU memory and input latency in Chrome, Edge and Firefox on representative integrated and discrete GPUs. Profile near a forest and during rocket fire. Stream smaller grass patches, pool particles and add distant walker models if those paths dominate. No 60 FPS claim has been verified.
3. **Visual realism.** The current look is stylized 3D with photographic textures. Add authored high-detail PBR geometry, better foliage, contact shadows, articulated dampers and foot orientation on slopes, physically consistent lighting and richer water reflections. The daylight and sunset presets are manual.
4. **Structural simulation.** Current damage uses simplified hit volumes, five wear zones and shared hull health. Add individual leg and turret hitboxes, physically detached pieces, geometry-aware firing arcs and better feedback for angled hits. Trees, fences and most rock props remain visual. Village buildings have approximate collision volumes. The weapon values are game balance parameters.
5. **Construction.** The workshop has three fixed mounts and four decor options. Add snap points with clearance and weight checks, multiple chassis, interchangeable roofs, editable interiors, more rooms, customizable characters and a collision-aware camera. The current interior is a single deck with a partitioned storage area. It uses a separate cutaway model. The exterior gun sight is a camera mode.
6. **Exploration and progression.** Add map seeds, distinct biomes, smarter pathfinding around obstacles, more encounter types, objectives, accessibility options, remappable controls, localization and playtesting with different experience levels.
7. **Online operation.** Run latency and eight-client load tests. Add interpolation, reconnects, crew-versus-crew battles, persistent identity, abuse controls, stronger validation, telemetry with consent, regional hosting and cross-server room discovery before opening a public service. GitHub Pages alone cannot run the Node arena.

## Suggested next session

Start with `npm ci`, `npm test`, `npm run portable`, `npm run test:browser` and `npm run test:crew`. Review the images under `docs/`, play a full solo round, record frame timings on the target machine and use those results to prioritize the next iteration. The repository does not contain credentials, an account database or deployment secrets.
