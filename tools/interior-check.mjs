import {start} from './browser.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
const dir=process.env.SHOTS||'/tmp/nit-recon/rooms';
mkdirSync(dir,{recursive:true});
const tiny=!!process.env.FULL;
const {page,browser,errors}=await start({width:tiny?384:1060,height:tiny?254:596,query:'step&quality='+(tiny?'low':'medium')+'&view=first'});
const fails=[];
try{
 const stats=await page.evaluate(async()=>{
  let a=window.__tg; await a.field.materialsReady;
  let entries=a.directory.entries,handles={};
  for(const e of entries)for(const space of e.spaces)handles[space]??=e.label;
  return {nulls:entries.filter(e=>!e.arrival).map(e=>e.label),
    list:entries.map(e=>e.label),hostels:[...new Set(entries.filter(e=>e.profile).map(e=>e.id))],handles};
 });
 console.log('No arrival',stats.nulls,'hostels',stats.hostels.length,'kinds',Object.keys(stats.handles).length);
 const view=async (entry,settings,tag,kitTest=false)=>{
  const result=await page.evaluate(async({entry,settings,tag,kitTest,tiny})=>{
   const a=window.__tg,i=a.indoor;
   if(!i.enter(entry,settings))throw Error(entry+' failed');
   const k=i.kit;
   if(tag||!tiny){
     a.climate.theme(['wing','mess'].includes(i.current.space)?'gold':'native');
     a.tick(.05);a.tick(.05);
   }
   const fails=[];
   let sceneStats={...a.frame.stats};
   if(!i.free(a.player.x,a.player.z))fails.push(entry+' '+i.key+' blocked at '+[a.player.x,a.player.z]);
   if(kitTest&&k?.rooms){
     for(const room of k.rooms){
       const {x,z}=k.aimFor(room.num);
       for(let cx=0;cx<=Math.abs(x)+.82;cx+=.083){
         if(!i.free(cx*room.side,z)){fails.push(entry+' '+i.key+' '+room.id+' blocked at '+[cx,z]);break;}
       }
     }
   }
   const img=tag?a.renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1]:null;
   const details=[i.key,i.current.sections.length,k?.rooms?.length||0];
   if(kitTest)i.leave();
   return {fails,details,sceneStats,img};
  },{entry,settings,tag,kitTest,tiny});
  if(result.img)writeFileSync(dir+'/'+tag+'.jpg',Buffer.from(result.img,'base64'));
  fails.push(...result.fails);return result;
 };
 if(tiny){
   let total=0,sites=0,floors=0;
   for(const label of stats.list){
     const res=await view(label,{},null,true);
     sites++;
     if(sites%25===0)console.log(sites+' sites tested');
   }
   for(const hostel of stats.hostels){
     const head=await view(hostel,{section:0},null,true);total+=head.details[2];floors++;
     for(let i=1;i<head.details[1];i++){
       const next=await view(hostel,{section:i},null,true);
       total+=next.details[2];floors++;
     }
     console.log(hostel,head.details[1],total,await page.evaluate(()=>window.__tg.renderer.info.memory));
   }
   console.log({total,sites,floors});
 }else{
   for(const [space,entry] of Object.entries(stats.handles)){
     const res=await view(entry,{space},space);
     console.log(entry,space,res.sceneStats.calls,res.sceneStats.triangles);
   }
   for(const h of stats.hostels) {
     const res=await view(h,{},h,true);
     await view(h,{room:h==='h10'?138:8},h+'-room',true);
     console.log(h,res.details[1]);
   }
   const test=await page.evaluate(()=>{
     const a=window.__tg,i=a.indoor;
     let problems=[];
     a.setThird(false);
     for(const view of [false,true]){
        a.setThird(view);
        for(const entry of a.directory.entries.filter(e=>e.profile)){
          const id=entry.id;
          i.enter(id);
          const k=i.kit, start={...a.player};
          const r=k.rooms[1],dt=1/30;
          for(let j=0;j<50;j++)i.update(dt);
          a.input.keys.add('KeyW');
          for(let j=0;j<140&&a.player.z>r.z+.21;j++)i.update(dt);
          a.input.release();
          for(let j=0;j<27;j++)i.update(dt);
          a.player.yaw=-Math.PI*.5*r.side;
          const act=i.prompt()?.title;
          i.interact();
          for(let j=0;j<15;j++)i.update(dt);
          a.input.keys.add('KeyW');
          for(let j=0;j<31;j++)i.update(dt);
          a.input.release();
          if(!r.open||i.current.room!==r||a.player.x*r.side<2.42)problems.push({id,view,x:a.player.x,dz:a.player.z-r.z,act,room:i.current.room?.id});
          a.input.keys.add('KeyS');
          for(let j=0;j<34;j++)i.update(dt);
          a.input.release();
          if(i.current.room||Math.abs(a.player.x)>.75)problems.push({id,view,returnX:a.player.x,room:i.current.room?.id});
          i.leave();
        }
     }
     return problems;
   });
   console.log('Movement failures',test);fails.push(...test);
 }
 console.log('Issues',fails.length, fails.slice(0,9),'console errors',errors.length);
 if(fails.length||errors.length||stats.nulls.length)process.exitCode=1;
}finally{await browser.close()}
