import * as T from 'three';
import {HABITATS,animal} from './routes.js';
import {MAX_BONES} from './pose.js';
import {dogPose,dogSkin} from './dog.js';
import {peafowlPose,peafowlSkin} from './peafowl.js';
import {coatMaterial} from './coat.js';
import {contactShadows} from './shade.js';
import {clamp,smooth} from './math.js';
import {nearbySounds} from './calls.js';
import {createCompanion} from './companion.js';
import {dogTreat} from './dog-treat.js';

const species=[
  {name:'Dogs',skin:dogSkin,pose:dogPose},
  {name:'Indian peafowl',skin:peafowlSkin,pose:peafowlPose},
];
function instances(group,geometry,material,name,capacity){
  const mesh=new T.InstancedMesh(geometry,material,capacity);
  const ids=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
  geometry.setAttribute('aAnimal',ids.setUsage(T.DynamicDrawUsage));
  mesh.name=name;mesh.count=0;mesh.visible=false;
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(mesh);
  function place(world,row,s,fade){
    const i=mesh.count++;
    ids.setXYZW(i,row,s.coat,s.bird?s.display:s.blink,fade);
    mesh.setMatrixAt(i,world);
  }
  function flush(){
    mesh.visible=mesh.count>0;
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=ids.needsUpdate=true;
  }
  return {mesh,place,flush};
}

export function campusFauna(runtime,{phone=false,quality='medium',isWater}={}){
  const {nature,field,camera,player}=runtime;
  const small=phone||quality==='low';
  const group=new T.Group();
  group.name='Verge wildlife';
  nature.group.add(group);
  const animals=HABITATS.map(animal);
  const companion=createCompanion(runtime,animals,isWater);
  const treat=dogTreat(group,field,player);
  const contact={frame:new T.Matrix4(),crown:new T.Vector3(),normal:new T.Vector3(),hold:treat.hold,idle:1};
  const capacity=animals.length;
  const data=new Float32Array(MAX_BONES*3*4*capacity);
  const palette=new T.DataTexture(data,MAX_BONES*3,capacity,T.RGBAFormat,T.FloatType);
  palette.name='Wildlife bones';
  const material=coatMaterial(field,palette);
  const audio=nearbySounds();
  const shadows=contactShadows(group,field,capacity);
  const packs=species.map(spec=>({
    form:spec.pose(),
    near:instances(group,spec.skin(false),material,spec.name+' nearby',capacity),
    far:instances(group,spec.skin(true),material,spec.name+' distant',capacity)
  }));
  const world=new T.Matrix4(),scale=new T.Vector3();
  const forward=new T.Vector3(),normal=new T.Vector3(),across=new T.Vector3();
  const frustum=new T.Frustum(),projection=new T.Matrix4(),sphere=new T.Sphere();
  const stats={visible:0,near:0,draws:0,triangles:0,simulated:0};
  const u=field.uniforms;
  function update(dt,reduced=false,sound){
    const step=reduced?0:clamp(dt,0,.1);
    const eye=camera.position;
    const drone=runtime.ui?.drone;
    const survey=drone?.flight?.id===1;
    const v=u.uSunDir.value;
    const castReach=1/Math.max(v.y,.17);
    let rows=0,displaySeason,coverts=1;
    stats.near=stats.draws=stats.triangles=stats.simulated=0;
    for(const p of packs)p.near.mesh.count=p.far.mesh.count=0;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const focal=clamp(Math.tan(Math.PI/6)/Math.tan(camera.fov*Math.PI/360),.8,2.4);
    const scaleLOD=small?.65:1;
    companion.update(clamp(dt,0,.1),u.uWet.value,u.uNight.value);
    treat.place(companion.pose,companion.bite,reduced);
    contact.active=false;contact.reduced=reduced;
    if(!runtime.ui?.paused)contact.idle=Math.min(1,contact.idle+clamp(dt,0,.1));
    for(const a of animals){
      const {s}=a;
      const visiting=companion.controls(a);
      const max=(s.bird?63:53)*scaleLOD*focal;
      const limit=max+a.radius;
      if(!visiting&&eye.distanceToSquared(a.centre)>limit*limit)continue;
      if(s.bird&&u.uNight.value>=.69)continue;
      if(s.bird&&displaySeason===undefined){
        const clock=runtime.climate?.state();
        const month=+(clock?.date?.slice(5,7)||0);
        // A northern breeding cycle. The long coverts return over
        // spring, then loosen and fall after the late monsoon.
        const day=+(clock?.date?.slice(8,10)||1);
        const season=month+(day-1)/31;
        if(month)coverts=smooth(2,4.95,season)*(1-smooth(8.84,9.81,season));
        const rise=clock?.daylight?.rise??5.4,set=clock?.daylight?.set??19.3,h=clock?.hour??0;
        displaySeason=month>=5&&month<=8&&((h>=rise&&h<rise+3.6)||(h>=set-3&&h<set));
        material.uniforms.uTrainClock.value+=step;
      }
      if(step>0){
        if(!visiting&&survey&&a.parkingCue)a.parkingCue(drone.time);
        else if(!visiting)a.update(step,player,u.uNight.value,u.uWet.value,displaySeason);
        stats.simulated++;
        if(!drone?.mode&&sound?.bus)audio.listen(s,camera,sound.bus);
      }
      sphere.center.set(s.x,s.y+.37,s.z);
      const d=eye.distanceTo(sphere.center);
      if(d>=max)continue;
      sphere.radius=(s.bird?1.83:1)+castReach;
      if(!frustum.intersectsSphere(sphere))continue;
      const pack=packs[Number(s.bird)],near=d<(s.bird?21:15)*scaleLOD*focal;
      const batch=near?pack.near:pack.far;
      const fade=(1-smooth(max*.84,max,d))*(s.bird?1-smooth(.23,.69,u.uNight.value):1);
      const form=pack.form;
      if(s.coat===6){
        coverts=Math.max(coverts,smooth(.025,.28,s.display));
        material.uniforms.uCoverts.value=coverts;
      }
      form.move(s,coverts);
      form.r.write(data,rows);
      if(s.slopeX||s.slopeZ){
        // Fit the whole stance to this deck face. Rolling a rigid basis
        // with the ramp keeps the uphill feet out of the boards.
        const x=Math.cos(s.heading),z=Math.sin(s.heading);
        forward.set(x,x*s.slopeX+z*s.slopeZ,z).normalize();
        normal.set(-s.slopeX,1,-s.slopeZ).normalize();
        world.makeBasis(forward,normal,across.crossVectors(forward,normal));
      }else world.makeRotationY(-s.heading);
      world.scale(scale.setScalar(s.size)).setPosition(s.x,s.y,s.z);
      if(s===companion.pose&&companion.action){
        contact.active=true;contact.idle=0;
        contact.age=companion.elapsed;
        contact.feed=companion.action==='feed';
        // Follow the skin between the ears, not an approximate world
        // height. The head pitches up and rolls under the hand.
        const stroke=reduced?0:Math.sin((contact.age-.61)*9.1);
        contact.crown.set(.292+.017*stroke,.659-.004*stroke,0)
          .applyMatrix4(form.r.m[2]).applyMatrix4(world);
        contact.normal.set(.22+.204*stroke,1,0)
          .transformDirection(form.r.m[2]).transformDirection(world);
      }
      batch.place(world,rows,s,fade);
      shadows.add(rows,s,form,world,fade);
      if(near)stats.near++;
      stats.triangles+=batch.mesh.geometry.index.count/3+2;
      rows++;
    }
    for(const p of packs){
      p.near.flush();p.far.flush();
      if(p.near.mesh.visible)stats.draws++;
      if(p.far.mesh.visible)stats.draws++;
    }
    if(rows){palette.needsUpdate=true;stats.draws++;}
    shadows.flush(rows);
    group.visible=rows>0;stats.visible=rows;
  }
  return {group,animals,stats,audio,update,companion,contact};
}
