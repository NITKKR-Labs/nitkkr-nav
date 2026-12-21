// Exercise the actual streamed mess halls. The time-of-day changes and
// camera closeups use the same seats and trays as a visitor sees.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'vite';
import {start} from './browser.mjs';

const mobile=!!process.env.MOBILE;
const output=process.env.OUT||'/tmp/nit-social/dining';
await mkdir(output,{recursive:true});
const server=await createServer({cacheDir:output+'/cache',logLevel:'error',
  server:{host:'127.0.0.1',port:0,hmr:false}});
await server.listen();
const url='http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try{
  const opened=await start({url,mobile,width:mobile?390:1192,height:mobile?844:704,
    query:'step&nopad&dpr=1&quality='+(mobile?'low':'high')});
  browser=opened.browser;
  const {page,errors}=opened;
  const snap=id=>page.screenshot({path:output+'/'+id+'.jpg',type:'jpeg',quality:94});
  await page.evaluate(async low=>{
    const a=window.__tg;
    const {diningGroup}=await import('/src/social/diners.js');
    const {createSession}=await import('/src/social/session.js');
    const {roomTextures}=await import('/src/indoors/kit.js');
    document.body.classList.add('playing');
    a.setThird(false);a.social.setCrowd(true);
    a.climate.weather('clear');
    const venue=a.indoor,social=a.social;
    let group,focus,at=0;
    const tick=dt=>{a.tick(dt);at+=dt;};
    const draw=dt=>{
      at+=dt;
      social.update(dt,{visible:false,hideNames:true,indoor:venue.channel});
      a.field.uniforms.uCamPos.value.copy(a.camera.position);
      a.frame.render(a.scene,a.camera);
      return social.stats();
    };
    window.mess=async(id,hour)=>{
      a.climate.hour(hour);
      if(!venue.enter(id,{space:'mess'}))throw Error('Cannot enter '+id);
      await roomTextures(a.field).ready.value;
      at=0;
      tick(.02);tick(.02);tick(.02);
      group=diningGroup(venue.kit,low);
      focus=group.find(p=>p.meal.fed)??group[0];
      const stats=social.stats();
      return {id,key:venue.key,seats:venue.kit.seats.length,trays:venue.kit.meals?.length??0,
        fed:group.filter(g=>g.meal.fed).length,planned:group.length,visible:stats.diners,
        full:stats.full,error:a.renderer.getContext().getError()};
    };
    window.tableView=(phase,mode)=>{
      const {x,z,yaw,meal}=focus;
      const side=Math.sign(x);
      const c=a.camera;
      c.fov=mode==='pair'?58:46;c.updateProjectionMatrix();
      c.position.set(x-side*(mode==='pair'?1.69:1.171),mode==='pair'?1.492:1.316,
        z+Math.cos(yaw)*(mode==='pair'?.791:.642));
      c.lookAt(x,mode==='pair'?.87:1.062,z+Math.cos(yaw)*(mode==='pair'?.763:.176));
      c.updateMatrixWorld();
      const shift=(phase-at/meal.period-meal.offset)%1;
      const stats=draw((shift<0?1+shift:shift)*meal.period);
      return {diners:stats.diners,visible:stats.visible,error:a.renderer.getContext().getError()};
    };
    window.claim=()=>{
      const {x,z,seat}=focus;
      Object.assign(a.player,{x,y:0,z:z+Math.cos(seat.yaw)*.618,yaw:seat.yaw,vx:0,vz:0});
      const accepted=social.sit(seat);
      tick(.02);
      const seated=social.getState().seat;
      const m=new a.THREE.Matrix4();
      let occupants=0;
      for(const mesh of social.group.children.slice(0,3))for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m);
        if(Math.hypot(x-m.elements[12],z-m.elements[14])<.16)occupants++;
      }
      social.sit(null);
      return {accepted,seated,occupants};
    };
    window.connectAtTable=()=>{
      const {x,z,seat}=focus;
      const player={x,y:0,z:z+Math.cos(seat.yaw)*.636,yaw:seat.yaw};
      const other=createSession({player});
      other.update({indoor:venue.channel});
      const room='MESS-TRIAL';
      social.join({name:'Isha',room});
      other.join({name:'Dev',room});
      window.other=other;
      window.otherSeat=()=>{
        if(!other.sit(seat))throw Error('Remote seat request rejected');
        other.update({indoor:venue.channel});
      };
      window.occupants=()=>{
        const stats=window.tableView(.324,'pair');
        const m=new a.THREE.Matrix4();
        let count=0;
        for(const mesh of social.group.children.slice(0,3)){
          for(let i=0;i<mesh.count;i++){
            mesh.getMatrixAt(i,m);
            if(Math.hypot(x-m.elements[12],z-m.elements[14])<.16)count++;
          }
        }
        return {...stats,count};
      };
    };
    window.changeService=(hour,enabled)=>{
      social.setCrowd(enabled);a.climate.hour(hour);
      tick(.03);
      const before=social.stats().diners;
      for(let i=0;i<6;i++)draw(.25);
      return {before,after:social.stats().diners};
    };
  },mobile);
  const rooms=process.env.HALLS?.split(',')??[...Array.from({length:11},(_,i)=>'h'+(i+1)),'gh1','gh2','gh3','gh4'];
  for(const [i,id] of rooms.entries()){
    const report=await page.evaluate(([key,hour])=>window.mess(key,hour),[id,[8.08,13.25,19.84][i%3]]);
    console.log('hall',JSON.stringify(report));
    assert.match(report.key,/-mess:/);
    assert.equal(report.error,0);
    assert.equal(report.planned,mobile?4:6);
    assert(report.visible>0,'No visible group at the entrance to '+id);
    assert(report.full<=(mobile?2:5));
    await snap(id);
    if(['h3','h8','gh3','gh4'].includes(id)){
      for(const [phase,mode] of [[.212,'pair'],[.226,'plate'],[.311,'lift'],[.354,'bite']]){
        const sample=await page.evaluate(args=>window.tableView(...args),[phase,mode]);
        assert.equal(sample.error,0);
        assert(sample.diners>=1);
        await snap(id+'-'+mode);
      }
    }
    const claim=await page.evaluate(()=>window.claim());
    assert(claim.accepted&&claim.seated,'The visitor could not sit at '+id);
    assert(claim.occupants<=1,'A seated visitor had a duplicate at '+id);
  }
  await page.evaluate(()=>window.mess('h3',13.13));
  const changes=[];
  for(const args of [[11,true],[13,true],[13,false],[19,true],[23,true]]){
    const count=await page.evaluate(a=>window.changeService(...a),args);
    changes.push(count);
    if(args[1]&&(args[0]===13||args[0]===19))assert(count.after>0);
    else assert.equal(count.after,0);
  }
  console.log('meal changes',changes);
  await page.evaluate(async()=>{await window.mess('h3',13.25);window.connectAtTable();});
  await page.waitForFunction(()=>window.__tg.social.getPeers().length===1&&window.other.getPeers().length===1,null,{timeout:6400});
  await page.evaluate(()=>window.otherSeat());
  await page.waitForFunction(()=>!!window.__tg.social.getPeers()[0]?.seat,null,{timeout:6400});
  const visitor=await page.evaluate(()=>window.occupants());
  console.log('peer dining',visitor);
  assert.equal(visitor.count,1);
  assert.equal(visitor.error,0);
  await snap('peer');
  await page.evaluate(()=>{window.other.leave();window.__tg.social.leave();});
  assert.equal(errors.length,0);
}finally{
  await browser?.close();
  await server.close();
}

