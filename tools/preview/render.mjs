// Offline showcase. Start a local production server first. SAMPLE=1 renders
// contact sheets. ONLY=arrival,lake etc. regenerates individual clips.
import {start} from '../browser.mjs';
import {checkContext} from '../arch-context.mjs';
import {shots,fps} from './shots.mjs';
import {installCamera} from './camera.mjs';
import {mkdirSync,writeFileSync,renameSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const e=process.env;
const out=e.SHOTS||'.cache/reel',width=e.SAMPLE?832:Number(e.WIDTH||1440);
mkdirSync(out,{recursive:true});
const requested=e.ONLY?.split(',');
const list=shots.filter(s=>!requested||requested.includes(s.id));
if(!list.length)throw Error('Select a scene in tools/preview/shots.mjs');
const {browser,page,errors}=await start({query:'step&nopad&view=first&hour=12&dpr=1&quality='+(e.QUALITY||'high'),width,height:width*9/16});
try{
  await page.evaluate(installCamera,fps);
  for(const s of list.sort((a,b)=>(a.at??Infinity)-(b.at??Infinity))){
    const then=Date.now();
    const where=await page.evaluate(s=>window.take.setup(s),s);
    const path=out+'/'+s.id;
    const stills=[0,Math.floor(s.count/2),s.count-1];
    if(s.styles)stills.push(...s.styles.map((_,i)=>Math.floor((i+.5)*s.count/s.styles.length)));
    const encoder=!e.SAMPLE&&spawn('ffmpeg',['-v','error','-y','-threads','2','-r',String(fps),'-f','image2pipe',
      '-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','16',
      '-preset','medium','-threads','3','-movflags','+faststart',path+'.tmp.mp4'],{stdio:['pipe','ignore','inherit']});
    const result=encoder&&once(encoder,'exit');
    try{
      for(let n=0;n<s.count;n++){
        if(!encoder&&!stills.includes(n))continue;
        const jpg=Buffer.from(await page.evaluate(n=>window.take.frame(n),n),'base64');
        if(encoder&&!encoder.stdin.write(jpg))await once(encoder.stdin,'drain');
        if(stills.includes(n))writeFileSync(path+'-'+String(n).padStart(3,'0')+'.jpg',jpg);
      }
      await checkContext(page,s.id);
      const cues=await page.evaluate(()=>window.take.finish());
      writeFileSync(path+'.json',JSON.stringify(cues));
      if(encoder){
        encoder.stdin.end();
        const [code]=await result;
        if(code)throw Error('Encoding '+s.id+' failed');
        renameSync(path+'.tmp.mp4',path+'.mp4');
      }
      console.log(s.id,where.inside||'',where.quality+' calls',cues.length+' cues',(Date.now()-then)*.001+'s');
      if(errors.length)throw Error(errors.join('\n'));
    }catch(error){if(encoder)encoder.kill();throw error}
  }
}finally{await browser.close()}
