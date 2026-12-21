# Comparing the model with the drone survey

Choose **Drone flights → Choose local videos**. Select one video for the current route or select a folder's worth of numbered clips together. Files named `Flight 08 - …` or ending in `_0008.mp4` match Flight 08 automatically. The draggable edge reveals the model alongside the footage. **V** changes between the split view and an inset. Press **Space** to pause, left or right to move by one second, or Shift with an arrow to move by ten seconds.

The game includes 14 camera tracks totalling 43 minutes and 16 seconds. The [comparison player](../src/experience/flight-reference.js) creates one temporary browser URL for the current selection, releases it on a change of clip and clears the selection on landing. Reopen the files after reloading. The project contains no survey videos. A projected view of the model is available even without a recording.

## Three places to look

| Flight | Time | What to compare |
| --- | --- | --- |
| [04](https://nitkkr-walk.pages.dev/?skip=1&flight=4&time=124&theme=native&weather=cloud) | 02:04 | Top of the [Jubilee frame](jubilee.md), striped north goal and outermost western floodlight |
| [08](https://nitkkr-walk.pages.dev/?skip=1&flight=8&time=42&theme=native&weather=cloud) | 00:42–01:46 | Brick gate piers, the sign, column feet, the blue stair and the door behind the porch |
| [09](https://nitkkr-walk.pages.dev/?skip=1&flight=9&time=44&theme=native&weather=cloud) | 00:44–00:54 | Goal frame and the western row of pitch lights, looking back from the stand |

The flight dates are uncertain. Recent changes from campus accounts are documented in the [atlas](atlas.md). A tree or building in the footage may be different today.

## How the entrance was fitted

On Flight 08 the gate opens towards the stair end of the building. The sign is roughly nine metres farther north. That offset explains why following the drive straight through the gate used to put the entrance in the wrong part of the picture.

The fit used sign corners, column feet, a wall corner and the tops and bases of the gate piers. A joint least-squares fit varied the landmark locations, the focal length and the camera at successive frames. It penalised large corrections and abrupt changes between views. Positions use metres east, up and south from the campus origin. The [entrance geometry](../src/campus/architecture/sports-approach.js) keeps the fitted precision to reproduce the projections. Actual construction measurements are unknown.

| Feature | Model |
| --- | --- |
| Gate centre (east, south) | −117.853, −244.084 m |
| Pier spacing | 5.014 m centre to centre, about 3.8 m clear |
| West wall centre and normal | −101.304, −252.631 m, heading −94.895° clockwise from north |
| Wall and canopy | 24.62 m across seven bays, 5.096 m projection |
| Sign | 6.811 × 0.856 m, lower edge 2.696 m above grade |
| Four columns | Front and rear centres 4.901 and 1.299 m off the wall, 3.383 m across the opening |

The [sports building](../src/campus/buildings/sports-complex.js) adds the white trim, projecting upper brick band, grille patterns, stair, vents and air conditioning units visible in the low approach. Tread heights, hidden fittings and the rooms behind the doors are estimates.

On the right of the approach the blue stair climbs 17 risers to a landing 2.834 m above grade. The return extends to the outer edge of the stand so a visitor can turn into the upper aisle. The [clearance check](../tools/test-sports-stairs.mjs) samples a metre-wide strip along the turn. The landing depth is a reconstruction for access.

The [player](../src/experience/flight-reference.js) interpolates camera corrections between selected frames. The original sampled track supplies motion between those corrections. A 1920 × 1080 frame uses an effective focal length of about 1480 pixels. This eases to 1460 on the approach to the sign, equivalent to 584 pixels at 768 × 432. The camera and comparison video use the same centre crop when a phone rotates.

The [projection checks](../tools/test-flight-reference.mjs) measure 39 visible landmarks across seven Flight 08 frames at 42, 48, 52, 60, 68, 72 and 84 seconds. In the full 768 × 432 frames the root mean square error is 2.39 pixels and the largest residual is 6.15 pixels. The test allows eight pixels. These are checks against the fitted images. They do not establish survey accuracy across the campus.

## Pitch and light poles

The north goal frame falls near (86, −322) in the two views. The [pitch layout](../src/campus/architecture/sports-layout.js) uses that end to place the playable rectangle. Flight 04 shows the fourth western mast at about (806, 738) on a 1920 × 1080 frame. The base at (48, −332) projects to (804.81, 738.01). The other end of the field and some painted lines are inferred. The three eastern lights are additions for evening play.

## Making local copies

If the browser cannot play HEVC, the [conversion helper](../tools/proxy-flights.mjs) uses FFmpeg and ffprobe. Run from the project root with an original recording directory and a separate private output folder.

```sh
node tools/proxy-flights.mjs "$ORIGINALS" "$HOME/Videos/NIT Kurukshetra - reference flights"
node --test tools/test-flight-reference.mjs tools/test-jubilee.mjs tools/test-sports-stairs.mjs
```

The helper makes muted 720p H.264 videos, discards the original metadata, audio, subtitle and data streams and stops at the end of each in-game flight. It leaves the originals in place. Supply `8,9` as a third argument to convert only those two flights. Set `NVENC=1` if the local FFmpeg build and GPU support the hardware path. Keep the copies private even without the original metadata.
