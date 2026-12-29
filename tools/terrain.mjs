// No GPU or video files needed. This uses precisely the browser's layout code.
import {registerHooks} from 'node:module';
import {readFileSync, writeFileSync, existsSync, mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {PNG} from 'pngjs';
const target = 'public/world/terrain.nit', hashFile = 'research/terrain.sha256';
const hash = createHash('sha256');
for (const file of ['tools/terrain.mjs','src/campus/map.js','src/campus/road-grid.js','src/campus/verges.js','src/campus/residences.js','src/campus/world.js','src/campus/field-margin.js','src/campus/architecture/sports-approach.js','src/campus/architecture/ae-layout.js','src/campus/architecture/senate-layout.js','src/valley/world.js','src/lib/bake.js',...['campus.json','cover.json','cover.png','palette.json','overrides.json','things.json'].map(name=>'src/campus/data/'+name)]) hash.update(readFileSync(file));
const hex = hash.digest('hex');
if (existsSync(target) && existsSync(hashFile) && readFileSync(hashFile,'utf8').trim()===hex && !process.argv.includes('--force')) {
  console.log('Campus terrain is current');
  process.exit(0);
}
registerHooks({load(url,context,next){
 if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')};
 if(url.endsWith('.png'))return {format:'module',shortCircuit:true,source:'export default null'};
 return next(url,context);
}});
globalThis.__coverPixels=PNG.sync.read(readFileSync('src/campus/data/cover.png')).data;
const {paint,heightAt,earth,litter,SIZE}=await import('../src/campus/world.js');
const {MIN,EXTENT,ROAD,PATH,LAND,land}=await import('../src/campus/map.js');
const {bakeRows}=await import('../src/lib/bake.js');
const count=EXTENT**2;
const map=new Uint8Array(count*4);
bakeRows({paint,heightAt,extentMin:MIN,texel:1,extentRes:EXTENT},new Float32Array(count),map,0,EXTENT);
const {markVerges}=await import('../src/campus/verges.js');
console.log('Surface masks',markVerges({width:EXTENT,map,ROAD,PATH,LAND,SIZE,land}));
const flat=Buffer.alloc(count*6+4);
flat.set([78,73,84,3]);
for(let i=0;i<count;i++){
 // Quantize smooth fields only. Road edges and ground coverage stay crisp.
 flat[4+i]=earth[i];
 flat[4+count+i]=litter[i]&248;
 flat[4+count*2+i]=map[i*4]&252;
 flat[4+count*3+i]=map[i*4+1];
 flat[4+count*4+i]=map[i*4+3]&254;
 flat[4+count*5+i]=map[i*4+2];
}
mkdirSync('public/world',{recursive:true});
const bytes=gzipSync(flat,{level:7});
writeFileSync(target,bytes);
writeFileSync(hashFile,hex+'\n');
console.log('Baked '+count.toLocaleString()+' square metres into '+(bytes.length/1e6).toFixed(2)+' MB');
