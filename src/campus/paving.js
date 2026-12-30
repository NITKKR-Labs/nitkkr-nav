import {DataUtils} from 'three';
import {rootShade} from '../nature/garden-contact.js';
import {lawnTrim,rowSpan,columnMask} from './lawn-trim.js';
import {COURTS} from './architecture/sports-layout.js';

// The campus has no per-pixel irrigation data. Pack eight subcells into
// that channel (25 x 50 cm per bit). This lets a narrow slab exclude
// every blade without expanding all four terrain layers by eight times.
// Input is the final floor geometry after building / prop transforms.
export function pavingAt(map,width,x,z) {
  if(x<0||z<0||x>=width||z>=width)return false;
  const i=Math.floor(x),j=Math.floor(z);
  const bits=map[(j*width+i)*4+2];
  const offset=Math.floor((x-i)*4)+4*Math.floor((z-j)*2);
  return !!(bits & (1<<offset));
}

// The fine lawn pass needs a single exact material ID. Its half-float
// encoding is shared by all packed architectural buffers.
const lawnID=DataUtils.toHalfFloat(38),treadID=DataUtils.toHalfFloat(28);
const track=COURTS.track;
const sign=track.yaw*Math.PI/180,cs=Math.cos(sign),sn=Math.sin(sign);
function onOval(x,z){
  const dx=x-track.x,dz=z-track.z,u=cs*dx+sn*dz,v=cs*dz-sn*dx;
  const X=track.width*.5,Z=track.length*.5;
  const t=u/X,w=v/Z;
  const k=Math.sqrt(t*t+w*w);
  const distance=(k-1)*k/Math.max(.0001,Math.sqrt((t/X)**2+(w/Z)**2));
  return distance<track.laneWidth*track.lanes*.5+.99;
}

// Retain exact walking heights during the existing transformed floor pass.
// A tile points to a short list of triangles. Evaluating the actual plane
// avoids rounding a narrow stair edge or ramp to the vegetation mask.
// Keep numeric buffers only, without retaining meshes or object graphs.
function floorIndex(width,x0,z0,stats){
  const stride=Math.ceil(width/4),heads=new Int32Array(stride*stride);
  let links=new Int32Array(16384),faces=new Float32Array(12288);
  let edge=2,used=0;
  const grow=buffer=>{
    const longer=new buffer.constructor(buffer.length*2);
    longer.set(buffer);return longer;
  };
  function insert(ax,az,bx,bz,cx,cz,ay,by,cy,area,court){
    if(used+10>faces.length)faces=grow(faces);
    // Two barycentric coefficients per axis allow sloping surfaces.
    const i=used;used+=10;
    faces[i]=ax;faces[i+1]=az;faces[i+2]=ay;
    faces[i+3]=(cz-az)/area;faces[i+4]=(ax-cx)/area;
    faces[i+5]=(az-bz)/area;faces[i+6]=(bx-ax)/area;
    // Retain the court material in the same slot previously used by
    // the track flag. Sand and water cannot be inferred from height.
    faces[i+7]=by-ay;faces[i+8]=cy-ay;faces[i+9]=court??-1;
    const x1=Math.max(0,Math.floor((Math.min(ax,bx,cx)-x0)/4));
    const x2=Math.min(stride-1,Math.floor((Math.max(ax,bx,cx)-x0)/4));
    const z1=Math.max(0,Math.floor((Math.min(az,bz,cz)-z0)/4));
    const z2=Math.min(stride-1,Math.floor((Math.max(az,bz,cz)-z0)/4));
    for(let z=z1;z<=z2;z++)for(let x=x1;x<=x2;x++){
      if(edge+2>links.length)links=grow(links);
      const key=x+z*stride;
      links[edge]=i;links[edge+1]=heads[key];
      heads[key]=edge;edge+=2;
    }
  }
  function surfaceAt(x,z,support){
    if(support){
      support.sand=support.water=support.turf=support.deck=false;
      support.dx=support.dz=0;
    }
    const u=Math.floor((x-x0)/4),v=Math.floor((z-z0)/4);
    if(u<0||u>=stride||v<0||v>=stride)return null;
    let y=0,top=-1;
    for(let k=heads[u+v*stride];k;k=links[k+1]){
      const i=links[k],dx=x-faces[i],dz=z-faces[i+1];
      const b=faces[i+3]*dx+faces[i+4]*dz;
      if(b<-.000001 || b>1.000001)continue;
      const c=faces[i+5]*dx+faces[i+6]*dz;
      if(c<-.000001||b+c>1.000001||(faces[i+9]===3&&!onOval(x,z)))continue;
      const h=faces[i+2]+b*faces[i+7]+c*faces[i+8];
      if(h>y){y=h;top=i;}
    }
    if(support&&top>=0){
      const kind=faces[top+9];
      support.deck=kind===-2;
      support.sand=kind===6||kind===17;
      support.water=kind===4;
      support.turf=kind===2||kind===10||kind===13||kind===15;
      support.dx=faces[top+3]*faces[top+7]+faces[top+5]*faces[top+8];
      support.dz=faces[top+4]*faces[top+7]+faces[top+6]*faces[top+8];
    }
    return y||null;
  }
  function finish(){
    stats.supportFaces=used/10;
    stats.supportBytes=heads.byteLength+links.byteLength+faces.byteLength;
    return surfaceAt;
  }
  return {insert,finish};
}

export function clearPaving(field,groups,onSoil=()=>true) {
  const {tMap,uExtentMin}=field.uniforms;
  const {data:map,width}=tMap.value.image;
  const {x:x0,y:z0}=uExtentMin.value;
  const stats={tested:0,floors:0,cells:0,plants:0,blockedTrees:0,lawn:0};
  const floors=floorIndex(width,x0,z0,stats);
  const trim=field.blades?.setTrim ? lawnTrim(width,x0,z0,onSoil) : null;
  const grows=trim?trim.soilAt:onSoil;
  const span={from:0,to:0};
  let lawnsOnly=false;
  // Conservative raster. Expand each oriented edge by the support of
  // half a subcell, so even slanted steps and a path thinner than a
  // terrain cell cover every blade rooted inside the original face.
  function triangle(ax,az,bx,bz,cx,cz,court,area,ya,yb,yc,finish,deck){
    const oval=court===3,lawn=finish===38;
    // A hedge shades the turf below. It is not a paved surface.
    if(trim&&!lawn&&finish!==5)trim.raster(ax,az,bx,bz,cx,cz,0);
    stats.floors++;
    // Ignore foliage, furnishings, pond water and thin decorative edges.
    // Large stone flags, shallow treads and the hand-modelled avenue are
    // visible walking surfaces even without a separate physics collider.
    // Lawns still grow blades, but their opaque painted soil is up to
    // 41 mm above grade. Shoes and their shadows sit on that top face.
    if(ya>.002 && (Math.abs(area)>.091||finish===41) &&
      (deck||oval||lawn||finish==null||finish===0||finish===1||finish===3||finish===6||
       finish===11||finish===12||finish===13||finish===20||finish===31||finish===39||finish===41||finish===43)){
      floors.insert(ax,az,bx,bz,cx,cz,ya,yb,yc,area,deck?-2:court);
    }
    const dir=area>0?1:-1;
    const u0=Math.max(0,Math.floor((Math.min(ax,bx,cx)-x0)*4));
    const u1=Math.min(width*4-1,Math.floor((Math.max(ax,bx,cx)-x0)*4));
    const v0=Math.max(0,Math.floor((Math.min(az,bz,cz)-z0)*2));
    const v1=Math.min(width*2-1,Math.floor((Math.max(az,bz,cz)-z0)*2));
    const abx=dir*(az-bz),abz=dir*(bx-ax),bcx=dir*(bz-cz),bcz=dir*(cx-bx),cax=dir*(cz-az),caz=dir*(ax-cx);
    const ab=abx*ax+abz*az-.126*Math.abs(abx)-.251*Math.abs(abz);
    const bc=bcx*bx+bcz*bz-.126*Math.abs(bcx)-.251*Math.abs(bcz);
    const ca=cax*cx+caz*cz-.126*Math.abs(cax)-.251*Math.abs(caz);
    // Coarse cells are 4 × 2 bits per metre. A lawn samples only
    // (1,0), while paving writes all four columns of a half row together.
    const start=lawn?v0+(v0&1):v0,step=lawn?2:1;
    for(let v=start;v<=v1;v+=step){
      const z=z0+.5*v+.25,off=(v>>1)*width*4,hi=(v&1)*4;
      if(!rowSpan(span,u0,u1,x0,4,abx,ab-z*abz,bcx,bc-z*bcz,cax,ca-z*caz))continue;
      const {from,to}=span;
      for(let col=from&~3;col<=to;col+=4){
        const k=off+col,before=map[k+2];
        if(before===255)continue;
        let bits=columnMask(from,to,col);
        if(oval){
          for(let i=0;i<4;i++)if((bits&(1<<i))&&!onOval(x0+.25*(col+i)+.125,z))bits&=~(1<<i);
          if(!bits)continue;
        }
        if(lawn){
          if((bits&2)&&grows(x0+.25*(col+1)+.125,z)){
            stats.lawn++;
            map[k]=Math.min(map[k],117);
            map[k+1]=Math.max(map[k+1],207);
            map[k+3]=0;
          }
          continue;
        }
        const after=before|(bits<<hi);
        if(!before)stats.cells++;
        map[k+2]=after;
        if(after===255){
          if(map[k+1])stats.plants++;
          map[k+1]=map[k+3]=0;
        }
      }
    }
  }
  function mask(mesh){
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh)return;
    const g=mesh.geometry,p=g.attributes.position;
    if(!p||p.itemSize!==3||p.isInterleavedBufferAttribute)return;
    const m=mesh.matrixWorld.elements,v=p.array,ix=g.index?.array,kind=g.attributes.court?.array;
    const n=ix?ix.length:p.count;
    const mark=g.attributes.aMark,water=mesh.userData?.waterSurface;
    if(lawnsOnly&&!mark)return;
    // Packed triples share the position stride. A raw ID can rule out
    // a mesh, but only its first vertex per triangle decides the finish.
    const words=mark?.isFloat16BufferAttribute&&!mark.normalized&&mark.itemSize===3?mark.array:null;
    if(lawnsOnly&&words&&!words.includes(lawnID))return;
    if(!lawnsOnly)stats.tested+=Math.floor(n/3);
    const xx=m[0],xz=m[8],xt=m[12],zx=m[2],zz=m[10],zt=m[14];
    const scale=m[5],height=m[13];
    for(let t=0;t<n;t+=3){
      const first=ix?ix[t]:t,ia=first*3;
      if(lawnsOnly&&(words?words[ia]!==lawnID:mark.getX(first)!==38))continue;
      const y=scale*v[ia+1]+height;
      if(y<-.012||y>.79)continue;
      const ib=ix?ix[t+1]*3:ia+3,ic=ix?ix[t+2]*3:ia+6;
      const yb=scale*v[ib+1]+height,yc=scale*v[ic+1]+height;
      const rise=Math.max(Math.abs(yb-y),Math.abs(yc-y));
      // Save material decoding for faces that could actually be floors.
      const elevated=y>.338||rise>.066;
      if(rise>.16||(elevated&&(!mark||(words&&words[ia]!==treadID))))continue;
      const ax=xx*v[ia]+xz*v[ia+2]+xt,az=zx*v[ia]+zz*v[ia+2]+zt;
      const bx=xx*v[ib]+xz*v[ib+2]+xt,bz=zx*v[ib]+zz*v[ib+2]+zt;
      const cx=xx*v[ic]+xz*v[ic+2]+xt,cz=zx*v[ic]+zz*v[ic+2]+zt;
      const area=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
      if(Math.abs(area)<.009)continue;
      if(lawnsOnly){
        if(!elevated&&y>0)trim.raster(ax,az,bx,bz,cx,cz,y);
        continue;
      }
      // Water clears grass but cannot support feet. Individual leaves
      // float above grade and leave the grass underneath untouched.
      const finish=water?29:words?DataUtils.fromHalfFloat(words[ia]):mark?.getX(first);
      if(finish===5&&mark.itemSize>1&&mark.getY(first)<0)continue;
      // Only the flagged garden footbridge tread may rise over 338 mm.
      const deck=finish===28&&Math.abs(mark.getY(first)-2.309)<.004;
      if(elevated&&!deck)continue;
      triangle(ax,az,bx,bz,cx,cz,kind?.[ia+2],area,y,yb,yc,finish,deck);
    }
  }
  // First reserve sparse pages for the elevated green surfaces. Then
  // carve out every intersecting floor in the shared triangle pass.
  for(const root of groups)root.updateMatrixWorld(true);
  if(trim){
    lawnsOnly=true;
    for(const root of groups)root.traverse(mask);
    lawnsOnly=false;
  }
  for(const root of groups)root.traverse(mask);
  if(trim){
    const table=trim.finish();
    if(table){
      field.blades.setTrim(table);
      stats.trimBytes=table.data.byteLength;
      stats.trimPages=table.count;
    }
  }
  tMap.value.needsUpdate=true;
  const covered=(x,z)=>pavingAt(map,width,x-x0,z-z0);
  const surfaceAt=floors.finish();
  field.blades?.setRootShadows?.(rootShade(groups,surfaceAt,field.uniforms));
  return {covered,stats,surfaceAt};
}
