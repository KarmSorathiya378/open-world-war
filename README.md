# Open World War

Take the wheel of a walking lodge in Stonepine Valley. Stock the pantry, reinforce vulnerable walls, fit three weapons and take on eight rival houses. Pilot alone, share the deck with up to three friends or challenge another crew to a house duel.

![Expedition and house selection](docs/selection.jpg)

## Browser and server

The desktop client uses JavaScript modules, Three.js and WebGL 2. HTML provides the canvas and interface. Vite builds the client, while Node.js runs shared combat and exchanges WebSocket messages with each player. The portable edition embeds the client and assets in one HTML file for solo play.

## Play

Use a desktop browser with hardware acceleration and WebGL 2, a keyboard and a mouse. The **portable HTML** contains the whole solo game. Download it and open it in a modern browser. If your browser blocks local pages, serve the file over HTTP.

For the full game with room multiplayer, install Node 22.12 or newer and run the following in the repository.

```sh
npm ci
npm run build
npm start
```

Open [localhost on port 3000](http://localhost:3000). For multiplayer, everyone needs to reach the same running Node server. Two tabs work for a quick test. Remote players need a reachable host that supports WebSockets. The portable HTML and static hosting only support solo play.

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
3. The other leader enters that challenge code and selects **Accept duel**. The server locks the rosters and starts a five-second countdown. The two houses can be different sizes.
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
6. Defeat all eight opponents to finish the expedition. Solo progress saves in the current browser. Opening menus pauses solo play. Online combat continues with menus open.

## Work the deck

Press **V** to drive from the wheelhouse. **F** lets you walk around the cabin. Drag to look around, then walk toward a console or the aft stores and press **E**. First-person and third-person views are available on foot. The leader outfits the house. Anyone can take an empty station, prepare a meal, craft ammunition, reload guns or repair the house. The pilot at the wheel can fire an unoccupied mount from chase view or through the sight.

![The view from the wheel](docs/helm.jpg)

The four dashboard gauges show speed, leg extension, hull integrity and ammunition from left to right. A meal gives the house 20% extra speed for 60 seconds. The ammunition locker uses six metal for two magazines of a chosen weapon. Empty weapons reload automatically if supplies remain. Salvage adds one ration, one magazine of each type, 45 timber, 32 metal and seven gears.

![Walking between stations](docs/inside.jpg)

| Control | Action |
| --- | --- |
| W / S | Forward or reverse at the helm, walk forward or back on foot |
| F | Leave the wheel or gun, take an empty wheel while walking |
| V | Toggle chase and wheelhouse views, or change character perspective on foot |
| E | Use a nearby station |
| I / P | Open ammunition locker or pantry |
| A / D | Steer or sidestep |
| Shift | Boost stride |
| Space | Fold legs or stand |
| Right drag / wheel | Orbit or aim / adjust chase distance |
| Left click or hold | Fire toward the cursor, or down the sight |
| C | Toggle gun sight |
| 1 / 2 / 3 | Choose crown, starboard or port weapon, or occupy its station on foot |
| R | Reload early |
| B | Workshop |
| M | Valley map |
| H | Hide or show the HUD |
| Esc | Settings, controls or back |

![Armor fitting and material costs](docs/workshop.jpg)

## Combat and construction

The four wall directions and the leg assembly each have an armor material and wear value. Pine, hardwood, steel and titanium absorb 0%, 23%, 55% and 72% of base damage before weapon penetration. A worn-out section loses much of its protection. Destroyed leg armor cuts walking speed until repaired. Windows break, timber splinters and steel plates bend as wear builds up. Replacing a panel restores that section. Repairs restore up to 320 hull points and reduce wear across the house.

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
| `npm run test:crew` | Test two isolated browser sessions against the production server after a build |
| `npm run test:duel` | Start a crew duel with two Chromium clients and two WebSocket clients |

The browser tests use `/usr/bin/chromium` by default. Set `CHROMIUM_PATH` to your installed Chromium executable. Set `CAPTURES` to an existing directory to save gameplay and lobby screenshots. For a hosted deployment, forward the same hostname and the `/arena` WebSocket upgrade to the Node server. It listens on `PORT` or 3000. Use HTTPS and WSS on the public internet.

See [the development handoff](HANDOFF.md) for architecture, remaining work and verification details. See [credits](CREDITS.md) for asset provenance.
