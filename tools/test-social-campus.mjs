// End-to-end check: one real rendered campus tab and a second browser client in
// a lightweight tab. No device location, public server or third-party services.
import {createServer} from 'vite';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {start} from './browser.mjs';

const output=process.env.OUT || '/tmp/nit-social';
await mkdir(output,{recursive:true});
const server=await createServer({
  cacheDir:output+'/campus-cache',logLevel:'error',
  server:{host:'127.0.0.1',port:5338,strictPort:false,hmr:false},
  plugins:[{name:'social-second-peer',configureServer(s){
    s.middlewares.use((req,res,next)=>{
      if(req.url!=='/friends-test')return next();
      res.setHeader('Content-Type','text/html');
      res.end('<!doctype html><head><link rel="icon" href="data:,"></head>');
    });
  }}],
});
await server.listen();
const url='http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try {
  const opened=await start({url,query:'step&nopad&dpr=1&quality=medium&hour=15.5'});
  browser=opened.browser;
  const {page,errors}=opened;
  const test=await page.evaluate(async()=>{
    const a=window.__tg;
    const {createSocial}=await import('/src/social/index.js');
    document.body.classList.add('playing');
    const scene=a.scene;
    const started=performance.now();
    const self=a.social??createSocial({...a,solids:a.things.solids,trees:a.trees.trees,quality:'medium'});
    const initMs=performance.now()-started;
    window.first=self;
    window.advance=(n=1)=>{
      for(let k=0;k<n;k++) {
        a.tick(1/30);
        if (!a.social) {
          a.wanderer.group.visible=false;
          self.update(1/30,{visible:!a.view,yaw:a.walker.yaw,speed:a.walker.speed});
          a.frame.render(a.scene,a.camera);
        }
      }
      return self.stats();
    };
    const stats=window.advance(2);
    const {PART}=await import('/src/social/outfit.js');
    const {object,skeleton}=a.wanderer.man;
    const {position,aPart,aWeights,aJoints}=self.group.children[0].geometry.attributes;
    const trainer=new Set([PART.SHOE,PART.OVERLAY,PART.TRIM,PART.LACE]);
    const vertices=[];
    for(let i=0;i<aPart.count;i++)if(trainer.has(aPart.getX(i)))vertices.push(i);
    const sole = () => {
      // Use the live foot transforms on the same weighted soles as the crowd.
      object.updateWorldMatrix(true,true);
      const palette=skeleton.bones.map((b,i)=>
        new a.THREE.Matrix4().multiplyMatrices(b.matrixWorld,skeleton.boneInverses[i]));
      const p=new a.THREE.Vector3();
      let low=Infinity;
      for(const i of vertices){
        let y=0;
        for(let k=0;k<4;k++){
          const weight=aWeights.getComponent(i,k);
          if(weight)y+=weight*p.fromBufferAttribute(position,i).applyMatrix4(palette[aJoints.getComponent(i,k)]).y;
        }
        low=Math.min(low,y);
      }
      return {low,vertices:vertices.length,y:a.player.y,feet:a.animator.feetInfo};
    };
    window.sole=sole;
    const {inCampus,ROADS}=await import('/src/campus/map.js');
    const info=ROADS.find(o=>o.id==='way/258374580').pts.map(([x,z])=>[x,inCampus(x,z)]);
    return {initMs,stats,integrated:!!a.social,children:scene.children.length,sole:sole(),info};
  });
  console.log(JSON.stringify(test));
  assert(test.sole.vertices>0&&Number.isFinite(test.sole.low));
  assert(Math.abs(test.sole.low-test.sole.y)<.004);
  assert(test.stats.visible>0);
  assert(test.stats.crowd.cycles>0);
  assert(test.stats.crowd.runners>0);
  const snap=async name=>page.screenshot({path:output+'/'+name+'.jpg',type:'jpeg',quality:93});
  await snap('campus-start');
  const second=await browser.newPage();
  await second.goto(url+'friends-test');
  await second.evaluate(async()=>{
    const {createSession}=await import('/src/social/session.js');
    window.friend={x:0,y:0,z:0,yaw:0,onGround:true};
    window.session=createSession({player:window.friend});
  });
  const initial=await page.evaluate(()=>{
    const {player,walker}=window.__tg;
    window.first.join({name:'Explorer',room:'TEST-147',color:'#116ecd'});
    return {x:player.x,z:player.z,yaw:walker.yaw};
  });
  await page.waitForFunction(()=>first.getState().status==='online',null,{timeout:8000});
  await second.evaluate(p=>{
    Object.assign(friend,{x:p.x+Math.sin(p.yaw)*1.42+Math.cos(p.yaw)*1.69,z:p.z+Math.cos(p.yaw)*1.42-Math.sin(p.yaw)*1.69,yaw:p.yaw});
    session.join({name:'Riya',room:'TEST-147',color:'#cc4249'});
  },initial);
  await page.waitForFunction(()=>first.getPeers().length===1,null,{timeout:5000});
  await second.evaluate(()=>session.emote('wave'));
  await page.waitForFunction(()=>first.getPeers()[0].emote==='wave',null,{timeout:5000});
  await page.evaluate(()=>{advance(2);first.recommend({theme:'natural',weather:'clear',hour:7});});
  await second.waitForFunction(()=>session.getState().atmosphere?.hour===7);
  await second.evaluate(()=>session.submitResult({game:'relay',time:80.333,score:8}));
  await page.waitForFunction(()=>first.getState().results[0]?.score===8);
  console.log('two clients',await page.evaluate(()=>advance(2)));
  await snap('campus-friends');
  const indoor=await page.evaluate(()=>{
    const a=window.__tg;
    first.update(1/60,{visible:true,yaw:a.walker.yaw,speed:0,indoor:'B26:1'});
    const inside=first.stats();
    first.update(1/60,{visible:true,yaw:a.walker.yaw,speed:0,indoor:0});
    return inside;
  });
  assert.equal(indoor.visible,1);
  assert.equal(indoor.ambient,0);
  await second.evaluate(()=>{friend.x+=9;session.update({speed:3});});
  await page.waitForFunction(x=>{advance(1);return first.getPeers()[0].x>x+5;},initial.x);
  await second.close();
  await page.waitForFunction(()=>!first.getPeers().length);
  await page.evaluate(()=>first.leave());
  for(const id of ['main-gate','h8','sports-complex','main-building','market','library','oat','lake','sports-ground']) {
    const result=await page.evaluate(place=>{
      const a=window.__tg;
      a.places.goTo(place);
      const stats=advance(3);
      return [stats.visible,stats.cycles,stats.ambient];
    },id);
    console.log(id,...result);
    await snap('campus-'+id);
  }
  await page.evaluate(()=>{const a=window.__tg;a.places.goTo('main-building');a.setHour(22);advance(2);});
  await snap('campus-night');
  assert.equal(errors.length,0);
} finally {
  await browser?.close();
  await server.close();
}
