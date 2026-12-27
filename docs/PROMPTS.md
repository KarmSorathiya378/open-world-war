# Open World War | Production brief

Start from the existing desktop game in this repository. The starting build is v0.8.0 at 2d9ece7. The prompts describe intended behavior and acceptance criteria. Use the [production plan](PRODUCTION.md) to distinguish the current build from future work.

## Master prompt

```prompt
Turn Open World War into a reliable, original 3D adventure about piloting a home through a dangerous valley. Preserve the pleasure of driving a mechanical lodge, seeing your purchases appear on its deck, and walking inside to take a different job. Keep a single source of truth for combat, movement, inventory and prices.

Input and environment
Read README.md, HANDOFF.md, CREDITS.md, docs/PRODUCTION.md, src/, arena.js, duel.js and the tests. Begin with a clean baseline report and actual captures. Work in the existing Three.js WebGL 2, JavaScript, Vite and Node project. Support desktop keyboard and mouse. Build both the live WebSocket game and a self-contained solo HTML. Keep all assets local, original or licensed and credited. Preserve existing saves and make any migration reversible.

Player objective
Start with a two-, three- or four-berth walking house. In an expedition defeat eight rivals before losing the hull. Offer optional courier jobs so the outer villages matter even to a pilot avoiding combat. Keep the tasks and finish unlocks tied to the current expedition. In crew play divide the helm, guns and supplies among pilots. A crew duel ends when the opposing house falls or forfeits. Independent rivals can redeploy.

Play loop
1. Show the three chassis, their strengths, online availability and the choice to resume. Begin near Copperwind. Make the next useful action clear within one screen.
2. Drive with WASD or arrows. A and D steer the chassis independently of the camera. Shift lengthens the stride. X brakes. Space folds or raises the legs in 3.4 seconds. Show speed, direction, hull and state.
3. Use the map and compass to locate a village, crate, road or opponent. Collect supplies, trade crowns and decide which side to reinforce. Save checkpoints after important changes.
4. Fire with the left mouse button, aim with right drag, use C for the sight and 1–3 to change mounts. Model travel time, hull orientation, cover, reloads and scarce ammunition. Explain a blocked action and show accepted hits.
5. B opens the workshop. Separate permanent unlocks from equipping, crafting and repeat purchases. Preview the effect and the cost. Give the player a visible identity through color, pennants, fixtures and battle wear.
6. V changes view, F changes station, E interacts, I and P manage supplies. T opens a nearby market. J shows dispatches. M opens the map. Esc closes the current view or opens settings. The simulation pauses in solo menus. Online state keeps advancing.
7. End a round once. Give a clear result, a record of the journey and a safe route back to play. Protect progress on refresh, disconnection and accidental restart.

Art and sound
Use bold silhouettes, warm timber, painted facets, brass edges, luminous windows and large, readable shapes. Make each biome recognizable in silhouette, color, landmarks and motion. Maintain clear aim and navigation through storms and at night. Keep the mechanical, impact and weather sounds distinguishable with independent user control over presentation. Do not import another game's assets.

Deliverables
Make scoped, tested changes directly in this project. Update the play guide, asset credits, test coverage, screenshots and readiness ledger. Return the runnable build, portable solo file, verification commands, measured results and outstanding gaps. Keep unfinished external release gates explicit.

Pass criteria
A fresh player can start, steer, stop, mark a destination, salvage, buy, customize, shoot, repair, save and resume. Old saves retain their inventories and cooldowns. A denied action never changes state or reports success. Two real clients see the same purchases and progression. A four-player duel reaches a single result. Confirm all three graphics presets, all five weather types, every biome, keyboard navigation, a 1280 × 720 layout, and the no-network solo path. Test every transition with assertions. Record any missing hardware, browser or playtest evidence. Never infer performance or player enjoyment from a screenshot.
```

## Art director prompt

```prompt
Create a coherent original painted adventure for Stonepine Valley. Use the current lodge, camera, merchants and captured scenes as your starting point. Make the house the focal point, followed by the target, then the route. Keep the character of a home balanced on machinery. Carry one brass compass motif from the gable through the flag, wheel, HUD and map.

Work from silhouette to materials to motion. Block forms in three values. Keep the feet visibly planted and the bridge between legs and deck mechanically credible during a turn. Vary roof pitch, shingle rhythm, hand-cut planks, chipped edge light, smoked metal and window warmth. Show damage exactly where it happened. Use cool light in shadows, warm highlights and a quieter distant horizon. Reserve high contrast for targets and prompts.

Paint the central valley in spring greens, Frostfall in ice blue and deep fir, Copper in layered russet and pale sand, Alder in jade and turquoise, Westmere in saffron and scarlet. Give neighboring things different scales and recognizable outlines. Follow the sky through morning, noon, sunset and moonlight. Cloud shade should cross the ground. Snow gathers on tops, rain darkens the wheel ruts, wind catches cloth and the lake reflects the changing light.

Use the current renderer and local assets. Batch details and give distant vegetation cheaper silhouettes. Keep the flat water, bare terrain and readable lighting fallbacks available if resources are limited. Preserve the aim ray, collisions, gameplay clock and server state across presets. Avoid expensive full-screen passes until measured.

Deliver real rendered captures at the same camera coordinates before and after each change. Include Kestrel at Copperwind in clear air, fog, snow, storm and moonlight, the helm while turning, all eight villages and one duel. Use H to inspect the scene, then repeat with HUD visible. Pass when the crest, firing direction, road and target remain distinct, no horizon seam or floating props appear in the inspection route, text fits at 1280 × 720, and measured performance meets the release plan. Report what was actually run.
```

## Feature prompt library

Each block is a separate work order. Pick one, keep its scope, and run its pass criteria along with the release checks. Coordinates use metres, positive Y up and north along negative Z. The reference state is a new Kestrel at Copperwind unless a prompt specifies a different fixture.


### 01 Choose a house

```prompt
Objective
Help pilots make an informed first choice.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/launch.js, src/game.js. Keep portable solo and live rooms compatible.

Controls
Compare all chassis with mouse or Tab and Enter, then start or resume.

Rules
Show Kestrel 1000 hull, 1.16 pace and two berths, Hearthwood 1350, 1 and three, Ironcrest 1750, 0.82 and four. Explain what a berth does. Confirm before replacing a checkpoint.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for choose a house. Include actual results and untested cases.

Pass criteria
Start all three. Verify the first controlled actor matches the card. Decline replacement and resume the same expedition.
```

### 02 Forward and reverse

```prompt
Objective
Make the heavy house responsive at every frame rate.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/main.js. Keep portable solo and live rooms compatible.

Controls
Hold W or Up, S or Down, and Shift for a long stride.

Rules
Integrate velocity with elapsed simulation seconds. Target 6.2 m/s or 10 at long stride times chassis, engine, meal, damage and folding modifiers. Cancel opposing inputs. Use a signed target speed and blend velocity with 1 − exp(−k × dt). Use k = 4 normally, 7 when changing direction and 12 under braking. Restore a true zero below 0.02 m/s with no throttle. Before committing a step, reject deeper penetration into buildings or live houses, water below −0.5 m and positions outside 1320 m. Always allow movement out of an overlap.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for forward and reverse. Include actual results and untested cases.

Pass criteria
Hold forward ten seconds on level terrain at two tick rates. Compare distance within one metre. Reverse while moving and check no instant teleport or lateral slide.
```

### 03 Steering and braking

```prompt
Objective
Make a tap a fine adjustment and a held turn a tight arc.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/main.js, arena.js. Keep portable solo and live rooms compatible.

Controls
A or Left rotates left, D or Right rotates right. Hold X to slow and center the helm.

Rules
Ramp yaw toward 1.12 radians/s times class pace. Center more quickly on release. Allow a pivot from rest. Camera orbit must never change chassis yaw. X wins over throttle. Use identical rules online. Send normalized steering, throttle and a brake flag to the server. Ease toward the requested yaw rate with k = 8 while turning or 16 on release, then integrate yaw in seconds and wrap at ±π. Show the turn on the cabin wheel. A walking passenger uses the same keys to move locally.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for steering and braking. Include actual results and untested cases.

Pass criteria
Compare a 100 ms tap to one second of hold. Release to zero. Brake a running Kestrel below 0.1 m/s within a second. Clear a stuck turn on blur.
```

### 04 Feet and terrain

```prompt
Objective
Make each step support the hull.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/rig.js, src/motion.js, src/land.js. Keep portable solo and live rooms compatible.

Controls
Cross a slope, turn in place, reverse and fold.

Rules
Sample the ground at each foot. Alternate diagonal pairs, lift on the swing phase and keep contact through stance. Compress the leg without changing projectile hitboxes.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for feet and terrain. Include actual results and untested cases.

Pass criteria
Record a slow pass over a hill in both directions. Check foot contact at both ends of each step and no cycling at idle.
```

### 05 Folding and deployment

```prompt
Objective
Offer a defensive choice with a visible cost.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/rig.js. Keep portable solo and live rooms compatible.

Controls
Tap Space to fold, tap again to stand.

Rules
Animate the full 3.4 second travel. Disable propulsion during travel, reduce incoming damage by 26 percent when seated. Debounce held keys. Keep deck actors and aim origins aligned.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for folding and deployment. Include actual results and untested cases.

Pass criteria
Compare equal shots standing and seated. Ignore a second command halfway through the transition without a visual snap. Verify a passenger stays aboard.
```

### 06 Camera and sight

```prompt
Objective
Keep aiming precise while a large house moves beneath the player.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/main.js, src/motion.js. Keep portable solo and live rooms compatible.

Controls
Right drag to orbit, wheel zoom, V for the helm and C to sight. Adjust sensitivity and motion in settings.

Rules
Clamp pitch and distance, 16 to 72 m outside. Project the cursor to the current world ray. Limit impact shake without changing the firing vector. Release capture on lost focus.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for camera and sight. Include actual results and untested cases.

Pass criteria
Aim at a fixed mark from all views. Zoom through both limits, lose focus during a drag and return. No continuing orbit or accidental shot.
```

### 07 Walk the deck

```prompt
Objective
Let a pilot reach each job from inside the house.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/crew.js, src/cabin.js, src/main.js. Keep portable solo and live rooms compatible.

Controls
F to leave the helm, WASD to walk, E near a station.

Rules
Move relative to the cabin in its local frame. Show a prompt inside 1.06 m. Check occupancy on the server. Keep walking separate from drive input. Give an explicit way back.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for walk the deck. Include actual results and untested cases.

Pass criteria
Visit every station on all three hulls. Race two crew to one seat. Only one occupies it. Exit while moving without steering the hull on foot.
```

### 08 Mounts and aiming

```prompt
Objective
Make every mount feel physically attached.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/crew.js, src/rig.js. Keep portable solo and live rooms compatible.

Controls
1 crown, 2 starboard, 3 port. Aim with the cursor and hold left mouse to fire.

Rules
Respect station ownership and side arcs. Spawn the shot at its own muzzle. Store reload, bearing, ammo and remaining delay separately. Show blocked arcs and the active mount.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for mounts and aiming. Include actual results and untested cases.

Pass criteria
Try both broadsides from the wrong side and the correct side. Switch mounts during reload and confirm the other magazines stay intact.
```

### 09 Weapon balance

```prompt
Objective
Make each weapon solve a different engagement.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/effects.js. Keep portable solo and live rooms compatible.

Controls
Equip in B, fire at stationary near and distant targets.

Rules
Use the shared weapon table for UI and simulation. Measure cadence in seconds per shot. Siege, rotary, rocket and rail fire every 1.18, 0.095, 0.34 and 2.1 seconds. Their reload times are 3.4, 3, 4.8 and 4 seconds before upgrades. Preserve siege 92 power and 5 rounds, rotary 13 and 60, rockets 62 and 6, rail 142 and 3 as baseline. Keep travel, splash and penetration distinct.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for weapon balance. Include actual results and untested cases.

Pass criteria
Log time and ammo to destroy the same armor from each mount. Check no hit behind the first obstruction and no cooldown bypass through switching.
```

### 10 Reload and supply

```prompt
Objective
Make ammunition a resource the crew can plan around.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/crew.js, src/ui.js. Keep portable solo and live rooms compatible.

Controls
R reloads. I opens supplies. Craft two magazines for six metal.

Rules
Reserve by weapon type. Refill from available stock only. Reject a full, busy or unfunded request. Swapping installed weapons carries their loaded rounds and timers with them.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for reload and supply. Include actual results and untested cases.

Pass criteria
Try with five then six metal, empty reserve and one remaining magazine. Check conservation across swap, reload and resume.
```

### 11 Damage and repairs

```prompt
Objective
Explain why a particular shot hurt and how to recover.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/rig.js, src/ui.js. Keep portable solo and live rooms compatible.

Controls
Inspect a damaged facing in B and repair for 18 timber and 8 metal.

Rules
Resolve impact in local coordinates, include projectile penetration, armor wear and leg damage. Restore up to 320 hull and reduce wear by up to 50. Reject a pristine hull. Clamp every bound.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for damage and repairs. Include actual results and untested cases.

Pass criteria
Fire identical front and rear shots with different plates. Check only struck wear changes. Try repair at full, near-full and zero hull.
```

### 12 Rival pilots

```prompt
Objective
Create readable pressure from eight expedition rivals.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/land.js. Keep portable solo and live rooms compatible.

Controls
Approach, evade behind cover and re-engage.

Rules
Use the same damage rules as players. Telegraph the threat before firing. Respect the playable boundary and the collision surface. Prevent targeting wrecks. Award a kill prize once.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for rival pilots. Include actual results and untested cases.

Pass criteria
Replay one seed for 60 seconds. Record any stalled rival, shots from dead pilots and duplicate kills. Confirm victory after the last rival.
```

### 13 Salvage

```prompt
Objective
Reward route planning and the salvage winch.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/trade.js. Keep portable solo and live rooms compatible.

Controls
Drive within 6.6 m of a ready cache, or 11 m with the winch.

Rules
Grant 40 crowns, 45 timber, 32 metal, seven gears, a meal and a magazine per weapon. Hide the crate for 95 seconds. Resolve competing pickups atomically.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for salvage. Include actual results and untested cases.

Pass criteria
Cross the pickup radius with and without the winch. Park two actors at a crate. Check a single grant and correct respawn after save and resume.
```

### 14 Markets and purchases

```prompt
Objective
Give merchants distinct specialties and unambiguous receipts.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/trade.js, src/market-scene.js, src/ui.js, arena.js. Keep portable solo and live rooms compatible.

Controls
Hold Y to inspect, T near a market, choose a merchant and an item.

Rules
Validate living actor, crew authority, 24 m reach, item, price, funds and ownership in the simulation. Use the server receipt online. Show balances and the exact shortfall. Never trust a client price. Send only the item id. Look up the price, check affordability and apply the grant and debit together. The requesting client plays a purchase sound only after success. Sync the shared balance from the next snapshot.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for markets and purchases. Include actual results and untested cases.

Pass criteria
With 240 crowns buy a 140 crown frame. Expect 100 left and 200 more max hull. Try again, move out of range, and try a forged item. No second debit.
```

### 15 Merchant inventory

```prompt
Objective
Let players compare permanent gear with consumables.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/trade.js, src/ui.js. Keep portable solo and live rooms compatible.

Controls
Browse Mara Flint, Otto Vale and Lian Moss with the same controls.

Rules
Mara stocks frame, winch and garden. Otto stocks loader, barrels, rail and rounds. Lian stocks meals, lumber, steel and cogs. Use these baseline crown prices in order. Mara charges 140, 90, 65 and 100. Otto charges 120, 175, 160 and 40. Lian charges 25, 40, 55 and 60. Restore a damaged house fully with Mara’s last item. A round chest adds two magazines per weapon. Lian adds five meals, 70 timber, 45 metal or eight gears. Read prices directly from the catalogue. Label repeatable items and owned gear.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for merchant inventory. Include actual results and untested cases.

Pass criteria
Buy each item on a funded fixture. Check loader time falls 20 percent and forged power rises 12 percent. Check a second stack of meals grants five more.
```

### 16 Armor workshop

```prompt
Objective
Let a captain protect one facing at a time.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/ui.js, src/rig.js. Keep portable solo and live rooms compatible.

Controls
B, armor, select facing and plate, inspect and install.

Rules
Show current and proposed protection. Pine, hardwood, steel and titanium have nominal values 0, 23, 55 and 72. A replacement costs timber, metal and gears in that order. Charge 40/0/0 for hardwood, 5/38/3 for steel or 10/65/10 for titanium. Pine is the stock material. Allow only a higher grade, reset that section’s wear, and reject duplicate purchases. Explain wear and penetration separately. Validate cost and update the same mesh online.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for armor workshop. Include actual results and untested cases.

Pass criteria
Install on a single face. Inspect the other faces, costs, incoming hits and visible plate after a reload.
```

### 17 Engine and gun upgrades

```prompt
Objective
Make raw materials into a measurable performance choice.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/ui.js. Keep portable solo and live rooms compatible.

Controls
B, select drive or guns and upgrade.

Rules
List 30 timber, 20 metal, five gears for drive and 10, 28, six for guns. Show next level and cap at three. Apply 15 percent base pace or 22 percent base gun power per level. Keep temporary modifiers separate.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for engine and gun upgrades. Include actual results and untested cases.

Pass criteria
Compare levels zero, one and three under identical conditions. Fourth purchase is declined without spending. Check exact cost and shortfall by one gear.
```

### 18 Fixtures and flags

```prompt
Objective
Give a walking house an individual silhouette.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/rig.js, src/pennant.js, src/ui.js. Keep portable solo and live rooms compatible.

Controls
In B buy a fixture for 12 timber and one gear, then toggle it.

Rules
Support flowers, lamps, pennant and cargo rack. Track owned separately from visible. Use cached meshes. Let lamps respond to night. Do not change hitboxes.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for fixtures and flags. Include actual results and untested cases.

Pass criteria
Buy, hide, show and resume. Pay once and see the same choice from a second client.
```

### 19 Paint and regional rewards

```prompt
Objective
Let travel change the house that made the journey.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/rig.js, src/ui.js. Keep portable solo and live rooms compatible.

Controls
B, Paint, preview a swatch, then apply. Use J for locked colors.

Rules
Offer the original roof and three free alternatives. Unlock four regional finishes by completing dispatches. A dispatch to Frostfall grants Glacier, Copper grants Ember, Alder grants Reed jade and Westmere grants Orchid. The default, Marigold, Mulberry and Midnight are always available. Render the current chassis and its gear in a separate lit scene. Rotate in 45 degree steps. Let a preview leave the world untouched. Cache each chosen finish and preserve enemy identification.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for paint and regional rewards. Include actual results and untested cases.

Pass criteria
Inspect a locked color, leave without applying and compare snapshots. Earn it, apply it, reopen and resume. An invalid color must never enter the save.
```

### 20 Pantry

```prompt
Objective
Give supplies a tactical use before a long journey.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/crew.js, src/ui.js. Keep portable solo and live rooms compatible.

Controls
P opens the pantry. Consume one meal.

Rules
Offer a 60 second 20 percent speed benefit. Display remaining time. Prevent use with no food, unauthorized seats or a dead house. Decline a second portion until the 60 seconds expire.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for pantry. Include actual results and untested cases.

Pass criteria
Compare speed before, during and after the buff. Try a second portion and empty stores. Pause solo in the menu and verify the timer freezes.
```

### 21 Map and compass

```prompt
Objective
Make an unmarked landscape navigable.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/atlas.js, src/routes.js, src/ui.js. Keep portable solo and live rooms compatible.

Controls
M opens the map. Pick a destination, clear it, or accept a job in J.

Rules
Project world X and Z consistently. Distinguish markets, villages and active targets. Show distance and relative bearing outside the map. A manual marker may temporarily replace a job marker.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for map and compass. Include actual results and untested cases.

Pass criteria
Plot each compass quadrant then pivot by 90 degrees. Compare the marker to the real village. Reopening a map must preserve a deliberate custom marker.
```

### 22 Village dispatches

```prompt
Objective
Give each of the eight villages a reason to visit.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/routes.js, src/crew.js, src/ui.js. Keep portable solo and live rooms compatible.

Controls
J near a market to take one cargo, J to cancel, drive inside 29 m of the destination.

Rules
Require expedition or cooperative play and captain authority. Award 120 crowns once per village plus its regional color on the first delivery there. A cancel pays nothing. Save active cargo and delivered ids.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for village dispatches. Include actual results and untested cases.

Pass criteria
Accept at Copperwind. Fail a second acceptance and a remote acceptance. Reload, arrive, leave and return. Check only one reward. Complete all eight for 960 crowns and all colors.
```

### 23 Villages and roads

```prompt
Objective
Make the outer circuit readable without a map.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/routes.js, src/villages.js, src/settlements.js, src/land.js. Keep portable solo and live rooms compatible.

Controls
Drive the loop from Snowbell through Icewatch, Kilnrock, Redspire, Willow Quay, Rushwater, Amberwick and Cider Hollow.

Rules
Keep all eight connected to the valley. Give each an identifying roofline, craft and roadside landmark. Keep a navigable path to every destination for Ironcrest. Match collision proxies to buildings.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for villages and roads. Include actual results and untested cases.

Pass criteria
Travel the circuit both directions. Record coordinates of stuck points, hidden cache spawns and any delivery center with no reachable approach.
```

### 24 Biomes and foliage

```prompt
Objective
Give each region a distinct horizon and local ground cover.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/woodland.js, src/badlands.js, src/meadow.js, src/environment.js. Keep portable solo and live rooms compatible.

Controls
Compare identical cameras at neighboring villages on Low and High.

Rules
Use fir and frost, cut mesas, reeds and marshes, orchard rows and warm deciduous canopies. Blend edges on the same world seed. Batch similar meshes and cull unseen detail.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for biomes and foliage. Include actual results and untested cases.

Pass criteria
Capture four boundaries twice on one seed. Check stable rock and tree positions, road clearance and absence of large pop-in on a slow crossing.
```

### 25 Lake and shoreline

```prompt
Objective
Make water read as moving depth from deck and helm.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/environment.js, src/atmosphere.js, src/land.js. Keep portable solo and live rooms compatible.

Controls
Orbit the lake at morning, sunset and night in each quality preset.

Rules
Blend shallow jade to deep blue, steer ripples with wind, align foam with the shore and soften distant reflections. Keep expensive mirrors optional. Preserve the existing traversal rules.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for lake and shoreline. Include actual results and untested cases.

Pass criteria
Check edge-on reflections during rain and clear daylight. Compare frame times with reflections disabled. No mirror artifacts in the cockpit.
```

### 26 Sky and clock

```prompt
Objective
Give the journey an intelligible time of day.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/climate.js, src/atmosphere.js, src/lanterns.js. Keep portable solo and live rooms compatible.

Controls
Esc to select a solo lighting preset or return to Cycle.

Rules
Run a 720 second day from 15 o’clock. Blend sun and moon direction, ambient fill, horizon, fog, lamps and HUD time from one clock. All clients in a room share time.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for sky and clock. Include actual results and untested cases.

Pass criteria
Advance through a midnight wrap, pause, resume and switch back from a preset. Compare two clients under the same time and camera.
```

### 27 Weather

```prompt
Objective
Make weather change visibility and atmosphere without obscuring controls.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/climate.js, src/clouds.js, src/precipitation.js. Keep portable solo and live rooms compatible.

Controls
Try clear, rain, storm, fog, snow and Auto in solo settings.

Rules
Use the 587 second weather loop. Ease wind, particles, distant haze and cloud values. Suppress flashes under reduced motion. Avoid indoor precipitation. Do not let a client change room weather.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for weather. Include actual results and untested cases.

Pass criteria
Inspect a full loop at the helm and outside. Capture each preset. Check stable particle counts and no stuck lightning after switching.
```

### 28 Character and crew motion

```prompt
Objective
Make an occupied deck legible at a glance.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/cabin.js, src/motion.js, src/rig.js. Keep portable solo and live rooms compatible.

Controls
Walk, stop, turn, take the wheel, change guns and leave the room.

Rules
Animate a readable stride and idle pose in cabin space. Link arms and facing to each station. Keep the local face outside the near clip plane. Remove avatars with their passengers.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for character and crew motion. Include actual results and untested cases.

Pass criteria
Record another pilot leaving and rejoining while the house turns. Check foot slide, stale occupants and duplicate avatars.
```

### 29 Audio and impact feedback

```prompt
Objective
Explain distant hazards and purchases through original sound and visuals.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/effects.js, src/main.js. Keep portable solo and live rooms compatible.

Controls
Fire, reload, accept and fail an order, mute and unmute.

Rules
Unlock browser audio on a gesture. Scale impacts by range, distinguish hit from miss, avoid repeated success sounds for denied actions. Provide visible equivalents. Limit simultaneous voices.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for audio and impact feedback. Include actual results and untested cases.

Pass criteria
With audio muted identify the same hits and order outcomes. Confirm one sound per accepted order and no sound leak after returning to launch.
```

### 30 HUD and accessibility

```prompt
Objective
Keep the next action legible at common desktop sizes.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/ui.js, src/launch.js, src/main.js. Keep portable solo and live rooms compatible.

Controls
Use H, Esc, Tab, Enter, zoom, reduced motion and sensitivity controls.

Rules
Provide text for color states, visible focus, status announcements and consistent close behavior. Avoid shortcuts firing while typing or pressing buttons. Keep reticles separate from panels.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for hud and accessibility. Include actual results and untested cases.

Pass criteria
At 1280 by 720 and 1440 by 900 keyboard through every panel. Check focus return, active fields, contrast, pointer loss and HUD recovery.
```

### 31 Save and recovery

```prompt
Objective
Protect a long expedition from a bad write or migration.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/save.js, src/main.js, src/game.js. Keep portable solo and live rooms compatible.

Controls
Resume, replace, cancel, refresh and simulate unavailable browser storage.

Rules
Validate version, numeric bounds, crew, mounts, inventory and world arrays before loading. Preserve existing progression and extend old cache sets. Keep a malformed record intact until intentional replacement. Report quota failure.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for save and recovery. Include actual results and untested cases.

Pass criteria
Load a v0.8 save mid-reload and an older 150-cache world. Check 252 caches with old timers. Try truncated JSON, invalid indices and a throwing storage adapter.
```

### 32 Boarding and readiness

```prompt
Objective
Get friends into the same house reliably.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/launch.js, src/crew.js, arena.js. Keep portable solo and live rooms compatible.

Controls
Create an invite or open crew, join via six-character code, ready up and depart.

Rules
Enforce two players minimum, selected berth limit, duo cap, leader control and unique seats. Support late boarding and leadership transfer in cooperative play.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for boarding and readiness. Include actual results and untested cases.

Pass criteria
Check a full crew, wrong code, unready departure, leader disconnect and new helm. Rejoin and verify both clients see the same roster.
```

### 33 Authoritative networking

```prompt
Objective
Keep the server in charge of movement, spending and shots.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with arena.js, src/main.js, src/crew.js. Keep portable solo and live rooms compatible.

Controls
Send bounded inputs, discrete actions and acknowledgments over WebSocket.

Rules
Advance 40 ticks and publish 20 snapshots per second. Clear stale input after 450 ms. Validate room, actor and action. Send order results only to the requesting client. Avoid camera or menu input leaking to the server.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for authoritative networking. Include actual results and untested cases.

Pass criteria
Run two real sockets. Drop input mid-turn, repeat an unaffordable order and close a room. Verify released controls, exact balances and cleanup.
```

### 34 Rival houses

```prompt
Objective
Let independent captains compete and redeploy.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with arena.js, src/game.js. Keep portable solo and live rooms compatible.

Controls
Choose rival houses, join a shared four to eight character code and redeploy.

Rules
Allow eight houses per arena. Apply orders to the sender only. Isolate rooms. Delay respawn four seconds. No cooperative delivery rewards.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for rival houses. Include actual results and untested cases.

Pass criteria
Connect independent pilots. Check damage, wreck state, early respawn rejection, later respawn, capacity and separate room visibility.
```

### 35 Crew duels

```prompt
Objective
Run a fair battle between two ready crews.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with duel.js, arena.js, src/launch.js. Keep portable solo and live rooms compatible.

Controls
One captain creates a challenge and the other accepts its seven-character D code.

Rules
Lock rosters during a five second countdown. Allow preparation and station assignment. Reject early movement and firing. Preserve both houses and separate crew permissions. Resolve destruction or full-team forfeit once.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for crew duels. Include actual results and untested cases.

Pass criteria
Use four browser clients. Check mirrored teams, countdown, a hit, captain departure, forfeit and a clean return to launch.
```

### 36 Results and replay

```prompt
Objective
Make the reason for victory or loss unmistakable.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/game.js, src/main.js, src/ui.js. Keep portable solo and live rooms compatible.

Controls
Win, lose, abandon an online match and start another run.

Rules
Show hull, rivals destroyed, deliveries and earned finishes. End combat and solo saving once. Clear transient shots, sounds, pressed keys and network listeners when leaving.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for results and replay. Include actual results and untested cases.

Pass criteria
Finish twice from different fixtures. Check one end screen each, no dead checkpoint, no lingering projectile and initial inventory restored.
```

### 37 Performance and distribution

```prompt
Objective
Ship a measurable, reproducible desktop build.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with src/main.js, server.js, portable.js. Keep portable solo and live rooms compatible.

Controls
Install with npm ci, build, serve, then open the portable HTML offline.

Rules
Use local dependencies and credited assets. Serve WebSocket play from Node. The single file must not require a CDN. Instrument draw counts, frame times and memory before tuning.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for performance and distribution. Include actual results and untested cases.

Pass criteria
Record cold and warm launch, a traversal and three repeated restarts on named hardware. Validate the offline file with networking disabled and check server health after room cleanup.
```

### 38 Release regression

```prompt
Objective
Make failures independently reproducible.

Inputs and constraints
Use Open World War, the existing desktop Three.js and Node game. Start with test/browser.mjs, test/crew-browser.mjs, test/arena.test.js. Keep portable solo and live rooms compatible.

Controls
Run npm test, npm run portable and the browser, crew and duel scripts.

Rules
Pin the starting state, steps and expected values. Retain images and console errors on failure. Separate a gameplay issue from environment limitations. Reproduce before changing a single tuning variable.

Deliverables
Return the scoped patch, regression coverage and a play-guide update for release regression. Include actual results and untested cases.

Pass criteria
Return commands, observed results, changed files and remaining risks. Do not mark a manual check passed using unit tests or screenshots alone.
```
