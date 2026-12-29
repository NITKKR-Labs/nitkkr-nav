// Serve a built campus and the opt-in room channel from one origin.
//   node server/index.mjs [--port 5189] [--lan]
import {createReadStream, realpathSync, statSync} from 'node:fs';
import {createServer} from 'node:http';
import {networkInterfaces} from 'node:os';
import {extname, join, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {attachRooms} from './rooms.mjs';
import {CHANNEL} from '../src/social/protocol.js';

const TYPES = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.wasm':'application/wasm', '.css':'text/css; charset=utf-8', '.json':'application/json', '.geojson':'application/geo+json',
  '.webmanifest':'application/manifest+json', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp',
  '.avif':'image/avif', '.svg':'image/svg+xml', '.ico':'image/x-icon', '.gif':'image/gif', '.ogg':'audio/ogg', '.m4a':'audio/mp4',
  '.mp3':'audio/mpeg', '.wav':'audio/wav', '.mp4':'video/mp4', '.webm':'video/webm', '.glb':'model/gltf-binary',
  '.gltf':'model/gltf+json', '.ttf':'font/ttf','.woff2':'font/woff2','.woff':'font/woff','.txt':'text/plain; charset=utf-8',
  '.md':'text/plain; charset=utf-8', '.ktx2':'image/ktx2', '.hdr':'image/vnd.radiance',
};
const HERE = fileURLToPath(new URL('../dist/',import.meta.url));

// Prefer Brotli on a tie, allow explicit q=0 exclusions and fall back to
// uncompressed files. Clients that cache the variants must distinguish them.
function encodings(header=''){
  const q=new Map();
  for(const option of header.toLowerCase().split(',')){
    const [name,quality]=option.trim().split(/\s*;\s*q\s*=\s*/);
    q.set(name,quality===undefined?1:Number(quality));
  }
  const weight=name=>q.get(name)??q.get('*')??0;
  return ['br','gzip'].filter(n=>weight(n)>0).sort((a,b)=>weight(b)-weight(a));
}
export function createCampusServer(root = HERE) {
  const directory = resolve(root);
  const server = createServer((req, res) => {
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','same-origin');
    res.setHeader('Permissions-Policy','geolocation=(self), microphone=(self), camera=()');
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405,{Allow:'GET, HEAD'}).end();
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://campus.local').pathname); }
    catch { return res.writeHead(400).end(); }
    if (path.includes('\0') || path.includes('\\') || path.split('/').some(part=>part.startsWith('.'))) return res.writeHead(404).end();
    if (path.endsWith('/')) path += 'index.html';
    let file, stat;
    try {
      file = realpathSync(join(directory,path));
      if (!file.startsWith(directory + sep)) return res.writeHead(404).end();
      stat = statSync(file);
    } catch { return res.writeHead(404).end('Not found'); }
    if (!stat.isFile()) return res.writeHead(404).end();
    const type=TYPES[extname(file).toLowerCase()]??'application/octet-stream';
    let variant='identity';
    if(stat.size>=1500&&/\.(?:js|css|json|geojson|html|wasm|glb|svg|md|txt)$/i.test(file)){
      res.setHeader('Vary','Accept-Encoding');
      for(const encoding of encodings(req.headers['accept-encoding'])){
        try{
          const path=realpathSync(file+(encoding==='br'?'.br':'.gz'));
          const info=statSync(path);
          if(!path.startsWith(directory+sep)||!info.isFile()||info.mtimeMs<stat.mtimeMs)continue;
          file=path;stat=info;variant=encoding;
          res.setHeader('Content-Encoding',encoding);
          break;
        }catch{ /* A plain build is also valid. */ }
      }
    }
    const etag = 'W/"' + stat.size + '-' + Math.round(stat.mtimeMs) + '-' + variant + '"';
    res.setHeader('ETag',etag);
    res.setHeader('Cache-Control', /^\/assets\/.*-[\w-]{8,}\.[^.]+$/.test(path) ? 'public,max-age=31536000,immutable' : 'no-cache');
    if (req.headers['if-none-match'] === etag) return res.writeHead(304).end();
    res.writeHead(200, {'Content-Type':type,'Content-Length':stat.size});
    if (req.method === 'HEAD') return res.end();
    const stream = createReadStream(file);
    stream.on('error', () => res.destroy()).pipe(res);
    res.on('close', () => stream.destroy());
  });
  const rooms = attachRooms(server);
  server.on('upgrade',(req,socket)=>{
    if(req.url!==CHANNEL)socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
  });
  return {server, rooms, close(callback) {rooms.close(); server.close(callback);}};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {values} = parseArgs({options:{port:{type:'string',short:'p'},lan:{type:'boolean'}}});
  const port = Number(values.port ?? process.env.PORT ?? 5189);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid port');
  if (!statSync(join(HERE,'index.html'),{throwIfNoEntry:false})?.isFile()) throw new Error('Build the campus first with npm run build');
  const campus = createCampusServer();
  campus.server.listen(port, values.lan ? '0.0.0.0' : '127.0.0.1', () => {
    const bound = campus.server.address().port;
    console.log('NIT Kurukshetra · http://127.0.0.1:' + bound + '/');
    if (values.lan) {
      console.log('LAN mode is on. Use a trusted network. GPS requires HTTPS or localhost.');
      for (const info of Object.values(networkInterfaces()).flat()) {
        if (!info.internal && info.family === 'IPv4') console.log('  http://' + info.address + ':' + bound + '/');
      }
    }
  });
  for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => campus.close());
}
