# NITKKR Walk

[![Evening at the Football Ground in NITKKR Walk](preview/Evening.jpg)](https://nitkkr-walk.pages.dev/)

**[Play in your browser](https://nitkkr-walk.pages.dev/) · [Compare 4 visual styles](preview/themes.jpg)**

An independent student reconstruction of NIT Kurukshetra by [NITKKR Labs](https://github.com/NITKKR-Labs). The model covers 98 named stops and 15 hostels. It combines a local aerial survey, public maps and procedural architecture. It is a simulation and has no official affiliation with the institute.

Take the walk from the Main Gate to NIT Chowk, find a seat in the library or meet friends at the Football Ground. The campus runs in a WebGL 2 browser. Rendering, movement and solo games run on your device. A room coordinates shared walks and matches.

[Share by QR](preview/Campus-QR.jpg) · [Football Ground](https://nitkkr-walk.pages.dev/?skip=1&place=football-ground&theme=native&date=2026-05-06&hour=18.25&weather=clear) · [Watch the 55-second film](preview/Campus.mp4) · [Evening football](preview/Evening.jpg) · [Library](preview/Library.jpg)

## Try it in two minutes

1. Start at the Main Gate. Press **V** to switch perspectives and **M** to search for a hostel or the library.
2. Pick **Football Ground** from the opening screen. Open **Activities → Football** for a passing drill or a 4v4 match.
3. Open **Multiplayer** and create a room. A second player can join with the invite link or QR code. The server tracks the ball, time and score for everyone.
4. Press **T** and choose **Style → Anime**. Vary the strength while looking down at the path, court or pool. **More styles** contains Storybook and Manga.

| [Game client](src/campus/main.js) | [Match simulation](research/fours.md) | [WebSocket rooms](research/pitchroom.md) | [Rendering](research/rendering.md) | [Deployment](research/hosting.md) |
| --- | --- | --- | --- | --- |
| Three.js and WebGL 2 | Shared physics | Node.js or Durable Objects | Lighting and visibility | Cloudflare Pages |

## Try the new paths

- Start at [Fountain Bridge](https://nitkkr-walk.pages.dev/?skip=1&place=fountain-bridge&view=third&art=anime&weather=clear&hour=16.5). Walk over the arch toward Library Road to push the turnstile. Turn around to see the open entrance on the Main Building side.
- Hop over the coping at either AE basin or the Central Park fountain. Water slows your stride and reacts under each foot. The bridge stays dry. Tap the water to make a ripple, or aim at the centre while the pointer is locked.
- In third person the view clears a path through branches, posts and rails. You still have to walk around them.
- Near a friendly dog, use **E** or the action button. Offer a treat and set off together. Use **Wait**, **Follow** or **Goodbye** on your next stop. Each player has a separate companion.
- In snowy weather, play First Touch on the [football ground](https://nitkkr-walk.pages.dev/?skip=1&place=football-ground&weather=snow&hour=15.5). The ball leaves a groove while rolling. After rain, look for tracks in the patches of exposed soil.

## Run it

Use Node.js 22.15 or newer and npm. Start in this directory.

```sh
npm ci
npm run build
npm start
```

The first build fetches 24 motion clips from [OpenGame](https://opengame.io/gcd) and checks their hashes. Run `npm run moves` to prepare them separately. Source clips stay in the local cache. The browser loads the dance player on demand. An offline development build can run without the extra dances. The Pages release checks that they are present.

If npm’s registry is unreachable, retry the install with `npm ci --registry=https://registry.yarnpkg.com --replace-registry-host=always`. This uses Yarn’s public mirror for that command and keeps the lockfile’s integrity checks.

Open [the campus](http://127.0.0.1:5189/) or [jump to evening practice](http://127.0.0.1:5189/?skip=1&place=football-ground&theme=native&date=2026-05-06&hour=18.25&weather=clear). A hardware-accelerated WebGL 2 browser works best. Keep this process running while you play. To select a different port, run `npm start -- --port 5190`.

For development, use `npm run dev` on a free port 5189. Both the development and production servers support multiplayer. Run `npm run terrain` after editing campus footprints, paving, roads or planting. The production build also runs this step.

## Football

Open **Activities → Football** and choose **Watch** to visit the ground. Between 6 and 8 pm on the game clock, weather permitting, the captains teach passing while a match runs beside them. Use Q or tap the sideline button to switch between the two groups. The practice window comes from a campus account. The characters and drills are fictional. The [training kits](preview/Kits.jpg) use shirt numbers. A visitor who takes over a position keeps their own appearance and wears that number.

- **First touch** gives you six passes. Watch the demonstration, look for the raised hand, then hold the action button or E and release in the target band. The next receiver changes with the drill. At the end, start a match or join friends already playing in your room.
- **4v4 match** puts you into a 90-second game. Steer towards the amber marker and tap to pass. Hold for 0.29 seconds until a green arrow appears, then release to shoot. Without the ball, tap to ask a teammate for a pass or challenge an opponent close by.
- **Penalty shootout** uses the full-size goal. Play this separately from team practice.
- **Play with friends** uses one ball, clock and score for the room. Join from the touchline or watch. Computer players fill open positions and take over for departing players.

At full time, choose **Replay** or press Q. Step through the highlights, drag the timeline or switch between Touchline, Goal line and Tactics. The overhead view traces runs and the path of the ball. Press Space to pause, V to change camera, the left and right arrows to step, C to save a clean still and Esc to return to the result. Replays use local memory and disappear when you leave the game or play again.

[Football design and controls](research/fours.md) · [Shared match behaviour](research/pitchroom.md)

## Exploring

| Action | Keyboard and mouse |
| --- | --- |
| Walk, look, sprint, jump | WASD, click or drag, Shift, Space |
| First or third person, camera distance, reset | V, scroll or +/−, Home |
| Interact, browse the building, leave | E, B, X |
| Cycle, steer, brake | Y, W with A or D, S or Space |
| Map, journal, GPS | M, J, L |
| Activities, multiplayer, gestures | G, N, Z |
| Push to talk after joining voice muted | Hold the backquote key below Esc |
| Time, weather and art direction | T |
| Fly, climb or descend | O, E or Q |
| Photo mode, quick photo, torch | P, C, F |
| Menu, settings, release pointer | H, K, Esc |

You start in third person at 2.8 m. **Menu → Avatar → Reset** restores the berry tee, washed denim and clear frames. Tap the hand button or press Z to open gestures. The dance moves are divided across three pages. Use **Menu → Cycle** or Y to ride. The hand button changes to Dismount while cycling.

On a phone, pinch to zoom, move with the left stick, drag the view to look, tap the prompt to enter and use the top-left menu for the other controls. Try landscape for matches. There are separate controls for the weather, simulation clock and rendering style. [Compare Anime, Natural, Storybook and Manga](preview/themes.jpg). Backpacks start off. You can add one in the avatar editor.

**Settings → Graphics** starts on **Auto**. It aims for 60 fps and can reach Ultra on a capable phone or computer. It checks frame pacing as you move and raises detail when there is room. **Balanced** keeps full textures with lighter shadows. **Ultra** uses the finest lighting and smooths edges where the hardware supports it.

Turn on the frame counter to check a route. In Graphics, **p95** is the time in milliseconds that 95% of recent frames met or beat. Lower is better.

Use **Map → Interiors** to find the 59 stops with rooms across 41 buildings. All 15 hostels have selectable floors, corridors and rooms. The Main Gate, parking areas and other outdoor stops stay on the map without an Enter button. Try the mess in the evening or an indoor gym. Beyond football, look for basketball, cricket, swimming, track, exercise stations, table tennis and tag. The [flight browser](research/flight-registration.md) follows 14 camera routes. Choose local videos to line up the original view with the model.

## Sharing a walk

Open **Multiplayer** and pick a name. Leave the code blank to make an invite or type the same code as a friend. A room can hold 16 people, with eight simultaneous players on the football pitch. A room code is a shared invitation. Anyone with the code can enter while a place is available.

For voice, choose **Join muted** to listen. Tap **Unmute** to allow the microphone, or hold the key below Esc to talk while muted. The mic button stays within reach during play. Tap the speaker beside a friend to mute them just for you. The phone button leaves voice while you stay in the room.

Everyone who joins voice in that room can listen. The game relays live audio without recording it. Hiding the tab stops the mic. Reconnecting starts with voice off. Use HTTPS or localhost for voice. [Voice and privacy](research/social.md#voice-chat)

On the [public site](https://nitkkr-walk.pages.dev/) the game uses Cloudflare Pages and a separate room Worker. Join through the same site address as your friends. See [hosting, release checks and recovery](research/hosting.md).

For devices on a trusted network, stop the loopback server and use `npm run lan` after building. Use the printed network address on the other devices. This binds to every IPv4 interface and uses plain HTTP. For a self-hosted copy, serve over HTTPS and proxy the same-origin WebSocket route `/rooms` to the Node server. Keep the project source and dependencies with that server. Serving only `dist` supports solo play. [Network details](research/social.md)

GPS follow requires permission and usually HTTPS or localhost. Starting it leaves a multiplayer room. Positions stay on the device. Live weather contacts Open-Meteo with a fixed campus location. The browser stores settings, visits and a display name. Room members see a chosen name and appearance, simulated movement and game data.

## What is known

The model draws on campus drone footage, an aerial basemap, OpenStreetMap, institute documents, student tours and local updates. The survey and the videos span different years. The December 2026 pass marks the OAT under construction, keeps the event stage on the ground, follows the Main Gate footpath and places Sharma near the H1 turn. The replacement outlet at the old Moxie side has a descriptive name pending confirmation.

Buildings share procedural components. Interiors, routes, hostel numbering, daily routines and some sports placements are simulated. The reconstruction cannot establish current access, occupancy or exact directions. No private video files are needed to run it.

See the [campus model notes](research/atlas.md) and [rendering checks](research/rendering.md) for details.

## Test and inspect

For campus corrections, open the [local review walk](http://127.0.0.1:5189/?skip=1&survey=1&art=anime&amount=1&place=main-gate&date=2026-06-10&hour=17.76&weather=after&view=third) after starting the server. Face the detail and tap **Copy view** or press **I**. Paste the note with a short description. It records the game camera and lighting and, indoors, the modelled room. This control only appears on a loopback preview and switches off during GPS use.

```sh
npm test
npm run test:terrain
node tools/palm-survey.mjs
npm run build
npm run test:browser
npm run test:voice
PORTABLE=1 npm run test:voice
CASES=material-styles npm run test:browser
CASES=canopy-check,sun-profile npm run test:browser
SERIES=full SHOTS=./.cache/checks npm run test:browser
```

The browser suites launch a temporary production server and use `playwright-core`. Set `CHROME` to the Chromium binary if it differs from `/usr/bin/chromium`. The longer run includes both camera modes, phone emulation, room joins, campus walks and interior traversal. Use `CASES=football-touch,football-room npm run test:browser` for a focused run. Emulation can catch layout and input bugs. Performance varies with the device and graphics driver.

Run the live performance route after building. Keep the Chromium window visible. The test checks the browser’s frame rate on a blank page first, then runs from the gate, crosses the AE bridge, follows a rainy road and turns toward football. The second command emulates a touch screen on the same computer. Its times describe that computer’s GPU.

```sh
HEADED=1 OUT=.cache/play.json node tools/play-perf.mjs
HEADED=1 MOBILE=1 OUT=.cache/touch.json node tools/play-perf.mjs
```

To include the [H4 avenue](http://127.0.0.1:5189/?skip=1&survey=1&place=h4&angle=avenue&view=third&theme=autumn&art=anime&hour=16.75&date=2026-06-10), set `SCENES="gate avenue bridge rain football"` before either command. This adds a run under falling leaves. Each result includes the average visible and total triangle counts, the peak across all passes and the number of frames slower than 45 FPS.

The controlled football tests can also run without graphics.

```sh
FOURS_DEEP=1 node --test tools/test-fours.mjs
node tools/test-pitchroom-soak.mjs
```

## Attribution

See [licence notes](LICENCE-NOTES.md) and [material and software credits](public/CREDITS.md) before distributing a build. The code carries its [MIT notice](LICENSE). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Weather data by [Open-Meteo](https://open-meteo.com/).

