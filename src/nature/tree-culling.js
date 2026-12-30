import {Frustum, Matrix4} from 'three';

// The full-resolution matrices stay in species order for shadows and
// reflections. Index their static bounding spheres once, across species.
// Each set starts on a fresh 32-bit mask so a scan in bit order also
// preserves the original instance order within every draw.
function indexGroves(sets) {
  const step=80;
  const cells=new Map();
  const words=sets.reduce((total,set)=>total+Math.ceil(set.n/32),0);
  const next=words*32<65536?new Uint16Array(words*32):new Uint32Array(words*32);
  let base=0;
  for(const {n,round,padding=1} of sets) {
    for(let i=0;i<n;i++) {
      const p=4*i,x=round[p],y=round[p+1],z=round[p+2],r=round[p+3];
      const key=Math.floor(x/step)*65536+Math.floor(z/step);
      let cell=cells.get(key);
      if(!cell) {
        cell={first:0,x0:x,x1:x,y0:y,y1:y,z0:z,z1:z,r};
        cells.set(key,cell);
      }
      // One-based links leave zero as the end of a cell's list.
      next[base+i]=cell.first;
      cell.first=base+i+1;
      cell.x0=Math.min(x,cell.x0); cell.x1=Math.max(x,cell.x1);
      cell.y0=Math.min(y,cell.y0); cell.y1=Math.max(y,cell.y1);
      cell.z0=Math.min(z,cell.z0); cell.z1=Math.max(z,cell.z1);
      cell.r=Math.max(r*padding,cell.r);
    }
    base+=Math.ceil(n/32)*32;
  }
  const bounds=new Float64Array(cells.size*6);
  let k=0;
  for(const c of cells.values()) {
    // Range and detail depend on centres. A frustum rejection must also
    // account for the largest crown. Keep both radii conservative at a tangency.
    const radius=.5*Math.sqrt((c.x1-c.x0)**2+(c.y1-c.y0)**2+(c.z1-c.z0)**2)+1e-6;
    bounds[k++]=(c.x0+c.x1)*.5;
    bounds[k++]=(c.y0+c.y1)*.5;
    bounds[k++]=(c.z0+c.z1)*.5;
    bounds[k++]=radius;
    bounds[k++]=radius+c.r;
    bounds[k++]=c.first;
  }
  return {bounds,next,words};
}

function changed(attr,first,end) {
  attr.clearUpdateRanges();
  attr.addUpdateRange(first*attr.itemSize,(end-first)*attr.itemSize);
  attr.needsUpdate=true;
}

export function createTreeCuller(sets,lod) {
  const {bounds,next,words}=indexGroves(sets);
  const check=new Uint32Array(words),distant=new Uint32Array(words);
  const seen=new Matrix4(),seenLast=new Matrix4().multiplyScalar(0);
  const frustum=new Frustum(),planes=new Float64Array(24);
  let lastLimit,lastLoad,lastProjection;

  function gather(ex,ey,ez,limit,far) {
    check.fill(0);
    distant.fill(0);
    cell: for(let j=0;j<bounds.length;j+=6) {
      const x=bounds[j],y=bounds[j+1],z=bounds[j+2],r=bounds[j+3],extent=bounds[j+4];
      const dx=x-ex,dy=y-ey,dz=z-ez;
      const d2=dx*dx+dy*dy+dz*dz;
      if(d2>(limit+r)*(limit+r))continue;
      // Bypass individual tests only for groves entirely visible, in
      // range and beyond even the outer edge of the last LOD transition.
      let full=limit>r&&d2<(limit-r)*(limit-r)&&d2>(far+r)*(far+r);
      for(let k=0;k<24;k+=4) {
        const d=planes[k]*x+planes[k+1]*y+planes[k+2]*z+planes[k+3];
        if(d< -extent)continue cell;
        if(d<r)full=false;
      }
      const target=full?distant:check;
      for(let p=bounds[j+5]-1;p>=0;p=next[p]-1)target[p>>>5]|=1<<(p&31);
    }
  }

  return function see(camera,limit=lod.gone??Infinity,load=0,projection=0) {
    seen.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(seen.equals(seenLast)&&lastLimit===limit&&lastLoad===load&&lastProjection===projection)return;
    lastProjection=projection;
    lastLoad=load;
    lastLimit=limit;
    seenLast.copy(seen);
    frustum.setFromProjectionMatrix(seen);
    for(let k=0;k<6;k++) {
      const p=frustum.planes[k],n=p.normal,b=k*4;
      planes[b]=n.x; planes[b+1]=n.y; planes[b+2]=n.z; planes[b+3]=p.constant;
    }
    const {x:ex,y:ey,z:ez}=camera.position;
    // Preserve the nearby canopy, the long skyline and magnified photo lenses.
    const projected=projection>0&&camera.isPerspectiveCamera;
    const lens=camera.projectionMatrix.elements[5];
    const pressure=projected?load*Math.min(1,Math.max(0,(2.45-lens)/.55))*
      Math.min(1,Math.max(0,(18-ey)/8)):ey<14&&lens<2.18?load:0;
    const scale=projected?projection:1;
    const near2=(lod.near*Math.min(scale,2.03)*(1-.24*pressure))**2;
    const far2=(lod.far*scale*(1-.14*pressure))**2;
    const gone2=limit*limit;
    const IN=.85,OUT=1.17;
    const largest=projected?1.07:1;
    const lastBand2=Math.max(near2,far2)*OUT*largest;
    gather(ex,ey,ez,Math.abs(limit),Math.sqrt(lastBand2));

    let word=0;
    for(let s=0;s<sets.length;s++) {
      const {n,all,wash,traits,round,levels,was,padding=1}=sets[s];
      for(let j=0;j<3;j++) {
        const layer=levels[j];
        layer.count=0;
        layer.first=n;
        layer.end=0;
      }
      for(let chunk=0;chunk<n;chunk+=32,word++) {
        const safe=distant[word];
        let mask=safe|check[word];
        tree: while(mask) {
          // Lowest set bit first, including the sign bit at slot 31.
          const bit=mask&-mask;
          mask^=bit;
          const i=chunk+31-Math.clz32(bit);
          let level=2;
          if(!(safe&bit)) {
            const c=i*4,x=round[c],y=round[c+1],z=round[c+2],r=round[c+3];
            let d2=(x-ex)*(x-ex)+(y-ey)*(y-ey)+(z-ez)*(z-ez);
            if(d2>gone2)continue;
            for(let k=0;k<24;k+=4) {
              if(planes[k]*x+planes[k+1]*y+planes[k+2]*z+planes[k+3]< -r*padding)continue tree;
            }
            // Blend the squared distance with a screen-size test. Bushes
            // change earlier than large crowns, with a floor for nearby
            // shrubs. The upper bound is also used by the cell fast path.
            if(d2<=lastBand2){
              if(projected)d2/=Math.min(largest,Math.max(.28,r/8.3));
              // Keep the previous detail band near a transition to avoid flicker.
              level=was[i];
              if(level>2)level=d2<near2?0:d2<far2?1:2;
              else if(level===0&&d2>near2*OUT)level=d2>far2?2:1;
              else if(level===1&&(d2<near2*IN||d2>far2*OUT))level=d2<near2?0:2;
              else if(level===2&&d2<far2*IN)level=d2<near2?0:1;
            }
          }
          was[i]=level;
          const layer=levels[level],slot=layer.count++;
          if(layer.ids[slot]===i+1)continue;
          layer.ids[slot]=i+1;
          layer.first=Math.min(layer.first,slot);
          layer.end=slot+1;
          const out=layer.matrices.array,at=slot*16,m=i*16;
          for(let k=0;k<16;k++)out[at+k]=all[m+k];
          if(traits){
            const words=layer.profiles.words;
            words[slot*2]=traits[i*2];
            words[slot*2+1]=traits[i*2+1];
          }
          layer.washes.array[slot]=wash[i];
        }
      }
      for(let j=0;j<3;j++) {
        const {matrices,washes,meshes,count,first,end}=levels[j];
        for(let part=0;part<meshes.length;part++) {
          const mesh=meshes[part];
          mesh.count=count;
          // Palms have no inner canopy.
          mesh.visible=count>0&&(part!==1||mesh.geometry.attributes.position.count>0);
        }
        if(first>=end)continue;
        changed(matrices,first,end);
        levels[j].profiles?.update(first,end);
        if(meshes.length>1)changed(washes,first,end);
      }
    }
  };
}
