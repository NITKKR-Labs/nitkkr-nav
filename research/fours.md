# Football

The football ground has a lighted playing area according to the [institute's sports inventory](https://nitkkr.ac.in/wp-content/uploads/2025/10/News-Letter-2025-Issue1_final_Print.pdf#page=21). An [October 2026 competition report](https://timesofindia.indiatimes.com/city/kanpur/iit-kanpur-hosts-sports-festival-day-1-sees-major-wins/articleshow/134840181.cms) covers the institute’s football teams. The 6–8 pm training window comes from a student account. The lineups, short match, portable goals and coaching exercises are game designs. They do not represent an official schedule, measured equipment positions or named students.

## Watching the evening session

The activity runs on the campus clock from 18:00 up to 20:00. Heavy rain, thunderstorms and snow suspend the informal gathering. **Football → Watch** sets up the evening scene. At the sideline, press Q or use the button to move between the match and passing circle. The small scoreboard follows the same ongoing game. Joining a local game gives the player a new round.

At the north end, #8 and #2 take turns demonstrating passes to #10 and #7. Watch how the receiver opens up, takes a step and raises a hand. In **First touch**, the visitor takes the #10 spot. Press E to begin and watch the first exchange. Hold E or the action button, then release inside the green band. Six passes vary in distance and get less forgiving. The band accounts for surface moisture. A clean pass earns two points and a precisely weighted one earns three. The result offers a transition to local 4v4 or the current multiplayer room.

Every squad has a mixture of long trousers, shorts and layered kits. Number, team colours, boot accents, captain’s armband and keeper colours stay with a position. Visitors retain their chosen face, build, hairstyle and glasses. The students’ expressions respond to concentration, calling for the ball and applauding.

## Playing a short match

Choose **Activities → Football → 4v4 match** or walk onto the small-sided pitch during practice. A single-player match puts you at centre forward on the side attacking the north end. [Playing with friends](pitchroom.md) shares the same ball, teams, rules and score.

- Move with the stick or WASD. Sprint with Shift or full stick travel on a phone.
- With the ball, tap the action button or E to pass. Steer towards a teammate to pick a runner. With no steering, the game looks for an open passing lane.
- An amber wedge on the radar points to the selected receiver. Hold for 0.29 seconds to turn it into a green shot arrow and release to shoot. Steer left or right to pick a side. Without a lateral input the shot favours the space away from the keeper.
- With a teammate in possession, move into space and tap to ask for a return pass. A simulated teammate can decline a covered pass.
- When defending, close the distance first. Tap to challenge. The defender needs to reach the ball around the other player's body. A missed challenge leaves a brief recovery window.

The clock includes a 1.5-second opening pause and short restarts. Normal play resumes with kick-ins, goal kicks or corners. The whole ball must cross the goal line between the posts and under the bar. The small-sided rules omit offside, fouls and penalties. The full-size penalty shootout is a separate activity.

## The simulation

The pitch is 40 by 44 metres, centred four metres west and nineteen metres south of the origin in the full pitch's local axes. Each portable goal is 4.2 metres wide, 1.9 metres tall and 1.35 metres deep. The teaching area remains free beyond the north net.

Each side has a keeper, forward, wing and anchor. Simulated players estimate where they could meet a moving ball and choose one presser per team. Other players cover the middle, mark a runner or seek an open diagonal. Predicted movement, pressure and passing lanes influence the decision to carry, release or shoot. Both teams use the same rules. Skin tone, hairstyle, body and kit never affect speed or skill. Sprint effort consumes stamina and easy jogging restores it.

The model runs at 120 fixed steps per second, with two flight substeps to resolve posts and crossbars. Loose balls fall under gravity, bounce, then roll with grass drag. Wet turf slows rolls and absorbs more energy on the bounce. The keeper traps slower balls and can deflect faster ones within reach. Dribbling uses controlled touches near the boot. The test for contact compares the simulated ball centre at mid-swing or mid-trap with the intended boot offset. It does not measure rendered shoe vertices.

### Reading a save

While defending, the keeper bends the knees, opens the hands and shuffles across the goal facing the attacker. As a shot comes in, the keeper tracks the ball with their eyes, steps towards the threatened side and shifts their weight. A low drive can meet the boot. For higher balls the hands turn from an underhand scoop to a fingers-up block. The hands give slightly on impact. The other foot comes through as the keeper recovers.

The approach is a short forecast. It can produce a missed attempt. The existing collision test alone decides the outcome. For a deflection, the simulation records the ball centre relative to the keeper just before the bounce. The pose reaches that point at phase 0.44 and recovers over 53 simulation ticks. Only the visible body turns. The heading used by challenges and the next kick stays unchanged.

Room frames carry the contact coordinates, turn and phase in the same numeric pose slot. Between two 20 Hz samples, a straight line from the incoming to the outgoing ball could pass in front of the hands. The renderer recovers the contact time from the follow-through and draws the flight in two parts. A player and a spectator receive the same save. Older clients can still read the frame but skip the unfamiliar pose.

### Posts, net and turf

On the small pitch the back net hangs from a shallower crossbar support to a deeper bottom rail. The ball can reach one of the side panels without touching the rear. The closest panel moves first, with a short wave travelling to the neighbouring knots. The edge cord and the metal frame stay fixed. Room playback follows the same collision path between server samples. The ball crossing the goal line controls scoring. Moving the net has no effect on the result.

The shorter grass follows the pitch markings and the same wear map as the turf. The grass thins at the goal mouths, with lower density near the centre and worn patches. The lowest graphics setting reduces blade count and display distance. Higher settings add local sun shadows from the portable frames and the two groups of training equipment. Each group shares a single opaque batch with the main pass. Showing the goals or packing up invalidates the local depth map once.

The first-person view shifts the lens when the ball is underfoot. A small correction across the off-axis ball keeps the panels round at the bottom of the picture. It fades out over distance. A browser check projects the ball's outline against the timing strip, the action button and the coach's text for every pass.

## Sound and match review

Eight original audio cues come from the same generator in play and in the preview film. The boot strike, trap, keeper’s hands, post, moving net, applause, call and whistle use different envelopes. Their level, stereo direction and delay depend on the listening camera. A shot at the far goal can be out of earshot.

At full time the report puts each team’s completed passes, shots and saves in the same order as its score. A late arrival sees the local totals since joining. Choose **Replay** to see a move, then use the chevrons for other highlights. The timeline covers everything recorded, including plays outside those chapters. Touchline follows the pass, Goal line watches the finish and Tactics shows the area between the cones, player trails and the ball’s recent path. Scrubbing pauses playback. Replay speeds are ¼×, ½× and 1×.

The replay stores the poses already shown, up to 30 samples per second plus phase changes. It uses the match’s actual ball path and contact interpolation. A long missed interval holds a pose until the next known frame. A local record of the lineup retains appearance choices for substitutions. It contains no room code or student names. A 90-second fixture typically uses 1.2 MiB for the numerical samples. The crowd, lighting and weather belong to the running campus. Leaving or restarting frees the recording.

## Running the checks

```sh
node --test tools/test-fours.mjs tools/test-match-replay.mjs tools/test-football-controller.mjs tools/test-pitch-sound.mjs
FOURS_DEEP=1 node --test tools/test-fours.mjs
node --test tools/test-social-goalkeeper.mjs tools/test-pitchroom.mjs
NET_DEEP=1 node --test tools/test-goal-net.mjs
NET_DEEP=2 node --test tools/test-goal-net.mjs
CASES=football-impacts,football-visual npm run test:browser
KEEPER=1 OUT=/tmp/fours-wide node tools/test-social-visual.mjs
MOBILE=1 KEEPER=1 OUT=/tmp/fours-light node tools/test-social-visual.mjs
```

The extended run replays the same mixed human and computer inputs at every integer refresh rate from 12 to 165 Hz. It compares every event and the final state. A separate series covers 120 full 90-second simulated matches over five moisture settings. These checks run in Node and measure game logic independently of display performance or network latency.

The goalkeeper tests load the bundled rig, measure the fitted trainers and hand vertices against the ball, and check support, elbow and wrist motion. They also replay the recorded save ticks from four seeded matches and compare room playback with the original contacts. The visual test uses a separate Chromium scene with the game ball and student rig. It records eight contact positions from four angles and replays a moving keeper through the save. The lighter profile changes the detail budget on the same desktop GPU. It does not measure physical phone performance.

For the 55 sampled poses, the closest trainer or hand vertex was within 15 mm of the simulated ball surface. In a running save the lead ankle moved 5 mm while the player position travelled another 186 mm. Across the first four seeded games, the largest difference between the displayed and simulated ball centre at impact was 13 mm for 14 saves. Straight interpolation gave 334 mm for the same set. The measurements cover sampled contact positions. A glancing ball can still overlap a finger or miss it by a few pixels.


The first deep net run used 60 dry and 60 fully wet matches. All 206 goals reached the back panel. The second run varied moisture through five settings across 120 seeds. It produced 207 goals, including a glancing shot that stopped in a side panel in match 46. Across both runs the largest measured delay between simulated and room net contact was 5 ms and the largest difference in position was 15 mm. These figures describe interpolated playback of the recorded samples. They exclude network travel time. The GPU check follows an actual goal in the browser and finds its time during that run, since different JavaScript engines can diverge over a long simulation.

