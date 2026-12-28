// Extra deformation frames for the elbow, radius and carpus. These belong
// to the campus model, not to the source of a motion. A clip, an IK solve
// and a blended transition all pass through this same step before drawing.
import {Matrix4,Quaternion,Vector3} from 'three';

export const handScale=.914;

export function createArmFrames(index,bind,matrices){
  let count=bind.length;
  const arms=['l','r'].map(side=>{
    const add=name=>index[name+'_'+side]=count++;
    const palm=index['hand_'+side];
    const digits=['index','middle','ring','pinky','thumb'].flatMap(name=>
      [1,2,3].map(i=>index[name+'_0'+i+'_'+side]));
    return {upper:index['upperarm_'+side],lower:index['lowerarm_'+side],palm,digits,
      elbow:add('elbow'),radius:add('radius'),cuff:add('cuff'),carpus:add('carpus')};
  });
  const m=new Matrix4(),u=new Quaternion(),f=new Quaternion(),h=new Quaternion();
  const q=new Quaternion(),roll=new Quaternion(),tip=new Quaternion();
  const anchor=new Vector3(),other=new Vector3(),offset=new Vector3();
  function put(buffer,start,id,pivot,at,turn){
    m.makeRotationFromQuaternion(turn);
    m.setPosition(offset.copy(pivot).applyMatrix4(m).negate().add(at));
    m.toArray(buffer,start+16*id);
  }
  function write(buffer,start){
    for(const {upper,lower,palm,elbow,radius,cuff,carpus} of arms){
      const a=matrices[upper],b=matrices[lower],c=matrices[palm];
      u.setFromRotationMatrix(a).normalize();
      f.setFromRotationMatrix(b).normalize();
      h.setFromRotationMatrix(c).normalize();
      const e=bind[lower],w=bind[palm];
      anchor.copy(e).applyMatrix4(b);
      put(buffer,start,elbow,e,anchor,u.slerp(f,.5));
      // Extract only the twist about the long axis in forearm space.
      // The hand can turn palm-up without shearing the bent elbow. Roll
      // starts below the elbow and finishes before the wristband.
      roll.copy(f).invert().multiply(h);
      roll.set(roll.x,0,0,roll.w).normalize();
      tip.copy(f).multiply(roll);
      anchor.copy(w).applyMatrix4(c);
      put(buffer,start,radius,w,anchor,q.copy(f).slerp(tip,.5));
      put(buffer,start,cuff,w,anchor,tip);
      put(buffer,start,carpus,w,anchor,q.copy(tip).slerp(h,.5));
    }
  }
  // Finger pivots follow the sculpted hand dimensions. Retarget only the
  // render copy so a reference animation and the physics stay unchanged.
  // For v' = wrist + scale*(v - wrist), preserve R and move the origin
  // so R*v' + t' equals the same scaling in the posed frame.
  function fitDigits(buffer,row){
    const start=row*count*16;
    for(const {palm,digits} of arms){
      const w=bind[palm],t=1-handScale;
      anchor.copy(w).applyMatrix4(m.fromArray(buffer,start+palm*16));
      for(const id of digits){
        const i=start+id*16;
        other.copy(w).applyMatrix4(m.fromArray(buffer,i));
        buffer[i+12]+=t*(anchor.x-other.x);
        buffer[i+13]+=t*(anchor.y-other.y);
        buffer[i+14]+=t*(anchor.z-other.z);
      }
    }
  }
  return {count,write,fitDigits};
}

// Weights shared by fitted sleeves, bare arms and wrist accessories.
// The silhouette has no seam when a rolled cuff crosses a joint.
export function armSkin(J,s,x){
  const side=s>0?'_l':'_r';
  const arm=J['upperarm'+side],fore=J['lowerarm'+side],palm=J['hand'+side];
  const elbow=J['elbow'+side]??fore,radius=J['radius'+side]??fore;
  const cuff=J['cuff'+side]??fore,carpus=J['carpus'+side]??palm;
  const between=(a,b,lo,hi)=>{
    const k=Math.max(0,Math.min(1,(x-lo)/(hi-lo)));
    const w=k*k*(3-2*k);
    return [[a,b,0,0],[1-w,w,0,0]];
  };
  if(x<280)return between(J.spine_03,arm,151,235);
  if(x<454)return between(arm,elbow,396,454);
  if(x<510)return between(elbow,fore,454,511);
  if(x<575)return between(fore,radius,510,575);
  if(x<667)return between(radius,cuff,575,667);
  if(x<723)return between(cuff,carpus,698,723);
  return between(carpus,palm,723,752);
}
