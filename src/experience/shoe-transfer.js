import {obstructionAt} from '../lib/shelter-grid.js';

// Interpolate the same repeated noise that the road uses. Read this on
// a foot strike only. No depth readback, raycasts or per-frame GPU sync.
function noise({data,width:n},u,v,c){
  const x=u*n-.5,z=v*n-.5,i=Math.floor(x),j=Math.floor(z);
  const left=i&(n-1),right=(i+1)&(n-1),a=(j&(n-1))*n,b=((j+1)&(n-1))*n;
  const fx=x-i,fz=z-j;
  const low=data[(a+left)*4+c]*(1-fx)+data[(a+right)*4+c]*fx;
  const high=data[(b+left)*4+c]*(1-fx)+data[(b+right)*4+c]*fx;
  return (low*(1-fz)+high*fz)/255;
}

// Match the broad depression in rainFilm. Exclude the fine aggregate:
// a sole spans a range of heights and covers many of those texels.
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export function filmAt(image,x,z,wet=1,rain=0,gate,pond=wet){
  if(!image?.data)return wet;
  const u=.811*x+.585*z,v=.811*z-.585*x;
  const wash=noise(image,x/83,z/83,0)*.6+noise(image,z/29+.37,x/29+.37,2)*.4-.5;
  const fine=noise(image,x/7.3,z/7.3,1)*.6+noise(image,z/3.1+.61,x/3.1+.61,3)*.4-.5;
  const broad=noise(image,u/23+.27,v/23+.27,1)-.5;
  const shallow=noise(image,u/23+.27,v/23+.27,2)-.5;
  const hu=(u+.36*broad)/3.47+.17,hv=(v+.36*shallow)/3.47+.17;
  const hollow=noise(image,hu,hv,0)-.5,rim=noise(image,hu,hv,3)-.5;
  let depth=.126*wash+.29*broad+.22*shallow+.28*fine+.172*hollow+.116*rim;
  if(gate){
    const dx=x-gate.x,dz=z-gate.y;
    const along=Math.abs(dx*gate.z-dz*gate.w);
    const across=dx*gate.w+dz*gate.z-27.8;
    if(along<10&&Math.abs(across)<5){
      const line=(across-.51*shallow-.91*wash)/1.35;
      depth+=.119*(1-ease((along-5)/5))*Math.exp(-line*line);
    }
  }
  depth+=.26*pond+.017*rain-.303;
  const basin=ease((depth+.029)/.058);
  const margin=ease((depth+.134+.045*rim)/.125);
  return .051*wet+pond*(.151*margin+.766*basin);
}
export function poolAt(image,x,z){
  return filmAt(image,x,z)>.264;
}

export function waterLevel(field,e,w){
  if(!(w.wet>.23)||w.snow>.22||e.surface==='grass'||e.surface==='dust')return 0;
  const u=field.uniforms;
  const level=filmAt(u.tNoise?.value?.image,e.x,e.z,w.wet,w.rain||0,u.uGateApproach?.value,w.pond);
  // Even between pools the active shower keeps a thin film on hard surfaces.
  return Math.max((w.rain||0)*.241*w.wet,level);
}

// A step under a roof should not splash even in a storm. Read the same
// sparse 1 m lookup used for the character's indirect light.
export function sheltered(field,x,z) {
  const u=field.uniforms;
  const map=u.tShelter?.value?.image;
  if(!map?.data)return false;
  const min=u.uExtentMin.value;
  // Match the midpoint of the painted shelter falloff. A tall portico
  // returns a softer signal than the undersides of low gate awnings.
  return obstructionAt(map,x-min.x,z-min.y)>.2275;
}

export function wetContact(field,e,w,level){
  if(e.indoor||e.enclosed||e.surface==='wood'||e.surface==='water'||e.kind==='net')return e.surface;
  if(e.personal && sheltered(field,e.x,e.z))return e.surface;
  if(w.snow>.22)return 'snow';
  if(!(w.wet>.23)||(e.surface==='grass'&&w.wet<=.83))return e.surface;
  if(e.personal){
    if(e.surface==='grass')return 'grass';
    if(!(w.rain>.32)){
      if(e.surface==='dust')return e.surface;
      if((level??waterLevel(field,e,w))<=.264)return e.surface;
    }
  }
  return 'wet';
}

// A wet shoe dampens the next few dry steps. Track the two shoes
// independently, including the time spent motionless between strikes.
export function shoeTransfer(){
  const soles=[0,0],touched=[0,0];
  function step(wet,side,time,absorb=false){
    const k=side<0?0:1;
    const level=soles[k]*Math.exp(-.19*Math.max(0,time-touched[k]));
    touched[k]=time;
    soles[k]=wet?1:level*(absorb?.16:.54);
    return wet||absorb||level<.144?0:level;
  }
  return {step,clear(){soles.fill(0);touched.fill(0);}};
}
