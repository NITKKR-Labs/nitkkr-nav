import {PORTALS,portalView} from '../src/experience/portals.js';
import {mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const {env}=process;
const folder=env.SHOTS||'/tmp/nit-recon/portals';
const items=PORTALS.filter(o=>!env.ONLY||env.ONLY.split(',').includes(o.id));
mkdirSync(folder,{recursive:true});

function render(portals,width,height,suffix=''){
  const views=portals.map(p=>[p.id+suffix,p.theme,portalView(p,width/height),p.weather,p.hour,{date:p.date,art:'real'}]);
  execFileSync(process.execPath,['tools/lookbook.mjs'],{stdio:'inherit',env:{...env,WIDTH:String(width),HEIGHT:String(height),QUALITY:env.QUALITY||'ultra',SHOTS:folder,VIEWS:JSON.stringify(views)}});
  for(const {id,focus} of portals){
    const src=folder+'/'+id+suffix+'.jpg',dst='public/art/'+id+suffix;
    execFileSync('magick',[src,'-resize',suffix?'1080x2340>':'1920x1200>','-quality',suffix?'89':'87','-define','webp:method=5',dst+'.webp']);
    if(suffix)continue;
    const left=Math.max(0,Math.round((175*width/height-205)*focus/100));
    execFileSync('magick',[src,'-resize','205x175^','-crop','205x175+'+left+'+0','+repage','-quality','82',dst+'-sm.webp']);
  }
}
render(items,env.WIDTH||2240,env.HEIGHT||1400);
const gate=items.filter(p=>p.id==='main-gate');
if(gate.length)render(gate,1080,2340,'-portrait');
