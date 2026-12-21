// Walking and room stress check. Use MOBILE=1 for the phone viewport.
// All browsers and guests in this test use a fresh loopback server.
import {createServer} from 'vite';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {COURTS} from '../src/campus/architecture/sports-layout.js';
import {start} from './browser.mjs';
const out=process.env.OUT??'/tmp/nit-social';
const mobile=process.env.MOBILE==='1';
await mkdir(out,{recursive:true});
const host=await createServer({cacheDir:out+'/walk-cache',logLevel:'error',
  server:{host:'127.0.0.1',port:5351,strictPort:false,hmr:false}});
await host.listen();
const url='http://127.0.0.1:'+host.httpServer.address().port+'/';
let browser;
try {
  const a=await start({url,query:'step&nopad&dpr=1&quality='+(mobile?'low':'medium'),mobile,
    width:mobile?390:1280,height:mobile?844:720});
  browser=a.browser;
  const {page,errors}=a;
  await page.evaluate(p=>{window.pitchCentre=[p.x,p.z,0];},COURTS.football);
  const snap=id=>page.screenshot({path:out+'/walk-'+(mobile?'mobile-':'')+id+'.jpg',type:'jpeg',quality:92});
  console.log('Load',await page.evaluate(async()=>{
    const a=window.__tg;
    document.body.classList.add('playing');
    const gl=a.renderer.getContext(),info=a.renderer.info;
    const pixel=new Uint8Array(4);
    window.draw=(n=1)=>{for(let k=0;k<n;k++)a.tick(1/30);};
    const sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    window.bench=(crowd,frames=16)=>{
      a.social.setCrowd(crowd);
      draw(4);sync();
      const was=info.autoReset;info.autoReset=false;
      const t=performance.now();
      const times=[];
      for(let k=0;k<frames;k++){
        info.reset();
        const t0=performance.now();
        draw();
        times.push(performance.now()-t0);
      }
      sync();
      const elapsed=performance.now()-t;
      info.autoReset=was;
      const actor=a.social.stats();
      const then=performance.now();
      for(let k=0;k<140;k++)a.social.update(1/60,{visible:a.isThird(),yaw:a.walker.yaw,speed:a.walker.speed});
      const actorsCPU=(performance.now()-then)/140;
      return {crowd,actor,ms:elapsed/frames,fps:frames*1000/elapsed,actorsCPU,
        median:times.sort((x,y)=>x-y)[Math.floor(frames/2)],
        calls:info.render.calls,tris:info.render.triangles,mem:info.memory,programs:info.programs.length,error:gl.getError()};
    };
    window.pose=()=>({
      x:a.player.x,y:a.player.y,z:a.player.z,yaw:a.player.yaw,pitch:a.player.pitch,speed:a.walker.speed,
      mode:a.walker.mode,ground:a.player.onGround,third:a.isThird(),
      touching:a.eyeAmong(),visible:a.social.stats().visible,
    });
    draw(5);
    return {third:a.isThird(),version:gl.getParameter(gl.VERSION),places:a.places.list.length,seed:pose()};
  }));
  const profile=async (name,crowd=true)=>{
    const r=await page.evaluate(on=>bench(on),crowd);
    console.log(name,JSON.stringify(r));
    assert.equal(r.error,0);
  };
  await profile('Spawn');
  await profile('Solo',false);
  await page.evaluate(()=>{const a=__tg;a.social.setCrowd(true);a.arriveAt(...window.pitchCentre);draw(3);});
  const walk=await page.evaluate(()=>{
    const a=__tg, p=a.player;
    const old=a.frame.render;
    const result={};
    // The same game clock and physics, with rendering omitted between samples.
    a.frame.render=()=>{};
    try {
      const blocked=[],invalid=[],eyes=[];
      for(const place of a.places.list){
        if(!place.arrive)continue;
        const {x,z}=place.arrive;
        if(!a.canStand(x,z))blocked.push(place.id);
        a.places.goTo(place.id);
        draw(4);
        if(Math.hypot(p.x-x,p.z-z)>0.8 || p.y>0.45 || !Number.isFinite(p.x+p.y+p.z))invalid.push([place.id,p.y]);
        const hit=a.eyeAmong();
        if(hit)eyes.push([place.id,hit]);
      }
      const suggestions={};
      for(const id of blocked){
        const {x,z,face}=a.places.list.find(p=>p.id===id).arrive;
        const rad=face*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
        const candidates=suggestions[id]=[];
        for(const back of [0,2,4,6,8,10])for(const side of [0,-2,2,-4,4,-6,6,-9,9]){
          const px=Math.round(x-back*s+side*c),pz=Math.round(z+back*c+side*s);
          if(candidates.length>=6 || !a.canStand(px,pz))continue;
          a.arriveAt(px,pz,face);
          draw(4);
          if(!a.eyeAmong() && p.y<0.25)candidates.push([px,pz,face,a.landAt(px,pz)]);
        }
      }
      Object.assign(result,{blocked,invalid,eyes,suggestions});
      result.speed={};
      const override=a.input.override;
      for(const third of [true,false]){
        a.setThird(third);
        for(const sprint of [false,true]){
          a.arriveAt(...window.pitchCentre);
          a.input.override=()=>({move:{x:0,y:1},look:{x:0,y:0},walk:false,sprint,strafe:false,jump:false,zoom:0,device:'keyboard'});
          draw(75);
          const z=a.player.z;
          draw(30);
          result.speed[(third?'third':'first')+(sprint?'Sprint':'Walk')]=+(z-a.player.z).toFixed(2);
        }
      }
      a.input.override=override;a.setThird(true);
    }finally{a.frame.render=old;}
    a.arriveAt(...window.pitchCentre);draw(4);
    return {...result,start:pose()};
  });
  console.log('Destinations',JSON.stringify(walk));
  assert.deepEqual(walk.blocked,[]);
  assert.deepEqual(walk.invalid,[]);
  assert.deepEqual(walk.eyes,[]);
  assert(walk.speed.firstSprint>walk.speed.firstWalk+0.3);
  assert(walk.speed.thirdSprint>walk.speed.thirdWalk+0.3);
  const sample=async (id,n=15)=>{
    const p=await page.evaluate(count=>{draw(count);return pose();},n);
    console.log(id,JSON.stringify(p));
    assert(Number.isFinite(p.x+p.y+p.z+p.yaw+p.pitch));
    return p;
  };
  if(!mobile){
    await page.keyboard.down('w');
    const walkEnd=await sample('Walk',27);
    await page.keyboard.down('Shift');
    const runEnd=await sample('Sprint',24);
    await page.keyboard.up('Shift');await page.keyboard.up('w');
    assert(walkEnd.z<walk.start.z-1);
    assert(runEnd.z<walkEnd.z-2);
    await sample('Settle',12);
    await page.keyboard.press('v');
    const first=await sample('First',2);
    assert(!first.third);
    await page.keyboard.down('d');
    const step=await sample('Strafe',18);
    assert(step.x>first.x+0.4);
    await page.keyboard.up('d');
    await page.keyboard.press('Space');
    const jump=await sample('Jump',9);
    assert(!jump.ground);
    await sample('Land',25);
    await page.mouse.move(480,300);await page.mouse.down({button:'right'});
    await page.mouse.move(520,309,{steps:4});await page.mouse.up({button:'right'});
    await sample('Look',1);
    await page.keyboard.press('v');
    await sample('Third',2);
    const textField=await page.evaluate(()=>{
      const el=document.body.appendChild(document.createElement('input'));
      el.id='qa-name';el.focus();return pose();
    });
    await page.keyboard.type('Vita');
    const afterTyping=await sample('Typing',1);
    console.log('shortcut fired while typing',textField.third!==afterTyping.third);
    assert.equal(textField.third,afterTyping.third);
    await page.evaluate(()=>document.getElementById('qa-name').remove());
  }else{
    const pointer=(kind,id,x,y)=>page.dispatchEvent('#view',kind,{pointerType:'touch',pointerId:id,clientX:x,clientY:y});
    await pointer('pointerdown',10,72,674);await pointer('pointermove',10,72,604);
    const walking=await sample('Touch walk',23);
    assert(walking.z<walk.start.z-1);
    await pointer('pointerdown',11,282,599);await pointer('pointermove',11,334,588);
    await pointer('pointerup',11,334,588);
    const turned=await sample('Touch look',5);
    assert(Math.abs(turned.yaw-walking.yaw)>0.04);
    if(await page.locator('#run').count())await page.locator('#run').dispatchEvent('pointerdown',{pointerType:'touch',pointerId:12});
    await sample('Touch run',24);
    await pointer('pointercancel',10,72,604);
    await sample('Touch release',17);
  }
  await page.evaluate(async()=>{
    const a=__tg;
    a.setThird(true);a.arriveAt(...window.pitchCentre);draw(4);
    a.social.join({name:'Captain',room:'STRESS-73'});
    const {createSession}=await import('/src/social/session.js');
    const {COLORS}=await import('/src/social/protocol.js');
    window.guests=Array.from({length:15},(_,i)=>{
      const player={x:window.pitchCentre[0]+((i%5)-2)*2.95,y:0,z:window.pitchCentre[1]-3-Math.floor(i/5)*5,yaw:Math.PI};
      const s=createSession({player});
      s.join({name:'Guest '+(i+1),room:'STRESS-73',color:COLORS[(i+1)%8]});
      return s;
    });
  });
  await page.waitForFunction(()=>__tg.social.getPeers().length===15);
  await profile('Full room');
  const collisions=await page.evaluate(()=>{
    const a=__tg;
    const labels=a.social.group.children.filter(o=>o.name==='Friend label' && o.visible).map(o=>{
      const p=o.position.clone().applyMatrix4(a.camera.matrixWorldInverse);
      const m=a.camera.projectionMatrix.elements,d=-p.z;
      p.applyMatrix4(a.camera.projectionMatrix);
      return {x:p.x,y:p.y,w:m[0]*o.scale.x*0.5/d,h:m[5]*o.scale.y*0.5/d};
    });
    return labels.filter((p,i)=>labels.some((q,j)=>i<j && Math.abs(q.x-p.x)<q.w+p.w && Math.abs(q.y-p.y)<q.h+p.h)).length;
  });
  assert.equal(collisions,0);
  await snap('room');
  console.log('Clean',await page.evaluate(()=>{
    guests.forEach(g=>g.dispose());__tg.social.leave();draw(3);
    return {names:__tg.social.group.children.filter(o=>o.name==='Friend label').length,stats:__tg.social.stats()};
  }));
  assert.equal(errors.length,0);
}finally{await browser?.close();await host.close();}
