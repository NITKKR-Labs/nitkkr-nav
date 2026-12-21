// Precompress once during the build. The bundled server chooses a format
// advertised by the browser, and an ordinary static server can use originals.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
const root=process.argv[2]||'dist';
let total=0,br=0,gz=0;
for(const path of readdirSync(root,{recursive:true})) {
  if(!/\.(?:css|js|json|geojson|html|wasm|glb|svg|md|txt)$/i.test(path))continue;
  const file=join(root,path),bytes=readFileSync(file);
  if(bytes.length<1500)continue;
  const brotli=brotliCompressSync(bytes,{params:{[constants.BROTLI_PARAM_QUALITY]:6}});
  const gzip=gzipSync(bytes,{level:7});
  if(brotli.length<bytes.length*.96)writeFileSync(file+'.br',brotli);
  if(gzip.length<bytes.length*.96)writeFileSync(file+'.gz',gzip);
  total+=bytes.length;br+=Math.min(bytes.length,brotli.length);gz+=Math.min(bytes.length,gzip.length);
}
const mb=x=>(x/1000000).toFixed(2)+' MB';
console.log('Compressible files · '+mb(total)+' original · '+mb(br)+' Brotli · '+mb(gz)+' gzip');

