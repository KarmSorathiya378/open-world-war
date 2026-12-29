# Open World War

Take the wheel of a walking lodge in Stonepine Valley. Stock the pantry, reinforce vulnerable walls, fit three weapons and take on eight rival houses. Pilot alone, share the deck with up to three friends or challenge another crew to a house duel.

## Stonepine Valley art review

On the visual-overhaul branch, use `npm run valley` for a temporary, solo Kestrel expedition. The [review notes and matched captures](docs/STONEPINE.md) cover controls, the Blender project, and performance. The ordinary game is still available with `npm start`.

## Version 0.14 · How to test the desktop build

1. Extract the whole x64 ZIP. Run **OpenWorldWar.exe** on Windows or **./OpenWorldWar** on Linux. Pick **Solo → Kestrel → Roof gunner → Gunnery range**. This is a separate practice world. Your expedition save stays intact.
2. Press **F** to leave the wheel. The last driver to step away applies the brake. The default walking camera is over the shoulder. **Q** swaps shoulders. **V** switches to first person and back, and the game remembers your choice. Move the mouse and try **W + D**. Release both keys and look around. Your boots should stay planted. Press **I** to inspect the pilot and take a rotary magazine followed by a ration. Close with **Esc** and press **5** to share the ration.
3. Press **Z** to face the bow. Walk backwards with **S** until you see **Open roof hatch**. Press **E**, wait for the lid to lift, then hold **W**. **S** reverses the climb and **F** cancels to the nearer landing.
4. Release **W** on the roof, then press it again to approach the gun. Press **E** at **Mount crown gun**. Aim with the mouse, scroll to zoom, then hold the **left mouse button** for a burst. Watch the magazine count drop from 60. **R** reloads. **Q** toggles the gyro. Try aiming back at the chimney to see a blocked shot that costs no rounds.
5. Press **F** to step off the gun and **4** to reload from your pack. Press **Z** to face forward, then **S** back to the hatch. Press **E** and hold **S** to descend. In the cabin, **F** returns you to the wheel. **V** restores chase view. Press **G** to reset practice or **Esc → Leave range** to finish.

![A field mechanic at the wheel in the Kestrel](docs/mechanic.jpg)

### What changed on foot

- The pilot wears a fitted jacket, leather harness, goggles, gloves, scarf and field pack. Look for weight transfer, elbow and knee bends, short pivot steps, crouch and the landing after a jump.
- Tap **Q** at the ladder to check both shoulders. The camera retracts near walls. Press **V** for a view through the pilot’s eyes. **Z** faces the bow.
- The bottom left shows deck, stance and speed. The bottom right shows your pockets. **I** opens the shared lodge chest. The arrows beneath the pilot rotate the uniform so you can inspect the harness and pack. **4** and **5** use the items currently shown in those pockets. Items shift left as you use them.

![The pilot and two occupied pockets in the lodge chest](docs/field-pack.jpg)

![Leaving the hatch to approach the crown gun](docs/upper-deck.jpg)

In a Duo, have the host select **Roof gunner** before creating the room. A second pilot can climb while the driver steers. Only one pilot can use the ladder at a time. The roof rotary must be operated on the roof. In an existing expedition, move the rotary to the crown in the workshop. The **Classic siege** preset keeps the original siege cannon and remote sight.

**Camera and movement.** Press **Tab** to release or capture the mouse. In **Esc** settings, adjust look speed, aim sensitivity, field of view, vertical inversion and free look or drag look. Hold the right mouse button while moving in shoulder view to strafe. **Left Alt** slows your steps, **Shift** sprints, **Ctrl** crouches and **Space** jumps. At the wheel, hold **Left Alt + A/D** to step sideways.

![Looking through the rotary gun sight in practice](docs/roof-sight.jpg)

## Version 0.12 · Classic siege practice

1. Extract the entire x64 archive. Start **OpenWorldWar.exe** on Windows or **./OpenWorldWar** on Linux. Select **Solo → Kestrel → Classic siege → Gunnery range**. This opens a separate practice session and preserves your saved expedition.
2. Watch the Ironcrest cross the road. Hold the **right mouse button** and drag to aim. Scroll to zoom. A mint diamond estimates where the moving target will be. Line up the crosshair and **left-click**. Watch the magazine, hit count and damage. The target comes back after a kill. **R** reloads. **G** restarts the range and restores your starting supplies.
3. Press **Q** in the sight to switch the gyro on. Turn with **A/D** and check that the sight keeps its compass bearing. Side guns still have mechanical limits. The gyro starts on for a dedicated gunner and off for the driver.
4. Press **C** to leave the sight. Drive over a bank with **WASD** and brake with **X** halfway through a step. Press **F** to walk inside, **V** for third person and **Q** to swap shoulders. **E** takes a nearby free station. To leave practice, exit the sight and use **Esc → Leave range**.
5. For a saved game, select **Continue saved expedition** or **Start expedition**. When a rival lands a hit, a short amber arc points toward the incoming fire. In Duo, try swapping stations while the driver is turning. A seat change clears the previous station’s held inputs.

![Practice with a moving Ironcrest in the gunnery range](docs/gunnery-range.jpg)

### PC and laptop settings

Start with **Low** and **Auto res** on for integrated graphics. Open **Esc** and under **Display** click **FPS · Auto** to cycle through 60, 30 and the display rate. A 30 FPS limit can reduce battery use. For a faster PC try **Balanced** first, then **High** for live reflections and film effects. **F3** toggles the frame-time readout. **Camera shake → Off** removes cabin bob, banking, recoil movement and zoom easing.

The siege cannon, rotary gun and rail cannon now use gravity. The sight compensates elevation for the selected distance. Rockets maintain their line under thrust. The lead guide accounts for travel time and terrain height. It assumes the target keeps its speed and heading. The shooter still controls the aim.

## Version 0.11 · Gunners and crew

- **Drive over a ridge.** Watch the suspension lean into the grade and the pistons extend as each foot reaches for the ground. The chase camera follows turns and moves closer near rooftops. Set **Esc → Camera shake → Off** for a steady view.
- **Walk the cabin.** Press **F** and steer with **WASD**. The shoulder camera follows the pilot’s stride. Crew members brace at the controls and follow the wheel with their hands. Use **E** near a free station.
- **Line up a shot.** Press **C** and right-drag onto a moving lodge. A mint diamond estimates where its center will be when the round arrives. Aim ahead toward the diamond. It assumes a constant speed and direction, so watch for turns. The reticle reports the facing under the crosshair and shows reload progress.
- **Watch for AIMING.** Rivals try to flank cover. Break their line of fire with buildings or hills. A round can pass between a walker’s legs.
- **Tune a laptop.** Start with **Low** and leave **Auto res** on. It lowers the resolution of the 3D view under sustained load and raises it again when frame times recover. Text stays at display resolution. Try **Balanced** if your machine has headroom. **F3** shows recent FPS, the 95th percentile frame time, 3D resolution and rendering counts.

![A pilot approaching the wheel on foot](docs/crew-motion.jpg)

## Desktop quick start

![Kestrel in Stonepine Valley at winter sunset](docs/desktop-winter.jpg)

Extract the **entire** x64 ZIP to a writable folder. On Windows, open **OpenWorldWar.exe**. On Linux, run **./OpenWorldWar** from the extracted directory. Keep the resources, libraries and license files together. Use a keyboard, mouse and WebGL 2 capable graphics driver. Solo works offline. **F11** or **Alt + Enter** toggles fullscreen.

- Press **F** to walk inside. Hold **Shift** to sprint. The camera shortens its distance near cabin walls and eases back as the pilot moves away.
- Press **I** for the lodge chest. Take a ration or a full magazine into either pack slot. Reload, share a meal or return it for another pilot. The shared store gets your supplies back when you disconnect. Personal packs are available in solo and shared houses.
- At the wheel, choose a remotely operated mount with **1–3**. Press **C** to sight down the selected gun. Right-drag to aim and scroll for magnification. The sight reports distance and estimated flight time. Side guns have a limited arc. Turn the house or choose the crown gun if you see **Outside arc**. A gun outside its arc cannot fire. **Cover at muzzle** warns that a shot can strike an obstacle and still use a round.
- For the winter scene, start **Solo** and choose **Esc → Sunset + Snow**. Try **High** for the live sky reflections, frost on the lake, warm lantern beams and film effects. Look behind the lodge for the stamped tread of each moving foot. The normal expedition still starts at 15:00. Return to **Cycle + Auto** for the moving sky.

![Start a practice run or expedition with the Kestrel](docs/dispatch.jpg)

The following sections also cover the routes, merchants and crew modes carried forward from earlier versions. Some screenshots show their original interface.

## Version 0.9 · Village deliveries

Start a solo expedition or lead a crew. Near Copperwind, press **J** to open the courier journal. Select one of eight jobs and choose **Accept delivery**. The compass points toward the destination. **M** opens the map. If you replace your marker, reopen **J** and choose **Map** to track the cargo again. You can cancel a delivery anywhere without payment. Return to a market to take a new one.

![The eight courier routes in Stonepine Valley](docs/journal.jpg)

Reach the village within 29 metres to deliver automatically. Each village pays **120 crowns once per expedition**. Your first delivery in a region also unlocks one finish for the expedition. Frostfall gives Glacier, Copper gives Ember, Alder gives Reed jade and Westmere gives Orchid. Crews share the job and rewards. Independent battles and duels have no cargo.

Open **B → Paint** to rotate the house and preview all eight roof and trim choices. Four are free from the start. Choose **Apply** to equip an unlocked color. Previewing leaves the real house untouched. Your chosen paint, cargo and deliveries travel with your solo checkpoint.

![Previewing Mulberry paint on a Kestrel](docs/paint.jpg)

For a steady approach, ease off the throttle and use **X** to stop and center the steering. Turning now builds gradually, so a short press makes a fine correction. Use **Esc** to adjust look sensitivity and camera shake. When refitting guns, the ammunition, reload and firing cooldown travel with the module. A gun moved into storage returns its loaded rounds to reserve.

Read the [master brief, art direction and 38 feature prompts](docs/PROMPTS.md) and the [production plan and test record](docs/PRODUCTION.md). These describe future work alongside the current game. Version 0.12 is a desktop test build.

## The painted valley

Version 0.8 gives the three walking houses a shared compass crest. Look for the teal roof on Kestrel, vermilion on Hearthwood and violet on Ironcrest. AI rivals fly red flags above plum roofs. Brass-framed salvage chests carry the same diamond that marks them on the map.

For a clear view of the lighting, start **Solo** and press **H** to hide the HUD. Hold the right mouse button and turn towards the lake. In **Esc**, compare **Sunset** and **Night** with clear weather, then switch back to **Cycle** and **Auto**. On **High**, the water can mirror the houses, clouds and passing flocks. Press **V** to see the valley from the wheelhouse.

## Desktop build and multiplayer

The Electron app runs the Three.js simulation and interface in its own sandboxed window. It loads local assets from the installed game. Players need neither a browser tab nor a local web server. Development and regression scripts retain the earlier web client for save migration and testing.

### From source

Install Node.js 22.12 or newer. Internet access is needed for dependencies and the first Electron runtime download.

```sh
npm ci
npm start
```

Build a standalone folder with either command below. The destination is `release/`. The packaged game includes Electron and all solo assets. To build with predownloaded official Electron archives, set `ELECTRON_ZIP_DIR` to their directory.

```sh
npm run desktop -- win32
npm run desktop -- linux
```

### Play with friends

One host runs `npm run server` from a matching checkout with dependencies installed. The service exposes `/arena` for WebSockets and `/healthz` for health checks. It does not serve the game. In **Duo** or **Crew**, use the same trusted **Crew server** address on all machines. The default `ws://127.0.0.1:3000` reaches a server on this computer only. For remote play, provide a reachable WSS host such as `wss://your-domain.example` and proxy `/arena` to the server. A room code identifies a crew on that host.

### Keep an expedition

**Esc → Export solo save** downloads a v2 JSON checkpoint. Choose **Solo → Import solo save** on the opening screen to restore it. Keep a copy before replacing an existing save. Old v2 records start with an empty pack. Preferences stay with the local profile.

The desktop app has its own storage. A v0.9 browser save stays at the old address in the original browser profile. To transfer it, open that game's local storage in the browser developer tools, copy the value of `oww:solo:2` into a plain text file ending in `.json`, then import that file. If the updated migration client is running on the old origin, you can also resume there and use **Export solo save**.

## Choose a house

| House | Crew capacity | Hull | Base long stride | Reserve magazines per weapon |
| --- | ---: | ---: | ---: | ---: |
| Kestrel | 2 | 1,000 | 11.6 m/s | 3 |
| Hearthwood | 3 | 1,350 | 10.0 m/s | 5 |
| Ironcrest | 4 | 1,750 | 8.2 m/s | 8 |

All three houses are available in every mode. Extra berths may stay empty. Duo mode limits the crew to two pilots.

- **Solo** starts a new expedition or continues a local save.
- **Duo** and **Crew** put everyone on one house against eight AI opponents. Choose **Leader**, select the house and choose **Invite only** or **Open crew**. Create a crew and give friends the six-character code. Members choose **Member**, enter the code and select **Join by code**. The leader's house size applies. **Find open crew** instead matches the selected mode and house size on that server.
- **Depart together** becomes available when at least two people are aboard and every member has selected **Ready up**. Late arrivals can join an active expedition with an empty berth. The first remaining player takes leadership on disconnect.
- **Crew → Rival houses** gives each player an independent house. Enter the same 4–8 character arena code to meet. Up to eight players can join and redeploy after destruction. For team battles, use the crew duel flow below.

![Leader and member ready in the four-berth Ironcrest](docs/lobby.jpg)

## Duel another crew

1. Two leaders each assemble a **Duo** or **Crew** on the same server. Each team needs at least two pilots. All members select **Ready up**.
2. Both leaders choose **Duel another crew**. One selects **Create challenge** and gives the opposing leader the seven-character code starting with D. Keep the six-character boarding codes with your own crews.
3. The other leader enters that challenge code and selects **Accept duel**. The server locks the rosters and starts a five-second countdown. The two houses can be different sizes. Both start about 33 metres from Copperwind, outside trading range.
4. Steer, shoot and repair with your crew. One driver and up to three gunners can work together. Destroy the opposing house to win. Leadership passes to a remaining player if the leader disconnects. A crew forfeits if everyone leaves.

![Challenge options](docs/challenge.jpg)

![Crew battle in the valley](docs/duel.jpg)

## First expedition

![Stonepine Valley from the chase camera](docs/game.jpg)

1. Follow the gold diamonds. Passing within 6.6 metres of a crate collects timber, metal and gears.
2. Open the workshop and reinforce your exposed pine panels. Your sides and leg assembly start with steel.
3. Look for red markers, or open the map to find distant houses. The initial camera is offset. It follows your heading as you drive.
4. Aim at an enemy wall and click. Lead moving targets, or aim lower to damage the legs. High ground and buildings can intercept shots.
5. Press Space to sit behind cover. Folding and unfolding take 3.4 seconds each. A fully seated house takes 26% less damage and can still fire.
6. Defeat all eight opponents to finish the expedition. Solo progress saves in the desktop app. Opening menus pauses solo play. Online combat continues with menus open.

## Explore the outer villages

Stonepine Valley sits at the centre of a **2.64 km wide** world. The original north–south road and two side roads meet a **7.34 km loop** through eight new villages. To reach Snowbell, head north past Northpass and stay on the main road. Follow the loop east through Icewatch to descend into the badlands.

Press **M** and select a village on the map or in the list. Close the map to see its bearing and straight-line distance under the compass. Follow the roads around lakes and ridges. Select the same destination again to remove the marker.

![Valley map with numbered villages and Kilnrock selected](docs/atlas.jpg)

| Region | Villages | Landmarks |
| --- | --- | --- |
| Frostfall Range | Snowbell and Icewatch | Snow-laden pines, steep chalet roofs and bell towers |
| Copper Badlands | Kilnrock and Redspire | Layered sandstone, tall cacti and terraced houses |
| Alder Wetlands | Willow Quay and Rushwater | Raised cottages, striped lighthouses and moored boats |
| Westmere Woods | Amberwick and Cider Hollow | Autumn groves, timber-framed homes and orchard carts |

| Frostfall Range | Copper Badlands |
| --- | --- |
| ![Snowbell in the mountains](docs/snowbell.jpg) | ![Kilnrock on the plateau](docs/kilnrock.jpg) |
| **Alder Wetlands** | **Westmere Woods** |
| ![Willow Quay on the water](docs/willow.jpg) | ![Amberwick at sunset](docs/amberwick.jpg) |

Each village has salvage on both approaches. There are **252 caches** across the world. Version 0.6 saves keep the original 150 locations and their cooldowns. The six trading markets are marked in mint on the map.

## Trade at an outpost

Start a fresh expedition to try **Copperwind Market** immediately. Press **T** or use the green market button. To visit the counters from chase view, hold **Y** and click a stall. Release **Y** to return to your house. At the wheel you can also press **E** to trade. The market closes when the house leaves its 24 m trading radius.

![Three merchants at Copperwind](docs/outpost.jpg)

Each house starts with **240 crowns**. Salvage earns **40** per crate and defeating another house earns **100**. The crew leader spends the shared balance. Permanent upgrades last for the current house. Solo progress, including fittings, is saved in the local app profile. The workshop remains available wherever you travel.

| Merchant | Stock and prices in crowns |
| --- | --- |
| Mara Flint, Housewright | Ironwood frame 140 (+200 hull), salvage winch 90 (11 m reach), hanging garden 65, full restoration 100 |
| Otto Vale, Gunsmith | Clockwork loader 120 (20% shorter reload time), forged barrels 175 (+12% damage), rail cannon unlock 160, ammunition chest 40 |
| Lian Moss, Provisioner | Five meals 25, 70 timber 40, 45 metal 55, eight gears 60 |

![Housewright counter and available upgrades](docs/market.jpg)

**First purchase to try.** Buy the ironwood frame and hanging garden for 205 crowns. Leave the market and use right drag to see the new braces and flower baskets. The starter Kestrel now has 1,200 hull. For weapons, unlocking the rail cannon makes it available under **Workshop → Weapons**. Pick the mount there.

![Hanging flowers on the Kestrel](docs/garden.jpg)

Use the mint house symbols on **M** to locate the six outposts at Copperwind, Northpass, Foxglove, Eastbank, Mosslight and Reedhaven. Outside a market, press **T** for the nearest outpost and distance.

## Work the deck

Press **V** to drive from the wheelhouse. **F** lets you walk around the cabin. Look around with the mouse, then walk toward a console or the aft stores and press **E**. First-person and third-person views are available on foot. The leader outfits the house. Anyone can take an empty station, prepare a meal, craft ammunition, reload guns or repair the house. The pilot at the wheel can fire an unoccupied remote mount from chase view or through the sight.

![The view from the wheel](docs/helm.jpg)

The four dashboard gauges show leg extension, speed, hull integrity and ammunition from left to right. A meal gives the house 20% extra speed for 60 seconds. The ammunition locker uses six metal for two magazines of a chosen weapon. Empty weapons reload automatically if supplies remain. Salvage adds 40 crowns, one ration, one magazine of each type, 45 timber, 32 metal and seven gears.

![The pilot heading aft toward the ladder](docs/ladder-approach.jpg)

| Control | Action |
| --- | --- |
| W / S or ↑ / ↓ | Forward or reverse at the helm, walk forward or back on foot |
| F | Leave the wheel or gun, cancel a climb or take an empty wheel from the cabin |
| V | Toggle chase and wheelhouse views, or change character perspective on foot |
| E | Use a nearby station or hatch, trade at the helm near a market |
| W / S on ladder | Climb up or down |
| T | Trade or find the nearest outpost |
| Hold Y | See nearby shops from chase view, click a counter to trade |
| I / P | Open lodge chest or pantry |
| 4 / 5 | Use the magazine or ration in that pocket |
| A / D or ← / → | Steer or sidestep |
| X | Brake and center steering |
| J | Courier journal, delivery details and route markers |
| Shift | Boost stride or sprint on foot |
| Space | Fold legs or stand at the helm, jump on foot |
| Ctrl | Crouch on foot |
| Left Alt | Walk slowly on foot. At the helm, hold with A / D to step the house sideways |
| Tab / Z | Toggle mouse capture / recenter |
| Right drag / wheel | Orbit or aim / adjust chase distance or sight magnification |
| Left click or hold | Fire toward the cursor, or down the sight |
| C | Toggle gun sight |
| 1 / 2 / 3 | Choose a remote mount or take its station. Use E at the ring for the roof rotary |
| R | Reload early |
| B | Workshop |
| M | Valley map and village waypoints |
| H | Hide or show the HUD |
| Q | Toggle gun gyro in the sight or swap shoulders while walking |
| G | Reset the gunnery range |
| F3 | Show frame times and rendering statistics |
| Esc | Settings, controls or back |

![Armor fitting and material costs](docs/workshop.jpg)

## Combat and construction

![Crown gun pointing at terrain in front of a rival](docs/rangefinder.jpg)

The reticle reads **56 m** to the hill while the marker reads **105 m** to the rival. Raise your aim to clear the ridge. The crown gun can turn all the way around. Each side gun swings about 98 degrees either way from its side of the lodge.

![A crossing Ironcrest with the mint lead diamond ahead of the right wall](docs/crossing.jpg)

The rival marker reads **42 m** between lodge centers. The rangefinder reads **34 m** from the crown gun to the right wall, with **0.29 seconds** of estimated flight. The mint diamond to the right shows the predicted center of the moving lodge. Your gun fires along your aim.

The four wall directions and the leg assembly each have an armor material and wear value. Pine, hardwood, steel and titanium absorb 0%, 23%, 55% and 72% of base damage before weapon penetration. A worn-out section loses much of its protection. Destroyed leg armor cuts walking speed until repaired. Windows break, timber splinters and steel plates bend as wear builds up. Replacing a panel restores that section. Repairs restore up to 320 hull points and reduce wear across the house.

| Weapon | Base hit | Magazine | Reload | Role |
| --- | ---: | ---: | ---: | --- |
| Siege cannon | 92 | 5 | 3.4 s | Heavy impacts and small blast radius |
| Rotary gun | 13 | 60 | 3 s | Rapid fire against exposed timber |
| Rocket pod | 62 | 6 | 4.8 s | Wide splash damage |
| Rail cannon | 142 | 3 | 4 s | Unlockable, high penetration |

Use **Workshop → Weapons** to pick a mount and swap an installed weapon, or unlock and fit the rail cannon. Ammunition and reload state travel with the existing module. Each weapon and the stride drive have three upgrades above stock. Flower boxes, lanterns, a pennant and cargo crates can be fitted or removed separately.

## Time and weather

A new expedition starts at **15:00**. One full day takes **12 minutes** of play. Watch the sun set over the ridges, then follow the lanterns back to market under the stars. The time and current weather appear under the location name. Hold **Y** near the stalls to see the market clock.

![Moonlight and lanterns at Copperwind](docs/night.jpg)

Press **Esc** in solo play to change either setting independently.

| Setting | Automatic mode | Fixed choices |
| --- | --- | --- |
| Time of day | Cycle | Dawn, Day, Sunset, Night |
| Weather | Auto | Clear, Fog, Rain, Storm, Snow |

The first clouds gather about a minute into a new expedition. Wind bends the grass and carries chimney smoke. Rain ripples across the lake and leaves the road wet. Snow gathers on slopes, roofs and trees, then melts after the sky clears. Listen for the rain to soften as you enter the cabin. The **Sound effects** switch also controls wind and rain.

| Storm | Snow |
| --- | --- |
| ![Rain over the road](docs/storm.jpg) | ![Snow on the valley floor](docs/snow.jpg) |

Pausing solo play freezes the clock. Resuming a save restores the expedition time. If you used Sunset in version 0.5, select **Cycle** to start the moving sky. Online rooms use the server clock for both settings. All players share the same time and weather, including late arrivals. Weather affects visibility and surface appearance. Movement, projectile physics and damage stay the same.

## Rendering

Follow the road to a village to see the windmills turn, or step into shallow water to send ripples across the lake. Each market has its own roof details, from Copperwind’s gold flags to Foxglove’s flowers.

Three.js renders the playable scene in real time. The cabin has four labeled, moving gauges and a wheel that turns with steering input. Slate, planks, ground and metal use normal maps. The metal also uses a roughness map. The sky, shadows and lake highlights follow the sun and moon. Rock faces show through the snow on steep slopes. Shadows under the hull and feet follow the walker’s stance. The lakes use terrain depth to grade the water from turquoise to deep blue. Wind lifts the surface into swells, foam gathers along the shore and rain or footsteps send ripples across it. High adds planar reflections of the surrounding valley on hardware with floating-point color targets. Reflection updates are limited to 24 Hz independently of the frame rate. Set graphics to Low, Balanced or High under **Esc**. Low reduces pixel density and the number of raindrops and snowflakes. It also disables the shadow map, meadow plants and birds. Soft ground shading remains.

![Sunset from the road beside Copperwind on the High preset](docs/high.jpg)

To see the scene above, set **Graphics** to **High** and switch **Time of day** to **Sunset** with **Clear** weather under **Esc**. At the starting outpost, press **H** to hide the HUD. Right-drag to look across the lake.

## Development

| Command | Purpose |
| --- | --- |
| `npm start` | Build the game and open the Electron app |
| `npm run desktop -- win32` or `-- linux` | Package a standalone x64 folder |
| `npm run server` | Start the dedicated multiplayer server |
| `npm run test:desktop` | Exercise Electron after a build. Set `DESKTOP_EXE` to test a packaged executable |
| `npm run dev` | Vite development server with the arena attached |
| `npm test` | Node simulation tests and real WebSocket integration checks |
| `npm run build` | Optimized client in `dist/` |
| `npm run portable` | Build the client, the solo game `dist/OpenWorldWar.html` and searchable `dist/Playbook.html` |
| `npm run test:offline` | Open both HTML files with networking disabled, test a delivery and resume the checkpoint |
| `npm run test:browser` | Exercise the portable build in Chromium after running the portable command |
| `npm run test:crew` | Test two isolated browser sessions against a local test server after a build |
| `npm run test:duel` | Start a crew duel with two Chromium clients and two WebSocket clients |

The browser tests use `/usr/bin/chromium` by default. Set `CHROMIUM_PATH` to your installed Chromium executable. Set `HIGH_GRAPHICS=1` to check all lighting and weather presets and switch between High and Low in the portable edition. Set `CAPTURES` to an existing directory to save gameplay and lobby screenshots. For a hosted deployment, forward the same hostname and the `/arena` WebSocket upgrade to the Node server. It listens on `PORT` or 3000. The liveness endpoint is `GET /healthz`. Use HTTPS and WSS on the public internet.

If the game cannot validate an existing checkpoint it asks before replacing it. Cancel to leave that record alone. A storage warning means the game may be unable to write progress. Solo saves belong to the current profile. A new expedition starts a new set of unlocks. Online rooms live in memory and end when empty or when the server restarts.

See [the development handoff](HANDOFF.md) for architecture, remaining work and verification details. See [credits](CREDITS.md) for asset provenance.
