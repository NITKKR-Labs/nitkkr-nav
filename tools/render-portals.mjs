import {PORTALS} from '../src/experience/portals.js';
import {mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const {env}=process;
const folder=env.SHOTS||'/tmp/nit-recon/portals';
const items=PORTALS.filter(o=>!env.ONLY||env.ONLY.split(',').includes(o.id));
mkdirSync(folder,{recursive:true});
const views=items.map(({id,theme,view,weather,hour,date})=>[id,theme,view,weather,hour,{date}]);
execFileSync(process.execPath,['tools/lookbook.mjs'],{stdio:'inherit',env:{...env,WIDTH:env.WIDTH||2240,HEIGHT:env.HEIGHT||1400,QUALITY:env.QUALITY||'ultra',SHOTS:folder,VIEWS:JSON.stringify(views)}});
for(const {id,focus} of items){
  const path=folder+'/'+id+'.jpg',dst='public/art/'+id;
  const resize=['-resize','1920x1200>','-quality','87','-define','webp:method=5'];
  execFileSync('magick',[path,...resize,dst+'.webp']);
  execFileSync('magick',[path,'-resize','205x175^','-crop','205x175+'+Math.round(.75*focus)+'+0','+repage','-quality','80',dst+'-sm.webp']);
}
