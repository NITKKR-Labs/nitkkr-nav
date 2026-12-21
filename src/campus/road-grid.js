// Shared between the browser worker, single-thread fallback and offline terrain bake.
import {toHalfFloat as toHalf} from 'three/src/extras/DataUtils.js';
import {storeStrip} from './road-blocks.js';

/**
 * The field of roads. `edge`: metres to the nearest carriageway's edge, below 0 on a road. `vx`, `vz`: from the
 * nearest point of its owner's centre line to here. `along`: metres along that line. `kind`: the owner's style.
 * `cross`: 1 where another road of its rank or more lies across it, and its centre line stops. `path`: what the
 * owner has beside it on this side, here (PATH).
 * The owner of a place is the road it is on, the grander one where two overlap; off every road, the nearest.
 */
function stretches({ROADS}) {
  const segs = [];
  /** Does another road end where this one does (within two metres)? Then the two are one road, bending. */
  const carried = (r, x, z) => ROADS.some((other, o) => o !== r && [other.pts[0], other.pts[other.pts.length - 1]].some(([px, pz]) => Math.hypot(px - x, pz - z) < 2));
  ROADS.forEach((road, r) => {
    for (let i = 1; i < road.pts.length; i++) {
      const [ax, az] = road.pts[i - 1];
      const [bx, bz] = road.pts[i];
      const length = Math.hypot(bx - ax, bz - az);
      // (`open`: which of its ends is an end of the road itself and is not carried on by another road that ends there)
      const open = [i === 1 && !carried(r, ax, az), i === road.pts.length - 1 && !carried(r, bx, bz)];
      if (length > 1e-6) segs.push({ r, ax, az, dx: (bx - ax) / length, dz: (bz - az) / length, length, at: road.marks[i - 1], open });
    }
  });
  return segs;
}

// Each row is independent. Clip the segment's bounding box to this
// strip; never round a world coordinate relative to the strip origin.
function drawStrip({N,REACH,MIN,PATH,ROADS,STYLES,COMPASS},segs,base,end,scratch) {
  const {edge,kind,path,vx,vz,along,cross,owner,ownerSeg,from}=scratch;
  const size=N*(end-base);
  edge.fill(REACH);
  kind.fill(0);path.fill(0);cross.fill(0);owner.fill(-1);
  const near=(seg,reach,fn)=>{
    const ex=seg.ax+seg.dx*seg.length, ez=seg.az+seg.dz*seg.length;
    const j0=Math.max(base,Math.floor(Math.min(seg.az,ez)-reach-MIN[1]));
    const j1=Math.min(end-1,Math.ceil(Math.max(seg.az,ez)+reach-MIN[1]));
    if(j0>j1)return;
    const i0=Math.max(0,Math.floor(Math.min(seg.ax,ex)-reach-MIN[0]));
    const i1=Math.min(N-1,Math.ceil(Math.max(seg.ax,ex)+reach-MIN[0]));
    for(let j=j0;j<=j1;j++){
      const pz=MIN[1]+j+.5-seg.az;
      // Restrict long diagonal segments to the part within reach on
      // this row. All accepted pixels lie within the capsule.
      let x0=i0,x1=i1;
      if(Math.abs(seg.dz)>.016){
        const mid=seg.ax+seg.dx*pz/seg.dz-MIN[0]-.5;
        const span=reach/Math.abs(seg.dz)+.001;
        x0=Math.max(i0,Math.floor(mid-span));
        x1=Math.min(i1,Math.ceil(mid+span));
      }
      const row=(j-base)*N;
      for(let i=x0;i<=x1;i++){
        const px=MIN[0]+i+.5-seg.ax;
        const u=px*seg.dx+pz*seg.dz;
        if((u<0&&seg.open[0])||(u>seg.length&&seg.open[1]))continue;
        const t=Math.min(seg.length,Math.max(0,u));
        const ox=px-seg.dx*t, oz=pz-seg.dz*t;
        const d2=ox*ox+oz*oz;
        if(d2<reach*reach)fn(i+row,Math.sqrt(d2),t,ox,oz);
      }
    }
  };
  const ON = 0.6; // this close to a carriageway, a place is that road's
  segs.forEach((seg, s) => {
    const road = ROADS[seg.r];
    near(seg, road.half + REACH, (k, d, t, ox, oz) => {
      const e = d - road.half;
      if (e < edge[k]) edge[k] = e;
      const o = owner[k];
      let take = o < 0;
      if (o === seg.r) take = d < from[k];
      else if (o >= 0) {
        const other = ROADS[o];
        const theirs = from[k] - other.half;
        if (e < ON && theirs < ON) take = road.rank > other.rank || (road.rank === other.rank && e < theirs);
        else take = e < ON || (theirs >= ON && e < theirs);
      }
      if (!take) return;
      owner[k] = seg.r;
      ownerSeg[k] = s;
      from[k] = d;
      vx[k] = ox;
      vz[k] = oz;
      along[k] = seg.at + t;
      kind[k] = road.style;
    });
  });
  segs.forEach((seg) => {
    const road = ROADS[seg.r];
    near(seg, road.half, (k) => {
      const o = owner[k];
      if (o === seg.r) return;
      const mine = segs[ownerSeg[k]];
      // (a road carried on by another piece of itself is not crossed by it)
      if (road.rank >= ROADS[o].rank && Math.abs(seg.dx * mine.dx + seg.dz * mine.dz) < 0.9) cross[k] = 1;
    });
  });
  for(let k=0;k<size;k++){
    if(owner[k]<0)continue;
    const road=ROADS[owner[k]];
    if(road.round)cross[k]=1;
    if (road.gutter) path[k] = PATH.gutter;
    if (road.concrete) path[k] += PATH.concrete;
    if (!road.kerb && STYLES[road.style].kerb) path[k] += PATH.bare;
    for (const side of road.sides) {
      const [cx, cz] = COMPASS[side.side];
      if (side.what === 'hedge' || vx[k] * cx + vz[k] * cz <= 0 || along[k] < side.from || along[k] > side.to) continue;
      if (side.what === 'opening') {
        path[k] |= PATH.bare;
        continue;
      }
      path[k] += side.what === 'pavers' ? PATH.pavers : side.old ? PATH.old : PATH.footpath;
    }
  }
}
const FOOT=4;
function layFeet({N,MIN,BUILDINGS},base,end,feet){
  feet.fill(FOOT);
  for (const b of BUILDINGS) {
    for (const ring of [b.footprint, ...(b.holes ?? [])]) {
      ring.forEach(([ax, az], n) => {
        const [bx, bz] = ring[(n + 1) % ring.length];
        const length = Math.hypot(bx - ax, bz - az);
        if (length < 1e-6) return;
        const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - FOOT - MIN[0]));
        const i1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx) + FOOT - MIN[0]));
        const j0 = Math.max(base, Math.floor(Math.min(az, bz) - FOOT - MIN[1]));
        const j1 = Math.min(end - 1, Math.ceil(Math.max(az, bz) + FOOT - MIN[1]));
        for (let j = j0; j <= j1; j++) {
          for (let i = i0; i <= i1; i++) {
            const px = MIN[0] + i + 0.5 - ax;
            const pz = MIN[1] + j + 0.5 - az;
            const t = Math.min(length, Math.max(0, (px * (bx - ax) + pz * (bz - az)) / length));
            const ex = px - ((bx - ax) * t) / length, ez = pz - ((bz - az) * t) / length;
            const d = Math.sqrt(ex * ex + ez * ez);
            const index=i+(j-base)*N;
            if(d<feet[index])feet[index]=d;
          }
        }
      });
    }
  }
}
function packStrip({edge,kind,path,vx,vz,along,cross,feet}, {N,DASH}, base,end,{half,kinds,surface}){
  const start=base*N, size=(end-base)*N;
  const off = toHalf(22), far = toHalf(FOOT);
  for(let j=0;j<size;j++){
    const k=j+start;
    if(!kind[j]) {
      half[k*4]=off;
      half[k*4+3]=feet[j] === FOOT ? far : toHalf(feet[j]);
      surface[k*4+2]=255; surface[k*4+3]=128;
      continue;
    }
    half[k * 4] = toHalf(edge[j]);
    half[k * 4 + 1] = toHalf(vx[j]);
    half[k * 4 + 2] = toHalf(vz[j]);
    half[k * 4 + 3] = toHalf(feet[j]);
    kinds[k * 2] = kind[j];
    kinds[k * 2 + 1] = cross[j] * 128 + path[j];
    const turn = (along[j] / DASH) * Math.PI * 2;
    surface[k * 4 + 2] = Math.round(127.5 + 127 * Math.cos(turn));
    surface[k * 4 + 3] = Math.round(127.5 + 127 * Math.sin(turn));
  }

}

// Keep the offline bake and survey tools dense. The web worker stores
// populated blocks only and never allocates the 80 MiB dense output.
export function buildRoadGrid(options,{rows=48,textures=true,compact=false}={}){
  const {N,REACH}=options,count=N*N,strip=N*Math.min(rows,N);
  const grid=compact?{N,rows,REACH,foot:FOOT,strips:[]}:null;
  const field=compact?null:{edge:new Float32Array(count),kind:new Uint8Array(count),path:new Uint8Array(count)};
  const n=compact?strip:count;
  const buffers=textures||compact?{
    half:new Uint16Array(n*4),kinds:new Uint8Array(n*2),surface:new Uint8Array(n*4)
  }:null;
  const scratch={
    edge:new Float32Array(strip),kind:new Uint8Array(strip),path:new Uint8Array(strip),
    vx:new Float32Array(strip),vz:new Float32Array(strip),along:new Float32Array(strip),
    from:new Float32Array(strip),cross:new Uint8Array(strip),owner:new Int16Array(strip),
    ownerSeg:new Uint16Array(strip),feet:new Float32Array(strip)
  };
  const pieces=stretches(options);
  for(let base=0;base<N;base+=rows){
    const end=Math.min(N,base+rows);
    drawStrip(options,pieces,base,end,scratch);
    if(field)for(const key of ['edge','kind','path'])field[key].set(scratch[key].subarray(0,(end-base)*N),base*N);
    if(buffers){
      layFeet(options,base,end,scratch.feet);
      if(compact){
        // Unassigned channels are zero in a fresh dense destination.
        buffers.half.fill(0);buffers.kinds.fill(0);
        packStrip(scratch,options,0,end-base,buffers);
        grid.strips.push(storeStrip(options,end-base,scratch,buffers,FOOT));
      }else packStrip(scratch,options,base,end,buffers);
    }
  }
  return compact?{grid}:{field,buffers};
}
