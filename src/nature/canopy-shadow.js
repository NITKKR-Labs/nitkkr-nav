import {BufferGeometry,Float32BufferAttribute} from 'three';

// The campus map is cast from above, sheared along the sun direction.
// A low tent gives each bough a footprint at noon and a height at sunset.
// Use the branch centres directly, independent of the topology of the
// three display meshes. Keep the existing allowance of 3.5 faces per
// bough rounded down to a whole block of 20 (previously one proxy ball).
export function canopyShadow(boughs) {
  const count=boughs.length;
  const budget=Math.max(count*2,20*Math.floor(count*3.5/20));
  const positions=[],indices=[];
  let used=0;
  for(let i=0;i<count;i++){
    const {c,r,phase}=boughs[i];
    const n=Math.floor(budget*(i+1)/count)-used;
    used+=n;
    const base=positions.length/3;
    const turn=phase*Math.PI*2;
    if(n===2){
      // Two faces on opposite sides of a raised ridge.
      for(let j=0;j<4;j++){
        const a=turn+Math.PI*.5*j;
        positions.push(c.x+Math.cos(a)*r,c.y+(j%2?-.41:.59)*r,c.z+Math.sin(a)*r);
      }
      indices.push(base,base+1,base+2,base+2,base+3,base);
    }else{
      positions.push(c.x,c.y+.96*r,c.z);
      const reach=(n===3?1.18:1.03)*r;
      for(let j=0;j<n;j++){
        const a=turn+j*2*Math.PI/n;
        positions.push(c.x+Math.cos(a)*reach,c.y-r*.54,c.z+Math.sin(a)*reach);
        indices.push(base,base+1+j,base+1+(j+1)%n);
      }
    }
  }
  return new BufferGeometry()
    .setAttribute('position',new Float32BufferAttribute(positions,3))
    .setIndex(indices);
}

// Actual cylinder of the submitted vertices. The overhead pass shares
// the wood position buffer but only draws the first fourteen trunk rings.
// Counting the unused twigs there can send a whole grove to a second tile.
export function shadowCylinder(...geometries){
  let low=Infinity,high=-Infinity,squared=0;
  for(const g of geometries){
    const p=g.attributes.position,index=g.index,range=g.drawRange;
    const count=index?.count??p.count,end=Math.min(count,range.start+range.count);
    const all=range.start===0&&end===count;
    for(let i=all?0:range.start;i<(all?p.count:end);i++){
      const v=index&&!all?index.getX(i):i;
      const x=p.getX(v),z=p.getZ(v),y=p.getY(v);
      low=Math.min(y,low);high=Math.max(y,high);
      squared=Math.max(squared,x*x+z*z);
    }
  }
  if(!Number.isFinite(low))return {mid:0,half:0,radius:0};
  return {mid:(low+high)*.5,half:(high-low)*.5,radius:Math.sqrt(squared)};
}

// In a vertical section, the top and bottom corners of the cylinder
// are mostly air. Measure the two diagonals of the actual crown once
// per model. A vertex with normalised radius r and height h must fit
// both r + h <= 2 - top and r - h <= 2 - bottom.
export function crownTaper({mid,half,radius},...geometries){
  if(!half||!radius)return {top:0,bottom:0};
  let top=1,bottom=1;
  for(const g of geometries){
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const h=(p.getY(i)-mid)/half,x=p.getX(i),z=p.getZ(i);
      const inner=2-Math.sqrt(x*x+z*z)/radius;
      top=Math.min(top,inner-h);
      bottom=Math.min(bottom,inner+h);
    }
  }
  return {top:Math.max(0,top),bottom:Math.max(0,bottom)};
}

// Measure the full reach of each template before pulling unsupported
// sprays in. A passing gust or a change of age must not change which
// trees the light camera submits.
export function crownEnvelope(wood,leaf){
  const cylinder=shadowCylinder(wood,leaf);
  return {cylinder,...crownTaper(cylinder,wood,leaf)};
}

// A yaw and a uniform horizontal scale preserve the circular section.
// The upright matrix column includes both growth height and wind lean.
// Store the world-space midpoint, half-axis and radius once per tree.
export function shadowCylinders(mesh,{mid,half,radius}){
  const m=mesh.instanceMatrix.array;
  const bounds=new Float32Array(mesh.count*7);
  for(let i=0;i<mesh.count;i++){
    const a=i*16,b=i*7;
    for(let k=0;k<3;k++){
      bounds[b+k]=m[a+12+k]+mid*m[a+4+k];
      bounds[b+3+k]=half*m[a+4+k];
    }
    bounds[b+6]=radius*Math.hypot(m[a],m[a+2]);
  }
  return bounds;
}
