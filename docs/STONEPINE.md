# Stonepine Valley · Kestrel art review

This review build covers one river bend. The goal is to judge the Kestrel at three distances, from the silhouette of a walking lodge to the player's hands. The regular campaign, multiplayer rules, server and save format are outside the study. No world rollout has been made.

## Try it

Extract the whole desktop archive, close any other copy of Open World War and start **OpenWorldWar.exe** on Windows or **./OpenWorldWar** on Linux. The app starts in a disposable solo expedition with the HUD hidden. No login or server is required.

- Look at the exterior before moving the mouse. **H** toggles the HUD. Use **W/S** to drive and **A/D** to turn. The broad timber crossing ahead leads over the river.
- Press **V** then **Z** for the forward view from the helm. Turn the lodge to watch the wheel, gloves and instrument needles move.
- Press **F** to stand. Move with **WASD** and turn with the mouse. **S** takes you aft from the initial forward-facing position. Use **E** at the ladder and **W** to climb. You can walk inside the Kestrel and on its roof. The village buildings are scenery.
- A fresh launch restores the opening view. This study ignores existing preferences and saves and does not persist changes. Use the ordinary v0.14 app for an expedition with rivals or a crew.

## Compare the captures

Open [the local comparison slider](stonepine/index.html) from the checkout or select a full-size PNG below. The selector also lets you inspect the first art pass. All three sets came from the desktop game. The camera, keyboard sequence, quality settings and render size match. World geometry and lighting differ. Wind and idle animation run during capture.

| View | v0.14 | Valley study | What to inspect |
| --- | --- | --- | --- |
| Exterior | [Before](stonepine/before/exterior.png) | [After](stonepine/after/exterior.png) | Roofline, boots, changing board tones and the waterline behind the deck |
| Helm | [Before](stonepine/before/cabin.png) | [After](stonepine/after/cabin.png) | Hand placement, gauge faces and the view down the road |
| On foot | [Before](stonepine/before/on-foot.png) | [After](stonepine/after/on-foot.png) | Head clearance, depth behind the pilot and the right workbench |

![The Kestrel at the timber crossing](stonepine/after/exterior.png)

### Art direction and review passes

The visual targets drawn from Sea of Thieves are tactile woodwork and a helm whose working parts are easy to read. Fortnite informed the emphasis on a clear player silhouette against the scenery. The Kestrel has its own palette of oxidized teal, red cedar, ochre and worn brass. The eight-point compass on the gable repeats on the pilot's pack. No models or textures from either game are used.

1. In the first valley capture a large crown hid the river and most of the village. Thinning the near bank, shifting the belfry and opening the river sightline restored separation between the house and settlement.
2. Dark flickering sectors hid the gauge markings. Recessing the instrument housings behind the moving faces restored the scales. An almost black wall covered the right side of the shoulder view. Opening that wall revealed the bench and its drawers.
3. Against the new timber, the old steel running gear and flat sky still drew the eye. The last pass added beveled enamel boots, layered bearings, a bound helm, gloves, a stronger sky gradient and two distant ridgelines.
4. A walk to the roof hatch showed that retracting the camera against the stern cropped the pilot's head. The cabin now switches to first person earlier near the bulkhead. Compare the [cropped approach](stonepine/hatch-earlier.png) with the [retested hatch prompt](stonepine/hatch.png). The launcher gained side plates and vents, and the mountain profile has more samples to soften its silhouette.

The closest boot almost touches the bottom of the exterior frame. The distant peaks and some crowns still look angular. Check them in motion along with the pilot's grip and feet on target hardware before approving more locations. The pilot's walk and climb use the existing procedural gait and IK. The Blender action adds a lookout idle. The campaign's decor, wear variations, weapon logic, ladder, functional dials and effects have not all been re-authored as assets.

## Art sources

The [packed editable Blender scene](../art/valley/Stonepine.blend) lays out the assemblies for inspection. [kingfisher.glb](../art/valley/exports/kingfisher.glb) contains the lodge, running gear, wheelhouse, village modules, bridge, rock and plant variants. [pathfinder.glb](../art/valley/exports/pathfinder.glb) contains the weighted field mechanic with a 24-joint skeleton and the Lookout clip. The original v0.14 under-suit supplies weights and pivots. The Blender sources add tailored geometry, fittings, paint, UVs and the animation.

The cedar grain comes from [editable brush strokes](../art/valley/cedar.svg) combined with per-board tint. The ground and water shaders reuse the project's [CC0 Poly Haven maps](../CREDITS.md). The painted sky runs in a shader. The environment map supplies ambient reflections. No external asset service or paid renderer is required.

The checked-in GLBs are ready to load. To regenerate from source with the existing tools, run these commands from the root. Regeneration replaces the packed scene and both exports, so keep any direct Blender edits separately.

```sh
node art/valley/pattern.mjs
# Only needed after editing cedar.svg. Set CHROMIUM_PATH if required.
node art/valley/paint.mjs
blender -b --factory-startup --python-exit-code 1 --python art/valley/build.py
```

### Repeat the desktop test

With the project dependencies already present, `npm run valley` builds and starts the isolated scene. The commands below capture both builds in separate folders. Set `DESKTOP_EXE` to the corresponding packaged binary when testing an archive instead of the local Electron runtime. Repackage each build with `node desktop/package.mjs linux` or `node desktop/package.mjs win32` before pointing the test at it. Set `DESKTOP_OUT` for a separate packaging directory.

```sh
npm run build:reference
CAPTURES=release/before FRAMES=0 npm run test:valley
npm run build:valley
CAPTURES=release/after FRAMES=120 npm run test:valley
```

Review all three pairs after changes. The [first pass](stonepine/first/cabin.png) is kept as an example of the gauge fault. After updating the review images, `node docs/stonepine/export.mjs` makes a single offline HTML comparison in `release/`. The test checks the drawing buffer, runtime errors, standing state and storage. It cannot grade the artwork. Set `WALK=1` to continue to the hatch and save a fourth picture with prompts visible. The two study modes share a 19.4 m chase range, 0.72 rad offset and 0.195 rad orbit. The regular production build excludes the GLBs.

## Frame timing

| View | FPS | Mean frame interval |
| --- | ---: | ---: |
| Exterior | 0.373 | 2.68 s |
| Helm | 0.418 | 2.39 s |
| On foot | 0.380 | 2.63 s |

These are short software-rendered Linux measurements. The machine reported an Intel Xeon Platinum 8573C with a four-CPU quota and ANGLE over Mesa llvmpipe (LLVM 19.1.7, 256 bits). At 1280 × 720 on Balanced with adaptive resolution off, this host cannot run the scene at interactive speed. These numbers do not establish frame rates on gaming PCs or laptops. A GPU test is outstanding.

The [raw interval samples](stonepine/measurement.json) record ten uncapped requestAnimationFrame intervals per view after warmup, without screenshots, stepping or simulated elapsed time during a sample. FPS is the number of intervals divided by their total duration. Small plants use spatially batched instances, distant trees use simpler models and indoor views skip the river's reflection pass. Low disables dynamic shadows and planar reflections.
