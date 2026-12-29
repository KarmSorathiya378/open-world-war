# Open World War | Production plan

The starting point is v0.8.0, commit 2d9ece7. Use the [master brief and 38 work orders](PROMPTS.md) as the target. This plan separates the first playable update from public launch approval.

## Stonepine visual benchmark

Feature development is paused for the [single Kestrel study](STONEPINE.md). Review the playable river crossing, cabin and pilot in motion and compare [the matched screenshots](stonepine/index.html). The decision to extend this work beyond the bend belongs to the player after review. Measure again on representative desktop and laptop GPUs before choosing a performance target or broadening the art pass.

## Player journey

During the first minute the player chooses a house, sees the nearest merchant, drives, turns and brakes. Their first choice is whether to spend their starting crowns or save for later. Their first expedition can focus on fighting or on carrying village cargo. Cargo grants one-time upgrades to appearance and a reason to cross the world. Defeating eight houses remains the win condition. A friend can take a gun without taking control of the house.

## Build order

| Stage | Scope and dependencies | Exit check |
| --- | --- | --- |
| 1. Capture the baseline | Record the version, existing screenshots and regression tests. Inspect movement, saves, upgrades and shared authority before changing them. | Reproduce abrupt steering, a mount cooldown left behind on swap and premature purchase feedback. |
| 2. Controls and simulation | Prompts 02–10. Smooth steering, brake, arrows, focus loss, camera preferences and consistent timing. | Compare two tick rates, reversing, release and stopping. Check crew and independent control paths. |
| 3. Economy and progression | Prompts 11–22. Fix workshop transactions first. Add journal, eight deliveries, four color rewards, preview and real roof paint. | Every debit has one accepted result. Check rejected orders, resource conservation, journey completion, repeat visits and crew permissions. |
| 4. Persistence and integration | Prompts 01, 30–35. Validate migrations and guard against accidental replacement. Integrate the HUD, menu states, acknowledgments and controls. | Resume old and new saves. Exercise bad data and blocked storage. Verify a second client sees changes. |
| 5. Candidate build | Prompts 36–38. Test the built single file, Node server, real browser crews and duels. Capture the new UI, update docs and publish the revision. | Attach actual evidence and unresolved checks below. Stages 1–5 define the v0.9 scope. |
| 6. Art and world review | Prompts 04, 06 and 23–29. Review foot contact, occlusion, effects, collision, lighting, materials, visibility, sound mix and individual village identity in the field. | Complete the art director capture matrix. Compare paired frames and performance on actual GPUs. Correct clipping, visual repetition and legibility defects before signoff. |
| 7. Release qualification | Replay the entire prompt library on candidate builds. Verify hosting, capacity, breakage recovery, privacy, asset rights and user comprehension. | Meet the gates below and sign a versioned release record. |

## Candidate test route

1. From an empty profile launch Kestrel. Compare short taps with full turns. Accelerate, brake, reverse and release the window mid-turn. Check pointer behavior from the wheelhouse.
2. Open T at Copperwind, buy the frame and compare the receipt with the HUD. Try to buy it again. Open B and review a shortfall. Change a roof, move a gun with a running timer and repair a damaged facing.
3. Open J, read the cargo and take a route. Close the menu and confirm compass and M agree. Refresh and continue. Cancel once then retake. Enter the destination radius, leave and re-enter. Verify one reward and the new color. Finish the other seven routes.
4. Save a copy of the old checkpoint. Test damaged JSON and denied storage on a separate profile. Test canceling replacement. A player must be able to return to launch and start a new expedition.
5. Use two clients to check captain-only purchases, seat control, pause behavior, shared paint, delivery payment and leadership change. Use four for a duel. Test independent rivals separately.
6. Run the project scripts below. Record versions, platform, failures and which steps used fixtures. A simulated arrival tests the reward rule. A human drive tests whether the route makes sense.

```sh
npm ci
npm test
npm run build
npm run test:desktop
npm run profile
PROFILE_TARGET=1 npm run profile
npm run portable
HIGH_GRAPHICS=1 npm run test:browser
npm run test:offline
npm run test:crew
npm run test:duel
```

## Public release gates

These are proposed budgets for signoff. Replace them with measured values and machine details after profiling.

- **Frame pacing**. At 1920 × 1080 on the selected midrange reference GPU, target a median of 60 FPS and a 95th percentile frame under 25 ms on Balanced. At 1280 × 720 on the selected integrated GPU target 30 FPS on Low. Capture three one-minute drives, a storm, a busy village and a four-player battle. Include memory after three restarts. Software WebGL cannot certify these budgets.
- **Compatibility**. Test current Chrome, Firefox, Edge and Safari on supported WebGL 2 desktops. Check 1280 × 720 and 1440 × 900, keyboard-only panel access, reduced motion, muted play, contrast and 125 percent zoom. Run offline from disk on a second computer.
- **Player evidence**. Observe at least five new pilots without coaching. Record time to first brake, first paid order, first delivery and first confirmed hit. Target four of five completing the first two in three minutes. Track confusing labels and stranded players. Retest each change in isolation.
- **Reliability**. Run a one-hour live room test at the intended capacity with network interruptions, leader handoff and repeated departures. Measure simulation tick delay and memory recovery. Check no duplicate grants, cross-room messages or lost accepted actions. Test HTTPS and WSS on the actual host.
- **Operations**. Check ownership and license for every distributed asset. Decide the hosting region, support contact, uptime and privacy commitments. Configure health checks and basic logs without storing room codes or player inputs. Rehearse rollback on staging and document whether open rooms drain or restart. Rooms currently live in process memory.
- **Go or hold**. Hold any build with reproducible progress loss, crashes, incorrect charges, authority violations or an unreachable objective. Record the affected commit, fixture, expected and observed behavior, severity, fix, test and reviewer. Retain the previous working artifacts and checkpoint copies. Only promote a verified build.

## Evidence

v0.9.0 is a desktop test candidate. The project is playable in solo and live rooms. Public launch qualification remains open. The master and feature prompts define target behavior, including ideas beyond the current implementation.

- **Baseline**. All 41 existing Node tests passed on v0.8. The movement code set full yaw rate in one step, swaps left firing delays on the old mount, and workshop audio ran immediately after sending an order. The v0.9 fixes run in the shared model or use the reply from that model.
- **Simulation and networking**. All 50 tests passed on Node 24.22.3. Steering was compared at 40 and 60 Hz. An automated Ironcrest drove from Copperwind along the main road and outer loop to all eight destinations in separate simulations. Rivals and caches were disabled to isolate geometry and payout. A separate state test delivered all eight jobs for 960 crowns with four unlocks.
- **Packaging**. The Vite build and standalone game passed. All 23 embedded JPEGs matched their source files. The playbook has two project prompts, 38 feature prompts and the plan. Search and clipboard copy passed in Chromium.
- **Solo browser**. Chromium 156 on Linux with software WebGL rendered at 1440 × 900. Checks passed for all three chassis, High and Low graphics, all five weather choices, clocks, trading, walking, gun swaps, folding, journal photos, route tracking, preview rotation, paint, the map and the gun sight. The crew test also used Balanced graphics.
- **Offline and persistence**. At 1280 × 720, the test loaded only the two built HTML documents from disk using Playwright request interception with networking disabled. A staged checkpoint near Snowbell crossed the delivery line on arrow-key input. Braking, a 120 crown payment, Glacier paint, saved preferences, resume without a second payment and a storage failure warning passed. The journal, paint and settings panels fit without scrolling. Direct file URLs were blocked on this managed desktop. Test double-click launch separately.
- **Live rooms**. Two Chromium clients passed shared boarding, purchases, cargo, paint, permissions, gunner view, meals and leadership transfer. The separate duel used two browsers and two WebSocket opponents through a forfeit. The simulation and socket tests cover hull destruction and eight clients. These checks used local networking.
- **Regressions corrected**. The first integration run prevented taking a station or preparing a meal during a duel countdown. The server now accepts preparation while holding back movement and fire. At 720p, the added settings pushed Resume below the panel by 49 px. The actions now share a row and the automated layout check passed.

## Desktop update · v0.10

Work orders 06, 08 and 28 now share a camera and weapons pass. Test the crown and both flanks with the lodge facing uphill, then try a station change, an occupied mount, sprinting into the aft partition and turning while the cabin is moving. Compare blocked shots against the magazine and cooldown. Use the lodge chest from a second seat. Verify the captain gets the exact supplies back after the other pilot disconnects.

The winter pass keeps all four original biomes and uses the four mechanical feet as tread sources. Each nearby foot can stamp a travelling 80 m normal map. Balanced and High add pooled snow grains and mist with gravity and drag. The 112 most recent prints share a texture. Terrain, trees and lodge use a shared noise function. Ice roughness approaches 0.2, powder 0.9 and rubber 0.95. Snow banks are a small visual displacement. The transmission glow approximates light passing through their tops. Ice changes the surface appearance and keeps the existing water collision rules.

High adds a sky capture, shadow-sampled shafts, lamp cones, a depth-based camera blur with the followed lodge protected, bloom and a warm/cool grade on compatible GPUs. Camera blur does not track every animated object's velocity. The steady camera option disables it. Other presets keep the lower-cost render path. Verify actual GPU performance and frame pacing before setting hardware requirements.

### Verification

- The unmodified v0.9 suite passed all 50 cases. The desktop revision passed 56 on Node 24.22.3, including the desktop WebSocket origin, absence of game HTTP routes, arc rejection, resource conservation, checkpoint migration, movement and tread map tests.
- Both x64 folders were packaged with Electron 45.8.2. The Linux and Windows ASARs matched byte for byte, including the same client assets. The Linux executable opened its local origin, created and left a Duo lobby on loopback, started solo, moved a magazine into and out of the pack, checked the stored checkpoint and displayed the [crown sight](desktop-sight.jpg). The container test used a separate X11 display, software rendering and a test-only sandbox override. The packaged configuration keeps sandboxing enabled.
- The [winter launch scene](desktop-winter.jpg) rendered at 1440 × 900 on High in the portable regression harness. The longer browser pass exceeded its initial load timeout on software rendering. The targeted check completed with the extended timeout. This is a shader and composition check. Verify the Windows build on Windows, test a long drive with moving rivals on laptop hardware, and check file transfer between two profiles before release.

## Field update · v0.11

This pass continues work orders 06, 08 and 28 and starts the graphics measurements for stage 6. Play the same route on each chassis. Look for the piston stroke on uneven ground, the hands of a second crew member at the wheel, the camera passing a market roof, the gunner's sight at maximum zoom and a rival disappearing behind a ridge.

### Combat and movement

The sight and projectile simulation now test one oriented upper hull and four lower leg volumes. These volumes approximate the machinery, so a decorative rod does not have a separate damage zone. Check a line between the feet and another through a leg. Try both side mounts. A rejected traverse leaves the magazine alone. A valid shot can hit cover. The mint diamond predicts a moving center using the fitted weapon speed and holds for up to 0.7 seconds after leaving the hull. The player chooses the firing direction.

The pilot's stride follows cabin velocity. Knee and elbow joints bend toward the deck and controls. The shoulder camera closes in near walls. The walker leans along the support slope, the gun counters the lean, and the chase camera trails the turn. Switching off camera shake removes chase banking, acceleration zoom and shot kick. Check motion comfort separately in the walking view.

### Graphics measurements

Build the production client, then run `npm run profile` in a fresh Chromium profile. The script uses Low by default and counts WebGL calls for the opening scene and three views of the same Kestrel. For the baseline, use the same script with the v0.10 bundle at `51cdb8b`. Both runs use Mesa software WebGL, a 1280 × 720 window and an 896 × 503 drawing buffer. Frame times are controlled for image comparison. These counts measure submitted work. Hardware frame rates remain open.

| View | Draws v0.10 | Draws v0.11 | Triangles v0.10 | Triangles v0.11 |
| --- | ---: | ---: | ---: | ---: |
| Selection | 164 | 172 | 729,554 | 487,204 |
| Chase | 293 | 267 | 848,380 | 557,840 |
| Cabin | 277 | 256 | 819,890 | 529,828 |
| Crown sight | 189 | 156 | 704,508 | 413,064 |

The eight extra draws at selection animate four piston sleeves and rods. The largest savings come from reusing a coarser mountain index buffer, skipping terrain outside the visible area and simplifying distant lodges. Zooming in restores nearby detail. Smoke and flashes share two instanced batches. Auto res can reduce each dimension of the scene buffer by up to 25% under sustained load. The user interface stays at display resolution. Use F3 during an unthrottled drive and note the preset, resolution, FPS, p95 frame time and graphics adapter.

### Verification

- On Node 24.22.3, the v0.10 suite passed all 56 tests before changes. All 65 tests passed in v0.11. New cases cover collision indexing, gun alignment, swept hits, leg gaps, guide retention across snapshots, moving targets, steering around the mill, station release and adaptive resolution. A simulated rival ran for 60 seconds, with the target marked destroyed at 32 seconds. Other routes still need observation.
- The Duo socket check exercises a driver and gunner contending for one broadside and a shot outside its arc. A test for cancelled duel codes now listens for the single rejection event directly. This prevents a subsequent world snapshot in the same socket read from hiding the result.
- The rendered [crossing test](crossing.jpg) loads a staged checkpoint with an Ironcrest moving to the right. The sight identified its right panel and placed the guide ahead. Firing once reduced the crown magazine from five to four and [hit the right steel panel](impact.jpg) for 58 damage, taking the rival from 470 HP to 412. The High winter selection scene also rendered at 1440 × 900 in the portable Chromium harness.
- The Linux and Windows x64 builds use Electron 45.8.2. Both application archives have the same SHA-256 and all packaged client files match the production build. The packaged Linux app created and left a real Duo room on loopback, started solo, took and stowed a magazine, entered the crown sight, fired one round and stored the new ammunition count. It also toggled F3 and saved Auto res in both states. This check ran on Mesa with a test-only sandbox override. The normal application keeps sandboxing enabled. Run the unsigned Windows build on Windows and repeat the test on physical laptop graphics before release.

## Field update · v0.12

### Rehearse a shot

Open **Solo → Kestrel → Gunnery range**. Watch the [moving Ironcrest](gunnery-range.jpg), lead it with the mint diamond and fire once. Check that the magazine loses a round and the hit updates the score. Toggle Q, turn the helm and compare the compass with the gyro on and off. G restarts the exercise. Press C to leave the sight, then Esc and **Leave range**. The app keeps practice out of the expedition save and export paths. Test the same route with each chassis.

### Movement and combat

- A braking walker lowers a raised foot at its current position. Foot pads follow the slope and climbing affects drive speed. Pilots brace during turns and acceleration. The shoulder camera can switch sides and pulls in near the cabin walls.
- The sight adjusts for gravity and displays flight time. The diamond assumes steady motion and samples the terrain under the predicted position. The trajectory check can reject a shot obstructed by a mill. Rockets fly straight. An amber arc marks the direction of incoming damage.
- A gunner starts with the gyro on. The helm starts with it off. Changing seats releases previous inputs. Run the server and desktop client from the same revision. Rivals that stop making progress try a short detour around local obstacles.

### Rendering measurements

The Low preset used a 1280 × 720 viewport with an 896 × 503 scene buffer in both versions. These measurements count submitted geometry in controlled frames on Mesa. Use F3 on physical graphics hardware for frame rates and timings.

| View | Draws v0.11 | Draws v0.12 | Triangles v0.11 | Triangles v0.12 |
| --- | ---: | ---: | ---: | ---: |
| Selection | 172 | 173 | 487,204 | 396,653 |
| Chase | 267 | 252 | 557,840 | 463,736 |
| Cabin | 256 | 221 | 529,828 | 430,998 |
| Crown sight | 156 | 142 | 413,064 | 317,513 |

The renderer skips lake tiles outside the camera view and reduces distant building and gravel detail. Nearby rivals cast soft contact shadows. Balanced and High add warm light around shots. Projectile trails share an instanced batch. The display limit cycles through Auto, 60 and 30 FPS. The local production JavaScript bundle is 803.42 kB minified, 238.35 kB gzipped. Vite warns above 800 kB. Check startup and the offline single-file build before changing how the code is split.

### Verification

- All 65 baseline tests and all 74 v0.12 tests passed on Node 24.22.3. New checks cover shell flight at 40 Hz, 60 Hz and uneven intervals, uphill and downhill aim, mill cover, foot contact, reversals at cabin walls, range isolation, rival paths, high-refresh frame caps and held inputs during a live two-client seat swap.
- A staged crossing shot reduced the Ironcrest from 470 to 412 HP. The High selection scene rendered at 1440 × 900. The packaged Linux app created and left a Duo room on loopback, checked the range, gyro and reset, then tested solo storage, the chest, firing, F3, Auto res and frame caps. The Mesa run used a test-only sandbox override. The application ships with sandboxing enabled.
- Electron 45.8.2 produced x64 Windows and Linux packages. All 38 production client files matched in both packages. Windows is an unsigned cross-build and still needs a native run.

## Field update · v0.13

### The roof route

Pick **Solo → Kestrel → Roof gunner → Gunnery range** and follow the [desktop test route](../README.md#version-013--how-to-test-the-desktop-build). The first milestone is the complete trip from wheel to roof gun and back. It also works with one person steering while a second crew member takes the gun. The **Classic siege** choice keeps the original starters and the practice range separate from expedition saves.

- Movement follows the camera. A diagonal uses the same top speed as a straight run. The pilot can strafe, turn into a run, jump, land and crouch. Walkers can step sideways at the helm. The last driver leaving applies the brake.
- First person shows the pilot’s hands. The shoulder camera retracts at obstacles, then eases back. The arm and knee joints follow the rungs. The pilot turns into the landing as the lid clears. Focus loss, changing seats and reaching the landing release held inputs.
- The new deck has a hinged hatch, handrails, a forward gun platform and a ladder. The server admits one climber and one operator. Climb direction is reversible. Cancelling or restoring an interrupted climb uses the nearer landing.
- The rotary has a 60-round belt, a traverse rate of 110°/s, elevation from −12° to +65° and a muzzle that rotates with the barrel. The sight and simulation check the same stops, chimney, flagstaff, rails, hatch and crew. A blocked shot costs no ammunition. The side guns on this loadout have narrower arcs. Classic siege retains its existing handling.
- The chest and field pack use the same local SVG artwork. Supplies stay with the lodge when a pilot disconnects.

![First-person view on the ladder](climbing.jpg)

### Verification

The original suite passed before implementation. All 85 simulation, server and integration tests passed after the changes. The new checks include movement at 30, 60 and 120 Hz, shoulder clearance, interrupted climbs and saves, all three house sizes, ammunition conservation, competing gunners and firing stops on each side of the yaw wrap. A two-client Kestrel run used the live WebSocket server while the driver turned and the gunner climbed, fired, descended and returned the spare magazine.

On the packaged Linux client, a pilot left the helm, moved a magazine to the pack, paused mid-climb on focus loss, resumed, fired a five-round burst, descended and retook the wheel. The practice session left the existing checkpoint untouched. The two-client crew and duel checks covered lobby readiness, captain-only purchases, a shared delivery, changing stations, leadership transfer and victory on disconnect. The camera regression test checks the gun grips and two dismount distances on each chassis. The camera may pull away from a mount inside its clearance margin but cannot sweep through it.

The two-column settings panel keeps Resume visible at 960 × 600, 1280 × 720 and 1366 × 768. The production offline client completed a delivery, restored the checkpoint without a second payout and displayed a warning when storage was blocked. Its gameplay JavaScript is byte-identical to the Linux route recording. The final packages include the new styles.

![Field settings with camera controls at 1280 × 720](field-settings.jpg)

### Rendering measurements

The Low preset used a 1280 × 720 viewport and an 896 × 503 render buffer. The first-person cabin view now opens by default, so the cabin framing differs from v0.12. These counts come from controlled WebGL frames. The software renderer and frame stepping do not measure real-time performance on a laptop.

| View | Draws v0.12 | Draws v0.13 | Triangles v0.12 | Triangles v0.13 |
| --- | ---: | ---: | ---: | ---: |
| Selection | 173 | 175 | 396,653 | 399,673 |
| Chase | 252 | 255 | 463,736 | 466,684 |
| Cabin | 221 | 195 | 430,998 | 433,396 |
| Classic crown sight | 142 | 143 | 317,513 | 316,109 |

The production JavaScript bundle is 819.78 kB minified and 245.12 kB gzipped. Vite reports a chunk over the 800 kB warning threshold. Keep the single-file build and offline startup in the test matrix when splitting the bundle.

Electron 45.8.2 produced x64 packages for Windows and Linux. Each app archive matched all 38 production client files, the desktop entry point, crest and credits. All 72 Linux ZIP entries containing files and all 73 Windows files matched the extracted builds. Mesa ran the packaged Linux executable with a test-only sandbox override. The shipping app enables renderer sandboxing and context isolation. The Windows build is unsigned and awaits a native run.

### Remaining work

The three houses share the deck design at different scales. Design separate rooms, stairs, furniture and weapon placements for each class. The current procedural pilot still needs a skinned character, richer transitions and ledge mantling. Review sound changes at the hatch, hull-specific cannon limits, cabin lighting and world materials. Test the result with two human players on real GPUs before signing off on camera comfort or frame rate.

## Field update · v0.14

### Review of the downloads

Both v0.13 desktop ZIPs passed their checksums and contained the same client archive. Running the Linux download in the Kestrel gunnery range exposed four problems. The pilot had rigid limbs, boots turned with the camera after stopping, the shoulder framing cut off the feet and the lodge controls crowded the walking view. The old chest required reopening the menu to use supplies.

### Character, controls and presentation

The [new pilot](mechanic.jpg) uses one skinned mesh with 24 bones per crew member. Elbow, knee and waist vertices blend between adjacent bones. The jacket, leather, brass and rubber use different surface finishes. Hand and foot targets live in the moving lodge’s coordinate frame. Gait phase follows distance. The body leans into a change of heading, compresses on landing and turns toward travel while the camera can look around independently. The crew pose buffer now interpolates velocity and landing compression.

The shoulder camera starts farther back, changes sides with **Q**, retracts against obstructions and clears the foreground ladder. **V** saves a first-person or shoulder preference. Use **Left Alt** to walk slowly or hold right mouse to strafe. The [chest](field-pack.jpg) shows the pilot’s uniform from eight angles. The preview is rendered on demand. **4** and **5** feed the existing inventory actions, so the same server checks apply. The revised walking HUD shows the current stance, speed, deck and pack while leaving the wheel controls at the helm.

The [selection screen](dispatch.jpg), lodge chest and walking instruments share warmer brass and green tones. The wood floor, riveted walkway and recessed bulkhead panels are visible from the [ladder](ladder-approach.jpg). The terrain, foliage, atmosphere and exposure use a quieter palette.

### Rendering measurements

Low at 1280 × 720 with an 896 × 503 render buffer. The earlier cabin view was first person. The new view includes the full pilot, equipment and contact shadow. These are individual WebGL submissions with stepped time on software rendering. They cannot establish a target FPS or camera comfort.

| View | Draws v0.13 | Draws v0.14 | Triangles v0.13 | Triangles v0.14 |
| --- | ---: | ---: | ---: | ---: |
| Selection | 175 | 175 | 399,673 | 392,238 |
| Chase | 255 | 254 | 466,684 | 454,595 |
| Cabin | 195 | 191 | 433,396 | 440,853 |
| Classic crown sight | 143 | 143 | 316,109 | 304,060 |

The main production bundle measures 842.45 kB minified and 253.87 kB gzipped. Vite still flags the 800 kB chunk threshold. Measure startup on a real laptop before considering a different split.

### Verification

- 92 Node simulation and WebSocket tests passed. The movement tests compare 30, 60 and 120 updates per second. They cover heading at rest, foot contacts, normalized weights, the raised runner, walking speeds and seat changes.
- The packaged Linux range test used the shoulder and first-person views, crouched, inspected the pilot, packed a magazine and ration, used both, climbed, fired five rounds, descended and took the wheel. Practice left the original checkpoint intact. The desktop client also created and left a local Duo room.
- Two clients shared a house, hull upgrade, paint, delivery and meal. The gunner inherited the helm on disconnect. Two crews completed a duel by forfeit. The offline test restored a paid delivery and paint after a reload. It checked the new pack at 960 × 600, 1366 × 768 and 1280 × 720 and verified the saved walking perspective.
- A separate run of the packaged Linux client at 960 × 600 confirmed zero horizontal or vertical overflow in the chest with both slots occupied. The pilot could be rotated to inspect the backpack. Client tests also passed for armor, weapon swaps, folding, the map, the sight and paint.
- Electron 45.8.2 packaged Windows and Linux x64. Both application archives matched all 38 production client files, the desktop entry point, crest and credits. Every packaged file matched its ZIP entry. The Linux tests used Mesa with a sandbox override confined to the test process. The shipped client enables sandboxing and context isolation. Windows remains unsigned and untested on native hardware.

### Remaining work

The pilot still uses procedural movement. Review hands on the last rungs and fast turns next to furniture with two human players. The face is covered by goggles and a scarf. The landscape retains stylized foliage and the three houses still share a scaled cabin. Distinct interiors, authored motion clips, facial animation and vaulting remain future work.

## Next work orders

1. Drive with two human pilots over a ridge and exchange stations under fire. Check the gyro, occlusion, recoil and the aim guide as a rival crosses behind cover. Inspect foot planting and crew movement during abrupt reversals. Repeat the mill and shoreline routes in a full expedition.
2. Complete 12 and 23–29 with the visual capture matrix. Run the Windows package on a desktop and integrated laptop graphics. Record resolution, preset, adapter, FPS and p95 frame time on the same route with each cap. Include a one-hour session, test with camera shake off and review the remaining motion and sound options.
3. Use 30–38 for keyboard-only audits, reconnect behavior, save recovery across real browsers, hosting, load, deployment tests and an independent full match. The desktop checkpoint is local to the app profile and can be transferred as JSON. Online matches are in memory. Recovery of a damaged record still requires a separate good copy.
