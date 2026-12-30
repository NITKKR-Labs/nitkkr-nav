# Rendering, mobile settings and capture

Use **Settings → Graphics** to choose Auto, Balanced or Ultra. Auto is the default. Heavy effects, texture size and blade density respond to the quality budget. The room server and football physics use the same simulation at every quality. Photo controls and art styles are independent of the sun, date and weather.

### Auto graphics

Auto uses the same detailed assets on capable phones and desktops. A smaller pack remains available on devices with tight memory or texture limits and on a recovery launch. Previous High and Balanced selections open as Balanced. Previous Lite selections return to Auto.

While you play, Auto checks frame spacing and samples CPU and GPU work. It reads GPU timing results on a later frame. Where exact timers are unavailable, a zero-time fence check can confirm that the GPU finished early. A lost context, a disjoint timer or an interrupted measurement resets the sample. Measurements stay in the tab.

Sustained headroom can enable 4× or 2× multisampling, finer lighting and more nearby detail. The colour and depth formats must both support the sample count. If neither fits, the renderer can increase resolution instead. After a slowdown it backs off and waits before trying a cheaper option. A resolution cut that leaves performance unchanged is reversed.

Tree detail follows crown size, lens and actual drawing-buffer height. A small overlap between levels prevents flicker when a camera hovers on the boundary. Distant buildings keep their shape while tiny fixtures drop out. High views and zoom still reveal the campus. A phone spends more of its grass budget near the walker and refreshes visible patches gradually.

Use `node tools/play-perf.mjs` after a build to record the gate, bridge, rain and football routes. `MOBILE=1` exercises the touch layout on the host GPU. `UNCAPPED=1` tests throughput with display synchronisation disabled. Compare regular runs for the pace a player experiences. The output includes frame intervals, the 95th and 99th percentiles, changes in resolution and the longest interval.

The optional frame counter uses the same active frames as Auto. It clears while the menu is open. Run the route with `HEADED=1` to use a visible Chromium window. The report includes the browser’s idle animation rate before the campus loads. Some headless setups limit this to 30 FPS.

## Natural and Anime

Both styles use the same buildings, paths, court lines, water levels and shadows. The strength slider changes the materials before the camera adds contours. The brush patterns use metres along a surface so a painted mark stays put when the camera turns. The ground, bricks, trees, sports surfaces and room finishes share the stroke texture. A separate pool program keeps reflection and swimmer buffers out of the dry court material.

The material test holds six views still, reads a 160 × 160 square of the scene buffer and compares Natural with three Anime strengths. It checks that the intermediate setting differs from both ends and that zero returns to the control image. Run `CASES=material-styles npm run test:browser` after rebuilding. Check lettering, wet reflections and thin grass in motion as well.

## A street view and a survey flight

On foot, the skyline is usually hidden behind more detailed foreground buildings and trees. The renderer groups street furniture with nearby parked vehicles and rejects groups outside the visible neighbourhood. The range grows with elevation and camera magnification. Views from more than 30 m above the plain retain the whole campus. Local and distant shadow maps use independent geometry so a hidden tree can still throw a shadow. The `?allDetail` query enables an unrestricted comparison.

The renderer splits small trim from larger surfaces where the mesh allows it. It uploads a page when a view uses it, including reflected views. Walking away releases unused GPU buffers in small groups. A map jump shortens the wait. The CPU keeps the geometry needed to return, and collision shapes, destination data and route finding stay available. The visible range extends during camera zoom and flights.

The grass map stores a coarse growth value plus a finer paving mask. Each tile keeps candidate coordinates as byte pairs. An 8-by-8 partition lets a moving camera skip groups that cannot reach the screen or the current density ring. Wind, the height of seed heads and blade lean fit inside the bounds. Surviving cells use the same world seeds through turns and teleports. The short turf on the football ground uses a separate wear map shared by the blades, chalk and exposed soil.

`tools/visibility.mjs` renders the same instant twice with a locked clock. It counts pixels whose largest eight-bit channel difference is at least ten. There are 22 views including H8, the football ground, open streets, a zoom, roof shots and two flights. This caught a missing skyline on a low pass during development. The isolated grass pass then stayed below that threshold in all 44 desktop and phone comparisons. The CPU tests also check that turning back to a patch restores the same positions and that the renderer retains visible roots.

While the camera stays still, building groups and grass patches reuse their last visibility decisions. Wind, foot contact and delayed releases of unused geometry continue. The sky draws behind opaque surfaces after the depth buffer fills. The camera skips the sun probe when a visible glint is impossible. A separate pool pass runs only when the surface is in view and a visible character could appear beneath it.

## Tree shape and seasons

At H4, look along the avenue, then fly up and look down the same row. Each planted tree keeps the same branch direction, maturity and foliage colours at every detail level. The planting map provides position, model and scale. The game estimates maturity from the scale within that model, nearby competition and a stable seed. It does not know the planting year. Young trees tend to have a narrow upright crown. Older trees have broader shoulders, a lower crest and a stiffer trunk. Upper branches favour gaps between neighbouring crowns, following [observations of crown asymmetry](https://tpyoung.ucdavis.edu/sites/g/files/dgvnsk4821/files/inline-files/1991CrownAsymmEcology.pdf#page=2). The sway rate also varies with [tree height](https://bg.copernicus.org/articles/18/4059/2021/).

Try a clear day in May for hanging [amaltas](https://www.nparks.gov.sg/florafaunaweb/flora/2/7/2787) and spreading [gulmohar](https://www.nparks.gov.sg/florafaunaweb/flora/2/8/2838) flowers. The calendar uses approximate [north Indian flowering windows](https://forest.delhi.gov.in/sites/default/files/generic_multiple_files/lists_of_common_trees_in_delhi.pdf). New leaves vary from pale green to copper. The spring and October presets exaggerate the colours for play. Petals and falling leaves override those presets, and snow suppresses blooms.

The neighbour search runs once over an 18 m grid. Each tree has eight bytes of growth data, shared across branch and leaf draws. A change to the visible list copies the affected records alongside the existing transforms. Trees still share their mesh templates. The visible crown, reflections, shadow casters, close leaves and sources of falling leaves use the same growth plan. Two spare channels in the leaf texture hold the flower stencils. These changes add no triangles. The exact folded leaf budget still comes from the unbent template, even when the visible tips move.

## Wind and falling leaves

Follow the H4 avenue in autumn. Look along the row to see a gust pass from one tree to the next. In light wind the tips flutter first. Stronger wind bends whole branches. This follows [wind tunnel observations of a tree](https://pubmed.ncbi.nlm.nih.gov/29743271/). The simulation gives each visit a different starting point in the wind field. The browser tests use a fixed start so the same gust can be replayed.

Nearby leaves start on a branch and keep their position in the world when the camera turns. A shoe or a bicycle wheel can lift a dry leaf. Try the same stretch after rain to see how wet leaves settle. These moving leaves reuse up to 50 slots in the ground litter, or 26 with the smaller asset pack.

Run `CASES=canopy-check,sun-profile npm run test:browser` after building. The first check covers branch attachments, triangle limits, seasonal changes and reduced motion. The second compares every shadow map pixel with and without tree culling at four sun angles. For live frame times, run `SCENES="gate avenue bridge rain football" QUALITY=ultra node tools/play-perf.mjs`.

## Preparing the first frame

Once the lights are in place, a short-lived worker traces light around walls while the main thread prepares paving, hedges and trees. The worker receives a temporary 4 MiB copy of the land classifications and transfers the 2048 × 2048 RGBA grid back to the renderer. The original land data remains available for walking. The same calculation runs on the main thread with `?serial` or if workers are unavailable or fail.

The [lighting tests](../tools/test-light-bake.mjs) compare the result with a checksum from the original implementation. The test scene includes overlapping floodlights aimed in opposite directions, gaps in walls and lamps near the boundary. It also checks a second texture upload after the dense array has been released. For launch comparisons, measure total elapsed time or add up the stages from `things` through `lights`. The lamp calculation now overlaps other stages.

The sky relief map also runs in a worker when possible. Opaque texture maps decode from image data where the browser supports it, with an image loader as a fallback. The camera, actor and effect programs warm up together before the first walk.

## What stays in memory

Road edges, packed distances, dashes and road classes use the same sparse 8-by-4 texel blocks. The lamp map keeps separate occupancy. The WebGL upload reconstructs the original contiguous texture arrays, then releases them. Another upload, including after a context reset, can read the same bytes again. The terrain decoder fills final arrays from the incoming stream.

The measured static road, ground input and lamp buffers took 37.44 MiB with the sparse layout and 88 MiB with dense storage. As a separate check, post-GC backing storage reported by Chromium fell from 246.25 to 193.25 MB on desktop and from 240.69 to 187.69 MB in the phone layout during this change. These figures exclude GPU memory and other browser overhead. The first upload still needs a contiguous array.

The smaller recovery pack requests nine lower-resolution versions of the colour and material maps. In this set the files total 1,314,249 bytes, compared with 4,350,715 bytes for the full versions. The difference is about 33.8 MiB assuming RGBA textures and full mipmap chains. This is an estimate. Rebuild these textures with `npm run materials:low` after editing the originals.

The three animation layers share read-only keyframe data. Each keeps its own playback clock and blend weight. With the bundled 33 clips, this saves 3,528,864 bytes of keyframe arrays and 3,450 duplicate track objects. The [animation test](../tools/test-animation-storage.mjs) compares 137,280 bone matrix entries against the previous implementation using independent track copies.

## Earlier fixed-step timing samples

One comparison used Chromium on an NVIDIA GeForce RTX 3070 Ti Laptop GPU at a fixed 1440 × 900, High, pixel ratio 1, with 16 settling frames followed by 54 timed frames per view. These short runs isolate the distance and grass changes during development. Background work, thermals and browser scheduling affect frame rates.

| Scene | Triangles per frame before | After | Mean fps before | After |
| --- | ---: | ---: | ---: | ---: |
| Main Gate | 1,996,000 | 1,032,000 | 33.6 | 37.6 |
| H8 | 2,250,000 | 958,000 | 39.4 | 43.1 |
| Library | 1,568,000 | 782,000 | 34.5 | 42.4 |
| Golden Jubilee | 1,841,000 | 995,000 | 39.7 | 38.9 |
| Watching practice | 802,000 | 539,000 | 39.8 | 41.9 |
| Playing 4v4 | 507,000 | 193,000 | 47.4 | 53.3 |
| Monsoon at the gate | 1,955,000 | 1,031,000 | 30.9 | 37.3 |

Phone trials used touch, portrait and landscape viewports on that same laptop. They cover input, controls and rendering paths. Physical phone frame rates, thermals and power consumption remain unmeasured.

## Reproducing the checks

Start the production server as described in the [README](../README.md). Run these from the project root in another terminal. The context check deliberately loses and restores its own test tab’s graphics context. It checks restored shadows, counter activity and all four survey uploads.

```sh
node --test tools/test-frame-budget.mjs tools/test-architecture-streaming.mjs tools/test-tree-culling.mjs
ROAD_DEEP=1 node --test tools/test-campus-memory.mjs
node --test tools/test-light-bake.mjs tools/test-animation-storage.mjs
node --test tools/test-sightlines.mjs tools/nature-tests.mjs
node tools/scene-cost.mjs
FRAMES=54 node tools/perf.mjs
MOBILE=1 FRAMES=54 node tools/perf.mjs
MODE=grass node tools/visibility.mjs
MOBILE=1 node tools/visibility.mjs
CYCLES=2 node tools/context-return.mjs
MOBILE=1 CYCLES=2 node tools/context-return.mjs
```

## Campus film

The [55-second film](../preview/Campus.mp4) is a scripted capture of the game. The browser drives the simulated scene at fixed steps, adds titles, and sends each rendered frame to FFmpeg. The football close-ups follow the same simulated possession, with the finish in slow motion. A local synthesizer generates the score and mixes the pitch sounds. The offline capture has no live frame-rate constraint. The preview contains no private footage or raw aerial basemap.

Use FFmpeg with H.264 and AAC, the Chromium binary and a running production server. The build runs no video encoding during a normal game.

```sh
node tools/preview/render.mjs
node tools/preview/mix.mjs
```

Regenerate the in-game location and style previews with `node tools/render-portals.mjs` and `node tools/render-gallery.mjs` using ImageMagick. Rebuild the application afterwards to pick up the new WebP files.
