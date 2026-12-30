import {DataTexture,LinearFilter,RepeatWrapping,RGBAFormat,Vector3,Vector4} from 'three';
import {HEDGE,LOW} from './hedge-shoots.js';
import {brokenBranches,springBack,releaseSeconds} from './plant-breaks.js';
import {createBoughs} from './plant-flex.js';
export {springBack,releaseSeconds} from './plant-breaks.js';

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const tile=6;
const key=(x,z)=>x+1024*z;
// Test only the planted strips and rooted shrubs next to a foot or
// wheel. Separate this from the rigid colliders of pots, walls and stems.
export function softPlants(hedges=[],flowers=[],groups=[]){
  const cells=new Map();
  function capsule(x,z,dx,dz,length,r,base,h,resistance,plant){
    const half=length*.5,px=x+dx*half,pz=z+dz*half;
    const rx=Math.abs(dx)*half+r+1,rz=Math.abs(dz)*half+r+1;
    const s={x,z,dx,dz,length,r,base,top:base+h,resistance,plant};
    for(let j=Math.floor((pz-rz)/tile);j<=Math.floor((pz+rz)/tile);j++){
      for(let i=Math.floor((px-rx)/tile);i<=Math.floor((px+rx)/tile);i++){
        const k=key(i,j);
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(s);
      }
    }
  }
  function strip(run,size,resistance){
    const [x,z,u,v]=run;
    const d=Math.hypot(u-x,v-z);
    if(d<.001)return;
    const dx=(u-x)/d,dz=(v-z)/d;
    const plant={kind:size===LOW?'flower':'hedge',run,cuts:null};
    for(let t=0;t<d;t+=tile)
      capsule(x+t*dx,z+t*dz,dx,dz,Math.min(tile,d-t),size.width*.5,0,size.height,resistance,plant);
  }
  for(const run of hedges)strip(run,HEDGE,.54);
  for(const run of flowers)strip(run,LOW,.26);
  const p=new Vector3(),axis=new Vector3();
  function register(obj){
    for(const [x,y,z,c,s,w,d,h,kind='hedge'] of obj.userData.plantRoots??[]){
      p.set(x,y,z).applyMatrix4(obj.matrixWorld);
      if(p.y>2.8)continue;
      axis.set(c,0,-s).transformDirection(obj.matrixWorld);
      const dx=w>=d?axis.x:-axis.z,dz=w>=d?axis.z:axis.x;
      const length=Math.abs(w-d),r=Math.min(w,d)*.5;
      const height=h??Math.min(1.3,r*1.53);
      capsule(p.x-.5*length*dx,p.z-.5*length*dz,dx,dz,length,r,p.y,height,
        Math.min(.59,.09+.39*height),{kind,cuts:null});
    }
  }
  for(const group of groups){
    // A lazy first render may not have propagated the building pose yet.
    group.updateWorldMatrix(true,true);
    group.traverse(register);
  }
  function resistance(x,z,y=0,reach=.275,contact){
    if(contact)contact.part=null;
    const here=cells.get(key(Math.floor(x/tile),Math.floor(z/tile)));
    if(!here)return 0;
    let deepest=0,strongest=0;
    for(const s of here){
      if(y>=s.top||y+1.57<=s.base)continue;
      const a=x-s.x,b=z-s.z,t=Math.min(s.length,Math.max(0,a*s.dx+b*s.dz));
      const d2=(a-s.dx*t)**2+(b-s.dz*t)**2;
      const r=s.r+reach;
      if(d2>=r*r)continue;
      const distance=Math.sqrt(d2),depth=ease((r-distance)/Math.min(.48,r));
      const height=ease((s.top-y)/.54)*ease((1.57+y-s.base)/.69);
      const push=s.resistance*depth*height;
      if(contact&&push>strongest){
        // Collect the undeformed surface for the next contact. Otherwise
        // standing in a hole would repeatedly break the same branches.
        strongest=push;
        contact.part=s;contact.distance=distance;
        contact.x=s.x+s.dx*t;contact.z=s.z+s.dz*t;
      }
      let gap=0;
      if(s.plant.cuts)for(const cut of s.plant.cuts){
        const u=x-cut.x,v=z-cut.z;
        const dist=cut.round?Math.abs(u*cut.dz-v*cut.dx):Math.hypot(u,v);
        gap=Math.max(gap,cut.open*cut.weight*(1-ease((dist-cut.inner)/(cut.outer-cut.inner))));
      }
      deepest=Math.max(deepest,push*(1-.91*gap));
    }
    return deepest;
  }
  // Rapier can mistake a small ceramic rim for a stair. Only veto the
  // auto-lift when the next capsule sweep runs into that pot. A kerb
  // beside a planter is still walkable and the foliage is still soft.
  resistance.meetsPot=(p,d,radius)=>{
    const here=cells.get(key(Math.floor(p.x/tile),Math.floor(p.z/tile)));
    if(!here)return false;
    for(const s of here){
      if(s.plant.kind!=='pot'||s.base<p.y+.072||s.base>p.y+.573)continue;
      const a=s.x-p.x,b=s.z-p.z,toward=a*d.x+b*d.z;
      if(toward<=0)continue;
      const t=Math.min(1,toward/Math.max(.000001,d.x*d.x+d.z*d.z));
      const reach=radius+s.r+.046;
      if((a-d.x*t)**2+(b-d.z*t)**2<=reach*reach)return true;
    }
    return false;
  };
  return resistance;
}

// One small, world-aligned ring, shared by the bush centres and leaf
// tips. Update only touched cells. A still player holds the leaves apart.
// Once out of reach the outer twigs return first, then the woody stems.
const size=128,cell=.14,span=cell*size,mask=size-1;
const slot=(i,j)=>(i&mask)+size*(j&mask);
const index=x=>Math.floor(x/cell);

export function createBrushPatch(uniforms){
  const rgba=new Uint8Array(size*size*4);
  const texture=new DataTexture(rgba,size,size,RGBAFormat);
  texture.magFilter=texture.minFilter=LinearFilter;
  texture.wrapS=texture.wrapT=RepeatWrapping;
  texture.needsUpdate=true;
  const area=new Vector4(0,0,1/span,0);
  uniforms.uBrushArea={value:area};
  uniforms.tBrushPatch={value:texture};
  const active=[];
  const cuts=brokenBranches(uniforms.uBranchGaps?.value);
  const boughs=createBoughs(uniforms);
  let elapsed=0,lastX=NaN,lastZ=NaN,touch=0;
  const marks=new Array(size*size);
  function clear(){
    cuts.clear();
    boughs.update(cuts.entries);
    for(const k of active)marks[k]=null;
    if(active.length){rgba.fill(0);texture.needsUpdate=true;}
    active.length=0;
    lastX=lastZ=NaN;area.w=touch=0;
  }
  function stamp(x,z,y,r,vx,vz,inner=.19,amplitude=1,dx=0,dz=0){
    const floor=Math.max(1,Math.min(255,Math.round(64+48*y)));
    for(let j=index(z-r);j<=index(z+r);j++)for(let i=index(x-r);i<=index(x+r);i++){
      const a=(i+.5)*cell-x,b=(j+.5)*cell-z;
      const d2=a*a+b*b;
      if(d2>r*r)continue;
      const k=slot(i,j),press=amplitude*(1-ease((Math.sqrt(d2)-inner)/(r-inner)));
      let m=marks[k];
      if(!m||m.i!==i||m.j!==j){
        if(!m)active.push(k);
        m=marks[k]={i,j,press:0,at:elapsed};
      }
      // Do not pull bent leaves back towards the legs on the way out.
      if(press<m.press&&press<m.press*springBack(elapsed-m.at))continue;
      if(dx||dz){
        // Snapped branches fold into two fans across the line of travel.
        const across=b*dx-a*dz,side=across/Math.sqrt(.011+across*across);
        m.x=Math.max(-1,Math.min(1,vx-side*dz));
        m.z=Math.max(-1,Math.min(1,vz+side*dx));
      }else{
        const inv=1/Math.sqrt(.004+d2);
        m.x=Math.max(-1,Math.min(1,a*inv+vx));
        m.z=Math.max(-1,Math.min(1,b*inv+vz));
      }
      m.floor=floor;m.press=press;m.at=elapsed;
    }
  }
  function step(dt,p,near,ride=false,reduced=false,contact){
    if(!p||!Number.isFinite(p.x+p.y+p.z)||!Number.isFinite(dt)){clear();return;}
    const dx=p.x-lastX,dz=p.z-lastZ,d2=dx*dx+dz*dz;
    if(d2>4||dt<0||dt>1)clear();
    dt=dt>=0&&dt<=1?dt:0;
    elapsed+=dt;
    const moving=Math.min(1,Math.hypot(p.vx||0,p.vz||0)/3.9);
    touch=Math.min(1,near*2.2)*moving;
    if(near>0){
      // Follow new contact only. Walking away along an empty path should
      // leave the whole five-second recovery visible over the shoulder.
      if(!active.length){area.x=p.x;area.y=p.z;}
      else{
        area.x=Math.max(p.x-6,Math.min(p.x+6,area.x));
        area.y=Math.max(p.z-6,Math.min(p.z+6,area.y));
      }
      const r=.69+(ride?.12:.067*moving);
      const strength=reduced?0:.29/Math.max(2,Math.hypot(p.vx||0,p.vz||0));
      const vx=(p.vx||0)*strength,vz=(p.vz||0)*strength;
      // A bicycle or a dropped frame must not leave gaps in the wake.
      const steps=d2<4?Math.min(9,Math.ceil(Math.sqrt(d2)/.165)):1;
      for(let n=1;n<steps;n++)stamp(lastX+dx*n/steps,lastZ+dz*n/steps,p.y,r,vx,vz);
      stamp(p.x,p.z,p.y,r,vx,vz);
    }
    const impact=cuts.update(dt,p,contact,ride,reduced,stamp);
    boughs.update(cuts.entries);
    lastX=p.x;lastZ=p.z;
    if(!active.length)return;
    const ci=index(area.x),cj=index(area.y);
    let saved=0,dirty=false;
    for(const k of active){
      const m=marks[k],at=k*4,age=elapsed-m.at;
      // Retire the edge before a toroidal wrap. No old marks can appear
      // in front of a rider on the other side of the ring.
      if(age>=releaseSeconds-1e-8||(reduced&&age>0)||Math.abs(m.i-ci)>62||Math.abs(m.j-cj)>62){
        marks[k]=null;rgba.fill(0,at,at+4);dirty=true;continue;
      }
      active[saved++]=k;
      const force=Math.round(255*m.press*springBack(age));
      const red=Math.round((.5+.5*m.x)*force),green=Math.round((.5+.5*m.z)*force);
      if(rgba[at+2]===force&&rgba[at]===red&&rgba[at+1]===green&&rgba[at+3]===m.floor)continue;
      rgba[at]=red;rgba[at+1]=green;rgba[at+2]=force;rgba[at+3]=m.floor;
      dirty=true;
    }
    active.length=saved;
    area.w=saved?1:0;
    if(dirty)texture.needsUpdate=true;
    return impact;
  }
  return {step,clear,boughs,get touch(){return touch;},get count(){return active.length;},get cuts(){return cuts.count;}};
}
