// Probe reachability from the closest free aisle, then use the real prompt.
// The walker must stay in free space while the avatar sits on a solid chair.
import {mkdirSync,writeFileSync} from 'node:fs';
import {start} from './browser.mjs';
const out=process.env.SHOTS;
if(out)mkdirSync(out,{recursive:true});
const mobile=Boolean(process.env.MOBILE);
const {browser,page,errors}=await start({width:mobile?390:958,height:mobile?844:555,mobile,
  query:'step&nopad&quality='+(mobile?'low':'high')});
const stops=[
 ['h1','wing'],['h7','wing'],['h11','wing'],['gh3','mess'],['gh4','mess'],['h8','mess'],
 ['B7','class'],['B13','class'],['B14','class'],['A25','seminar'],['B16','guest'],['B21','library'],['B35','cafe']
];
let passed=0;
if(process.env.LOOK)await page.evaluate(look=>{
  window.__tg.social.setStudent(true);
  window.__tg.social.setLook(look);
},JSON.parse(process.env.LOOK));
try{
  for(const [where,space] of stops)for(const third of [false,true]){
    const value=await page.evaluate(({where,space,third,out})=>{
      const a=window.__tg,{indoor:i,social:s,player:p}=a;
      a.setThird(third);
      if(!i.enter(where,{space,...(space==='wing'?{room:3}:{})}))throw Error('cannot enter '+where);
      const k=i.kit;
      a.tick(.04);a.tick(.04);
      const anchors=k.seats.slice().sort((u,v)=>Math.hypot(u.anchor.x-p.x,u.anchor.z-p.z)-Math.hypot(v.anchor.x-p.x,v.anchor.z-p.z));
      const fail=why=>({why,key:i.key,n:anchors.length,at:[p.x,p.y,p.z]});
      let found=null;
      search:for(const item of anchors){
        const {x,z,y,yaw}=item.anchor;
        for(let d=.578;d<=1.61;d+=.292)for(let t=0;t<=7;t++){
          const angle=yaw+Math.PI*t/4;
          const xx=x+d*Math.sin(angle),zz=z+d*Math.cos(angle);
          if(!i.free(xx,zz))continue;
          Object.assign(p,{x:xx,y:k.ground?.(xx,zz)??0,z:zz,yaw:angle,pitch:-.52});
          if(i.prompt()===item){found=item;break search;}
        }
      }
      if(!found)return fail('no usable chair');
      i.interact();
      for(let j=0;j<19;j++)i.update(.05);
      a.tick(.05);
      if(!s.getState().seat||i.prompt()?.title!=='Stand up')return fail('failed to sit');
      if(!i.free(p.x,p.z))return fail('entered solid');
      const {x,y,z}=a.camera.position;
      if(!third&&Math.abs(y-found.anchor.y-.798)>.035)return fail('eye height');
      const image=out?a.canvas.toDataURL('image/jpeg',.934).split(',')[1]:null;
      const info={key:i.key,n:anchors.length,third,seated:[found.anchor.x,found.anchor.y,found.anchor.z],camera:[x,y,z],image};
      if(third)i.interact();
      else{a.input.keys.add('KeyW');a.tick(.055);a.input.release();}
      if(s.getState().seat)return fail('failed to stand');
      i.leave();
      a.tick(.03);
      if(i.key||!a.canStand(p.x,p.z))return fail('blocked exit');
      return info;
    },{where,space,third,out:!!out});
    const {image,...info}=value;
    if(image)writeFileSync(out+'/'+where+'-'+(third?'3':'1')+'.jpg',Buffer.from(image,'base64'));
    if(value.why){console.log('FAIL',where,third,info);process.exitCode=1;}
    else{console.log('OK',where,third,value.n);passed++;}
  }
  if(errors.length)process.exitCode=1;
  console.log({passed,total:2*stops.length});
}finally{await browser.close();}

