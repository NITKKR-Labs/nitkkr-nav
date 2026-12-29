import {crowdStride} from '../figure/strides.js';
import * as T from 'three';
import {ensemble,compactFit} from './ensembles.js';
import {createMotion} from './motion.js';
import {studentGeometry,cycleGeometry} from './outfit.js';
import {studentLod} from './lod.js';
import {eyeTargets} from '../experience/focus.js';
import {peopleMaterial} from './material.js';
import {footballExpression,gestureExpression} from './face.js';
import {CAPACITY, COLORS, gesture, swimming} from './protocol.js';
import {clothing,DEFAULT_LOOK,wardrobeFlags} from './appearance.js';
import {ballHeight} from './recreation.js';
import {cricketGear} from './cricket-props.js';

import {shadows} from './shadows.js';
import {shoeContact} from './soles.js';
import {createDiners} from './diners.js';
const up = new T.Vector3(0,1,0);
const color = new T.Color(), transform = new T.Matrix4(), facing = new T.Quaternion();
const attitude = new T.Euler(0,0,0,'YXZ');
const position = new T.Vector3(), scale = new T.Vector3();

export function lookFor(seed,hero=false) {
  if (hero) return {...clothing(DEFAULT_LOOK)};
  const fraction = multiplier => (seed * multiplier % 1 + 1) % 1;
  const hair=fraction(13.91),body=fraction(3.611)<.472?1:0;
  const cuts=body?[2,2,4,7,7,8,9,9,3,5]:[0,0,1,3,3,5,5,6,6,7];
  const outfit=ensemble(body,fraction(16.967),fraction(24.821));
  const features=wardrobeFlags({...outfit,hair:cuts[Math.floor(hair*10)],body,glasses:fraction(5.797)>.79,pack:false});
  return {
    color:outfit.color,
    skin:0.1+0.87*fraction(1.791),
    style:fraction(2.77),features,
    // Stable facial proportions for each simulated person. Human players
    // and wardrobe portraits share the unmodified base proportions.
    profile:[fraction(13.724)*2-1,fraction(17.17)*2-1,fraction(4.387)*2-1,fraction(31.81)*2-1],
    scale:(body?.86:.91)+.112*fraction(7.41),width:.927+fraction(3.946)*.142,
  };
}

function batch(parent,geometry,material,capacity) {
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  mesh.name=material.name;
  const traits = new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const tone = new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const expression = new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const flow = new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  const face = new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('aTraits',traits);
  geometry.setAttribute('aTone',tone);
  geometry.setAttribute('aFace',expression);
  geometry.setAttribute('aFlow',flow);
  geometry.setAttribute('aProfile',face);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  mesh.count=0;
  parent.add(mesh);
  function push(matrix,person,row,bike,appearance,t) {
    const i=mesh.count++;
    const {skin,features,style}=appearance;
    const riding=person.bike;
    const flags=features|(person.cover?16:0)|(person.workout?.kind==='bat'?32:0)|(riding?.first?64:0)|(riding?.braking?128:0)|
      (person.seat||person.workout?8:0)|(person.seatFirst||person.workout?.first?256:0);
    // Negative values select local costume pieces. Room appearances and
    // interior lighting stay in the existing non-negative range.
    const layer=person.routine?-1:person.band?-2:person.meal?2-person.presence:person.interiorLight??0;
    traits.setXYZW(i,bike?(riding?.crank??person.crank):skin,flags,layer,
      bike?(riding?.wheel??person.wheel):row);
    color.set(person.color || COLORS[0]);
    // Two seven-bit fields above the fractional style carry the number
    // and the pitch-only uniform. The saved wardrobe stays untouched.
    tone.setXYZW(i,color.r,color.g,color.b,bike?(riding?.steer??0):
      style+(person.number??0)+(person.kit<<7));
    if(!bike){
      const play=person.workout;
      const profile=person.fit?.profile??appearance.profile??((flags&65536)?compactFit.profile:null);
      // A shared ball fits in the unused face-variant slot of these two
      // standard avatars, leaving cloth and hair motion independent.
      if(play?.drawBall)face.setXYZW(i,play.ball.x,play.ball.y,play.ball.z,person.yaw);
      else if(profile&&!play?.ball)face.setXYZW(i,profile[0],profile[1],profile[2],profile[3]);
      else face.setXYZW(i,0,0,0,0);
      const seed=person.style??(person.id?person.id.charCodeAt(0)/120:.36);
      const at=(t+seed*8.54)%(3.28+1.22*seed);
      const blink=1-T.MathUtils.smoothstep(Math.abs(at-.16),.008,at<.16?.065:.107);
      let smile=gestureExpression(person,t,.43+.075*Math.sin(t*1.3+seed));
      if(person.chat){
        const turn=Math.sin(t*1.3+(person.pair??seed)*47.)*(person.listener?-1:1);
        const expression=.057*Math.sin(t*7.4+seed*8.93)+.036*Math.sin(t*19.63+seed*3.74);
        smile=(person.emote?.841:.692)+.103*turn+expression*(.59+.4*turn);
      }
      const bite=person.meal?.bite;
      const mode=play?.ball?(play.drawBall?-1.75:3):play?.rise?(play.kind==='juggle'?-2:0)-ballHeight(play):
        play?(swimming(play.kind)?2:1):bite?-4:0;
      // Brief changes of focus interspersed with a steady gaze. Both
      // pupils shift together and settle during the return from a blink.
      const rhythm=(t+seed*6.48)%(1.84+.95*seed);
      const shift=T.MathUtils.smoothstep(rhythm,.117,.197)*(1-T.MathUtils.smoothstep(rhythm,.697,.813));
      const glance=play?0:.00123*shift*Math.sin(t*.956+seed*7.63);
      const focus=(person.lookX??0)+.00031*Math.sin(t*.91+seed*11)+glance;
      const mood=person.routine?.674+.157*Math.sin(person.routine.time*2.513):person.team?footballExpression(play):mode?.25:smile;
      const gaze=play?.ball?(play.drawBall?play.spin:focus):play?.rise?play.phase:focus;
      expression.setXYZW(i,person.tripod?0:blink,person.tripod?.893+.077*Math.sin(seed*11):mood,mode,bite||gaze);
      const step=(play?.phase??person.phase??0)*Math.PI*2;
      const moving=play?.kind==='jog'||play?.kind==='chase'?1:play?.kind==='jacks'?.91:riding?.18:Math.min(1,(person.speed??0)*.287);
      const wave=step*2-.441;
      const breath=t*1.47+seed*19;
      if(person.routine){
        const [x,y,z]=person.routine.flow;
        flow.setXYZW(i,x,y,z,-.00021);
      }else if(riding){
        // The rider looks into the turn. The unused vertical gaze channel
        // carries speed for the loose ends of hair and the seated shirt.
        const pace=Math.min(1,(person.speed??0)/9);
        const phase=riding.crank??person.crank??0;
        flow.setXYZW(i,.004*Math.sin(breath)+pace*.009*Math.sin(phase-.4)+.087*(riding.lean??0),
          pace*(.035+.005*Math.sin(2*phase-.63)),.023*pace+.004*Math.sin(breath*.83),1+pace);
      }else flow.setXYZW(i,.0031*Math.sin(breath)+.022*moving*Math.sin(step-.633),
        .0027*Math.sin(breath*.83)+.011*moving*Math.sin(wave),
        .0025*Math.cos(breath)+.008*moving*Math.cos(wave),person.bend?-1-person.bend:
          (person.lookY??0)+.00022*Math.cos(t*1.47+seed*7));
    }
    mesh.setMatrixAt(i,matrix);
  }
  function flush() {
    mesh.visible=mesh.count>0;
    if (!mesh.count) return;
    traits.needsUpdate=tone.needsUpdate=expression.needsUpdate=flow.needsUpdate=face.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,push,flush};
}

// Notice the lens only when it comes into view. Limit iris translation so
// the white of the eye stays visible at both ends of a glance.
function notice(person,angle,slope) {
  const attention=T.MathUtils.smoothstep(Math.cos(angle),.45,.92);
  person.lookX=T.MathUtils.clamp(.0096*Math.sin(angle),-.0041,.0041)*attention;
  person.lookY=T.MathUtils.clamp(slope*.0107,-.0021,.0021)*attention;
}

// A private palette and draw call for the profile preview. Borrow immutable
// mesh attributes plus the already sampled motion clips, without touching
// the live campus avatar, camera, room pose or any of the scene uniforms.
function portraitRig(rig,source,read){
  const group=new T.Group();
  group.name='Student portrait';
  const geometry=new T.BufferGeometry();
  geometry.setIndex(source.index);
  for(const [name,attribute] of Object.entries(source.attributes)){
    if(!attribute.isInstancedBufferAttribute)geometry.setAttribute(name,attribute);
  }
  const rows=new Float32Array(rig.rowSize);
  const texture=new T.DataTexture(rows,rig.width,1,T.RGBAFormat,T.FloatType);
  texture.magFilter=texture.minFilter=T.NearestFilter;
  const material=peopleMaterial(null,texture,false,true);
  const body=batch(group,geometry,material,1);
  const person={ground:true,speed:0,style:.73,detail:true};
  const identity=new T.Matrix4();
  function update(t=0,options={}){
    const live=read();
    person.phase=(t*.276)%1;
    person.color=options.color??live.color;
    person.emote=options.emote;
    person.until=options.until??0;
    notice(person,-group.rotation.y,-.067);
    rig.write(person,t,rows,0);
    rig.fitDigits(rows,0);
    texture.needsUpdate=true;
    body.mesh.count=0;
    body.push(identity,person,0,false,clothing(options.look??live.look),t);
    body.flush();
  }
  function dispose(){
    group.removeFromParent();group.clear();
    // The static vertex buffers belong to the active campus mesh. Only
    // release the portrait's instance attributes and one-row pose texture.
    geometry.setIndex(null);
    for(const name of Object.keys(source.attributes)){
      if(geometry.attributes[name]===source.attributes[name])geometry.deleteAttribute(name);
    }
    body.mesh.dispose();geometry.dispose();material.dispose();texture.dispose();
  }
  update();
  return {group,update,dispose};
}

function card(parent,field) {
  const canvas=document.createElement('canvas');
  const draw=canvas.getContext('2d');
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  // Keep labels readable through the hand-painted postprocess. They still obey
  // scene depth, so people on the other side of a wall have no floating marker.
  const material=new T.ShaderMaterial({
    name:'Friend label',
    glslVersion:T.GLSL3,
    transparent:true,depthWrite:false,blending:T.NoBlending,
    uniforms:{tCard:{value:texture},uEye:field.uniforms.uEye},
    vertexShader:`
      out vec2 vUv;
      void main(){
        vUv=uv;
        vec4 centre=modelViewMatrix*vec4(0.,0.,0.,1.);
        centre.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
        gl_Position=projectionMatrix*centre;
      }
    `,
    fragmentShader:`
      in vec2 vUv;
      uniform sampler2D tCard;
      uniform float uEye;
      layout(location=0) out vec4 outC;
      void main(){
        vec4 c=texture(tCard,vUv);
        if(c.a<0.45)discard;
        outC=vec4(c.rgb*1.16/max(0.1,uEye),0.39);
      }
    `,
  });
  const sprite=new T.Mesh(new T.PlaneGeometry(),material);
  sprite.name='Friend label';
  parent.add(sprite);
  let previous='', ratio=1;
  function place(person,distance) {
    const message=person.emote?gesture(person.emote)?.label:null;
    const text=person.number?'#'+person.number:message?person.name+'  ·  '+message:person.name;
    const key=person.color+'|'+text;
    if(previous!==key) {
      previous=key;
      const font='600 33px Manrope, system-ui, sans-serif';
      draw.font=font;
      const measured=Math.ceil(draw.measureText(text).width);
      const w=canvas.width=Math.max(148,Math.min(784,measured+96));
      const h=canvas.height=76;
      draw.fillStyle='rgba(13,25,32,.89)';
      draw.beginPath();draw.roundRect(3,3,w-6,h-6,35);draw.fill();
      draw.strokeStyle='rgba(255,255,255,.58)';draw.lineWidth=2;draw.stroke();
      draw.beginPath();draw.arc(36,h/2,12,0,Math.PI*2);draw.fillStyle=person.color;draw.fill();draw.stroke();
      draw.font=font;
      draw.fillStyle='#f8f7ec';
      draw.textBaseline='middle';
      draw.fillText(text,65,h/2+1,w-87);
      texture.needsUpdate=true;
      ratio=w/h;
    }
    const fade=T.MathUtils.smoothstep(distance,0.7,1.6)*(1-T.MathUtils.smoothstep(distance,36,44));
    const size=fade*Math.min(1.54,Math.max(0.17,distance*0.044));
    const sit = person.emote==='sit' && person.speed<0.18;
    const h=person.workout?(swimming(person.workout.kind)?.54:person.workout.kind==='pullup'?.53:2.3):
      person.seat?1.676:sit?1.32:2.09;
    sprite.position.set(person.x,person.y+h+size*0.55,person.z);
    sprite.scale.set(size*ratio,size,1);
    sprite.visible=fade>0.12;
  }
  function dispose(){sprite.removeFromParent();sprite.geometry.dispose();texture.dispose();material.dispose();}
  return {sprite,place,dispose};
}

export function createStudents({scene,field,camera,player,wanderer,phone,quality,diningRoom,climate,nearbyAnimal,
  pavingAt=p=>p.y,surfaceAt,canStand=()=>true}) {
  const low=phone||quality==='low';
  const budget=low?11:quality==='medium'?22:34;
  const diners=createDiners({player,camera,low});
  const teamLimit=12;
  const max=CAPACITY+budget+4+teamLimit; // Room, ambient, keeper, bowler, two fielders and teams
  const group=new T.Group();
  group.name='Campus life';
  scene.add(group);
  const {man}=wanderer;
  const rig=createMotion(man);
  const rows=new Float32Array(max*rig.rowSize);
  const poseRows=Array.from({length:max},(_,i)=>rows.subarray(i*rig.rowSize,(i+1)*rig.rowSize));
  const texture=new T.DataTexture(rows,rig.width,max,T.RGBAFormat,T.FloatType);
  texture.magFilter=texture.minFilter=T.NearestFilter;
  // A quiet courtyard normally needs only a handful of rows. Three's
  // DataTexture ranges are one scanline per upload. Avoid dozens of
  // small uploads in a crowd by switching back to one contiguous image.
  function upload(count){
    texture.clearUpdateRanges();
    if(!count)return;
    if(count<=6)for(let i=0;i<count;i++)texture.addUpdateRange(i*rig.rowSize,rig.rowSize);
    texture.needsUpdate=true;
  }
  const clothes=peopleMaterial(field,texture,false,false);
  const near=batch(group,studentGeometry(man,rig.index,true),clothes,max);
  const middle=batch(group,studentLod(near.mesh.geometry),clothes,max);
  const far=batch(group,studentGeometry(man,rig.index,false),clothes,max);
  const bicycles=batch(group,cycleGeometry(),peopleMaterial(field,texture,true),max);
  const shadow=shadows(group,field,max,rig,rows,surfaceAt);
  const settle=shoeContact(man,rig,near.mesh.geometry);
  const batches=[near,middle,far,bicycles,shadow];
  const cards=new Map(), traits=lookFor(0,true);
  const labels=[],shown=[],centre=new T.Vector3();
  // Prioritise nearby friends, active gestures and the current chaser. Keep
  // labels out of one another even if a full room is standing in two rows.
  function finishLabels(){
    labels.sort((a,b)=>a.priority-b.priority);
    shown.length=0;
    for(const label of labels) {
      const {sprite}=label;
      sprite.visible=false;
      if(shown.length>=(low?5:10))continue;
      centre.copy(sprite.position).applyMatrix4(camera.matrixWorldInverse);
      if(centre.z>-0.4)continue;
      const d=-centre.z,P=camera.projectionMatrix;
      const w=sprite.scale.x*0.5*P.elements[0]/d;
      const h=sprite.scale.y*0.5*P.elements[5]/d;
      centre.applyMatrix4(P);
      if(Math.abs(centre.x)+w>1.02 || Math.abs(centre.y)+h>1.02)continue;
      if(shown.some(o=>Math.abs(o.x-centre.x)<o.w+w+0.011 && Math.abs(o.y-centre.y)<o.h+h+0.014))continue;
      sprite.visible=true;
      label.x=centre.x;label.y=centre.y;label.w=w;label.h=h;
      shown.push(label);
    }
  }
  const self={look:traits,local:true,ground:true,phase:0};
  const traveller={body:0,hair:0,skin:3,shirt:0,pants:3,bottom:4,glasses:false,pack:false};
  const keeperLook={...traits,skin:0.42,features:8|32,style:0.19};
  const bowler={look:clothing({body:0,hair:1,shirt:2,pants:2,bottom:5,glasses:false,pack:false,skin:2}),
    ground:true,speed:0,style:.711,workout:{kind:'bowl',phase:0}};
  const fielders=[0,1].map(body=>({
    look:clothing({body,hair:body?2:3,shirt:2,pants:2,bottom:5,glasses:false,pack:false,skin:body?3:1}),
    ground:true,speed:0,style:body?.413:.256,workout:{kind:'ready',phase:0},
  }));
  const offsets=new WeakMap(),seated=new WeakMap();
  let keeper=null,bat=null,ballGrip=null,bowling=false;
  // The match controller owns the roster. Copy just the live pose into
  // reusable render slots, so neither room interpolation nor idle glances
  // can change gameplay. Match headings already face +Z at zero radians.
  const team=Array.from({length:teamLimit},()=>({team:true,ground:true}));
  const playing=new Map();
  const gazeMatrix=new T.Matrix4(),shot=new T.Vector3();
  let football=null,onPitch=0,frame=0;
  function setFootball(players){
    if(!players&&football)for(const p of team)p.lastFrame=-1;
    football=players;
  }
  // The keeper can be shuffling at over 2 m/s on impact. Hold the
  // leading boot on the turf while the capsule brakes underneath it.
  // Use the actual displayed positions, including room interpolation.
  function plantSave(p,save,heading){
    const r=p.reaction??={};
    Object.assign(r,save);
    const carry=T.MathUtils.clamp((.44-save.phase)*.818,0,.065);
    if(save.phase<.37||p.lastFrame!==frame-1||p.lastAction!=='parry'||
      p.lastId!==p.id||p.lastStyle!==p.style||r.anchorX==null){
      r.anchorX=p.x+Math.sin(heading)*p.speed*carry;
      r.anchorZ=p.z+Math.cos(heading)*p.speed*carry;
      r.shuffle=T.MathUtils.smoothstep(p.speed,.25,2.24);
    }
    const x=r.anchorX-p.x,z=r.anchorZ-p.z,s=Math.sin(p.yaw),c=Math.cos(p.yaw);
    const decay=1.-T.MathUtils.smoothstep(r.phase,.673,.877);
    r.plantX=T.MathUtils.clamp(c*x-s*z,-.193,.193)*decay;
    r.plantZ=T.MathUtils.clamp(s*x+c*z,-.132,.132)*decay;
    const shuffling=T.MathUtils.smoothstep(p.speed,.055,.982);
    r.stride=p.phase;
    r.strideX=-.334*shuffling*Math.sin(save.turn);
    r.strideZ=.407*shuffling*Math.cos(save.turn);
    p.workout=r;
  }
  function blendTeam(p){
    // Only visible team members need a history. Never blend a player
    // into a reused slot, or a stale pose from outside the frustum.
    p.lastPose??=new Float32Array(rig.rowSize);
    const k=p.workout?.kind??(p.speed>.1?'Move':'Idle');
    if(p.lastFrame!==frame-1||p.lastId!==p.id||p.lastStyle!==p.style){
      p.transition=0;
    }else if(p.lastAction!==k){
      p.fromPose??=new Float32Array(rig.rowSize);
      p.fromPose.set(p.lastPose);
      p.transition=k==='instep'||k==='trap'?.131:k==='coach'||k==='applaud'?.221:.152;
      p.elapsed=0;
    }
    if(p.transition){
      p.elapsed+=p.dt;
      let amount=p.elapsed/p.transition;
      // Even a late match packet must hit the ball on the same frame.
      if(k==='instep'||k==='trap')amount=Math.max(amount,p.workout.phase/(k==='trap'?.496:.371));
      if(k==='parry')amount=Math.max(amount,p.workout.phase/.436);
      if(amount>=1)p.transition=0;
      else{
        const curve=T.MathUtils.smoothstep(amount,0,1);
        rig.blendPose(p.fromPose,rows,row,k==='trap'?.62*amount+.38*curve:curve);
      }
    }
    p.lastPose.set(poseRows[row]);
    p.lastAction=k;p.lastId=p.id;p.lastFrame=frame;p.lastStyle=p.style;
  }
  function setBowler(value){
    bowling=!!value;
    if(!bowling)return;
    bowler.x=value.x;bowler.y=value.y;bowler.z=value.z;
    bowler.yaw=value.yaw+Math.PI;
    bowler.color=value.color??'#285599';
    bowler.workout.phase=value.phase;
  }
  let fielding=0;
  function setFielders(poses){
    fielding=0;
    if(!poses)return;
    for(const pose of poses){
      if(!pose||fielding>=fielders.length)continue;
      const actor=fielders[fielding++];
      actor.x=pose.x;actor.y=pose.y;actor.z=pose.z;actor.yaw=pose.yaw+Math.PI;
      actor.color=pose.color??'#285599';
      actor.workout.kind=pose.kind;
      actor.workout.phase=pose.phase;
      actor.workout.weight=pose.weight??1;
    }
  }
  // The movement capsule stays in the aisle. Only the rendered figure moves
  // onto the furniture, leaving a clear standing position on exit.
  function anchor(person){
    const chair=person.seat;
    if(!chair)return person;
    let copy=seated.get(person);
    if(!copy){copy={};seated.set(person,copy);}
    return Object.assign(copy,person,{x:chair.x,z:chair.z,y:chair.y-.46,
      yaw:chair.yaw+Math.PI,speed:0,ground:true,bike:null});
  }
  // Friends arriving at exactly the same named spot would have coincident faces.
  // Separate their portraits gently, without changing positions on the room map.
  function portrait(peer,pose,slot,dt) {
    const d=Math.hypot(peer.x-player.x,peer.z-player.z);
    let nearby=offsets.get(peer);
    if(!nearby && d<0.38 && Math.abs(peer.y-player.y)<0.6 && peer.speed<0.25) {
      const bearing=pose.yaw??player.yaw+Math.PI;
      for(let i=0;i<10;i++){
        const k=(slot+i)%10;
        const distance=1.44+0.41*Math.floor(k/4);
        const angle=bearing+(k%2?1:-1)*((pose.visible?0.99:0.4)+0.74*Math.floor(k/2));
        const dx=Math.sin(angle)*distance,dz=Math.cos(angle)*distance;
        if(!pose.indoor && !canStand(peer.x+dx,peer.z+dz))continue;
        offsets.set(peer,nearby={dx,dz,amount:1,copy:{}});
        break;
      }
    }
    if(!nearby)return peer;
    if(d>8 || d>0.58 && peer.speed>0.25)nearby.amount*=Math.exp(-dt*7);
    else nearby.amount+=(1-T.MathUtils.smoothstep(d,0.23,1.26)-nearby.amount)*Math.min(1,dt*9);
    if(nearby.amount<0.01 || d>8){offsets.delete(peer);return peer;}
    const copy=Object.assign(nearby.copy,peer);
    copy.x+=nearby.dx*nearby.amount;
    copy.z+=nearby.dz*nearby.amount;
    return copy;
  }
  const frustum=new T.Frustum();
  const projection=new T.Matrix4();
  const ball=new T.Sphere(new T.Vector3(),1.5);
  let row=0,limit=0,diningCount=0,nearRange=0,middleRange=0;
  const detailBudget=low?2:quality==='medium'?4:5;
  const queue=Array.from({length:max},()=>({}));
  let queued=0;
  function enqueue(person,distance,style=person.look){
    if(queued===max)return;
    const item=queue[queued++];
    item.person=person;
    item.distance=distance;
    item.style=style;
  }
  const mirror={walk:null,first:false,active:false,time:0};
  const ridingSurface={},edge={};
  function draw(person,distance,t,style=person.look,reflecting=false) {
    if (row===max) return;
    const full=person.local || person.tripod || (person.keeper && distance<18) ||
      (distance<nearRange && near.mesh.count<detailBudget);
    const lod=full?near:distance<middleRange?middle:far;
    let floor=person.seat||person.workout||person.routine?person.y:pavingAt(person,surfaceAt);
    const height=person.fit?.scale??(person.workout?1:style.scale);
    let tilt=person.bike?.pitch??0,deck=null;
    // The walking root is eased over stairs. On an arch the wheelbase
    // instead rests on the chord joining the tyres' two contact points.
    if(person.bike&&person.ground&&surfaceAt&&floor>.03){
      const x=person.x,z=person.z,y=surfaceAt(x,z,ridingSurface);
      if(ridingSurface.deck&&Math.abs(y-floor)<.21){
        deck=ridingSurface;floor=y;
        const dx=Math.sin(person.yaw)*height,dz=Math.cos(person.yaw)*height;
        const ahead=surfaceAt(x+.622*dx,z+.622*dz,edge);
        if(edge.deck){
          const back=surfaceAt(x-.453*dx,z-.453*dz,edge);
          if(edge.deck){
            tilt=Math.atan2(back-ahead,1.075*height);
            floor=(.622*back+.453*ahead)/1.075;
          }
        }
      }
    }
    // A small allowance keeps the heel at the walking plane as the
    // animation transfers weight from one contact to the next.
    position.set(person.x,floor+(person.bike||person.seat||person.workout?0:0.004),person.z);
    if(person.bike)facing.setFromEuler(attitude.set(tilt,person.yaw,person.bike.lean??0,'YXZ'));
    else facing.setFromAxisAngle(up,person.yaw);
    const breadth=person.fit?.width??(person.workout?1:style.width);
    scale.set(height*breadth,height,height);
    if(person.local&&!person.team){
      person.lookX=person.lookY=0;
      if(!person.seat && !person.bike && !person.workout && person.speed<.12){
        const eye=camera.position,dx=eye.x-person.x,dz=eye.z-person.z;
        notice(person,Math.atan2(dx,dz)-person.yaw,(eye.y-floor-1.73*height)/Math.max(Math.hypot(dx,dz),.22));
      }
    }
    person.detail=full;
    if(person===self&&person.contact?.active){
      person.contact.frame.compose(position,facing,scale);
    }
    rig.write(person,t,rows,row);
    if(person.team){
      blendTeam(person);
      person.lookX=person.lookY=0;
      const r=person.workout;
      if(r?.kind==='parry'&&r.phase>0){
        gazeMatrix.fromArray(rows,row*rig.rowSize+rig.index.Head*16).invert();
        shot.set(r.lateral,r.height,Math.max(.33,r.depth)).applyMatrix4(gazeMatrix);
        const d=Math.max(.1,shot.z-.101);
        const follow=T.MathUtils.smoothstep(r.phase,.02,.288)*(1-T.MathUtils.smoothstep(r.phase,.559,.81));
        notice(person,Math.atan2(shot.x,d)*follow,(shot.y-1.734)*follow/d);
      }
    }
    if(!(person.local&&man.offBalance)&&person.ground&&!person.seat&&!person.bike&&!person.keeper&&distance<16&&person.speed<2.85&&
      person.workout?.kind!=='pullup'){
      position.y=floor+settle(rows,row,height,person.speed,!!(person.workout||person.routine),person.routine?.pose,
        person.emote&&gesture(person.emote)?.dance);
    }
    if(lod!==far)rig.fitDigits(rows,row);
    lod.push(transform.compose(position,facing,scale),person,row,false,style,t);
    if(person.workout?.kind==='bat'){
      if(!bat){
        bat=cricketGear(group,field,max);
        batches.push(bat);
      }
      bat.push(transform,person.workout);
    }else if(person===bowler && person.workout.phase<.6){
      if(!ballGrip){
        ballGrip=cricketGear(group,field,1,true);
        batches.push(ballGrip);
      }
      ballGrip.push(transform,rig.heldBall(person.workout,position));
    }
    if (person.bike) {
      scale.setScalar(height);
      bicycles.push(transform.compose(position,facing,scale),person,row,true,style);
    }
    // Moving legs are readable beyond the face-detail threshold on
    // open turf. Keep their projected outlines in the shared shadow pass.
    const outline=full||(person.team?distance<(low?15:29):!low&&distance<12);
    if(!reflecting)shadow.push(person,floor,row,transform,outline,style,deck);
    row++;
  }
  // The gym reflector renders before the main camera. Reuse the already
  // posed body when possible, clearing only its first-person cutaway. A
  // hidden walking avatar can use a spare instance at the end of the batch.
  function forMirror(render){
    if(mirror.active || (!mirror.walk&&!mirror.first))return render();
    mirror.active=true;
    const {mesh}=near;
    const attr=mesh.geometry.attributes.aTraits;
    const flags=attr.getY(0),prior=mesh.count,visible=mesh.visible,start=row;
    try{
      if(mirror.first){
        attr.setY(0,flags&~256);
        attr.needsUpdate=true;
      }else{
        draw(self,0,mirror.time,clothing(mirror.walk),true);
        near.flush();
        upload(row);
      }
      return render();
    }finally{
      if(mirror.first){
        attr.setY(0,flags);
        attr.needsUpdate=true;
      }
      mesh.count=prior;
      mesh.visible=visible;
      row=start;
      mirror.active=false;
    }
  }
  function update(dt,pose,state,ambient,t,gear) {
    clothes.uniforms.uPortraitFill.value=pose.tripod?1:0;
    frame++;
    row=queued=0;
    for (const b of batches) b.mesh.count=0;
    if(gear)shadow.equipment(gear);
    // The camera is changed by both the atlas and the in-world controls. Update
    // frustum here too, immediately before filtering actors for the current eye.
    camera.updateMatrixWorld();
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    // Angular height follows field of view. A telephoto shot at the same
    // distance as a wide walking view deserves more detail. Full figures
    // beyond the per-frame budget fall back to the same articulated mesh.
    const focal=camera.projectionMatrix.elements[5];
    nearRange=T.MathUtils.clamp(focal*(low?4.52:6.42),4,low?12:19);
    middleRange=T.MathUtils.clamp(focal*(low?16.5:22.8),16,low?35:51);
    const eye=camera.position;
    const close=(p,d)=>{
      if (Math.abs(p.x-eye.x)>d || Math.abs(p.z-eye.z)>d || eye.y-p.y>d) return Infinity;
      const exercise=p.workout;
      ball.center.set(p.x,p.y+(exercise?(swimming(exercise.kind)?-.23:exercise.kind==='pullup'?-.88:1.12):1),p.z);
      const distance=eye.distanceTo(ball.center);
      if (!frustum.intersectsSphere(ball)){
        // A telephoto view of the basket can exclude the passer.
        if(!exercise?.drawBall)return Infinity;
        ball.center.copy(exercise.ball).applyAxisAngle(up,p.yaw);
        ball.center.x+=p.x;ball.center.y+=p.y;ball.center.z+=p.z;
        if(!frustum.intersectsSphere(ball))return Infinity;
      }
      if (distance>d || distance<0.77) return Infinity;
      return distance;
    };
    const playingCount=pose.indoor?0:Math.min(teamLimit,football?.length??0);
    playing.clear();
    onPitch=0;
    let matchSelf=false;
    for(let i=0;i<playingCount;i++){
      const entry=football[i];
      if(!entry)continue;
      const p=team[i];
      p.local=!!entry.local;
      if(p.local)matchSelf=true;
      p.id=entry.peerId;
      if(p.id)playing.set(p.id,p);
      p.hidden=!!entry.hidden;
      if(p.hidden)continue;
      p.x=entry.x;p.y=entry.y;p.z=entry.z;p.yaw=entry.yaw;
      p.phase=entry.phase??0;p.speed=entry.speed??0;
      p.dt=dt;
      p.workout=entry.workout;
      p.style=entry.style??(i+.5)/teamLimit;
      // The match heading remains available to the next kick. Square up
      // only the visible keeper, and ease back into the running direction.
      const save=p.workout?.kind==='parry'?p.workout:null;
      if(save&&save.phase<.772)p.yaw+=save.turn;
      if((save||p.returning||p.lastAction==='parry')&&p.lastFrame===frame-1&&p.lastId===p.id&&p.lastStyle===p.style){
        const raw=p.yaw-p.heading;
        const delta=Math.atan2(Math.sin(raw),Math.cos(raw));
        const snap=save&&save.phase>=.367&&save.phase<.72;
        const maxTurn=dt*14.6;
        p.returning=!snap&&Math.abs(delta)>maxTurn;
        if(p.returning)p.yaw=p.heading+Math.sign(delta)*maxTurn;
      }else p.returning=false;
      p.heading=p.yaw;
      if(save)plantSave(p,save,entry.yaw);
      p.number=Number.isInteger(entry.number)&&entry.number>0&&entry.number<100?entry.number:0;
      p.kit=Number.isInteger(entry.kit)&&entry.kit>0&&entry.kit<128?entry.kit:0;
      p.color=entry.color;p.look=clothing(entry.look);
      p.fit=p.local||p.id?undefined:entry.fit;
      p.band=!!entry.band&&!p.local&&!p.id;
      const distance=close(p,low?94:146);
      if(!Number.isFinite(distance))continue;
      enqueue(p,p.local?0:distance);
      onPitch++;
    }
    const bike=!pose.indoor && player.bikePose;
    const routine=state.workout;
    mirror.first=!!routine?.first;
    mirror.walk=null;
    self.workout=routine;
    self.bend=0;
    self.contact=state.student&&pose.visible&&!pose.indoor&&!bike&&!state.seat&&!routine&&!state.emote&&
      !matchSelf&&player.onGround!==false&&!man.offBalance&&!player.impact?nearbyAnimal?.():null;
    self.cloak=!!pose.cloak&&!state.student&&!bike&&!state.seat&&!routine&&!matchSelf;
    if(matchSelf){
      mirror.first=false;
    }else if(routine){
      Object.assign(self,{x:routine.x,y:routine.y,z:routine.z,bike:null,yaw:routine.yaw+Math.PI,
        seat:null,seatFirst:false,speed:0,ground:!swimming(routine.kind),color:state.color,
        emote:null,until:0,interiorLight:pose.indoor?1:0});
      draw(self,0,t,clothing(state.look));
    }else if (bike||state.seat ? !pose.hideRider :
      ((state.student||self.cloak) && pose.visible) || (pose.indoor && !pose.visible)) {
      Object.assign(self,{x:player.x,y:player.y??0,z:player.z,bike,yaw:bike?.yaw??pose.yaw??player.yaw+Math.PI,
        seat:state.seat,seatFirst:!!state.seat&&(pose.seatedFirst??!pose.visible),
        speed:pose.speed??Math.hypot(player.vx??0,player.vz??0),ground:player.onGround!==false,color:state.color,
        emote:state.emote,until:state.until,interiorLight:pose.indoor?1:0});
      if(!bike){
        const stride=crowdStride(self.speed);
        self.phase=(self.phase+(self.speed>0.1?self.speed/stride:0.32)*dt)%1;
      }
      mirror.first=self.seatFirst;
      if(!bike && !state.seat && !pose.visible){
        mirror.walk=state.look??DEFAULT_LOOK;
        mirror.time=t;
      }else if(self.cloak){
        // Keep the head and back in register with the simulated cloth.
        self.color='#d6c8b1';self.emote=null;
        const look=state.look??DEFAULT_LOOK;
        traveller.body=look.body??0;traveller.skin=look.skin;traveller.face=look.face??0;
        draw(self,0,t,clothing(traveller));
      }else draw(anchor(self),0,t,clothing(state.look));
    }
    if(bowling&&!pose.indoor){
      const distance=close(bowler,81);
      if(Number.isFinite(distance))enqueue(bowler,distance);
    }
    if(!pose.indoor)for(let j=0;j<fielding;j++){
      const fielder=fielders[j],distance=close(fielder,131);
      if(Number.isFinite(distance))enqueue(fielder,distance);
    }
    if(keeper && !pose.indoor){
      keeper.look=keeperLook;
      const distance=close(keeper,81);
      if(Number.isFinite(distance))enqueue(keeper,distance);
    }
    for (const [id,label] of cards) {
      if (!state.peers.some(peer=>peer.id===id)) {label.dispose();cards.delete(id);}
      else label.sprite.visible=false;
    }
    labels.length=0;
    let slot=0;
    for (const source of state.peers) {
      if((source.indoor??0)!==(state.indoor??0))continue;
      const footballer=playing.get(source.id);
      if(footballer?.hidden)continue;
      const stride=crowdStride(source.speed??0);
      source.phase=((source.phase??0)+(source.speed>0.07 ? source.speed/stride : 0.32)*dt)%1;
      const peer=footballer??(source.seat?anchor(source):source.workout?source:source.courtPose??portrait(source,pose,slot,dt));
      if(peer!==source)slot++;
      const distance=close(peer,low?91:165);
      if(!Number.isFinite(distance)) continue;
      if(!footballer){
        peer.interiorLight=pose.indoor || (!source.workout&&peer.y>2)?1:0;
        enqueue(peer,distance,clothing(source.look));
      }
      if (distance<44 && !pose.hideNames) {
        if (!cards.has(peer.id)) cards.set(peer.id,card(group,field));
        const label=cards.get(peer.id);
        label.place(peer,distance);
        if(label.sprite.visible){
          label.priority=distance-(state.tag?.it===peer.id?50:peer.emote?12:0);
          labels.push(label);
        }
      }
    }
    finishLabels();
    diningCount=0;
    const hall=pose.indoor&&diningRoom?.();
    const guests=diners(pose.paused?0:dt,hall,pose.indoor,state,hall?climate?.state().hour:0);
    for(const guest of guests){
      const distance=close(guest,32);
      if(!Number.isFinite(distance))continue;
      enqueue(guest,distance);
      diningCount++;
    }
    if (state.crowd && !pose.indoor) {
      const active=[];
      for(const student of ambient) {
        if(playingCount&&student.workout?.kind==='juggle')continue;
        const distance=close(student,low?73:134);
        if(!Number.isFinite(distance))continue;
        student.distance=distance;
        active.push(student);
      }
      active.sort((a,b)=>a.distance-b.distance);
      limit=Math.min(active.length,budget);
      for(let k=0;k<limit;k++)enqueue(active[k],active[k].distance);
    } else limit=0;
    // Guests can join in any order. Never spend the last close-up slot
    // across the road while someone walks directly in front of the lens.
    for(let i=1;i<queued;i++){
      const candidate=queue[i];
      let at=i;
      while(at&&queue[at-1].distance>candidate.distance){
        queue[at]=queue[at-1];
        at--;
      }
      queue[at]=candidate;
    }
    // The queue is already ordered by distance. Keep the visitor's
    // first slot and let the nearest five walkers part the same lawn.
    let slotOnLawn=1;
    for(let i=0;i<queued;i++){
      const item=queue[i],person=item.person;
      if(slotOnLawn<6 && item.distance<14 && !pose.indoor && person.y<.28 && person.y>-.28 && !person.seat){
        field.setPusher?.(slotOnLawn++,person.x,person.y+.18,person.z,.189+.032*Math.min(1,(person.speed||0)/3));
      }
      draw(item.person,item.distance,t,item.style);
      item.person=item.style=null;
    }
    if(field.setPusher)for(;slotOnLawn<6;slotOnLawn++)field.setPusher(slotOnLawn,0,0,0,0);
    upload(row);
    for (const b of batches)b.flush();
  }
  function dispose(){
    for(const label of cards.values())label.dispose();
    for(const b of batches) {b.mesh.geometry.dispose();b.mesh.dispose();}
    bat?.mesh.material.dispose();
    ballGrip?.mesh.material.dispose();
    clothes.dispose();bicycles.mesh.material.dispose();shadow.mesh.material.dispose();texture.dispose();
    group.removeFromParent();
  }
  function stats(){
    const full=near.mesh.count,medium=middle.mesh.count;
    return {visible:row,labels:shown.length,close:full+medium,full,medium,
      distant:far.mesh.count,cycles:bicycles.mesh.count,ambient:limit+diningCount,football:onPitch,diners:diningCount};
  }
  return {group,update,stats,dispose,forMirror,focusEyes:eyeTargets([near,middle],rig,poseRows),workoutEye:rig.workoutEye,setBowler,setFielders,setFootball,setKeeper:p=>{keeper=p;},
    bodies:[near.mesh,middle.mesh,far.mesh],createPortrait:read=>portraitRig(rig,near.mesh.geometry,read)};
}
