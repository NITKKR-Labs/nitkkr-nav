// All assets can be served from one directory, including under a subpath.
import {fieldNotes} from './tools/field-notes.mjs';
import {streamPhysics} from './tools/stream-physics.mjs';
import {rehearsal} from './tools/move-sources.mjs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));

// The campus's data says of every fact where it was seen (which clip, which frame, which file). Those notes are the
// makers' own: they are left out of what is built, whole keys at a time. Nothing that is drawn reads them.
const NOTES = new Set(['source', 'sources', 'notes', 'note', 'about', 'additions', 'unresolved', 'evidence', 'scale_from', 'osm_last_edit', 'pin']);
const withoutNotes = {
  name: 'campus-data-without-notes',
  enforce: 'pre',
  transform(code, id) {
    if (!/src\/campus\/data\/[^/]+\.json$/.test(id.split('?')[0])) return null;
    // Public per-stop reconstruction notes have already been edited
    // for display. Never strip the "note" that readers see in the map.
    if(id.split('?')[0].endsWith('/evidence.json'))return null;
    const palette = id.includes('palette.json');
    return JSON.stringify(JSON.parse(code), (key, value) => (NOTES.has(key) || key.endsWith('_source') || (palette && key === 'at') ? undefined : value));
  },
};

export default {
  root: here,
  plugins: [fieldNotes(), streamPhysics(), rehearsal(), withoutNotes, {
    name:'preload-campus',
    apply:'build',
    // Start transferring the game module during first paint. Keep the
    // small bootstrap in charge of evaluation and progress reporting.
    transformIndexHtml(_,ctx){
      if(!ctx.filename.endsWith('/index.html')||!ctx.bundle)return;
      const app=Object.values(ctx.bundle).find(c=>c.type==='chunk'&&c.facadeModuleId?.endsWith('/src/campus/main.js'));
      if(app)return [{tag:'link',attrs:{rel:'modulepreload',crossorigin:'anonymous',href:'./'+app.fileName},injectTo:'head'}];
    }
  }, {
    name:'quiet-rooms',
    async configureServer(server) {
      if(server.httpServer) (await import('./server/rooms.mjs')).attachRooms(server.httpServer);
    }
  }],
  base: './',
  publicDir: 'public',
  resolve: { alias: [{ find: /^patch-block$/, replacement: `${here}lib/patch-block.js` }] },
  build: {
    target: 'es2022',
    outDir: `${here}dist`,
    rolldownOptions: { input: { index: `${here}index.html`, references: `${here}references.html` } },
    emptyOutDir: true,
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 4000,
    // three's notice, and any other library's, into the release
    license: { fileName: 'THIRD-PARTY-NOTICES.md' },
  },
};
