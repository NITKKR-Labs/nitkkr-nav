// The starter trainers mix shin, ankle and toe weights even at the sole.
// Measure their lower envelope instead of treating the ankle as a fixed
// distance above the paving. All sampling uses the existing pose palette.
export function shoeContact(man,rig){
  const mesh=man.meshes.find(m=>/shoe/i.test(m.name));
  if(!mesh)return ()=>.004;
  const {position,skinWeight,skinIndex}=mesh.geometry.attributes;
  const samples=[[],[]];
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    if(y>.0135)continue;
    const foot=samples[x<0?0:1];
    // Include the extra width and length from the trainer fit shader.
    const px=x+Math.sign(x)*(Math.abs(x)-.117)*.137;
    const pz=z+.087*(z-.021);
    for(let j=0;j<4;j++){
      const weight=skinWeight.getComponent(i,j);
      if(weight<=0)continue;
      foot.push(16*skinIndex.getComponent(i,j)+1,px*weight,y*weight,pz*weight,weight);
    }
    foot.push(-1);
  }
  const soles=samples.map(data=>new Float32Array(data));
  const ankles=['r','l'].map(side=>[rig.index['foot_'+side],rig.index['ball_'+side],rig.index['ball_leaf_'+side]].filter(Number.isInteger));
  function bottom(points,rows,base){
    let low=1,y=0;
    for(let i=0;i<points.length;){
      const index=points[i++];
      if(index<0){low=Math.min(low,y);y=0;continue;}
      const j=base+index;
      y+=rows[j]*points[i++]+rows[j+4]*points[i++]+rows[j+8]*points[i++]+rows[j+12]*points[i++];
    }
    return low;
  }
  function plant(foot,low,rows,base){
    if(low<-.03||low>=.024)return;
    const t=Math.min(1,Math.max(0,(low-.011)/.013));
    const delta=(.0014-low)*(1.-t*t*(3-2*t));
    for(const j of ankles[foot])rows[base+16*j+13]+=delta;
  }
  return function settle(rows,row,height,speed,fixed=false){
    const base=row*rig.rowSize;
    const right=bottom(soles[0],rows,base),left=bottom(soles[1],rows,base);
    if(fixed){
      // In sports the hands may hold a bar, a ball or a bat with an exact
      // contact point. Keep that world anchor and adjust just the shoes.
      plant(0,right,rows,base);plant(1,left,rows,base);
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
