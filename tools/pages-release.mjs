// Stage a fresh, self-contained public deployment. The production Node
// server separately uses .br and .gz sidecars. Pages compresses at the edge.
import {fileURLToPath} from 'node:url';
import {resolve,join,relative,extname} from 'node:path';
import {readFileSync,copyFileSync,rmSync,mkdirSync,readdirSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const src=resolve(root,process.argv[2]||'dist'),dest=join(root,'.cache/pages');
assert.ok(src!==dest,'Select the clean build folder as input.');
const check=readFileSync(join(src,'index.html'),'utf8');
assert.ok(check.includes('<title>NIT Kurukshetra</title>'));
const allowed=new Set(['.js','.css','.glb','.html','.jpg','.json','.md','.nit','.ogg','.png','.svg','.txt','.wasm','.webp','.woff2']);
const roots=new Set(['LICENSES','art','assets','audio','figure','textures','world']);
const top=new Set(['CREDITS.md','RAPIER-LICENSE.txt','THIRD-PARTY-NOTICES.md','truss.svg','index.html','references.html']);
const list=[];
function collect(dir){
  for(const item of readdirSync(dir,{withFileTypes:true})){
    const f=join(dir,item.name),name=relative(src,f);
    assert(!item.isSymbolicLink()&&!item.name.startsWith('.'),name);
    assert(roots.has(name.split('/')[0])||top.has(name.replace(/\.(br|gz)$/,'')),name);
    if(item.isDirectory()){collect(f);continue;}
    if(/\.(br|gz)$/.test(name))continue;
    assert(item.isFile()&&allowed.has(extname(f)),name);
    assert(lstatSync(f).size<25*1024*1024,name);
    if(/\.(html|json|js|md|css)$/.test(name)){
      const source=readFileSync(f,'utf8');
      assert(!/\/home\/ashen|file:\/\/\/home|\/tmp\/nit-recon/.test(source),'Local path in '+name);
      if(/\.(html|js)$/.test(name))assert(!/virtual campus|mixed 4v4|practice at 6:15|Meher|Kabir|Kiran|Aditi/i.test(source),'Old copy in '+name);
    }
    list.push([name,f]);
  }
}
collect(src);
for(const name of [...top,'world/terrain.nit','art/main-gate.webp','figure/starter-man.glb'])assert(list.some(([n])=>name===n),name);
assert.equal(list.filter(([name])=>/^assets\/main-.*\.js$/.test(name)).length,1,'Run a clean build before publishing.');
for(const name of ['_headers','_routes.json'])list.push([name,join(root,'cloudflare',name)]);
list.push(['LICENSE.txt',join(root,'LICENSE')]);
assert(list.length<20000);
rmSync(dest,{recursive:true,force:true});
const digest=createHash('sha256');
let size=0;
for(const [name,path] of list.sort(([a],[b])=>a.localeCompare(b))){
  const target=join(dest,name);
  mkdirSync(resolve(target,'..'),{recursive:true});
  copyFileSync(path,target);
  const data=readFileSync(target);
  digest.update(name+'\0').update(data);size+=data.length;
}
console.log(list.length+' release files, '+(size/1e6).toFixed(2)+' MB uncompressed, SHA-256 '+digest.digest('hex'));
