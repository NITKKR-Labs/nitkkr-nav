// Walk Kalpana Chawla's inclined approach in both directions, across the
// join, under the canopy and between each rail. No position changes after
// setting down. The simulation, camera and collision queries all run.
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
const output=process.env.SHOTS;
if(output)mkdirSync(output,{recursive:true});
const {browser,page,errors}=await start({query:'step&nopad&dpr=1&quality=medium',width:984,height:540});
try{
  const report=await page.evaluate(()=>{
    const a=window.__tg,p=a.player;
    a.climate.hour(10.23);
    const render=a.renderer.render;
    a.renderer.render=()=>{};
    const yaw=82*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw),drives=[];
    const world=(x,z)=>[-254.56+x*c+z*s,262.96-x*s+z*c];
    const pos=()=>[(p.x+254.56)*c-(p.z-262.96)*s,(p.x+254.56)*s+(p.z-262.96)*c];
    const idle={move:{x:0,y:0},walk:true,sprint:false,strafe:false,jump:false,look:{x:0,y:0},zoom:0,device:'keyboard'};
    for(const third of [true,false]){
      a.setThird(third);
      for(const dir of [1,-1]){
        const start=dir>0?5.22:12.94;
        const line=-2.548;
        a.input.override=()=>idle;
        a.arriveAt(...world(start,line),dir>0?8:188,dir>0?.27:.03);
        for(let i=0;i<22;i++)a.tick(1/30);
        let n=0,maxJump=0,drift=0,top=0,mid=0,block=0;
        let [x,z]=pos(),last=p.y;
        while((dir>0?x<12.32:x>5.79)&&n<230){
          const [tx,tz]=world(x+dir,line);
          p.yaw=Math.atan2(p.x-tx,p.z-tz);
          if(third)a.follow.yaw=p.yaw+Math.PI;
          a.input.override=()=>({...idle,move:{x:0,y:.78}});
          a.tick(1/30);n++;
          [x,z]=pos();
          drift=Math.max(drift,Math.abs(z-line));
          top=Math.max(top,p.y);
          maxJump=Math.max(maxJump,Math.abs(last-p.y));last=p.y;
          if(x>8.98&&x<9.23)mid=p.y;
          if(a.eyeAmong()==='solid')block++;
        }
        drives.push({third,dir,x,z,maxJump,drift,mid,top,end:p.y,block,n});
      }
    }
    a.renderer.render=render;
    return drives;
  });
  console.log(report);
  if(output)for(const [id,x,z,y,turn,pitch]of [
    ['from-landing',-255.98,257,1.57,7,-17],
    ['ramp',-252.45,250.21,1.4,220,-7],
    ['lawn',-223.3,270.92,2.13,287,9.8],
  ]){
    const pic=await page.evaluate(view=>{
      const a=window.__tg;a.view=view;
      for(let i=0;i<4;i++)a.tick(.037);
      return a.canvas.toDataURL('image/jpeg',.97).split(',')[1];
    },{x,z,y,turn,pitch,fov:54});
    writeFileSync(output+'/'+id+'.jpg',Buffer.from(pic,'base64'));
  }
  await checkContext(page,'side approach');
  for(const d of report){
    assert.ok(d.n<230&&d.top>.237&&d.top<.35&&d.mid>.10&&d.mid<.21,'Surface '+JSON.stringify(d));
    assert.ok(d.maxJump<.053&&d.drift<.18,'Walking '+JSON.stringify(d));
    assert.equal(d.block,0);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
