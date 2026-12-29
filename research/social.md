# Exploring together

## Running a room

On the [public site](https://nitkkr-walk.pages.dev/) use **Multiplayer** and copy the invite link for a friend. Everyone needs the same host. The [hosting guide](hosting.md) covers the Pages binding, free allowances and recovery.

Use `npm run dev` during development. For the built app use `npm run build` followed by `npm start`. The bundled server opens at `http://127.0.0.1:5189/` by default. Use `npm start -- --port 5190` to select another port.

On a trusted local network, `npm run lan` opts in to listening on all IPv4 interfaces. Open one of the printed network addresses on the other devices. Plain HTTP on the LAN carries traffic in clear text. Browser GPS on another device generally needs HTTPS. The server has no built-in certificate management or public account system.

Choose a nickname, choose a colour, then join a room. Leave the code empty to generate a seven-character invite or enter the same code as a friend. Typing an unused code creates a new room. Each room holds up to 16 people. Anyone who knows the code can join while there is space. The first person hosts the room and may suggest a theme, weather and hour. The next person in joining order takes over when the host leaves.

A static copy of `dist` supports solo exploration, simulated crowds, cycling and local games. Live rooms and tag need a WebSocket upgrade at `/rooms` on the same origin. The Node server uses `ws`, the files in `server/`, and the shared modules `src/social/protocol.js`, `src/social/appearance.js`, `src/activities/tag-rules.js` and `src/campus/architecture/sports-layout.js`. Behind a reverse proxy preserve the original Host header, the Origin header and the WebSocket upgrade. The Node server keeps its rooms in one process. The [Pages deployment](hosting.md) keeps rooms in memory in one Durable Object per hostname. Both use the [same room logic](../server/room-hub.mjs).

## What is shared

The room socket opens on an explicit join. Room messages contain a session identifier, nickname, colour, optional gesture, virtual position and orientation, motion and floor identifier. Game results and a host's atmosphere suggestion also stay within the room. The campus app leaves the room when GPS follow starts. GPS coordinates and fix metadata have no fields on the room protocol. Peers on other virtual floors remain on the room roster and are only drawn in a matching space.

Outfits travel as a numeric selection and a shirt colour. The server validates the selection and forwards appearance changes to others in the same room. The preview camera and separate portrait render stay local. Seated poses share the seat surface and direction. When two visitors choose the same seat on the same floor, the first reservation wins. Moving off the seat releases it.

During pool laps or exercises, the room gets the athlete's virtual position, stroke or exercise name and progress through the repetition. The room checks those anchors against the pool, outdoor exercise stations or local gym floor. Each client reconstructs the full-body animation. Stopping returns the marker to the walker. Face-camera controls stay on the originating device.

Treadmill strides and results are accepted only on the indoor gym channel. A valid treadmill result spans 60 seconds within a tenth of a second and awards 0–1,200 points. These checks validate the submitted fields. The game itself runs on the participant's device.

The gym stations near H1 support alternating lunges. A room sends the leading side along with the repetition phase. The cricket pitch uses an aim value between −1 and 1. Other visitors see the batter, swing, gloves and bat. The bowler, two fielders and ball simulation run locally for the active player. Room scores for one over are whole numbers from 0 to 36, submitted outdoors.

Friends standing near a basketball or football target can watch each other play. Each release sends one short cue containing the sport, station number, aim, power and goalkeeper offset. The server checks the sender's virtual position against the court before forwarding the cue. Each spectator simulates the ball, rebounds and goalkeeper on a fixed 300 Hz clock. A short wind-up leads into the release on spectators' screens. The nearest court shows its latest shot while you explore. Starting your own activity interrupts the replay.

The server keeps room state in memory. Leaving removes the person's avatar and results. The last person leaving removes the room. The game saves no position histories or audio. A dropped connection triggers a bounded reconnect attempt using the same invite. A reconnect creates a new session identifier. Codes do not authenticate identities. Treat play as informal since the clients report virtual movement and solo scores.

## Voice chat

1. Open **Multiplayer** and join a room. **Join muted** starts playback and shows your listening status to the room. A room invite alone never starts voice.
2. Tap **Unmute** to ask for microphone access. Tap the mic again to stop. On a keyboard, hold the backquote key below Esc while muted and release it to stop. The green mic indicates an open microphone. Its brighter ring responds to sound.
3. Mute an individual in the roster to stop local playback. The phone button leaves voice without leaving the room. Denying mic permission still lets you listen.

Anyone with the invite can join the room while there is space. Share it with people you trust. The room relays speech only to others who joined voice. The public site uses a secure WebSocket to the server. Audio is available to the relay in transit and other participants could record what they hear. The game does not record conversations or exchange peer network addresses.

Opening voice loads the audio module. Speaking loads a capture worklet, requests audio only and suppresses silent frames. A frame spans 60 ms. Compatible browsers use Opus. Mixed rooms fall back to mono IMA ADPCM. The [wire format](../src/social/voice-wire.js) fits the same 1 KiB incoming limit as other game messages. A separate audio rate limit and short playback queue protect movement from stale speech.

Muting, hiding the page, losing a connection or starting GPS follow stops capture, including any late permission grant. Leaving a room or reconnecting clears voice participation. Use HTTPS or localhost. To test with a synthetic microphone, build the game and run `npm run test:voice`. Repeat with `PORTABLE=1` for mixed browser support or `MATCH=1` to check the mic, kit indicator and match controls together.

## Cycling

Press **Y** or tap the cycle on open ground to mount or dismount. **W** pedals, **A** and **D** steer, and **Shift** gives a burst of speed. Release the pedals to coast, press **Space** to stop, or hold **S** to brake. The touch stick controls throttle and steering together. Touch the stop control to brake. At rest you can turn on the spot. **V** switches between a view over the handlebars and the trailing camera.

The cycle slows on grass, snow and wet surfaces. It uses a swept collision check across both wheels before the walking capsule moves. Expect the front wheel to stop at walls, tall steps and water. A nearby passage may be too narrow to mount, even when the space is wide enough to walk. Travel, indoor moves and GPS follow end the ride. Friends see frame lean, pedalling, wheel spin, steering, a wave and brake lights in a joined room. Camera movements, ride distance and slalom times stay local.

## Activities

- **One over** gives you six deliveries on the central pitch. Direct the shot left or right. Tap for a ground stroke or hold and release to loft the ball. Two fielders can chase, pick up or catch the ball. A boundary earns four runs along the ground or six on the full.
- **Gym circuits** use held actions and timed releases. Choose a station at the sports ground, by H1 or inside the gym. The circuit includes the exercises available at that site.
- **Swimming** includes swimming freely and staying in a lane. A visitor taking a lane gets one of six central lanes. The four outside lanes are available to simulated swimmers.

- **Around the arc** has five shooting spots. Aim at the rim, hold the action control to charge and release in the highlighted band. The first three shots are worth two points each. The last two are worth three each. The ball can hit the backboard or rim and bounce.
- **Penalty shootout** has five attempts from 11 m. Aim away from the moving keeper and release in the band. The posts, crossbar, keeper and back net interact with the ball.
- **Run the oval** starts at the painted stripe. Start the clock or run forward and pass the 24 pairs of flags in order. The model's elliptical course measures about 404 m. The best lap's 24 split times stay in local browser storage. No route or device location is saved for this feature.
- **Avenue slalom** begins on the road by the main gate. Pedal to start the clock and weave between 12 pairs of cones in 280 m. Look for the turquoise markers, steer around the two STOP boards and finish at the chequered line. Each miss adds three seconds. The browser saves the best total in seconds. Press **R** to retry or **X** to finish. The temporary course is fictional.
- **Table tennis** is available at the blue table in games rooms. Serve to start a one-minute round. Move the bat sideways with A/D, arrow keys, mouse look or a horizontal drag. Swing when the landing guide turns green. A successful return earns one point and a winner earns two more. A full serve needs a bounce on each half. The practice robot has limited lateral travel and reacts to the trajectory of the ball.
- **Campus tag** needs at least two people who each start the game in the same room. After a four-second countdown, the designated player tags a friend by coming within 1.85 virtual metres. The new chaser gets a short cooldown. Stay inside the circle for one point per safe second over the 60-second round. The server resolves contact, immunity and scoring from the room's virtual positions. A player who leaves the circle or loses contact for too long drops out. Others in the room can watch.

## People and clothing

Students start without backpacks. In the avatar editor, choose **Backpack** to wear one. Changing outfits keeps the choice and **Reset** takes it off. Older versions included a pack with every saved outfit. Those visitors keep their other selections and can choose the pack again. Generated walkers and cyclists go without bags.

The game builds its student meshes, joint pivots and walking motions in code. See [licence notes](../LICENCE-NOTES.md) for the motion sources. Both avatar builds share a joint hierarchy. Clothing fits, facial expressions, additional hair shapes and bags are generated in code. A fit includes one of eight tops, five bottoms, eight bottom colours, six skin tones, ten hairstyles, optional glasses and a pack. Together the two builds support 153,600 clothing and hair combinations before the face and top colour. The first 1,008 codes preserve prior saves. Some contexts temporarily hide accessories. For example, a seated student puts down their pack, and the swimmer changes into a fitted rash vest, tights, cap and goggles.

Facial landmarks follow the underlying figure in its original pose. Moving eyelids, glances, lip corners and cheek shapes are resolved before the head turns. Hair uses a shared scalp surface, shaped locks and a fine strand pattern. Close-up rendering adds a reflection in each eye and small variations in skin tone. The local student can glance at the virtual camera. This uses only its position in the scene.

The armature samples locomotion clips once and writes the active pose into a texture row per person. The preview borrows vertex data and has a separate one-row pose texture. A gym mirror can temporarily reveal the full local figure while the main view stays in first person. `src/social/workout.js` animates sports using the lengths of the actual bones. Each freestyle repeat spans both arms, six kicks and a side breath. Treading uses alternating submerged kicks. Squats track a fixed stance, pullups keep both hands at the bar, and the trailing foot rolls onto the toes in a lunge.

In cricket the hands follow a rigid willow with a shaped spine and padded grips. Its striking point at phase 0.5 is shared with the shot model. The bowler takes a 4.842 m run-up, hops, releases at phase 0.6 and takes another 1.97 m to stop. During the run, the ball rests in the moving hand. At release its centre coincides with the start of the simulated trajectory. Each fielder has a low ready stance, a running chase and two receiving poses with different hand heights.

Evening football uses the same student batches for up to eight players in a match and four in a passing lesson. Names stay over the corresponding room players, whose match poses replace their ordinary walking poses. The jersey numbers use the shirt's own coordinates, so the print moves with the player. The coach points, listeners shift their weight and teammates clap. On a change of action, joint rotations blend along their shortest arcs. The right boot follows separate curves for a driven pass and a cushioned trap. Both meet an 11 cm radius ball at the middle of the action. A CPU check measures the vertices of the actual skinned trainer against that ball and checks the planted foot at the same time.

The local figure takes the first place in the high-detail batch. The camera's field of view and each person's distance determine who gets the remaining places, with two high-detail slots on mobile. The intermediate batch shares the same vertex arrays and joint weights. Its smaller triangle list is generated in `src/social/lod.js`. The distant crowd uses a separate simplified figure. Small groups update just the active rows of the pose texture.

Simulated students follow road shoulders, gate walkways and running lanes. In suitable daylight they also use the outer four pool lanes, practice dribbling and keep-ups and exercise at the outdoor gym. Simulated practice yields to nearby visitors. Companions move together, walkers hurry in rain, bikes slow on wet ground and attendance falls after dark. These people, their numbers, routines and schedules are local illustrations. They convey no information about real people or current foot traffic.

One shared, mipmapped 256 × 256 texture supplies the weave, denim twill, dye variations and fine fibres. The preview borrows it along with the mesh. Nearby characters project a sixteen-point silhouette onto the local floor. Soft contacts track the soles and wheels. Far students use a simpler projection to keep the crowd within one shadow pass.

The surface lookup evaluates the actual planes of the transformed paving triangles, including sloped pavement and raised lawns that still grow grass. A sparse index groups references into four-metre tiles while retaining the precise edge of each stair. Nearby shoes use the lower envelope of the animated sole vertices to settle on the slab. The contact test measured 1–3 mm clearance across fourteen visible shoes at the market, library and Main Building. The measured index retained 13,509 surfaces in 2.88 MB on this build.

The optional sun test renders the same camera with and without the projected figure. This catches cases where the pavement depth bias hides a numerically correct shadow. On the tennis court, GH4 lawn, sports ground and OAT, the projection darkened 7,032–11,763 pixels at 1,280 × 720 and 1,441–3,111 at 390 × 844 in clear weather at 15:15. The shaded market changed by 1–3 pixels. Ordinary shoe contacts stayed on for both frames.

### Hostel meals

With the crowd enabled, pairs of students sit opposite each other in the hostel mess halls. The scene clock uses illustrative meal times of 07:00–10:00, 12:00–14:45 and 18:45–21:45. They do not represent official opening hours. The groups use three pairs on desktop and two on the lighter setting. They alternate speaking and listening. Where the hall has a served tray, the diner reaches down for a bite and brings it to their mouth.

These figures share the existing crowd meshes. They never join a room or reserve a seat. They fade as a visitor approaches and give up a chair immediately when a visitor sits, including a friend on another device. They only reappear when the camera has moved away from the seat.

## Reproducible checks

Run these from the project root. The browser checks use a headless Chromium executable. Set `CHROME` to select its path and `OUT` to change the default capture directory `/tmp/nit-social`.

```sh
node --test tools/test-social.mjs tools/test-social-activities.mjs tools/test-social-ride.mjs tools/test-social-avatar.mjs tools/test-social-practice.mjs
node --test tools/test-cricket.mjs tools/test-fitness.mjs tools/test-passing.mjs
FULL_ROUND=1 node --test tools/test-social.mjs
EXTRA=1 node tools/test-social-visual.mjs
HEADS=1 CROWDED=1 node tools/test-social-visual.mjs
MOBILE=1 HEADS=1 CROWDED=1 node tools/test-social-visual.mjs
WORKOUT=1 node tools/test-social-visual.mjs
WORKOUT=1 MOTIONS=bat,bowl,catch,pickup,lunge node tools/test-social-visual.mjs
WORKOUT=1 MOTIONS=instep,trap,coach,watch,applaud node tools/test-social-visual.mjs
MOBILE=1 WORKOUT=1 MOTIONS=instep,trap,coach,watch,applaud node tools/test-social-visual.mjs
HEADS=1 CLOTH=1 node tools/test-social-visual.mjs
node tools/test-social-contact.mjs
MOBILE=1 node tools/test-social-contact.mjs
CAST=1 node tools/test-social-contact.mjs
MOBILE=1 CAST=1 node tools/test-social-contact.mjs
TIMING=1 node tools/test-social-light.mjs
MOBILE=1 TIMING=1 node tools/test-social-light.mjs
node tools/test-social-campus.mjs
node tools/test-social-games.mjs
MOBILE=1 node tools/test-social-games.mjs
node tools/test-social-indoor.mjs
node tools/test-social-dining.mjs
MOBILE=1 node tools/test-social-dining.mjs
node tools/test-social-walk.mjs
MOBILE=1 node tools/test-social-walk.mjs
node tools/test-social-ride-visual.mjs
MOBILE=1 node tools/test-social-ride-visual.mjs
```

The full-round option waits for a real server countdown, tag transfer and scoreboard. The games check includes a second room participant for both tag and live shots. The walk tests visit all named arrivals and gather frame costs with a full room of loopback clients. The mobile check uses a touch-enabled 390 × 844 browser viewport. Performance and controls still need evaluation on physical phones across device classes.

The avatar tests check geometry, joints, exercise continuity, scalp coverage and contact points using both supplied GLBs. The practice checks track swimmers over several turns. The standalone WebGL checks compare rendered wardrobe options and draw counts. The extended pass adds 60 walking, standing, seated, cycling, rain and gesture captures across six outfits. The head study inspects ten haircuts on both builds, open and closed eyelids and mirror visibility. Its optional crowd check times a room of 15 moving peers at four distances. The workout pass covers the exercise loops, two ball drills, a cricket over, football poses, full squads and both practice areas. These controlled scenes run independently of the campus lighting and final screen effects.

### Dining checks

Run `node --test tools/test-social-avatar.mjs` to check chair selection, occupant priority, the mobile detail budget and the paths of the thumb, forefinger and bite. The browser test starts its own local server. Run `OUT=/tmp/mess-wide node tools/test-social-dining.mjs` for the wide view and `MOBILE=1 OUT=/tmp/mess-phone node tools/test-social-dining.mjs` for the phone view. Add `HALLS=h3,gh3` to limit the walkthrough to selected halls. H3 also hosts the clock, crowd setting and connected visitor checks.

Both profiles entered all 15 halls from H1 through H11 and GH1 through GH4. At the entrance, all six students were in the wide camera's frustum. The portrait camera included two to four of its four students and used at most one high-detail place there. The test seated the visitor at an occupied chair in each hall and checked for duplicate bodies. In H3 a second local room client took a seat. Exactly one figure appeared at that chair on each profile. The screenshot sequence for H3, H8, GH3 and GH4 includes the pair, reach, lift and bite.

### Crowd measurements

The December 2026 exercise used a 1,240 × 580 test canvas with a 28° vertical field of view. It placed fifteen simulated peers in three rows and rendered their clothes, skeletons, shadows and the floor. The close figure contains 51,842 triangles, the intermediate figure 14,388 and the distant figure 1,303. The intermediate figure shares the close figure's vertex buffers. Triangle counts below are the renderer's submissions before hidden outfit pieces are clipped.

| Front row and profile | Close | Intermediate | Distant | Submitted triangles | Draw calls including floor |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4 m, high | 5 | 10 | 0 | 403,212 | 4 |
| 4 m, mobile budget | 2 | 13 | 0 | 290,681 | 4 |
| 13 m, mobile budget | 0 | 15 | 0 | 215,747 | 3 |
| 32 m, mobile budget | 0 | 10 | 5 | 150,367 | 4 |
| 59 m, both profiles | 0 | 0 | 15 | 19,607 | 3 |

The earlier two-level high profile submitted 474,494 triangles at 4 m and used the distant figure for six of the fifteen people. The new layout keeps the rear row's faces and garments visible. This comparison runs both budgets on the same desktop GPU. In crowded mobile views the intermediate figures can take more work than the old distant figures. The mobile budget limits the highest detail to two people and gives the closest people priority.

### Football checks

The five football actions cover 67 different times or camera angles per quality profile. Close-up views include the striking toe and the sole trapping the ball. Each profile also places twelve moving players in three rows at a 36° vertical field of view. The numbers in the table include the floor and a single shadow pass. The two profiles ran on the same desktop GPU. Actual phone performance depends on the device.

| Front row and profile | Close | Intermediate | Distant | Submitted triangles | Draw calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6 m, high | 5 | 7 | 0 | 359,959 | 4 |
| 6 m, mobile budget | 2 | 10 | 0 | 247,570 | 4 |
| 23 m, high | 0 | 12 | 0 | 172,644 | 3 |
| 23 m, mobile budget | 0 | 12 | 0 | 172,598 | 3 |
| 61 m, both profiles | 0 | 0 | 12 | 15,686 | 3 |

### Cycling checks

The December 2026 pass used headless Chromium on a GeForce RTX 3070 Ti Laptop GPU at 1280 × 720 in medium quality and an emulated touch viewport at 390 × 844 in low quality. Both runs mounted at the main gate, passed through first and third person, and completed the 12 gates with the same scripted stick input, scoring 32.95 seconds including zero penalties. The touch check also engaged the brake, checked the control hit areas, captured a centred result panel, and retried with the retained time. The route used the actual scene and physics, with reduced render frequency between gates. These are functional checks, not frame-rate measurements.

The browser-free ride tests cover acceleration, coasting, stop controls, steering, dismount, pause, blocked modes, a wall at 16 Hz and 60 Hz, water edges, kerbs and grip on wet ground. A skeleton test loads both bundled GLBs and checks wrist, knuckle and pedal alignment at 51 poses. An uncompensated straight ride on the test surface misses 11 gates for a 33-second penalty. A second ride clears all gates. The loopback room test checks that mounting and dismounting propagate, camera and extra fields are dropped and an indoor bike pose is rejected.
