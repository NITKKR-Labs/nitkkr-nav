# Hosting the campus

[Play on Cloudflare Pages](https://nitkkr-walk.pages.dev/) · [Local server](../README.md#run-it)

## Where the requests go

- Pages serves the game, map, textures, models, fonts and physics. The [routing file](../cloudflare/_routes.json) reserves only `/rooms` for a Function. Opening the home screen or playing offline with computer opponents creates no room.
- Joining a room opens a same-origin WebSocket. The [Pages Function](../functions/rooms.js) checks the origin and passes the upgrade through the `ROOMS` binding. Cloudflare documents [how Pages binds to a separate Durable Object Worker](https://developers.cloudflare.com/pages/functions/bindings/#durable-objects).
- The [room Worker](../cloudflare/rooms.js) has no standalone public route. One object per hostname runs the [same room rules](../server/room-hub.mjs) used by the Node server. Use the same hostname on both devices. The production address, an immutable deployment URL and a branch preview have independent lobbies.
- People in a room choose a display name. During football, kit numbers identify players on the field and the map. Leaving a match returns that position to a computer player. Use the roster to recognise a friend by their display name.
- Room state lives in memory. The connecting address is used for a per-address limit. The game writes no room histories, addresses or replays to object storage. A restart, a Worker update or the last person leaving can end a room. Invite codes grant access to anyone who has them.
- The browser requests weather for a fixed campus location only when asked. GPS follow leaves the room. The comparison player reads [local videos](flight-registration.md) on the device. They are excluded from the public build.

## Staying on the free plan

Keep Workers on Free and use the SQLite-backed object class declared in the [Worker configuration](../cloudflare/wrangler.jsonc). The game makes no database writes. Do not enable a paid plan for traffic spikes.

[Pages Function requests](https://developers.cloudflare.com/pages/functions/pricing/) share the Workers Free allowance. [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) have separate limits for requests and active duration. During this release those limits were 100,000 requests and 13,000 GB-seconds each day. Incoming WebSocket messages count in groups of 20 for the request calculation. An open room connection keeps the object active. Several connections to one object share its active duration.

These are account-wide allowances. Traffic from production, preview hosts and other Workers can use them up. Once exhausted, new connections or multiplayer updates can fail until the next reset at midnight UTC. The static game, its local activities and the field guide use separate routes. A room holds 16 people, with eight places in a match. Those limits describe the game rules and do not guarantee simultaneous capacity on a free account.

Each lobby accepts at most 256 connections, with up to 32 sharing one public IP. A campus network can reach the address cap long before the lobby fills. A group disappears when the last member leaves. Voice uses the existing connection.

For an estimate, count each connection once, then add incoming WebSocket messages divided by 20. Continuous walking sends up to 12 updates per second. Stationary avatars send about one every two seconds. An active speaker adds up to 16.7 frames per second when another person is listening. Football inputs, reconnects and menu actions also contribute. Dashboard charts report raw message counts. Outgoing messages do not add request units.

Monitor simultaneous connections and message rates separately from daily usage. All groups on one hostname currently share an object. Check [Cloudflare's throughput guidance](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/) before raising limits. Under sustained peak traffic, distribute independent rooms across objects and account for each object's active duration.

## Building a release

Use Node 22.15+ and an authenticated Wrangler session for the existing account. Check the Pages project, its production branch and the Workers plan before publishing. Keep tokens out of the source and any public folder.

```sh
npm ci
npm test
npm run build:pages
npm run test:voice
PORTABLE=1 npm run test:voice
SERIES=full npm run test:browser
```

The [staging script](../tools/pages-release.mjs) builds `.cache/pages` from the production files, copies the routing and response-header rules, and prints a digest. It rejects unexpected roots, local paths, footage, oversized files and duplicate game bundles. The Node server also serves pre-compressed files from `dist`. Pages applies its own compression.

For a first installation deploy the Worker before binding it from Pages. For later changes, redeploy it only if the Worker, configuration or shared server logic changed. The same Worker serves both preview and production. Maintain compatibility with clients on the current release.

```sh
npx --yes wrangler@4.171.1 deploy --config cloudflare/wrangler.jsonc
```

Publish the candidate on the staging branch. The CLI also provides a unique deployment URL. Using that URL for both clients keeps the room isolated from any other release.

```sh
npx --yes wrangler@4.171.1 pages deploy .cache/pages --project-name nitkkr-walk --branch staging
node tools/pages-check.mjs https://staging.nitkkr-walk.pages.dev/
CAMPUS_URL=https://staging.nitkkr-walk.pages.dev/ npm run test:voice
CAMPUS_URL=https://staging.nitkkr-walk.pages.dev/ FULLTIME=1 node tools/football-room.mjs
```

The [asset check](../tools/pages-check.mjs) downloads each published asset, compares its decoded bytes to the staged copy and checks important MIME types and caching. A normal GET on the room route should return 426. The [room check](../tools/football-room.mjs) uses two browser contexts to exercise the actual upgrade and play together. Use a machine with WebGL 2 and set `CHROME` if needed.

When the checks pass, deploy the same directory on the production branch. Verify the normal address after propagation.

```sh
npx --yes wrangler@4.171.1 pages deploy .cache/pages --project-name nitkkr-walk --branch main
node tools/pages-check.mjs
CAMPUS_URL=https://nitkkr-walk.pages.dev/ npm run test:voice
CAMPUS_URL=https://nitkkr-walk.pages.dev/ FULLTIME=1 node tools/football-room.mjs
URL=https://nitkkr-walk.pages.dev/ node tools/atlas-sports.mjs
URL=https://nitkkr-walk.pages.dev/ node tools/pages-invite.mjs
```

The [invite check](../tools/pages-invite.mjs) uses a fresh mobile session to try the link, apply a shared sky and accept host transfer. Set `QR_CHECK=1` to decode the rendered invitation as well. That option needs `zbarimg`.

## Sharing and previews

The [public QR card](../preview/Campus-QR.jpg) opens the main address without a room code. The room menu generates a separate invitation for a specific group. Players can use either the QR or the copied link to that room.

To refresh the public card, stills and film, point the render scripts at a local production server. Run from the project root. The scripts require Chromium, ImageMagick and FFmpeg. The optional QR check uses zbarimg. Keep the server running while the frames render.

```sh
export URL=http://127.0.0.1:5189/
SHOTS=.cache/portals node tools/render-portals.mjs
SHOTS=.cache/gallery node tools/render-gallery.mjs
SHOTS=.cache/gallery node tools/preview/styles.mjs
QR_CHECK=1 node tools/preview/share.mjs
SHOTS=.cache/reel node tools/preview/render.mjs
SHOTS=.cache/reel node tools/preview/mix.mjs
```

Only the compact images in `public/art` go into the next game build. The film, QR card and full-size stills in `preview` stay local. Rebuild after changing the compact images to include them in the public release.

## Recovery

Keep the previous successful production deployment. In Pages, open the project's **Deployments** list, select the previous production build and choose **Rollback to this deployment**. [Cloudflare's rollback instructions](https://developers.cloudflare.com/pages/configuration/rollbacks/) describe eligible builds. Rolling back Pages leaves the separate Worker in place. If a room service update is at fault, restore compatible Worker code separately. The local Node server remains available for private play.
