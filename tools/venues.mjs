import {start} from './browser.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const out=process.env.SHOTS||'/tmp/nit-recon/venues';
mkdirSync(out,{recursive:true});
const {browser,page,errors}=await start({width:1080,height:608});
try{
  for(const third of [false,true]){
    const status=await page.evaluate(third=>{
      const a=window.__tg;
      a.setThird(third);a.ui.travel('oat');
      const open=a.indoor.enter('oat')||a.indoor.enter('B10');
      for(let t=0;t<12;t++)a.tick(.033);
      const {x,z}=a.player;
      const stands=a.seating.seats.filter(s=>s.x>122&&s.x<188&&s.z>95&&s.z<171&&s.y>.8).length;
      return {open,stands,blocked:a.eyeAmong(),x,z,image:a.canvas.toDataURL('image/jpeg',.9).split(',')[1]};
    },third);
    const {image,...report}=status;
    console.log('OAT viewing point',third,report);
    writeFileSync(out+'/oat-'+(third?'3p':'1p')+'.jpg',Buffer.from(image,'base64'));
    if(status.open||status.blocked||status.stands)errors.push('OAT access or arrival');
  }
  for(const id of ['jubilee-hall'])for(const third of [false,true]){
    for(const index of [0,1,2]){
      const data=await page.evaluate(async({id,third,index})=>{
        const a=window.__tg,i=a.indoor;
        if(index===0){
          a.setThird(third);a.ui.travel(id);a.ui.enter(id);
        }else if(!i.interact())throw Error('No action at '+id+' '+index);
        for(let j=0;j<11;j++)a.tick(.05);
        const p=a.player,c=a.camera.position;
        return {p:[p.x,p.y,p.z],c:[c.x,c.y,c.z],inside:i.key,channel:i.channel,blocked:a.eyeAmong(),prompt:i.prompt()?.title,
          image:a.canvas.toDataURL('image/jpeg',.91).split(',')[1]};
      },{id,third,index});
      const {image,...stats}=data;
      writeFileSync(out+'/'+id+'-'+(third?'3p':'1p')+'-'+index+'.jpg',Buffer.from(image,'base64'));
      if(!data.inside||data.channel||data.blocked||!data.prompt)errors.push('unexpected state '+id);
      console.log(id,third,index,JSON.stringify(stats));
    }
    const left=await page.evaluate(()=>{
      const a=window.__tg;
      if(a.indoor.current.entry.label==='A28'){
        a.indoor.change({space:'lobby'});a.tick(.03);
        if(!a.indoor.streamed)throw Error('Missing lobby');
        a.indoor.change({space:'theatre'});a.tick(.03);
      }
      a.indoor.leave();a.tick(.03);
      return {key:a.indoor.key,y:a.player.y,blocked:a.eyeAmong()};
    });
    if(left.key||left.blocked)errors.push('bad exit '+id);
  }
  if(errors.length){console.error(errors);process.exitCode=1;}
}finally{await browser.close();}

