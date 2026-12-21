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
  function insert(ax,az,bx,bz,cx,cz,ay,by,cy,area,oval){
    if(used+10>faces.length)faces=grow(faces);
    // Two barycentric coefficients per axis allow sloping surfaces.
    const i=used;used+=10;
    faces[i]=ax;faces[i+1]=az;faces[i+2]=ay;
    faces[i+3]=(cz-az)/area;faces[i+4]=(ax-cx)/area;
    faces[i+5]=(az-bz)/area;faces[i+6]=(bx-ax)/area;
    faces[i+7]=by-ay;faces[i+8]=cy-ay;faces[i+9]=oval?1:0;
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
  function surfaceAt(x,z){
    const u=Math.floor((x-x0)/4),v=Math.floor((z-z0)/4);
    if(u<0||u>=stride||v<0||v>=stride)return null;
    let y=0;
    for(let k=heads[u+v*stride];k;k=links[k+1]){
      const i=links[k],dx=x-faces[i],dz=z-faces[i+1];
      const b=faces[i+3]*dx+faces[i+4]*dz;
      if(b<-.000001 || b>1.000001)continue;
      const c=faces[i+5]*dx+faces[i+6]*dz;
      if(c<-.000001||b+c>1.000001||(faces[i+9]&&!onOval(x,z)))continue;
      y=Math.max(y,faces[i+2]+b*faces[i+7]+c*faces[i+8]);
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
  // Conservative raster. Expand each oriented edge by the support of
  // half a subcell, so even slanted steps and a path thinner than a
  // terrain cell cover every blade rooted inside the original face.
  function triangle(ax,az,bx,bz,cx,cz,oval,lawn,ya,yb,yc,finish){
    const area=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
    if(Math.abs(area)<.009)return;
    stats.floors++;
    // Ignore foliage, furnishings, pond water and thin decorative edges.
    // Large stone flags, shallow treads and the hand-modelled avenue are
    // visible walking surfaces even without a separate physics collider.
    // Lawns still grow blades, but their opaque painted soil is up to
    // 41 mm above grade. Shoes and their shadows sit on that top face.
    if(ya>.002 && (Math.abs(area)>.091||finish===41) &&
      (oval||lawn||finish==null||finish===0||finish===1||finish===3||finish===6||
       finish===11||finish===12||finish===13||finish===20||finish===31||finish===39||finish===41)){
      floors.insert(ax,az,bx,bz,cx,cz,ya,yb,yc,area,oval);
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
    for(let v=v0;v<=v1;v++){
      const z=z0+.5*v+.25,off=(v>>1)*width,hi=(v&1)*4;
      const k1=ab-z*abz,k2=bc-z*bcz,k3=ca-z*caz;
      for(let u=u0;u<=u1;u++){
        const x=x0+.25*u+.125;
        if(x*abx<k1||x*bcx<k2||x*cax<k3||(oval&&!onOval(x,z)))continue;
        const k=((u>>2)+off)*4;
        if(map[k+2]===255)continue;
        if(lawn){
          if((u&3)===1&&(v&1)===0&&onSoil(x,z)){
            stats.lawn++;
            map[k]=Math.min(map[k],117);
            map[k+1]=Math.max(map[k+1],207);
            map[k+3]=0;
          }
          continue;
        }
        const before=map[k+2],after=before|(1<<(hi+(u&3)));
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
    const mark=g.attributes.aMark;
    stats.tested+=Math.floor(n/3);
    for(let t=0;t<n;t+=3){
      const ia=ix?ix[t]*3:t*3,ib=ix?ix[t+1]*3:ia+3,ic=ix?ix[t+2]*3:ia+6;
      const y=m[5]*v[ia+1]+m[13];
      if(y<-.012||y>.338)continue;
      const yb=m[5]*v[ib+1]+m[13],yc=m[5]*v[ic+1]+m[13];
      if(Math.abs(yb-y)>.066||Math.abs(yc-y)>.066)continue;
      const ax=v[ia],az=v[ia+2],bx=v[ib],bz=v[ib+2],cx=v[ic],cz=v[ic+2];
      const finish=mark?.getX(ia/3);
      triangle(m[0]*ax+m[8]*az+m[12],m[2]*ax+m[10]*az+m[14],
        m[0]*bx+m[8]*bz+m[12],m[2]*bx+m[10]*bz+m[14],
        m[0]*cx+m[8]*cz+m[12],m[2]*cx+m[10]*cz+m[14],kind?.[ia+2]===3,finish===38,
        y,yb,yc,finish);
    }
  }
  for(const root of groups){
    root.updateMatrixWorld(true);
    root.traverse(mask);
  }
  tMap.value.needsUpdate=true;
  const covered=(x,z)=>pavingAt(map,width,x-x0,z-z0);
  return {covered,stats,surfaceAt:floors.finish()};
}
