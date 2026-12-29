import {PART} from './outfit.js';

// Both shoes articulate through the ankle and ball of the foot.
// Measure their lower envelope instead of treating the ankle as a fixed
// distance above the paving. All sampling uses the existing pose palette.
export function shoeContact(_man,rig,geometry){
  if(!geometry)return ()=>.004;
  const {position,aPart,aWeights:skinWeight=geometry.attributes.skinWeight,
    aJoints:skinIndex=geometry.attributes.skinIndex}=geometry.attributes;
  // Batch by the joints that drive a sample. Most of the sole follows
  // one joint. Only the flexible part over the toes needs blending.
  const samples=[new Map(),new Map()];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    if(y>.0135||(aPart&&aPart.getX(i)!==PART.SHOE&&aPart.getX(i)!==PART.TRIM))continue;
    const foot=samples[x<0?0:1],offsets=[],data=[];
    for(let j=0;j<4;j++){
      const weight=skinWeight.getComponent(i,j);
      if(weight<=0)continue;
      offsets.push(16*skinIndex.getComponent(i,j)+1);
      data.push(x*weight,y*weight,z*weight,weight);
    }
    if(!offsets.length)continue;
    const key=offsets.join(',');
    if(!foot.has(key))foot.set(key,{offsets,points:[]});
    foot.get(key).points.push(...data);
  }
  const soles=samples.map(foot=>Array.from(foot.values(),g=>({
    offsets:g.offsets,points:new Float32Array(g.points)
  })));
  const ankles=['r','l'].map(side=>[rig.index['foot_'+side],rig.index['ball_'+side],rig.index['ball_leaf_'+side]].filter(Number.isInteger));
  function bottom(groups,rows,base){
    let low=1;
    for(let k=0;k<groups.length;k++){
      const {offsets,points}=groups[k];
      const j=base+offsets[0],x=rows[j],y=rows[j+4],z=rows[j+8],shift=rows[j+12];
      const stride=offsets.length*4;
      for(let i=0;i<points.length;i+=stride){
        let h=x*points[i]+y*points[i+1]+z*points[i+2]+shift*points[i+3];
        for(let b=1;b<offsets.length;b++){
          const o=base+offsets[b],p=i+4*b;
          h+=rows[o]*points[p]+rows[o+4]*points[p+1]+rows[o+8]*points[p+2]+rows[o+12]*points[p+3];
        }
        low=Math.min(low,h);
      }
    }
    return low;
  }
  function plant(foot,low,rows,base,rising){
    // Never pull a recovering foot back into the court during the first
    // or last centimetre of its swing. Still prevent sole penetration.
    if(rising&&low>=.0014)return;
    if(low<-.03||low>=.024)return;
    const t=Math.min(1,Math.max(0,(low-.011)/.013));
    const delta=(.0014-low)*(1.-t*t*(3-2*t));
    for(const j of ankles[foot])rows[base+16*j+13]+=delta;
  }
  return function settle(rows,row,height,speed,fixed=false,marks,dance=false){
    const base=row*rig.rowSize;
    const right=bottom(soles[0],rows,base),left=bottom(soles[1],rows,base);
    // Between the free-motion pose and a planted step, joint interpolation
    // can place both heels below the court. Lift the entire rig on its
    // lowest contact so neither leg changes length. Leave jumps airborne.
    if(dance)return .0014-height*Math.min(0,left,right);
    if(fixed){
      // In sports the hands may hold a bar, a ball or a bat with an exact
      // contact point. Keep that world anchor and adjust just the shoes.
      plant(0,right,rows,base,marks?.[12]>0);
      plant(1,left,rows,base,marks?.[17]>0);
      return 0;
    }
    const support=Math.min(left,right);
    // Preserve the flight in a running stride or jumping gesture.
    if(support>.026||support<-.036)return .004;
    const delta=Math.abs(left-right);
    if(speed<.09&&delta<.018){
      const higher=ankles[left>right?1:0];
      for(const joint of higher)rows[base+16*joint+13]-=delta;
    }
    return .0014-height*support;
  };
}
