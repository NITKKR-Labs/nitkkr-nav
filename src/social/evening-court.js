import * as T from 'three';
import {COURTS,fieldPoint} from '../campus/architecture/sports-layout.js';
import {eveningSession} from '../activities/passing.js';
import {courtHours} from './timetable.js';
import {clubEquipment} from './club-props.js';
import {performer,sampleRoutine,period} from './routine.js';

const court=COURTS.basketball,pitch=COURTS.football;
const bags=[
  {...fieldPoint(pitch,14.36,-18.78),y:pitch.surfaceY,angle:-.21-pitch.yaw*Math.PI/180},
  {...fieldPoint(court,-7.92,8.65),y:court.surfaceY,angle:Math.PI-.72-court.yaw*Math.PI/180},
];
const close=(a,b,r)=>Math.abs(a.x-b.x)<r&&Math.abs(a.z-b.z)<r&&a.y<r;

export function eveningCourt({scene,camera,field,climate,phone,activity}){
  const person=performer();
  let equipment,pack,shadow;
  let elapsed=11.43;
  const range=phone?43:76;

  function showPack(pos){
    if(!pack){
      equipment=clubEquipment(scene,field);
      pack=equipment.make('daypack',0,0,0);
      shadow=new T.Mesh(new T.PlaneGeometry(.59,.466).rotateX(-Math.PI/2),
        new T.ShaderMaterial({
          blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
          blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
          transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6.18,polygonOffsetUnits:-26,
          vertexShader:'varying vec2 v;void main(){v=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.01,.015,.02,.68*(1.-smoothstep(.14,1.,dot(v,v))));}'
        }));
      shadow.position.y=.003;
      pack.add(shadow);
    }
    pack.position.set(pos.x,pos.y+.002,pos.z);
    pack.rotation.y=pos.angle;
    pack.visible=true;
  }

  function update(dt,enabled,state,people){
    if(pack)pack.visible=false;
    if(!enabled)return;
    const eye=camera.position;
    if(!close(eye,court,range+12)&&!close(eye,pitch,range+25))return;
    const sky=climate?.state();
    const id=activity?.();
    const practice=id==='first-touch',onCourt=!practice&&courtHours(sky?.hour,sky?.weather);
    const location=onCourt?bags[1]:bags[0];
    if((onCourt||practice||eveningSession(sky?.hour,sky?.weather))&&close(eye,location,phone?18:33))showPack(location);
    // Shooting stations and the multiplayer arc use the north basket.
    // Evening activities continue independently on the south half.
    if(!onCourt||!close(eye,person,range))return;
    elapsed=(elapsed+dt)%period;
    people.push(sampleRoutine(person,elapsed));
  }
  return {update,dispose(){
    if(!pack)return;
    shadow.geometry.dispose();shadow.material.dispose();
    equipment.dispose();
  }};
}
