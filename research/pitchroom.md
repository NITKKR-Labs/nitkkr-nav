# A shared 4v4 match

Open Multiplayer and join a room with friends. Choose **Activities → Football → Play with friends** to take a place on the small pitch. The first person starts a 90-second game. A friend can arrive halfway through, step into an open position and continue with the same ball and score. Other room members can watch at the Football Ground.

- Each team has four places. The room balances new arrivals, assigning the forward, wing and anchor before the keeper on each side. Simulated teammates play every open position. A substitution keeps the same shirt number. The pitch and map show that number while the room roster keeps your chosen display name.
- A full game can have eight players and eight other people in the 16-person room. Leaving a game releases your place. Other participants keep playing. The game ends when its final player leaves.
- The match keeps running if you open a menu. A silent control starts receiving computer assistance after 650 ms and gives up its place after eight seconds. A closed connection releases the place immediately on the server. A reconnected visitor can rejoin explicitly.
- After a passing lesson the result leads straight to the room. A friend can join the current 4v4, start one when the pitch is free, or spectate if all places are taken. The live offer expires after two seconds without a fresh match frame.
- The score appears on the pitch and on the result panel. A friend can start a rematch while you read the previous result. Team goals stay off the individual leaderboard.
- **4v4 match** and **First touch** work locally. The coordinated game requires the room server. For local development use `npm run dev`. For a built copy use `npm run build` and `npm start`. See [Exploring together](social.md) for room setup and local network access.

The training routine and game are playable interpretations. The 6–8 pm gathering follows a student observation. It does not represent an official fixture list or identify any real student.

## How a room keeps one score

The server runs [the same game model](fours.md) at a fixed internal step. The first player starts its clock. The last room weather suggestion at kick-off sets the field moisture for that round. Rain, storm and post-rain suggestions add rolling resistance. Personal changes to the sky leave the shared physics intact.

Each controller sends two signed directions and a compact code for sprint and one action. The server determines the slot from the socket and computes all movement, tackles, ball contacts, restarts, goals and time. A player cannot submit a team score. The server sends a new lineup only when membership changes.

The server also evaluates the likely receiver with the match’s own pass selection function. An optional `to` on the frame identifies that player. The client accepts only a teammate of the current carrier. The actual aim travels with a kick even when both thumbs lift between frames. A later neutral stick update leaves that aim intact.

Twenty snapshots per second carry eight player poses, the ball, clock and score to that room. Position precision is one centimetre horizontally and one millimetre for ball height. Cameras interpolate orientations around the short arc, gait across the stride boundary and airborne motion under gravity. Restarts can place the ball directly at the new mark. A rendering delay of about 63 ms for players and 95 ms for spectators absorbs uneven packet arrivals. Actual response time also depends on network and device latency.

The snapshots also locate players on the campus map. Ordinary presence updates continue at a lower cadence for active players and immediately return to walking cadence on exit. Idle rooms have no football timer or game traffic. Starting GPS follow clears the session, including the current match, roster and pending controls. No geographic fixes, camera angles or player hardware details are included in game controls.

At the final whistle a replay runs entirely on the local device. Each player can review the same match from a different angle while another friend starts a new game. A visitor’s history begins on joining and may have gaps on an uneven connection. The replay camera never moves the visitor on the shared map.

## Checks

- `node --test tools/test-pitchroom.mjs tools/test-social.mjs` tests protocol boundaries, map positions, interpolation through delayed packets, all eight places, substitution, late spectators, room isolation, stale controls, leaving for GPS, results and rematches. The suite runs a complete accelerated game and real WebSockets on loopback.
- `FULLTIME=1 node tools/football-room.mjs` opens two browser clients and an isolated local server from the production build. It follows a drill, substitution, late rejoin, the final score, independent replay and a second kickoff.
- `node tools/test-pitchroom-soak.mjs` runs an entire game in real time with ten local socket clients. The original room host disconnects and rejoins. Keepers give way to simulated teammates, two spectators take over, and substitutions continue through full time. Each snapshot that reaches more than one client must match byte for byte. The script checks a rematch and verifies traffic stops after everyone leaves play.

In a ten-client loopback run on 13 December 2026, 1,783 distinct snapshots covered 90.04 seconds. Mean incoming WebSocket payload per client was 8,486 bytes per second, including 6,411 bytes per second for the match. A previous run of the same script with full-rate duplicate avatar movement averaged 17,619 bytes per second. Match events vary by run. The counts exclude transport headers, outbound controls and asset downloads.

These are local simulations. Connection quality between real devices depends on the host, browser, network and distance to the room server.
