# NIT Kurukshetra licence notes

The [MIT notice](LICENSE) retains the copyright of the local base project. The [credits shipped with the application](public/CREDITS.md) link to the separate notices and source collections. The production build also emits `THIRD-PARTY-NOTICES.md` for bundled packages.

## Inherited material

- Patch’s original grass, flowers, sky, landscape and painterly rendering come from the painted valley and grass blocks. The original code was released under MIT. Patch dedicated its original artwork to CC0 1.0.
- Patch’s original camera and cloak code came from the MIT-licensed oil paint block. The current student geometry, skeleton and walking motions are generated in code. The original CC0 character files are no longer bundled.
- The dance player uses motion from the [OpenGame character database](https://opengame.io/gcd) under its [asset licence](https://github.com/opengamehq/game-character-database/blob/main/LICENSE.md). Keep source clips and intermediate motion data out of the repository. The asset licence applies separately from the project code.
- `src/figure/rapier` contains the Rapier compatibility package and its Apache 2.0 notice. The build separates the bundled WebAssembly binary for streaming. The notice also ships in `public/RAPIER-LICENSE.txt`.
- The five grass footsteps in `public/audio` are Kenney CC0 audio. Ambient beds and event sounds are generated locally. This release contains no external sample packs.
- The included image textures have the source credits listed in [CREDITS.md](public/CREDITS.md) and [landscape references](research/nature.md). `tools/materials.sh` combines the normal, colour and roughness inputs. `tools/nature-textures.mjs` prepares the sky and foliage files.

The nine smaller textures under `public/world/lite` and `public/textures/lite` are derived from the corresponding full-size maps and carry the same credits. Rebuild them with `npm run materials:low` using ImageMagick.

## Map and survey

The labelled geometry in `src/campus/data` includes map features from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). This database has separate terms from the program. Retain the attribution shown on the map and the field guide when distributing the project.

The survey uses local video, a local coverage classification, mapped geometry and author observations. The [research folder](research/field-notes.md) explains limitations and the evidence register. The game does not bundle the camera footage, public tour videos, raw satellite imagery, institute documents or photographs. The source authors retain the rights to their work. A link in the guide gives no licence to republish the linked media. Building names, signage and marks identify locations in an independent reconstruction.

## Fonts and dependencies

The font, Three.js, Lucide, QR, ws, base MIT and CC0 notices live in [public/LICENSES](public/LICENSES). Installed npm packages ship their own upstream notices. If you change the dependency versions, refresh the matching copies in the distribution.
