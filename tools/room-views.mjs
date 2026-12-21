import {start} from './browser.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const out=process.env.SHOTS||'/tmp/nit-recon/inside',names=(process.env.ROOMS||'h1,h2,h3,h4,h5,h6,h7,h8,h9,h10,h11,gh1,gh2,gh3,gh4').split(',');
const mobile=!!process.env.MOBILE;
mkdirSync(out,{recursive:true});
const {browser,page,errors}=await start({width:mobile?390:Number(process.env.WIDTH)||1080,height:mobile?844:Number(process.env.HEIGHT)||620,mobile,
  query:'step&nopad&view=first&quality='+(process.env.QUALITY||(mobile?'low':'high'))});
try{
  const scenes=process.env.VIEWS?JSON.parse(process.env.VIEWS):names.map(id=>({id,room:['h10'].includes(id)?182:['h11'].includes(id)?253:8}));
  for(const s of scenes){
    const data=await page.evaluate(async opt=>{
      const a=window.__tg,i=a.indoor;
      await a.field.materialsReady;
      a.setThird(!!opt.third);
      if(!i.enter(opt.id,opt))throw Error('Missing interior '+opt.id);
      a.climate.theme(opt.theme||'native');
      if(opt.hour!=null)a.climate.hour(opt.hour);
      if(opt.weather)a.climate.weather(opt.weather);
      if(opt.look)Object.assign(a.player,opt.look);
      if(opt.forward){
        a.input.keys.add('KeyW');
        for(let j=0;j<opt.forward;j++)i.update(1/30);
        a.input.release();
      }
      for(let j=0;j<4;j++)a.tick(.05);
      if(opt.use){i.interact();for(let j=0;j<19;j++)i.update(1/30);a.tick(.05);}
      if(opt.view){a.view=opt.view;a.tick(.04);a.view=null;}
      const stats={id:opt.tag||i.key,calls:a.frame.stats.calls,tris:a.frame.stats.triangles,where:[a.player.x,a.player.y,a.player.z],prompt:i.prompt()?.title};
      const image=a.canvas.toDataURL('image/jpeg',.936).split(',')[1];
      i.leave();
      return {stats,image};
    },s);
    writeFileSync(out+'/'+(s.tag||s.id)+'.jpg',Buffer.from(data.image,'base64'));
    console.log(JSON.stringify(data.stats));
  }
  if(errors.length)process.exitCode=1;
}finally{await browser.close()}

