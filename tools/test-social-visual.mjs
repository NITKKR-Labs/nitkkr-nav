// Standalone GPU smoke test for the student batches. Use CHROME=/path/to/chromium.
// No campus compilation, network services or display required.
import {mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const output=process.env.OUT || '/tmp/nit-social';
await mkdir(output,{recursive:true});
const server=await createServer({
  configFile:false,
  cacheDir:output+'/cache',
  logLevel:'error',
  optimizeDeps:{include:['three','three/addons/utils/SkeletonUtils.js','three/addons/geometries/RoundedBoxGeometry.js']},
  server:{port:0,host:'127.0.0.1',hmr:false},
  plugins:[{name:'actor-smoke-test',configureServer(s){
    s.middlewares.use((req,res,next)=>{
      if (req.url!=='/actor')return next();
      res.setHeader('Content-Type','text/html');
      res.end('<!doctype html><style>body{margin:0}</style><script type="module" src="/@vite/client"></script>');
    });
  }}],
});
await server.listen();
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--mute-audio']});
try {
  const errors=[];
  const page=await browser.newPage({viewport:{width:1240,height:580}});
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
  page.on('console',msg=>{if(msg.type()==='error' && !msg.text().includes('404')) {errors.push(msg.text());console.log(msg.text().slice(0,2000));}});
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/actor');
  console.log(await page.evaluate(async(phone)=>{
    const {loadMan}=await import('/src/figure/man.js');
    const {createStudents,lookFor}=await import('/src/social/students.js');
    const {LOOK_OPTIONS,DEFAULT_LOOK,clothing}=await import('/src/social/appearance.js');
    const {practice}=await import('/src/social/recreation.js');
    const {fielderContact}=await import('/src/social/cricket.js');
    const man=await loadMan();
    const T=await import('/node_modules/three/build/three.module.js');
    const scene=new T.Scene();
    scene.background=new T.Color('#aec5cf');
    const camera=new T.PerspectiveCamera(28,1240/580,0.02,90);
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(1240,580);
    document.body.appendChild(renderer.domElement);
    const gl=renderer.getContext();
    const meter=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);meter.needsUpdate=true;
    const noise=new T.DataTexture(new Uint8Array(4*64*64).map(()=>Math.random()*256),64,64);
    noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true;
    // As on a low-quality campus, the comparison sampler requires its
    // own depth texture even when local shadows are switched off.
    const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
    depth.compareFunction=T.LessEqualCompare;
    depth.needsUpdate=true;
    renderer.initTexture(depth);
    const field={uniforms:Object.fromEntries(Object.entries({
      tCloseLight:depth,uCloseLight:new T.Vector3(),
      tShade:meter,tLamps:meter,tNoise:noise,tNoiseHi:noise,uNight:0,uEye:1,uWet:0,uSnow:0,uFestival:0,
      uSkyColor:new T.Vector3(0.4,0.55,0.72),uBounceColor:new T.Vector3(0.16,0.183,0.17),
      uSunColor:new T.Vector3(2.6,2.3,2.1),uSunDir:new T.Vector3(0.5,0.63,0.30).normalize(),
      uFogDensity:0,uCamPos:camera.position
    }).map(([k,value])=>[k,{value}]))};
    const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshBasicMaterial({color:'#b9b8b1'}));
    floor.rotation.x=-Math.PI/2;scene.add(floor);
    const player={x:0,y:0,z:0,yaw:0,onGround:true};
    const mixer=new T.AnimationMixer(man.object);
    mixer.clipAction(man.clips.AM_Idle).play();
    mixer.setTime(1);man.object.updateMatrixWorld(true);
    const students=createStudents({scene,camera,field,player,wanderer:{man},phone});
    for(const mesh of students.group.children) if (mesh.material.glslVersion) {
      mesh.material.fragmentShader=mesh.material.fragmentShader.replace(
        /outC\s*=\s*vec4\(applyFog\((\w+),\s*vPoint\),\s*[.0-9]+\);/g,
        'outC=sRGBTransferOETF(vec4(applyFog($1,vPoint),1.0));');
    }
    const palettes=['#176460','#e46132','#5165a9','#182b39','#cf9367','#853464'];
    const ambient=Array.from({length:6},(_,i)=>({x:(i-2.5)*1.47,y:0,z:0,yaw:0,phase:0.45,speed:0,ground:true,color:palettes[i],
      look:{...lookFor(i+0.7),features:[0,1,2,4,8,7][i]}}));
    const state={student:true,peers:[],crowd:true,color:'#167b74',look:DEFAULT_LOOK,indoor:0};
    const cam=(x,y,z,h=1)=>{camera.position.set(x,y,z);camera.lookAt(0,h,0);};
    // A local stress fixture. Keep the frustum and population constant
    // to compare the cost of a full room at the gate and across a road.
    window.crowded=(distance,count,football=false)=>{
      cam(0,1.74,0,1.74);
      camera.lookAt(0,1.38,-10);
      const peers=Array.from({length:count},(_,i)=>({
        x:(i%5-2)*1.24,y:0,z:-distance-2.74*Math.floor(i/5),speed:1.31,
        yaw:0,phase:i*.287,ground:true,color:palettes[i%6],
        id:'peer-'+i,name:'Student '+i,indoor:0,
        look:{...DEFAULT_LOOK,hair:i%10,body:i%2,shirt:i%8,pants:i%5,pack:!!(i%2)}
      }));
      if(football){
        for(const [i,actor] of peers.entries()){
          actor.look={...actor.look,shirt:2,pants:2,bottom:2,pack:false};
          actor.number=[1,9,7,4,10,8,2,11,5,3,6,12][i];
          actor.color=i%2?'#164f9c':'#e47c1d';
          actor.workout={kind:['coach','watch','instep','trap','applaud'][i%5],phase:i/count};
          actor.yaw=i<5?Math.PI:0;
          actor.z=-distance-2.74*Math.floor(i/5);
        }
        students.setFootball(peers);
      }
      const people={...state,peers:football?[]:peers,workout:null};
      const pose={visible:false,hideNames:true};
      const update=k=>{
        if(football)for(let i=0;i<count;i++)peers[i].workout.phase=(i/count+k/74)%1;
        students.update(1/60,pose,people,[],k/60);
      };
      let stats;
      const pixel=new Uint8Array(4);
      const flush=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      for(let i=0;i<5;i++){update(i);renderer.render(scene,camera);}
      flush();
      const t=performance.now();
      for(let i=0;i<32;i++){
        update(i+5);
        renderer.render(scene,camera);
      }
      flush();
      const sceneMs=(performance.now()-t)/32;
      const begin=performance.now();
      for(let i=0;i<145;i++)update(i);
      const updateMs=(performance.now()-begin)/145;
      stats=students.stats();
      if(football)students.setFootball(null);
      return {distance,count,sceneMs,updateMs,stats,calls:renderer.info.render.calls,
        triangles:renderer.info.render.triangles,error:gl.getError()};
    };
    window.reflect=(exercise,mirror)=>{
      const workout=exercise?{x:0,y:0,z:0,yaw:Math.PI,kind:'jacks',phase:.381,first:true}:null;
      students.update(.016,{visible:false,indoor:'A10-gym:0',yaw:0,speed:1.42},{...state,workout},[],1);
      cam(0,1.3,5.52,1.14);
      const paint=()=>renderer.render(scene,camera);
      if(mirror)students.forMirror(paint);
      else paint();
      const pixels=new Uint8Array(580*580*4);
      gl.readPixels(330,0,580,580,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let coverage=0;
      for(let j=0;j<pixels.length;j+=4)if(pixels[j]<122)coverage++;
      return {coverage,error:gl.getError(),visible:students.stats().visible,calls:renderer.info.render.calls,
        triangles:renderer.info.render.triangles};
    };
    const draw=(id,phase)=>{
      let pose={visible:false};
      field.uniforms.uWet.value=id==='rain'?1:0;
      const emotes=['wave','cheer','dance','point','clap','sit'];
      const seconds=[2.4,2.6,6.4,2.5,3.2,8];
      for(let i=0;i<6;i++){
        const a=ambient[i];
        a.emote=null;a.bike=false;a.phase=phase ?? 0.33;a.yaw=0;a.speed=0;a.cover=id==='rain';
        a.seat=null;
        a.look=clothing({hair:[1,8,3,7,6,9][i],skin:i,glasses:i%3===0,shirt:[0,7,6,4,3,5][i],
          pack:i%3!==1,body:i%2,pants:[0,4,1,0,2,3][i],bottom:[2,7,3,1,2,4][i]});
        if(id==='seated'){
          a.seat={x:a.x,y:.46,z:a.z,yaw:Math.PI};
          a.yaw=i%2?Math.PI*.35:-Math.PI*.08;
          a.emote=i===2?'wave':i===4?'clap':null;
          a.until=i===2?1.7:2.37;
        }
        if(a.cover){a.yaw=i%2?0:Math.PI*0.41;a.speed=1.38;a.phase=i*0.21;}
        if(id==='poses'){a.emote=emotes[i];a.until=seconds[i]-1.1;}
        if(id==='backs')a.yaw=Math.PI;
        if(id==='walk') {a.yaw=Math.PI*0.5;a.speed=i<3?1.4:5;a.phase=i/3;}
        if(id==='cycle'){a.yaw=i%2?Math.PI*0.49:Math.PI*0.185;a.crank=i;a.wheel=i*2;a.bike=true;}
      }
      cam(0,1.4,9.1);
      const visible=ambient.slice();
      state.seat=null;
      if(id==='back' || id==='front' || id==='close' || id==='lap') {
        visible.length=0;
        pose={visible:true,yaw:id==='back'?Math.PI:0};
        cam(0,1.5,2.6,1.18);
        if(id==='close')cam(-.32,1.695,.912,1.688);
        if(id==='lap'){
          state.seat={x:0,z:0,y:.46,yaw:-Math.PI};
          cam(0,1.258,.072,2.886);
          camera.lookAt(0,.312,.561);
          pose.seatedFirst=true;
        }
      }
      students.update(1/60,pose,state,visible,0);
      renderer.render(scene,camera);
      return {stats:students.stats(),calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,error:gl.getError()};
    };
    window.run=draw;
    window.passersBy=(frame=0)=>{
      const members=[];
      state.workout=state.seat=null;
      const seeds=[.169,.348,.524,.769];
      for(const [i,seed] of seeds.entries()){
        const look={...lookFor(seed),width:1,scale:1};
        members.push({x:(i-1.5)*.336,y:0,z:i%2?-.067:0,yaw:(1.5-i)*.179,ground:true,
          phase:.16*i,style:seed,speed:0,chat:true,color:palettes[i],look});
      }
      cam(0,1.703,1.226,1.635);
      students.update(1/60,{visible:false},state,members,.382+frame/60);
      renderer.render(scene,camera);
      const pixels=new Uint8Array(1240*580*4);
      gl.readPixels(0,0,1240,580,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let covered=0;
      for(let j=0;j<pixels.length;j+=4)if(pixels[j]<100)covered++;
      return {stats:students.stats(),covered,error:gl.getError()};
    };
    const studio=new T.Scene();
    studio.background=new T.Color('#647d76');
    const model=students.createPortrait(()=>state);
    studio.add(model.group);
    window.plate=(name,i=0,turn=-.355)=>{
      const look={...DEFAULT_LOOK};
      if(name==='hair'||name==='skin'){look.body=1;look.pack=false;}
      if(name==='shirt')look.pack=false;
      if(name==='style')Object.assign(look,i);
      else if(name!=='base')look[name]=i;
      model.group.rotation.y=turn;
      model.update(i.time??.721,{look,color:i.color||'#167b74'});
      const close=name==='hair'||name==='glasses'||name==='skin'||name==='body';
      const mid=i.mid??(close?1.683:name==='shirt'?1.282:name==='pants'?.536:.96);
      const eye=i.eye??(close?1.103:name==='shirt'?1.674:name==='pants'?2.401:4.298);
      cam(0,mid+.052,eye,mid);
      renderer.render(studio,camera);
      const pixels=new Uint8Array(580*580*4);
      gl.readPixels(330,0,580,580,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let checksum=0;
      for(let j=0;j<pixels.length;j+=4)checksum=(Math.imul(checksum,16777619)^(pixels[j]<<16|pixels[j+1]<<8|pixels[j+2]))|0;
      return {checksum,calls:renderer.info.render.calls,error:gl.getError()};
    };
    window.fluid=(params)=>{
      const {time=.551,phase=.11,pose='stand',turn=0,look,fp=false}=params;
      const a=ambient[0];
      Object.assign(a,{phase,yaw:turn,cover:false,x:0,y:0,z:0,speed:0,ground:true,emote:null,until:0,
        bike:false,seat:null,look:clothing({...DEFAULT_LOOK,...look}),color:look.color,seatFirst:false});
      if(pose==='walk')a.speed=1.5;
      if(pose==='sprint')a.speed=6;
      if(pose==='dance'){a.emote='dance';a.until=time+6.4-.7-phase*3;}
      if(pose==='sidewalk'){a.cover=true;a.speed=1.47;}
      if(pose==='seat')a.seat={x:0,y:.46,z:0,yaw:turn-Math.PI};
      if(pose==='ride')a.bike={lean:0,yaw:turn,pitch:0,steer:.18,crank:phase*Math.PI*2,wheel:phase*5,first:fp};
      if(a.bike)a.speed=3;
      const view={visible:fp,seatedFirst:fp};
      player.bikePose=fp&&a.bike?a.bike:null;
      Object.assign(state,{student:true,color:look.color,look:{...DEFAULT_LOOK,...look},seat:fp?a.seat:null});
      const centre=pose==='seat'?.69:.929;
      cam(0,centre+.138,pose==='ride'?5.14:4.32,centre);
      if(fp){
        if(pose==='seat'){camera.position.set(0,1.258,.072);camera.lookAt(0,.312,.561);}
        else {camera.position.set(0,1.656,.153);camera.lookAt(0,.83,.46);}
      }
      field.uniforms.uWet.value=a.cover?1:0;
      students.update(1/60,view,state,fp?[]:[a],time);
      renderer.render(scene,camera);
      const pixels=new Uint8Array(580*580*4);
      gl.readPixels(330,0,580,580,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let nonblank=0;
      for(let j=0;j<pixels.length;j+=4)if(pixels[j]<147||pixels[j+1]<132)nonblank++;
      return {nonblank,stats:students.stats(),calls:renderer.info.render.calls,error:gl.getError()};
    };
    window.closePlate=()=>model.dispose();
    const pool=new T.Mesh(new T.PlaneGeometry(30,30),new T.MeshBasicMaterial({color:'#3dabc9',
      transparent:true,opacity:.39,side:T.DoubleSide,depthWrite:false}));
    pool.rotation.x=-Math.PI/2;
    const rail=new T.Mesh(new T.CylinderGeometry(.019,.019,2.2,12),new T.MeshBasicMaterial({color:'#31414c'}));
    rail.rotation.z=Math.PI/2;
    const practiceGroup=practice();
    const footBall=new T.Mesh(new T.SphereGeometry(.11,32,24),new T.MeshNormalMaterial());
    const cricketBall=new T.Mesh(new T.SphereGeometry(.036,32,24),new T.MeshNormalMaterial());
    footBall.position.set(-.145,.113,.367);
    window.teamKits=async({group,view})=>{
      const {footballKits}=await import('/src/activities/football.js');
      const low=view==='socks',band=view==='armband',detail=low||band;
      const ids=detail?[[1,2],[6,7],[9,10]][group]:[0,1,2,3].map(i=>4*group+i);
      const team=ids.map((slot,i)=>{
        const phase=.31+.147*i;
        const running=view==='moving'&&i===3;
        const kind=view!=='moving'?'watch':i===0?(group===2?'coach':'parry'):i===1?'instep':'trap';
        const workout=kind==='parry'?{kind,phase:.44,lateral:.375,height:1.617,depth:.416,turn:0}:
          running?null:{kind,phase:kind==='watch'?phase:.57};
        return {...footballKits[slot],x:(i-(ids.length-1)/2)*(detail?.858:1.1),z:0,y:0,phase,
          speed:running?5.5:0,yaw:view==='back'?Math.PI:detail?-1.198:view==='moving'?-.48:.057,workout};
      });
      floor.material.color.set('#839174');
      students.setFootball(null);
      students.setFootball(team);
      cam(0,low?.452:band?1.442:1.074,detail?1.967:4.587,low?.456:band?1.393:.94);
      students.update(1/60,{visible:false,hideNames:true},state,[],.415);
      renderer.render(scene,camera);
      return {count:team.length,stats:students.stats(),error:gl.getError(),calls:renderer.info.render.calls};
    };
    let matchBall;
    window.saveFrame=async({keeper,ball,body=0,view='front',reset=false})=>{
      if(!matchBall){
        const {gameBall}=await import('/src/activities/art.js');
        matchBall=gameBall(scene,field,false,.11);
        const material=scene.getObjectByName('Football').material;
        material.fragmentShader=material.fragmentShader.replace(
          'outC=vec4(applyFog(paint*light+shine*.16*uSunColor*lit,vWorld),.39);',
          'outC=sRGBTransferOETF(vec4(applyFog(paint*light+shine*.16*uSunColor*lit,vWorld),1.));');
        floor.material.color.set('#859373');
      }
      if(reset)students.setFootball(null);
      matchBall.display(ball,0);
      const look={...DEFAULT_LOOK,body,hair:body?7:3,skin:2,shirt:2,pants:2,bottom:2,pack:false};
      students.setFootball([{...keeper,y:0,ground:true,number:1,color:body?'#176460':'#c74c32',look}]);
      if(view==='side')cam(-4.21,1.109,.595,.936);
      else if(view==='rear')cam(1.8,1.443,-4.121,.902);
      else if(view==='detail'){
        camera.position.set(-1.52,ball.y+.34,1.511);
        camera.lookAt(ball.x*.556,ball.y-.103,ball.z*.53);
      }else cam(-.27,1.227,4.342,.938);
      students.update(1/120,{visible:false},state,[],keeper.phase);
      renderer.render(scene,camera);
      return {stats:students.stats(),error:gl.getError(),calls:renderer.info.render.calls};
    };
    window.drill=(kind,phase,body,frame='three')=>{
      const pull=kind==='pullup',swim=kind==='tread'||kind==='freestyle',prone=kind==='freestyle';
      const first=frame==='first',close=frame==='head';
      floor.position.y=swim?-1.96:0;
      rail.position.y=2.2;
      rail.removeFromParent();pool.removeFromParent();
      if(swim)scene.add(pool);
      if(pull)scene.add(rail);
      field.uniforms.uWet.value=0;
      player.bikePose=null;
      const workout={kind,phase,yaw:Math.PI,first,x:0,y:pull?2.2:0,z:0};
      if(kind==='bat')workout.aim=frame==='left'?-1:frame==='right'?1:0;
      if(kind==='dribble')workout.rise=.872;
      if(kind==='juggle')workout.rise=.653;
      footBall.removeFromParent();
      cricketBall.removeFromParent();
      const receive=fielderContact(kind);
      if(phase===receive?.phase){
        cricketBall.position.copy(receive);
        scene.add(cricketBall);
      }
      const football=['instep','trap','coach','watch','applaud'].includes(kind);
      if(phase===.5&&(kind==='instep'||kind==='trap'))scene.add(footBall);
      Object.assign(state,{seat:null,workout,color:body?'#167b74':'#c74c32',
        look:{...DEFAULT_LOOK,body,hair:body?7:5,pants:body?2:1,bottom:body?2:3,shirt:body?3:6}});
      const eye=students.workoutEye(workout);
      if(football)state.look={...state.look,shirt:2,pants:2,bottom:2,pack:false};
      if(first){
        camera.fov=72;
        camera.position.copy(eye);
        camera.lookAt(eye.x,eye.y+(swim?.01:pull?.52:-.59),eye.z+.6);
        if(kind==='bat'){
          camera.fov=84;
          camera.position.set(eye.x+.103,eye.y+.013,eye.z-.117);
          camera.lookAt(eye.x,eye.y-.412,eye.z+.578);
        }
      }else{
        camera.fov=28;
        const x=frame==='side'?-4.77:prone?-4.16:-1.93;
        camera.position.set(x,prone?2.136:swim?.38:pull?1.61:1.31,frame==='side'?.3:prone?1.837:4.94);
        camera.lookAt(0,swim?prone?-.045:-.613:pull?1.24:1.104,prone?.091:0);
        if(close){
          camera.position.set(-.663,eye.y+.141,eye.z+1.112);
          camera.lookAt(eye.x,eye.y-.071,eye.z-.029);
          if(kind==='bowl'&&phase<.6){
            camera.position.set(-.636,2.269,.737);
            camera.lookAt(-.185,2.145,.112);
          }
        }
        if(frame==='back')cam(.21,1.334,-2.73,1.26);
        if(frame==='boot'){
          camera.position.set(-1.09,.246,.473);
          camera.lookAt(-.145,.162,.286);
        }
        if(frame==='hands'){
          camera.position.set(-.237,receive.y+.134,receive.z+.493);
          camera.lookAt(receive.x,receive.y+.028,receive.z);
        }
      }
      camera.updateProjectionMatrix();
      students.setBowler(kind==='bowl'&&!first?workout:null);
      const fielding=['ready','chase','catch','pickup'].includes(kind);
      students.setFielders(fielding&&!first?[workout]:null);
      if((kind==='bowl'||fielding)&&!first)state.workout=null;
      if(football&&!first){
        state.workout=null;
        students.setFootball([{x:0,y:0,z:0,yaw:0,speed:0,phase:0,ground:true,
          workout,look:state.look,color:state.color,number:body?10:7}]);
      }
      students.update(1/60,{visible:false},state,[],phase);
      students.setBowler(null);
      students.setFielders(null);
      students.setFootball(null);
      for(const gear of students.group.children)if(gear.name==='Willow and gloves'||gear.name==='Bowling grip'){
        gear.material.fragmentShader=gear.material.fragmentShader.replace('outC=vec4(applyFog(col,vPoint),0.39);','outC=sRGBTransferOETF(vec4(applyFog(col,vPoint),1.0));');
        const shown=gear.name==='Willow and gloves'?kind==='bat':kind==='bowl'&&phase<.6&&!first;
        if(gear.count!==Number(shown))throw Error('Unexpected '+gear.name+' visibility at '+phase);
      }
      renderer.render(scene,camera);
      const pixels=new Uint8Array(580*580*4);
      gl.readPixels(330,0,580,580,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let checksum=0;
      for(let j=0;j<pixels.length;j+=4)checksum=(Math.imul(checksum,16777619)^(pixels[j]<<16|pixels[j+1]<<8|pixels[j+2]))|0;
      return {checksum,stats:students.stats(),calls:renderer.info.render.calls,error:gl.getError(),eye};
    };
    window.practice=(kind,night=false)=>{
      footBall.removeFromParent();
      cricketBall.removeFromParent();
      const swim=kind==='pool',group=[];
      floor.position.y=swim?-1.96:0;
      rail.removeFromParent();pool.removeFromParent();
      camera.fov=36;camera.updateProjectionMatrix();
      camera.position.set(swim?201:-96,swim?8.9:4.8,swim?-266:-301.7);
      camera.lookAt(swim?214:-110,swim?0:1,swim?-297.5:-301.79);
      if(swim){
        pool.position.set(214,.09,-297.5);pool.scale.set(2,1.8,1);
        scene.add(pool);
      }else{
        rail.position.set(-110.38,2.2,-301.79);rail.rotation.z=0;rail.rotation.x=Math.PI/2;
        scene.add(rail);
      }
      state.workout=null;
      practiceGroup.fill(1/60,9.514,camera.position,69,group,player,state,{id:'clear'},night?1:16);
      students.update(1/60,{visible:false},state,group,.1);
      renderer.render(scene,camera);
      return {stats:students.stats(),calls:renderer.info.render.calls,error:gl.getError(),count:group.length};
    };
    window.tableSample=async (w,h)=>{
      const {createActivities}=await import('/src/activities/index.js');
      const indoor='A10-games:0';
      const hall=new T.Scene();
      hall.background=new T.Color('#decdb2');
      const camera=new T.PerspectiveCamera(68,w/h,0.02,90);
      renderer.setSize(w,h);
      const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshBasicMaterial({color:'#ac8b66'}));
      floor.rotation.x=-Math.PI/2;
      hall.add(floor);
      const social={submitResult:()=>true,getState:()=>({indoor})};
      const input={read:()=>({move:{x:0},look:{x:0}})};
      const game=createActivities({scene:hall,field,social,camera,input});
      game.start('tabletennis',{space:indoor});game.press();
      for(let i=0;i<117;i++)game.update(1/60,{indoor});
      hall.traverse(o=>{
        if(o.material?.glslVersion)o.material.fragmentShader=o.material.fragmentShader
          .replace('outC=vec4(paint*(1.-uNight*.13)/max(.35,uEye),.39);','outC=sRGBTransferOETF(vec4(paint*(1.-uNight*.13)/max(.35,uEye),1.));');
      });
      renderer.render(hall,camera);
      const report={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,error:gl.getError(),state:game.getState().phase};
      game.stop();
      return report;
    };
    return {gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),looks:LOOK_OPTIONS};
  },!!process.env.MOBILE));
  if(process.env.KIT){
    for(let group=0;group<3;group++){
      for(const view of ['front','back','moving',group===2?'armband':'socks']){
        const r=await page.evaluate(opts=>window.teamKits(opts),{group,view});
        assert.equal(r.error,0);
        assert.equal(r.stats.football,r.count);
        assert(r.stats.full<=(process.env.MOBILE?2:5));
        assert(r.calls<=4);
        await page.screenshot({path:output+'/kit-'+group+'-'+view+'.jpg',type:'jpeg',quality:95});
      }
    }
    assert.equal(errors.length,0);
  }else if(process.env.KEEPER){
    const {createFours}=await import('../src/activities/fours.js');
    const render=async(args,label)=>{
      const result=await page.evaluate(args=>window.saveFrame(args),args);
      assert.equal(result.error,0);
      assert.equal(result.stats.football,1);
      // Ball and ground shadow are individually culled in close views.
      assert(result.calls>=3&&result.calls<=5);
      if(label)await page.screenshot({path:output+'/'+label+'.jpg',type:'jpeg',quality:95,
        clip:{x:330,y:0,width:580,height:580}});
    };
    for(const [i,[x,y]] of [[0,.11],[.31,.245],[-.226,.56],[.35,.846],[0,1.098],
        [-.46,1.338],[.425,1.626],[.04,1.721]].entries()){
      const z=Math.sqrt(.56**2-x*x);
      const workout={kind:'parry',phase:.44,lateral:x,height:y,depth:z,turn:0};
      const keeper={x:0,z:0,speed:0,phase:0,yaw:0,workout};
      for(const view of ['front','side','detail','rear']){
        await render({keeper,body:i%2,ball:{x,y,z},view,reset:true},'save-'+i+'-'+view);
      }
    }
    // A moving keeper in a seeded match. Use every simulation step, so
    // the transition and leading boot see the same history as in play.
    const game=createFours({seed:6,wet:.25});
    const at=3144;
    game.advance((at-54)/120);
    const origin={x:-3.217,z:-1.431};
    for(let i=-53;i<=58;i++){
      const {players,ball}=game.advance(1/120);
      const local=p=>({...p,x:p.x-origin.x,z:p.z-origin.z});
      const keeper=local(players[4]);
      if(!i)assert.equal(keeper.workout.kind,'parry');
      await render({keeper,ball:local(ball),body:1,reset:i===-53},
        i%4===0||i===-1||i===1?'replay-'+String(i+100).padStart(3,'0'):null);
    }
    assert.equal(errors.length,0);
    console.log('Eight contact points, four views each and 112 moving frames passed');
  }else if(process.env.HEADS){
    const study=async (name,i,turn)=>{
      const result=await page.evaluate(([i,turn])=>window.plate('style',i,turn),[i,turn]);
      assert.equal(result.error,0);
      assert.equal(result.calls,1);
      await page.screenshot({path:output+'/'+name+'.jpg',type:'jpeg',quality:96,clip:{x:330,y:0,width:580,height:580}});
      return result.checksum;
    };
    for(const body of (process.env.MIRROR?[]:[0,1])){
      const base={body,pack:false,glasses:false,skin:2,shirt:7,color:'#8ebaca',eye:.828,mid:1.697};
      for(const hair of [0,1,2,3,4,5,6,7,8,9]){
        const views=hair===1||hair===6?[.355,2.951]:[-.392,1.421,2.762];
        for(const [index,turn] of views.entries())await study('head-'+body+'-'+hair+'-'+index,{...base,hair},turn);
      }
      const sums=[];
      // The studio avatar's fixed seed gives a first blink at 2.267s.
      for(const [j,time] of [2.167,2.267,2.367].entries()){
        sums.push(await study('blink-'+body+'-'+j,{...base,hair:body?7:0,mid:1.714,eye:.568,time},0));
      }
      assert.equal(new Set(sums).size,3);
    }
    if(process.env.CLOTH){
      const color=['#eadcc0','#8ebaca','#252a32','#7a8962','#c74c32','#26435b'];
      for(let k=0;k<8;k++)for(const view of ['top','pants']){
        const body=k%2,shirt=k,pants=k%5;
        const top=view==='top';
        await study('fabric-'+view+'-'+k,{body,shirt,pants,skin:k%6,hair:body?7:3,bottom:k,
          color:color[k%6],pack:false,eye:top?1.692:2.285,mid:top?1.292:.523},-.369);
      }
      for(let n=0;n<2;n++){
        const lineup=await page.evaluate(i=>window.passersBy(i),n);
        assert.equal(lineup.error,0);
        assert.equal(lineup.stats.visible,4);
        assert(lineup.covered>10000,'Empty group portrait');
      }
      await page.screenshot({path:output+'/passers.jpg',type:'jpeg',quality:96});
    }
    // Render the scene once with its ordinary camera, then reflect it.
    await page.evaluate(()=>window.run('front'));
    await page.evaluate(()=>window.closePlate());
    for(const exercise of [false,true]){
      const current=await page.evaluate(x=>window.reflect(x,false),exercise);
      const reflection=await page.evaluate(x=>window.reflect(x,true),exercise);
      assert.equal(reflection.visible,current.visible);
      assert.equal(reflection.error,0);
      console.log('mirror',exercise,current,reflection);
      await page.screenshot({path:output+'/mirror-'+(exercise?'jacks':'walk')+'.jpg',type:'jpeg',quality:95,clip:{x:330,y:0,width:580,height:580}});
      assert(reflection.coverage>current.coverage+300);
    }
    if(process.env.CROWDED){
      for(const [distance,count] of [[4,0],[4,1],[4,15],[13,15],[32,15],[59,15],[4,15]]){
        const sample=await page.evaluate(([d,n])=>window.crowded(d,n),[distance,count]);
        console.log('Crowd',JSON.stringify(sample));
        assert.equal(sample.error,0);
        assert.equal(sample.stats.visible,count);
        if(count===15&&distance===4){
          assert(sample.stats.full<=(process.env.MOBILE?2:5));
          assert.equal(sample.stats.medium+sample.stats.full,count);
          assert.equal(sample.calls,4);
        }
        await page.screenshot({path:output+'/crowd-'+distance+'-'+count+'.jpg',type:'jpeg',quality:95});
      }
    }
    assert.equal(errors.length,0);
  }else if(process.env.WORKOUT){
    await page.evaluate(()=>window.closePlate());
    const motions=process.env.MOTIONS?.split(',')??['freestyle','tread','squat','jacks','pullup','dribble','juggle','jog','lunge','bat','bowl','catch','pickup','instep','trap','coach','watch','applaud'];
    for(const [k,kind] of motions.entries()){
      const sums=new Set();
      const views=[[0],[.131],[.25],[.379],[.5],[.631],[.75],[.879],[.51,'side'],[.227,'first'],[.74,'head']];
      if(kind==='bat')views.push([.5,'first'],[.448,'first'],[.5,'left'],[.5,'right'],[.268,'side'],[.786,'side']);
      if(kind==='bowl')views.push([.6],[.6,'side'],[.419,'side'],[.724,'side'],[.598],[.598,'head']);
      if(kind==='pickup'||kind==='catch')views.push([.5,'side'],[.5,'hands']);
      if(['instep','trap','coach','watch','applaud'].includes(kind))views.push([.5,'side'],[.5,'back']);
      if(kind==='instep'||kind==='trap')views.push([.5,'boot']);
      for(const [i,[phase,view]] of views.entries()){
        const result=await page.evaluate(args=>window.drill(...args),[kind,phase,k%2,view??'three']);
        assert.equal(result.error,0);assert.equal(result.stats.visible,1);
        assert(Object.values(result.eye).every(Number.isFinite));
        sums.add(result.checksum);
        await page.screenshot({path:output+'/exercise-'+kind+'-'+String(i).padStart(2,'0')+'.jpg',
          type:'jpeg',quality:95,clip:{x:330,y:0,width:580,height:580}});
      }
      assert.equal(sums.size,views.length);
      console.log(kind,sums.size,'different poses/views');
    }
    if(motions.includes('instep')){
      await page.evaluate(()=>window.practice('gym',true));
      for(const d of [6,23,61]){
        const data=await page.evaluate(distance=>window.crowded(distance,12,true),d);
        assert.equal(data.stats.football,12);
        assert(data.stats.full<=(process.env.MOBILE?2:5));
        assert.equal(data.error,0);
        assert(data.calls<=5);
        console.log('Football',JSON.stringify(data));
        await page.screenshot({path:output+'/team-'+d+'.jpg',type:'jpeg',quality:95});
      }
    }
    for(const kind of ['pool','gym']){
      const result=await page.evaluate(k=>window.practice(k),kind);
      assert.equal(result.error,0);assert.equal(result.count,kind==='pool'?4:3);
      assert(result.stats.visible>0);
      console.log(kind,result);
      await page.screenshot({path:output+'/practice-'+kind+'.jpg',type:'jpeg',quality:95});
      assert.equal(await page.evaluate(k=>window.practice(k,true).count,kind),0);
    }
    assert.equal(errors.length,0);
  }else{
  for(const [name,values] of Object.entries({
    hair:[0,1,2,3,4,5,6,7,8,9],skin:[0,1,2,3,4,5],shirt:[0,1,2,3,4,5,6,7],glasses:[true,false],pack:[true,false],
    body:[0,1],pants:[0,1,2,3,4],bottom:[0,1,2,3,4,5,6,7]
  })){
    const sums=new Set();
    for(const i of values){
      const result=await page.evaluate(([name,i])=>window.plate(name,i,name==='pack'?Math.PI-.4:-.355),[name,i]);
      assert.equal(result.error,0);
      assert.equal(result.calls,1);
      sums.add(result.checksum);
      await page.screenshot({path:output+'/student-'+name+'-'+i+'.jpg',type:'jpeg',quality:95,clip:{x:330,y:0,width:580,height:580}});
    }
    console.log(name,sums.size,'different pictures');
    assert.equal(sums.size,values.length);
  }
  const fits=[
    {body:1,hair:7,skin:3,shirt:7,pants:0,bottom:1,color:'#7a8962',pack:false,glasses:false},
    {body:0,hair:3,skin:2,shirt:6,pants:1,bottom:3,color:'#eadcc0',pack:true,glasses:false},
    {body:1,hair:8,skin:4,shirt:6,pants:4,bottom:7,color:'#eadcc0',pack:false,glasses:true},
    {body:0,hair:1,skin:1,shirt:4,pants:2,bottom:2,color:'#8c5ca9',pack:false,glasses:false},
    {body:1,hair:9,skin:3,shirt:3,pants:1,bottom:2,color:'#8ebaca',pack:true,glasses:false},
    {body:0,hair:6,skin:2,shirt:7,pants:3,bottom:4,color:'#252a32',pack:false,glasses:false},
  ];
  for(const [i,look] of fits.entries()){
    for(const [j,z] of [{},{mid:1.556,eye:1.735},{mid:.35,eye:1.62}].entries()){
      if(j&&!process.env.EXTRA)continue;
      const result=await page.evaluate(([look,j])=>window.plate('style',look,j===2?-.988:-.355),[{...look,...z},j]);
      assert.equal(result.error,0);assert.equal(result.calls,1);
      await page.screenshot({path:output+'/fit-'+i+'-'+j+'.jpg',type:'jpeg',quality:95,clip:{x:330,y:0,width:580,height:580}});
    }
  }
  await page.evaluate(()=>window.closePlate());
  for (const id of ['students','backs','walk','poses','cycle','rain','seated','lap','back','front','close']){
    const result=await page.evaluate(id=>window.run(id),id);
    console.log(id,JSON.stringify(result));
    assert.equal(result.error,0);
    assert.equal(result.stats.visible,['lap','back','front','close'].includes(id)?1:6);
    await writeFile(output+'/'+id+'.jpg',await page.screenshot({type:'jpeg',quality:94}));
  }
  if(process.env.EXTRA){
    const rows=[['stand',-.448],['stand',Math.PI],['walk',Math.PI*.46],['sprint',-.28],['dance',-.81],
      ['sidewalk',.13],['seat',-.9],['seat',0,true],['ride',-1.49],['ride',0,true]];
    for(const [i,look] of fits.entries())for(const [j,[pose,turn,fp]] of rows.entries()){
      const result=await page.evaluate(args=>window.fluid(args),{look,pose,turn,fp,phase:.075+i*.233});
      assert.equal(result.error,0);
      assert.equal(result.stats.visible,1);
      assert(result.nonblank>300,JSON.stringify({i,j,pose,...result}));
      await page.screenshot({path:output+'/pose-'+i+'-'+j+'.jpg',type:'jpeg',quality:95,clip:{x:330,y:0,width:580,height:580}});
    }
    console.log('Avatar pose checks',rows.length*fits.length);
  }
  for(const [width,height] of [[1240,640],[390,844]]){
    await page.setViewportSize({width,height});
    const sample=await page.evaluate(([w,h])=>window.tableSample(w,h),[width,height]);
    assert.equal(sample.error,0);
    assert.equal(sample.state,'playing');
    console.log('rally',width,sample);
    await page.screenshot({path:output+'/rally-'+width+'.jpg',type:'jpeg',quality:95});
  }
  assert.equal(errors.length,0);
  }
} finally {
  await browser.close();
  await server.close();
}
