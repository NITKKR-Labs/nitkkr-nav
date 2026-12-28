// One private campus tab, no user location, WebSocket joins or public services.
import {createServer} from 'vite';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {start} from './browser.mjs';
const output=process.env.OUT || '/tmp/nit-social';
const mobile=process.env.MOBILE==='1';
await mkdir(output,{recursive:true});
const server=await createServer({cacheDir:output+'/ride-cache',logLevel:'error',
  server:{host:'127.0.0.1',port:5192,strictPort:false,hmr:false}});
await server.listen();
const url='http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try {
  const normal={width:1280,height:720},portrait={width:390,height:844};
  const opened=await start({url,mobile,...(mobile?portrait:normal),
    query:'step&hud&nopad&dpr=1&hour=15.5&quality='+(mobile?'low':'medium')});
  browser=opened.browser;
  const {page,errors}=opened;
  const snap=async name=>page.screenshot({path:output+(mobile?'/touch-ride-':'/ride-')+name+'.jpg',type:'jpeg',quality:92});
  await page.evaluate(()=>{
    const a=window.__tg;
    document.body.classList.add('playing');
    a.social.setCrowd(false);
    a.setThird(true);
    a.tick(1/30);
  });
  await snap('start');
  if(mobile){
    await page.locator('#burger').tap({timeout:3500});
    await page.locator('#modal [data-act="cycle"]').tap({timeout:3500});
  }
  else await page.keyboard.press('y');
  const initial=await page.evaluate(()=>{
    const a=window.__tg;
    const start=[a.player.x,a.player.z],mounted=a.cycle.active;
    a.tick(1/30);
    const {skeleton}=a.wanderer.man;
    const rider=a.social.group.children[0];
    const {data,width}=rider.material.uniforms.tPeople.value.image;
    const pivot=new a.THREE.Vector3(0,.34,.622),axis=new a.THREE.Vector3(0,.53,-.132).normalize();
    const wrists=['hand_l','hand_r'].map((name,k)=>{
      const i=skeleton.bones.findIndex(j=>j.name===name);
      const rest=new a.THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[i].clone().invert());
      return {i,rest,goal:new a.THREE.Vector3(k===0?.251:-.251,1.151,.311)};
    });
    // Read the palette that is actually going to the GPU, including the
    // first-person cutaway. Both wrists should follow the fork in either view.
    window.rideFor=(seconds,x=0,y=1)=>{
      const cmd={move:{x,y},look:{x:0,y:0},device:'keyboard',sprint:true};
      for(let i=0;i<seconds*60;i++)a.cycle.update(1/60,cmd,{third:a.isThird()});
      a.tick(1/30);
      const bike=a.player.bikePose;
      const row=rider.geometry.getAttribute('aTraits').getW(0);
      const offset=4*width*row;
      const grip=wrists.map(({i,rest,goal})=>{
        const frame=new a.THREE.Matrix4().fromArray(data,offset+16*i);
        const at=rest.clone().applyMatrix4(frame).sub(pivot).applyAxisAngle(axis,-bike.steer).add(pivot);
        return at.distanceTo(goal);
      });
      const valid=rider.count>0&&width===4*(skeleton.bones.length+8)&&
        data.subarray(offset,offset+4*width).every(Number.isFinite);
      return {stats:a.social.stats(),bike,ride:a.cycle.state,point:[a.player.x,a.player.z],grip,valid};
    };
    return {start,mounted,...window.rideFor(.1)};
  });
  console.log('At start',initial);
  await snap('mount');
  assert(initial.mounted);
  assert.equal(initial.stats.cycles,1);
  const moved=await page.evaluate(()=>window.rideFor(2.2));
  console.log('Moving',moved);
  await snap('ride');
  console.log('Speed badge',await page.locator('#cycle').evaluate(el=>{
    const m=getComputedStyle(el);
    return [el.innerText,m.color,m.backgroundColor];
  }));
  const first=await page.evaluate(()=>{window.__tg.setThird(false);return window.rideFor(.18,-1);});
  await snap('first');
  console.log('At handlebars',first);
  assert(first.bike.first);
  if(mobile){
    const stop=page.locator('#brake');
    await stop.dispatchEvent('pointerdown',{pointerId:81,pointerType:'touch'});
    const braked=await page.evaluate(()=>window.rideFor(.35));
    await stop.dispatchEvent('pointerup',{pointerId:81,pointerType:'touch'});
    assert(braked.ride.braking && braked.ride.speed<first.ride.speed);
    await snap('brake');
  }
  await page.setViewportSize(mobile?normal:portrait);
  await page.evaluate(()=>window.rideFor(.1));
  await snap('alt-first');
  const changed=await page.evaluate(()=>{window.__tg.setThird(true);return window.rideFor(.15);});
  await snap('alt-back');
  assert(!changed.bike.first);
  for(const stage of [initial,moved,first,changed]){
    assert(stage.valid&&stage.grip.every(gap=>gap<.008),'rendered grip '+stage.grip);
  }
  const off=await page.evaluate(()=>{const a=window.__tg;a.cycle.dismount();a.tick(1/30);return {speed:a.walker.speed,pose:a.player.bikePose,stats:a.social.stats()};});
  assert.equal(off.speed,0);
  assert.equal(off.pose,null);
  assert.equal(off.stats.cycles,0);
  assert(moved.ride.distance>3);
  await page.setViewportSize(mobile?portrait:normal);
  const ready=await page.evaluate(async()=>{
    const a=window.__tg;
    const {slalomCourse}=await import('/src/social/slalom.js');
    const gates=slalomCourse(a.start);
    a.ui.play('slalom');
    a.tick(1/30);
    // Aim a virtual stick at the next pair of cones. All steering, speed,
    // tyre travel and collisions use the same physics step as a person playing.
    window.rideGates=target=>{
      let lastRender=a.cycle.state.distance;
      for(let i=0;i<1600;i++){
        const s=a.cycle.state.slalom;
        if(!s || s.index>=target || s.phase==='result')break;
        const g=gates[s.index];
        const desired=Math.atan2(g.x-a.player.x,g.z-a.player.z);
        const yaw=a.player.bikePose.yaw-desired;
        const x=Math.atan2(Math.sin(yaw),Math.cos(yaw))*3.6;
        const length=Math.hypot(x,1);
        const cmd={move:{x:x/length,y:1/length},look:{x:0,y:0},device:'pad',sprint:true};
        a.cycle.update(1/30,cmd,{third:a.isThird()});
        if(a.cycle.state.distance-lastRender>18){
          lastRender=a.cycle.state.distance;
          a.tick(1/30);
        }
      }
      a.tick(1/30);
      return {...a.cycle.state,point:[a.player.x,a.player.z],hud:document.getElementById('challenge').innerText};
    };
    return a.cycle.state.slalom;
  });
  console.log('Slalom ready',ready);
  await snap('gates');
  assert.equal(ready?.phase,'ready');
  if(mobile){
    console.log('Touch controls',await page.evaluate(()=>['#challenge [data-act="endGame"]','#brake','#run','#stick'].map(id=>{
      const el=document.querySelector(id),rect=el?.getBoundingClientRect();
      const hit=rect&&document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
      return [id,rect?.width,rect?.height,!!el?.contains(hit)];
    })));
  }
  const second=await page.evaluate(()=>window.rideGates(1));
  await snap('sprint');
  console.log('Approaching boards',second);
  const result=await page.evaluate(()=>window.rideGates(12));
  if(result.slalom?.phase==='result'){
    await page.evaluate(async()=>{
      for(let i=0;i<10;i++)window.__tg.tick(1/30);
      const banner=document.querySelector('#challenge.result .points');
      await Promise.all(banner.getAnimations().map(a=>a.finished));
    });
  }
  await snap('finish');
  console.log('Result',result);
  assert.equal(result.slalom.phase,'result');
  assert.equal(result.slalom.passed,12);
  const centred=await page.locator('#challenge.result .points').evaluate(el=>{
    const r=el.getBoundingClientRect();
    return r.left>0 && r.right<innerWidth && Math.abs((r.left+r.right-innerWidth)*.5)<2;
  });
  assert(centred);
  if(mobile)await page.locator('#challenge [data-act="again"]').tap({timeout:4000});
  else await page.keyboard.press('r');
  const retry=await page.evaluate(()=>{const a=window.__tg;a.tick(1/30);return a.cycle.state.slalom;});
  assert.equal(retry.phase,'ready');assert.equal(retry.best,result.slalom.time);
  await page.keyboard.press('x');
  assert(await page.evaluate(()=>{const a=window.__tg;a.tick(1/30);return !a.cycle.active&&!a.cycle.state.slalom&&!a.scene.getObjectByName('Avenue slalom');}));
  assert.deepEqual(errors,[]);
  console.log('Passed');
}finally{
  await browser?.close();
  await server.close();
}
