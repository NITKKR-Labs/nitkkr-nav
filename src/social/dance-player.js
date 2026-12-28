import {Quaternion,Vector3,MathUtils} from 'three';
import {STEPS,chain,rate,channels,frames} from './steps.js';

// The game build supplies the compact rotation channels for the campus rig.
// No GLTF loader, source skeleton, models or external requests in play.
const packed='';
let table;
export function installSteps(encoded=packed){
  const bytes=atob(encoded),rows=frames*STEPS.length;
  if(bytes.length!==rows*channels*2)throw Error('Wrong size for rehearsal data');
  const values=new Int16Array(rows*channels);
  for(let c=0;c<channels;c++){
    let value=0;
    for(let i=0;i<rows;i++){
      const p=c*rows+i;
      value+=bytes.charCodeAt(p)|(bytes.charCodeAt(p+values.length)<<8);
      values[i*channels+c]=value;
    }
  }
  table=values;
}

const V=()=>new Vector3();
const palm=(s)=>s==='l'?0:1;
const fingerShape={thumb:.29,index:.65,middle:.79,ring:.91,pinky:1.02};
const smooth=MathUtils.smoothstep;
const z=new Vector3(0,0,1);
export function createFreestyle({names,bind,parents,matrices}){
  const rest=names.map(()=>new Quaternion()),posed=names.map(()=>new Quaternion());
  const offset=names.map(k=>chain.indexOf(k)<0?-1:5+4*chain.indexOf(k));
  const digit=names.map(k=>{
    const match=/^(thumb|middle|pinky|ring|index)_0([123])_([lr])$/.exec(k);
    if(!match)return null;
    const [,finger,joint,side]=match;
    return {channel:3+palm(side),angle:(side==='l'?-1:1)*fingerShape[finger]*[0,.81,1,.55][joint]};
  });
  const q=new Quaternion(),end=new Quaternion(),local=new Quaternion();
  const point=V(),start=V(),goal=V();
  let row,alpha;
  const val=c=>table[row+c]+alpha*(table[row+channels+c]-table[row+c]);
  function sample(person,g,age){
    if(!table||person.seat||person.workout||person.cover||person.sport||person.team||
       person.bike||person.cloak||person.keeper||person.meal||person.ground===false)return;
    const fade=smooth(age,0,.45)*smooth(g.seconds-age,0,.52)*(1-smooth(person.speed||0,.06,1.45));
    if(fade<=0)return;
    const tick=Math.min(frames-1,Math.max(0,age*rate)),i=Math.min(frames-2,Math.floor(tick));
    row=(g.slot*frames+i)*channels;
    alpha=tick-i;
    const blending=fade<1;
    if(blending)for(let i=0;i<names.length;i++)rest[i].setFromRotationMatrix(matrices[i]).normalize();
    for(let i=0;i<names.length;i++){
      const m=matrices[i],p=parents[i],a=bind[i],rot=posed[i],c=offset[i];
      if(p===undefined){rot.identity();m.identity();continue;}
      if(c>=0){
        q.fromArray(table,row+c).normalize();
        end.fromArray(table,row+channels+c).normalize();
        q.slerp(end,alpha);
      }else if(digit[i]){
        const d=digit[i],grip=val(d.channel)/4096;
        q.setFromAxisAngle(z,d.angle*(.155+grip*.98));
      }else q.identity();
      if(blending){
        // Blend in joint space, so the nearest path across a spin never
        // reverses an elbow or separates the wrist from its forearm.
        local.copy(rest[p]).invert().multiply(rest[i]).slerp(q,fade);
        rot.multiplyQuaternions(posed[p],local);
      }else rot.multiplyQuaternions(posed[p],q);
      if(names[i]==='pelvis'){
        goal.set(val(0),val(1),val(2)).multiplyScalar(.0001);
        point.copy(a).applyMatrix4(m).lerp(goal,fade);
      }else point.copy(a).applyMatrix4(matrices[p]);
      m.makeRotationFromQuaternion(rot);
      m.setPosition(point.sub(start.copy(a).applyMatrix4(m)));
    }
  }
  return sample;
}
