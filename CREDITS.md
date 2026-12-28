# Sources and notices

The walking lodge, animated machinery, procedural scenery, combat rules, interface and sound effects were built for this project. The sky and surface photos below are external assets. The three original merchant portraits in `public/guild.jpg` were created with OpenAI image generation for this project. The shops, signs, counters, 3D merchants and dashboard dials are drawn from project code.

The journal postcards in `public/route-0.jpg` through `public/route-7.jpg` were captured in this game at each village. The playbook uses four of those captures. The paint preview renders the same lodge geometry and materials as active play.

## Field mechanic

The v0.14 pilot, uniforms, harness, goggles, tools, boots and field pack are original geometry. The mesh, skeleton, material shading and motion are generated in `src/mechanic.js`, `src/tailor.js`, `src/stride.js` and `src/cabin.js`. The lodge chest shows the same model in a separate lit preview. The pilot insignia and cabin details are drawn in code.

## Reference research

[The Wandering House by blendi](https://patch.gg/blendi/the-wandering-house) is a design reference for walking vehicles. The public project metadata identifies Three.js, its canvas reports r185 and its README specifies WebGL 2 with keyboard and mouse. The automated reference page reported WebGL unavailable, so the inspection covered public metadata and documentation. No source files, models, music or other assets were imported from the reference.

[Sea of Thieves — Sail Together](https://www.seaofthieves.com/sail-together) informed the crew-size options, choice of open or invited crews and division of steering, gunnery and repairs. This project uses its own walking houses, interface, lobby protocol, game code and visual design.

The 0.8 art update uses original geometry, shaders and procedural patterns. The compass design, moving clouds, wildflowers, foliage, waves and birds are drawn in code. The sky photograph supplies ambient light and reflections on materials. The visible sky is generated at runtime.

## Poly Haven

[Poly Haven's asset license](https://polyhaven.com/license) makes its assets available under CC0. The renderer uses these photographic sources. The five ground, timber and slate files are accompanied by matching 1K OpenGL normal maps with the suffix `_nor_gl.jpg`. The water shader also uses the Dirt Aerial 02 normals.

| Local file under `public/` | Asset |
| --- | --- |
| `sky.jpg` | [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky), tonemapped JPEG resized to 4096 × 2048 |
| `aerial_grass_rock.jpg` | [Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) |
| `dirt_aerial_02.jpg` | [Dirt Aerial 02](https://polyhaven.com/a/dirt_aerial_02) |
| `rock_wall_08.jpg` | [Rock Wall 08](https://polyhaven.com/a/rock_wall_08) |
| `brown_planks_04.jpg` | [Brown Planks 04](https://polyhaven.com/a/brown_planks_04) |
| `red_slate_roof_tiles_01.jpg` | [Red Slate Roof Tiles 01](https://polyhaven.com/a/red_slate_roof_tiles_01) |
| `metal_plate_diff.jpg`, `metal_plate_rough.jpg`, `metal_plate_nor_gl.jpg` | [Metal Plate](https://polyhaven.com/a/metal_plate), diffuse, roughness and OpenGL normals |

## Roof gunner

The hatch, rotary assembly, deck, gloves and crew poses are built locally in Three.js. The field pack, supply and hatch illustrations in `src/cargo-icons.js` are original SVG artwork for Stonepine.

## Software and typography

Third-party notices accompany the game in [public/licenses](public/licenses). Three.js is MIT-licensed, Lucide uses ISC and MIT terms and ws uses MIT terms. Cinzel by the Cinzel Project Authors and the Barlow and Barlow Condensed fonts by the Barlow Project Authors are distributed through Fontsource under the SIL Open Font License 1.1. Vite, Prettier and Playwright Core are development tools.

The desktop app bundles [Electron](https://github.com/electron/electron) under the MIT license. Each platform folder includes the Electron license and Chromium third-party notices. Keep those files with the executable. The new application icon is an original drawing of the lodge crest.

Third-party permissions apply to their respective assets and dependencies. The project owner has yet to choose a license for the original code and artwork.
