# Golden Jubilee Administrative Building · B11

The four white arms are easiest to recognise from the playing fields. Seen from above the avenue, they meet on a narrow metal frame over two pale halves of a barrel vault. The frame has an open centre. You can see grass through it as the camera rises over the building.

## Reading the survey

These are observations from selected frames of the local drone survey. The recorded dates remain uncertain. Clip numbers follow the [flight tracks](../src/experience/tracks.json). The frame index, original recordings and stills stay outside the game.

| Flight | Time | Visible detail |
| --- | --- | --- |
| 03 | 00:58, 01:04, 01:20 | Blue panels on the southeast arm, a pale named plinth near the gate, roof access and window condensers. |
| 04 | 00:20, 00:42, 01:08 | The low crown above the curved roof, two narrow rows of rails, a pole above the sign, corner steps in the parapets and the front gallery. |
| 04 | 00:56, 01:16 | The southwest leg continues beyond the front wall. Its own bank of blue panels starts farther up the incline. |
| 04 | 01:44, 01:50, 01:56, 02:04 | Hood profiles, the fine aerial, steel grey ladder posts near the roof slot, open upper frame, inclined diagonals and intermediate bearings. |
| 09 | 03:12, 03:32, 03:40 | Stepped terraces on the field side, dark rear windows above rows of paired condensers, openings beside the central bay, and a low door in the curved end wall. |
| 12 | 00:50, 01:00, 01:12, 01:20 | Reverse angles confirm the centre gap, the intermediate supports, the north plinths and alternating curved wall panels between the palms and the pitches. |

## Projection check

Pixels are measured from the top left of 1920 × 1080 survey frames. The landmark is the midpoint of the top of the short crown, below the thin aerial. Each pixel and camera pose defines a ray. Fitting their closest common point from front and rear views placed the top at about 23–24 m above the flat game datum. The production position also accounts for the roof axis and the camera correction on the low overflight. The [comparison camera](../src/experience/flight-reference.js) uses an effective focal length of about 1480 pixels at this resolution.

| Flight and time | Approximate image position | Projected model position | Distance in pixels |
| --- | ---: | ---: | ---: |
| 04 · 00:20 | 1174, 210 | 1169, 201 | 9.9 |
| 04 · 00:42 | 953, 411 | 957, 405 | 7.1 |
| 04 · 01:08 | 952, 422 | 960, 414 | 11.0 |
| 04 · 02:04 | 1235, 873 | 1252, 873 | 16.6 |
| 09 · 03:40 | 943, 363 | 943, 366 | 2.5 |

The model puts the crown near x 77.7, z −124.2 at 23.5 m, with a thin mast reaching roughly 26.1 m. Coordinates in the [building record](../src/campus/data/overrides.json) run east and south in metres. The previous top surface projected about 276 pixels away in the 02:04 view. Its replacement leaves a much clearer view of the ground and the goal.

These are calibration residuals. The same images informed the fit, and the projection only measures one landmark. The footprint and the level-ground camera estimates introduce additional uncertainty. The western and eastern foreground shoes near (29, −87) and (110, −71) are partly hidden by trees. The remaining two shoes near (46, −165) and (125, −154) retain their previous placement. Allow several metres at the ends of the arms. Member profiles, panel counts, cap fittings, building setbacks, the number of wall bays, equipment and finish are interpretive. The geometry serves visual exploration and play.

## Recheck after changes

Run from the project root with a current terrain bake.

```sh
node --test tools/test-jubilee.mjs
node tools/palm-survey.mjs
```

The [geometry checks](../tools/test-jubilee.mjs) project five views, examine the four plinths, cast 28 rays below the lower chords and check that the pitch wall leaves passages at both ends. They also sample 24,458 points on the padded handball and Kho Kho rectangles for collisions with B11. The palm check includes all 18 planting wells along the front. The [building](../src/campus/buildings/jubilee.js) and [steelwork](../src/campus/buildings/jubilee-truss.js) share the existing building materials. The current uncompressed object contains 44,062 triangles across three mesh batches.

For nearby locations and uncertainties, see the [architecture survey](architecture.md) and [field notes](field-notes.md).
