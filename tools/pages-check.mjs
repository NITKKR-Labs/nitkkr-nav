// Verify a known Pages deployment against the allowlisted public output.
// Only send GETs, without credentials. The private room test runs separately.
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,relative} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import assert from 'node:assert/strict';

const base=new URL(process.argv[2]||'https://nitkkr-walk.pages.dev/');
assert.match(base.href,/^https:\/\/(?:[a-z\d-]+\.)?nitkkr-walk\.pages\.dev\/$/);
const root=fileURLToPath(new URL('../.cache/pages/',import.meta.url));
function files(dir){
  return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const path=join(dir,entry.name);
    if(entry.isDirectory())return files(path);
    assert.ok(entry.isFile());
    return [relative(root,path)];
  });
}
const queue=files(root).filter(f=>!['_headers','_redirects','_routes.json'].includes(f));
const types={
  js:/^(application|text)\/javascript\b/,wasm:/^application\/wasm\b/,
  html:/^text\/html\b/,css:/^text\/css\b/,nit:/^application\/octet-stream\b/,
  glb:/^model\/gltf-binary\b/,webp:/^image\/webp\b/,woff2:/^font\/woff2\b/
};
let size=0,count=0;
async function check(name){
  const route=name==='index.html'?'':name;
  const res=await fetch(new URL(route,base),{signal:AbortSignal.timeout(30000)});
  assert.equal(new URL(res.url).origin,base.origin);
  assert.equal(res.status,200,name);
  const type=types[name.split('.').at(-1)];
  if(type)assert.match(res.headers.get('content-type')||'',type,name+' has incorrect MIME type');
  if(!route){
    const policy=res.headers.get('permissions-policy')||'';
    assert.match(policy,/geolocation=\(self\)/);
    assert.match(policy,/microphone=\(self\)/);
    assert.match(policy,/camera=\(\)/);
  }
  if(name.startsWith('assets/'))assert.match(res.headers.get('cache-control')||'',/immutable/,name);
  const data=Buffer.from(await res.arrayBuffer());
  assert.ok(data.equals(readFileSync(join(root,name))),'Different file at '+name);
  count++;
  size+=data.length;
}
async function reader(){
  while(queue.length){
    const name=queue.shift();
    for(let attempt=0;;attempt++){
      try{await check(name);break;}
      catch(error){
        if(attempt===2)throw error;
        await pause(500*(1+attempt));
      }
    }
  }
}
await Promise.all(Array.from({length:4},reader));
console.log(base.hostname,count,'files match,',size,'bytes');
// Retired pages may still be bookmarked or cached separately from the app.
for(const path of ['references','references.html','references/']){
  const res=await fetch(new URL(path,base),{redirect:'manual',signal:AbortSignal.timeout(15000)});
  assert.equal(res.status,302,path+' should redirect to the game');
  assert.equal(new URL(res.headers.get('location'),base).href,base.href,path);
}
console.log('Old bookmarks redirect to the game');
const rooms=await fetch(new URL('rooms',base),{redirect:'error',signal:AbortSignal.timeout(15000)});
assert.equal(rooms.status,426);
assert.equal(rooms.headers.get('cache-control'),'no-store');
console.log('Room endpoint requires WebSocket upgrade');
