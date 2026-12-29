import {ART} from '../src/experience/art.js';
import {mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import flights from '../src/experience/tracks.json' with {type:'json'};
import {readFileSync} from 'node:fs';
const {env}=process;
const folder=env.SHOTS||'/tmp/nit-recon/gallery';
mkdirSync(folder,{recursive:true});
const looks=Array.from(readFileSync('src/experience/seasons.js','utf8').split('export const WEATHER')[0].matchAll(/\{id:'([^']+)'/g),m=>m[1]);
const stylesOnly=process.argv.includes('--styles');
const items=stylesOnly?[]:looks.map(theme=>['look-'+theme,theme,{x:87,z:-54,y:20.7,turn:351,pitch:-4.6,fov:50}]);
// A single eye-level composition for all four styles. The lake has
// canopy, stone, sky and reflected colour at the scale of a small card.
const lakeside={x:-332,z:593,y:1.62,turn:334,pitch:-5,fov:60};
for(const style of ART){
  items.push(['style-'+style.id,'native',lakeside,'clear',16.72,{art:style.id,date:'2026-06-10'}]);
}
if(!stylesOnly)for(const [id,t,h] of [[19,78,17],[4,63,18.5],[9,103,19.3],[12,84,15.4],[21,2,8.6],[1,62,18.6]]){
  const path=flights.find(f=>f.id===id).path;
  const [,x,y,z,turn,pitch]=path[Math.round(t/2)];
  items.push(['track-'+id,'native',{x,y,z,turn,pitch,fov:54},'clear',h]);
}
execFileSync(process.execPath,['tools/lookbook.mjs'],{stdio:'inherit',env:{...env,WIDTH:'648',HEIGHT:'376',QUALITY:env.QUALITY||'high',SHOTS:folder,VIEWS:JSON.stringify(items)}});
for(const [id] of items){
  const size=id.startsWith('style')?'320x174^':id.startsWith('track')?'412x226^':'240x142^';
  execFileSync('magick',[folder+'/'+id+'.jpg','-resize',size,'-quality','82','public/art/'+id+'.webp']);
}
