# Development handoff

## Current milestone

Version 0.14 introduces a [skinned field mechanic and two-pocket HUD](README.md#version-014--how-to-test-the-desktop-build). The uniform is built in `src/mechanic.js` using the bind-space tools in `src/tailor.js`. Local stride and planted boot targets are in `src/stride.js`. Movement remains server-authoritative. `src/studio.js` draws the pilot and lodge inspection views with separate cached stills from the same WebGL renderer. Run `node --test test/mechanic.test.js` for the focused checks.

Version 0.13 introduced the Kestrel roof route. The same deck works on all three chassis. `src/deck.js` owns walk physics, the ladder, local coordinates and ring obstructions. `src/boom.js` sweeps the shoulder camera. `src/cabin.js` poses the pilot, hands and feet and `src/rig.js` builds the hatch and gun. Keep the simulation, visuals and camera clearance in sync if changing a floor plan.

Run `ROOF_TEST=1 npm run test:desktop` against a build or set `DESKTOP_EXE` to the packaged executable. The optional `ROOF_FRAMES` path takes numbered JPEGs of the practice sequence. The test uses real keys, prompts and ammunition counts. Run the server and all clients from this revision together. Existing v2 saves load without a new checkpoint format.

Version 0.12 adds a [disposable gunnery range](README.md#version-012--classic-siege-practice), gravity and sight compensation, gyro control, seat handoffs, a planted stopping pose, a reversible shoulder camera and frame caps. A local range uses a separate two-actor world. The save path, load validation and export command exclude practice. Keep the client and server together for the projectile model and handoff rules.

Version 0.11 adds slope response, working pistons, jointed pilot movement and a rangefinder. The shared simulation uses the same hull and leg volumes as the sight. Rivals probe routes and warn crews before a volley. See [the field test record](docs/PRODUCTION.md#field-update--v011) for measurements and remaining checks. The game still accepts v2 checkpoints.

Version 0.10 puts the game in a standalone Electron window. See [desktop builds and save migration](README.md#desktop-build-and-multiplayer). The dedicated service runs with `npm run server`. Keep the app and server on the same revision. Development and browser tests opt in to serving the client.

Version 0.9 adds [courier jobs, paint and helm changes](README.md), transaction acknowledgments, checkpoint validation and a [production plan](docs/PRODUCTION.md). Build the offline prompt library with `npm run portable`. Each prompt in [PROMPTS.md](docs/PROMPTS.md) is a proposed work order. The plan records evidence for this version.

The game uses Three.js and WebGL 2. Three sizes of walking lodge share an animated four-leg rig. The cabin has a moving wheel, third-person and first-person character views, gun stations, a pantry and a shared lodge chest. The world has a solo expedition, a shared-house expedition for two to four people, private crew duels with two to four pilots on each side and an independent-house PvP arena. Textures and fonts ship locally. See [the play guide](README.md) for controls and lobby setup.

Version 0.8 changed the rendering, menus and HUD. Per-house roof colors live in `classes` and the compass crest and shingle courses are baked into each lodge template. Camera height, atmosphere, water, foliage, smoke, stores and cabin detail have changed. That release preserved the movement and inventory rules of v0.7.

Version 0.7 added four biomes around the original valley, eight villages, a connected road loop and compass waypoints. It retains the 12-minute day and weather system. The existing save format, prices, collision volumes and online protocol are unchanged. Six outposts still share three merchants and 12 offers. Press T at the starting point to buy, or hold Y and click a storefront in chase view. See [credits](CREDITS.md) for the source textures and portraits.

## Resume development

The current source and history are on [GitHub](https://github.com/KarmSorathiya378/open-world-war). Use the main branch to pick up changes published since the v0.4 offline handoff.

```sh
git clone -b main https://github.com/KarmSorathiya378/open-world-war.git
cd open-world-war
npm ci
npm test
npm start
```

If restoring an earlier Git bundle, check `git remote -v` first. A bundle clone points at a local file. Set origin to the repository URL above, fetch main and review any local changes before merging. Browser saves stay on the original browser and origin.

## Changes to shared state

Crew members carry `pack` (two integer item IDs at most) and local velocities `dx`, `dz`. Items 0–3 are full magazines and 4 is a ration. The server handles take, stow and equip and returns supplies on departure. Checkpoints restore the pack and reset velocity. The simulation and sight share `firingSolution`. With the rotary on the crown, the side mounts traverse 60° either side of the beam (35° for rockets). Classic siege keeps its wider arcs. The rotary ring slews at 110°/s and checks elevation, rail, chimney, flagstaff, hatch and crew before spending ammunition.

The server validates `ladder`, `cancelClimb` and `seat` in `doJob`. A climber reserves the ladder by holding a finite `climb` progress value. The lid follows occupancy. `crewInput` supplies a brake when no driver is present and blocks remote rotary input. Independent arena houses each have an operator. Checkpoint restoration settles interrupted climbs onto a safe landing.

The player record adds `braking`, `job` (village id or −1), `delivered` (unique village ids) and `paint` (finish index). Retain the existing order of ids when editing the lists. Loading a previous version 2 checkpoint supplies defaults and preserves the existing cooldowns. Dispatches use the same movement update and arrival test in solo and shared expeditions. A duel blocks movement and firing during its countdown while still allowing station and meal preparation.

The current client opts into order receipts with `orders: true` on join. The server sends the requester an accepted or declined result for equipment, meals, magazines, cargo and folding. Trade keeps its existing receipt. Shared state still comes from the next authoritative snapshot. Serve the current client and server together. Production HTTP revalidates unversioned files, caches Vite's fingerprinted assets and answers `GET /healthz`.

## How it works

| File | Responsibility |
| --- | --- |
| `src/land.js` | Terrain, water, biome weights, valley bounds and collision shapes |
| `src/routes.js` | Village plots, loop and connecting roads, spatial lookup for road distance and elevation |
| `src/settlements.js` and `src/badlands.js` | Regional house and tower templates, village signs, sailboats, jetties, sandstone stacks and cacti |
| `src/atlas.js` and `src/atlas.css` | Terrain map, radar, markers, village list and map selection |
| `src/dispatch.js` | Cargo, region unlocks, market eligibility, arrival radius and one-time payout |
| `src/journal.js` and `src/journal.css` | Dispatch browser, route cards, preview controls and locked paints |
| `src/studio.js` | Cached preview using the actual rig, offscreen rendering and a separate camera |
| `src/save.js` | Version 2 validation, migration, graphics and control preferences |
| `playbook.js` and `docs/playbook.html` | Offline reader generated from the Markdown briefs and plan |
| `src/trade.js` | Merchant names, item data, price and ownership checks, upgrades and resupply |
| `src/market-scene.js` and `src/market.css` | Merged shop geometry, named signs, merchants, portrait and trading panel layout |
| `src/environment.js` | Four terrain detail levels with shared edges, ground shading, lake reflections, ripple pool and object placement |
| `src/climate.js` | Time, smooth front transitions, gusts, wetness, snow cover and solo presets |
| `src/atmosphere.js` and `src/clouds.js` | Sun, moon, stars, cloud field, shadows, haze, mountain ridges and slope-dependent snow |
| `src/precipitation.js` and `src/lanterns.js` | World-space rain and snow around the camera, cabin exclusion and local deck lighting |
| `src/woodland.js` and `src/meadow.js` | Near and distant tree models, leaf strokes, wind, spatial batches and reusable grass, flower and reed tiles |
| `src/wildlife.js` | Animated gulls above seven lakes in a shared vertex buffer |
| `src/villages.js` and `src/pennant.js` | Mill and cottage templates, sail motion and the shared deforming flag mesh |
| `src/rig.js` | Geometry baking, modular panels, turrets, ornaments, alternating foot placement and telescoping knee joints |
| `src/aim.js` | Oriented hull and leg tests, terrain and building clearance, gravity-aware flight time and moving lead guide |
| `src/performance.js` | Display cadence, internal pixel budgets, adaptive resolution and F3 statistics |
| `src/game.js` | Shared movement, 3.4-second deployment, bots, salvage, purchases, armor, wear, hits, reloads and damage |
| `src/cabin.js` | Interior, wheel, instruments, pilot models and local cameras |
| `src/crew.js` | Cabin movement, station ownership, permission checks and gun inputs |
| `src/launch.js` and `src/deck.css` | Expedition setup, open and private crew lobbies, shared supplies and station HUD |
| `duel.js` | Challenge lifecycle, paired crews, one shared combat simulation, results and forfeits |
| `src/motion.js` | Visual interpolation of house poses, people and rounds over a 50 ms network interval |
| `desktop/main.cjs` and `desktop/package.mjs` | Isolated local app origin, fullscreen, x64 packaging |
| `src/winter.js` | Shared snow noise, contact normal map and pooled grains |
| `src/film.js` | High preset depth reprojection, lighting and display transform |
| `src/main.js` | Input, view rays, camera clearance, saves, rendering and network client |
| `src/effects.js` | Procedural Web Audio effects, impact particles, smoke and projectile visuals |
| `src/ui.js` and `src/ui.css` | HUD, terrain radar, maps, controls, workshop and session dialogs |
| `arena.js` | Node simulation at 40 Hz, snapshots at 20 Hz, up to four crew or eight independent pilots, 32 rooms per process |
| `server.js` and `vite.config.js` | Production and development servers |
| `portable.js` | Embeds scripts, fonts, styles, textures and notices in the portable solo HTML |

World units are metres. Positive Y is up and a heading of zero travels toward negative Z. The playable boundary has a radius of 1,320 m. The 22 by 22 terrain tiles retain the previous vertex spacing of 3.47 m. Every run uses the same layout. The initial world contains 252 salvage caches on land. They respawn after 95 seconds of simulation time. Rivals probe at 5 Hz, try a bounded detour after 3.5 seconds without progress and check the projectile arc before firing. Probe state is local to the simulation. Clients receive a warning value for the HUD. Tuning constants are in `src/game.js`.

Outpost coordinates, orientation, trade range and collision volumes are in `src/land.js`. Each site adds local roof details to the shared arcade. All use the same catalogue. Trading starts at 240 crowns, with +40 from a crate and +100 for a kill. Multiplayer purchases run through the authoritative simulation. Crews share purchases and only the leader may spend. The server returns a receipt with the item ID or a declined sale. Clients update the balance and gear from the next snapshot. The portable client runs these checks locally. Upgrades persist for the lifetime of the current house.

Cache indices identify cooldowns in compact room snapshots. `expandCaches` appends the outer locations to old solo saves once. Keep cache order stable when extending the map. Restart the Node server after a terrain change so client and server agree on elevation, roads, caches and cover.

The solo save key is `oww:solo:2`. Solo saves from v0.3 default to 240 crowns and empty fittings, keeping existing upgrades. Version 1 saves remain separate because they lack crew data and supplies. Saves exclude transient projectiles and events. Settings use `oww:settings`. The client keeps the solo world while connected and offers it again at selection. Online state is held in memory. Rooms disappear when the last client leaves. Invite codes are for grouping players. They are visible to the crew and are unsuitable for authenticating accounts.

Crew member IDs are local to each crew. A cooperative expedition always uses house ID 1. In a duel the houses have IDs 1 and 2. Each crew sees its own house at `actors[0]`. The server processes the duel only once per tick, sharing the same projectiles and salvage timers while keeping crew invites, occupants and commands separate. The Node server processes helm movement and each gunner's aim separately. Inputs expire after 450 ms. The client receives a full initial snapshot and subsequent updates include timers for collected caches. An open-crew search only covers the selected size and mode on this server. There is no cross-server directory.

Duel invitations are single-use. Creating a challenge locks the hosting roster. Cancelling the challenge or a pilot disconnecting before the battle releases the lock. Accepting a challenge locks the other crew. A five-second countdown precedes movement and firing. Both start outside trading and pickup range, about 33 m from the nearest market. This keeps a crew from buying exclusive upgrades during the countdown. Private duels allow different house sizes and unequal crews. There is no ranked matchmaking or automatic balancing.

The client samples `climateAt(w.time, settings, w.multiplayer)` once per rendered game frame. A 720-second day and a 587-second weather sequence run independently. Resuming, joining a room or replaying a snapshot yields the same conditions at the same simulation time. Wetness and snow cover also use the forecast 24 seconds earlier. Wind and rain audio use filtered noise in the existing effects mixer. Local preferences live under `oww:settings`. The previous Sunset option maps to fixed Sunset. Multiplayer ignores solo choices.

The sky uses a cylindrical strip of overlapping ellipsoids. The baked normal, depth and opacity channels let the shader relight moving clouds without tracing through a volume each frame. High captures the procedural sky into a half-float cube on supported devices. Other settings use the photographic panorama. The lakes deform the original surface along two wave directions and use the wave gradients in reflection and glint calculations. Both displacement and slope taper at shore. Water height changes are visual only.

The lake mirrors the valley on High where floating-point render targets are supported. The extra 640 × 360 render is limited to 24 updates per second. Balanced and Low use the sky, depth and ripple shader without that pass. Up to eight expanding ripples mark local footsteps in shallow water and projectile impacts on the lake. The market clocks follow the hour on the HUD. Keepers turn their heads and wave when a house approaches. The stall camera hides the player's exterior for visibility and suspends local movement and firing input while held. It does not grant immunity. Outposts block vehicles and shots with three approximate cylinders each.

A five-by-five grid of 24 m meadow tiles follows the player on Balanced and High. Each tile is seeded from its world coordinates. Crossing one grid line replaces one strip, reusing the instance buffers. Trees, shrubs and rocks are grouped in 200 m cells so the camera and shadow map can skip groups outside their view. Foliage motion, cloth, decorative roof fixtures and mill sails do not affect multiplayer simulation.

The renderer tilts each planted foot to the local slope. Damage changes panels at 50 and 100 wear. Projectile impacts emit a limited pool of wood chips or sparks on balanced and high graphics settings. Repairs reverse the visual damage stages. These effects are cosmetic and do not add extra hitboxes.

## What has been checked

- In v0.11, 65 Node tests passed. Run `npm run build` followed by `npm run profile` to count actual WebGL draws and triangles. Use `CHROMIUM_PATH` to select Chromium, `PROFILE_QUALITY=0`, `1` or `2` to choose detail, and `CAPTURES` for a directory of test frames. The script controls frame timing. Use F3 during normal play to measure frame pacing.
- In v0.9, 50 Node tests passed. New tests cover steering and braking, module swaps and ammo conservation, all eight courier rewards, denied orders, malformed saves and HTTP service health. An Ironcrest drove to each village using simulated helm inputs with rivals and salvage disabled.
- The offline check loads the two built documents from disk through Playwright with networking disabled. It checks playbook search and copy, driving across the Snowbell delivery boundary, painting the house, checkpoint reload, a write failure and 1280 × 720 panel fit. The two-browser crew check includes captain-only refits and synchronized cargo and paint.

- Production build and standalone packaging with Node 24 and npm. All 23 embedded JPEGs matched the source assets. The project ships a package lock. A fresh computer normally needs internet for the first npm install.
- Set `HIGH_GRAPHICS=1` when running `npm run test:browser` to exercise the clock, saved presets and all weather types and switch from High to Low and back. Set `CAPTURES` to an existing directory to save [the sunset frame](docs/high.jpg) and other in-game views.
- The Node tests check cloud and tree generation, gull animation, road clearance for the largest walker, village footprints, cache migration, map picking, the clock rollover, weather transitions, lagging surface conditions, shared room overrides, grove transforms and colors, seeded shoreline planting, meadow buffer reuse, flag motion and village placement. The gameplay tests cover deployment, materials, directional damage, resource accounting, weapon swaps, projectiles, reloads, salvage, retaliation, leg damage, repairs, village cover, cosmetics and isolated WebSocket rooms. A two-client server test verifies approved and denied transactions and synchronized hull and currency. The market tests cover six approaches, all offers, existing saves, affordability, crew permissions, duplicate purchases and winch range.
- WebSocket tests cover movement, firing, room isolation, open matching, invite codes, capacity checks, readiness, crew roles, shared provisions, leadership transfer and disconnects.
- The browser test serves only the portable HTML on loopback. It checks all three house selections, shop camera, clickable stalls, merchant tabs, saved garden fitting, wheel, avatar, provisions, initial standing state, purchases, weapon swapping, flower removal, saving, folding, map selection, compass waypoints and sight. Chromium uses software WebGL and controlled animation frames for repeatability. It does not measure frame rate or validate a complete human playthrough.
- The full browser test starts a production HTTP and WebSocket server with two isolated Chromium sessions. It creates an Ironcrest lobby, joins by invite, readies the member, launches, checks room conditions despite conflicting solo settings, buys a reinforced frame with the leader, checks the member’s maximum hull, enters the rotary gun sight, shares a meal, disconnects the leader and checks that the other pilot takes the wheel.
- The duel browser test uses two Chromium players and two WebSocket opponents. It verifies challenge creation, acceptance, the rival hull display, a forfeit and return to selection. A separate eight-client local test verifies two drivers and six gunners firing against each other. A simulation test runs a full duel through a hull kill. Hardware and public networking benchmarks remain outstanding.
- Motion and rig checks cover angle interpolation, seat changes, planted foot alignment, recoil, panel damage and repair.
- Forest cells swap near and far geometry based on distance from the edge of their bounds. Compare the same camera angle and quality setting when measuring triangle counts. High includes a separate reflection pass on supported hardware.
- A Low-preset shoreline drive near (−61, 20) produced a visible ring and a corresponding water shader update when the left foot landed. The walker can wade along the shore. The normal deep-water movement limit still applies.
- The Cloud browser policy blocks direct file URLs. Test double-click launch separately on the intended competition computer. Browser persistence for local files varies.

## Remaining work in priority order

1. **Competition readiness.** Confirm the actual organizer's asset, AI, networking, packaging and browser rules. Run the complete solo round on the competition machine. Check whether the submission platform allows WebSockets or requires the portable solo build. There has been no competition submission.
2. **Performance.** Measure actual frame times, startup, GPU memory and input latency in the packaged app on representative integrated and discrete GPUs. Profile near a forest and during rocket fire. Profile particle allocation and distant walkers before adding more detail. Check draw calls as well as triangle counts when tuning forest cell sizes. No 60 FPS claim has been verified.
3. **Art direction.** The current look uses painted foliage, procedural scenery, shaped cloud banks, surface maps and colored rim light. The markets have individual roof details but still share a floor plan and stock. Extend character motion beyond the counters, add articulated dampers and refine foot placement on steep slopes. Consider village window lighting, more varied distant vegetation and snow buildup on individual branches.
4. **Structural simulation.** Current damage uses simplified hit volumes, five wear zones and shared hull health. Add individual leg and turret hitboxes, physically detached pieces, geometry-aware firing arcs and better feedback for angled hits. Trees, fences and most rock props remain visual. Village buildings have approximate collision volumes. The weapon values are game balance parameters.
5. **Construction.** The workshop has three fixed mounts and four decor options, plus the market garden fitting. Add snap points with clearance and weight checks, multiple chassis, interchangeable roofs, editable interiors, more rooms, customizable characters and a collision-aware camera. The current interior is a single deck with a partitioned storage area. It uses a separate cutaway model. The exterior gun sight is a camera mode.
6. **Exploration and progression.** Add map seeds, regional encounters, smarter pathfinding around obstacles, more encounter types, objectives, accessibility options, remappable controls, localization and playtesting with different experience levels.
7. **Online operation.** Run sustained load, network latency and packet loss tests. Add reconnects, persistent identity, abuse controls, stronger validation, telemetry with consent, regional hosting and cross-server room discovery before opening a public service. GitHub Pages alone cannot run the Node arena.

## Suggested next session

Start with `npm ci`, `npm test`, `npm run build`, `npm run test:desktop`, `npm run portable`, `npm run test:browser`, `npm run test:offline`, `npm run test:crew` and `npm run test:duel`. Review the images under `docs/`, play a full solo round, record frame timings on the target machine and use those results to prioritize the next iteration. The repository does not contain credentials, an account database or deployment secrets.
