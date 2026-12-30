// Scuff the existing planting map around standing trees only. One texel
// is a metre. The same bilinear falloff reveals soil in the ground shader,
// shortens nearby grass and suppresses flowers against a trunk. Never set
// a paving bit or add growth. The field still handles mowing and footsteps.
export function markTreeBases({data,width,height},origin,trees,radius){
  for(const tree of trees){
    const r=radius(tree);
    if(!(r>.155))continue;
    const u=tree[0]-origin.x-.5,v=tree[1]-origin.y-.5;
    const root=Math.min(1.19,.23+1.48*r);
    const end=root+.71;
    for(let z=Math.max(0,Math.ceil(v-end));z<=Math.min(height-1,v+end);z++){
      for(let x=Math.max(0,Math.ceil(u-end));x<=Math.min(width-1,u+end);x++){
        const p=(x+z*width)*4+1;
        if(!data[p])continue;
        const d=Math.sqrt((u-x)*(u-x)+(v-z)*(v-z));
        if(d>=end)continue;
        const t=Math.max(0,(d-root)/.71);
        data[p]=Math.min(data[p],Math.round(255*t*t*(3-2*t)));
      }
    }
  }
}

// Road distance is linearly interpolated, but the path class changes at
// whole-metre cells. Test both against the same 25 × 50 cm subcells used
// for plazas and paths. Within a subcell the distance field is bilinear,
// so its extrema occur at one of the four corners. This also catches a
// kerb running diagonally through the corner of an otherwise empty cell.
export function markVerges({width:n,map,land,ROAD,PATH,LAND,SIZE}){
  const {kind,path,edge}=ROAD;
  const counts={border:0,interior:0,water:0,buildings:0};
  const corners=new Float32Array(15);
  const walk=SIZE.footpath;
  for(let z=1;z<n-1;z++){
    for(let x=1;x<n-1;x++){
      const k=z*n+x,m=k*4+2;
      if(land[k]===LAND.built||land[k]===LAND.water){
        if(land[k]===LAND.water)counts.water++;
        else counts.buildings++;
        map[m]=255;continue;
      }
      const bits=path[k],side=bits&7;
      const kerb=(kind[k]===1||kind[k]===2)&&!(bits&PATH.bare)?.3:0;
      const near=kerb+(side===PATH.footpath||side===PATH.old?walk:0);
      const paver=side===PATH.pavers;
      const start=kerb+SIZE.paver_path_off,finish=start+SIZE.paver_path;
      const d=edge[k];
      // The field can jump at a square road end. A large distance at
      // the centre is not sufficient to skip the four outside corners.
      const north=k-n,south=k+n;
      if(d>near+.03&&(!paver||d>finish+.03)){
        const nearest=Math.min(edge[north-1],edge[north],edge[north+1],
          edge[k-1],edge[k+1],edge[south-1],edge[south],edge[south+1]);
        if(nearest>(paver?finish:near)+.03)continue;
      }
      if(d<near&&Math.max(edge[north-1],edge[north],edge[north+1],
        edge[k-1],edge[k+1],edge[south-1],edge[south],edge[south+1])<=near){
        counts.interior++;
        map[m]=255;continue;
      }
      // Crossing a square road end can cause a discontinuity. Include
      // both owners even if the nearest centre is outside the road.
      for(let j=-1;j<=1;j++){
        const row=k+j*n,a=(j+1)*5;
        for(let i=-2;i<=2;i++){
          const u=Math.abs(i)*.25,dx=Math.sign(i);
          const c=edge[k]*(1-u)+edge[k+dx]*u;
          const b=edge[row]*(1-u)+edge[row+dx]*u;
          corners[a+i+2]=(b+c)*.5;
        }
      }
      let mask=0;
      for(let j=0;j<2;j++)for(let i=0;i<4;i++){
        const a=j*5+i;
        const lo=Math.min(corners[a],corners[a+1],corners[a+5],corners[a+6]);
        const hi=Math.max(corners[a],corners[a+1],corners[a+5],corners[a+6]);
        // Include half-float texture roundoff and an 18 mm root radius.
        if(lo<=near+.022||(paver&&lo<=finish+.022&&hi>=start-.022))mask|=1<<(j*4+i);
      }
      if(mask)counts.border++;
      map[m]|=mask;
    }
  }
  return counts;
}
