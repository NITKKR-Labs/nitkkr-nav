// Secondary motion on an idle or walking pose. Fingers open from the
// supplied joint palette so the same hands can grip a bicycle in the next
// frame. Only the nearest people need knuckle detail.
import {Quaternion,Vector3,Euler,MathUtils} from 'three';

const up=new Vector3(0,1,0),front=new Vector3(0,0,1),right=new Vector3(1,0,0);

export function naturalStance({pair,index,spin,world,aim,matrices,reach,move}){
  const curl=new Quaternion(),rot=new Quaternion(),parent=new Quaternion(),now=new Quaternion();
  const hand=new Vector3(),wrist=new Vector3(),elbow=new Vector3();
  const pole=new Vector3(),base=new Vector3(),leg=new Vector3();
  const feet=[new Vector3(),new Vector3()],euler=new Euler(0,0,0,'YXZ');
  const target=new Quaternion(),inverse=new Quaternion(),identity=new Quaternion();
  const {sin,cos,min,sqrt}=Math;
  const smooth=MathUtils.smoothstep;
  function face(joint,x,y,z,w){
    inverse.setFromRotationMatrix(matrices[joint]).normalize().invert();
    target.setFromEuler(euler.set(x,y,z)).multiply(inverse);
    if(w<1)target.slerp(identity,1-w);
    spin(joint,target);
  }
  // Rest on one leg, or centre the weight between both heels. The
  // person's seed sets the footprint, so breathing and head turns never
  // shuffle the shoes. Blend out as the walk cycle takes over.
  function standing(seed,time,load,w){
    const width=.137+.03*sin(53.9*seed+.15);
    const stagger=.032*sin(seed*37.13+2.39)-load*.056;
    const sway=load*(.85+.087*cos(time*.668))+.096*sin(time*.8);
    const shift=.074*sway;
    const yaw=.088*sin(29.71*seed+.37)+.014*sin(time*.93);
    const breath=sin(time*1.62);
    face(index.pelvis,.032+.014*breath,yaw,.111*sway,w);
    world(index.pelvis,base);
    let height=.978-.004*load*load+.0016*breath;
    for(let i=0;i<2;i++){
      const p=pair[i],s=p.sign;
      const foot=feet[i].set(s*width,.092,-.045+s*stagger);
      world(p.thigh,leg).sub(base);
      const x=foot.x-shift-leg.x,z=foot.z+.054-leg.z;
      // Leave enough travel to avoid a locked knee at the high hip.
      height=min(height,foot.y+sqrt(.9045**2-x*x-z*z)-leg.y);
    }
    move((shift-base.x)*w,(height-base.y)*w,(-.054-base.z)*w);
    for(let i=0;i<2;i++){
      const p=pair[i],s=p.sign,ang=s*(.191-.092*load*s+.086*sin(seed*23.76+s*1.86));
      reach(p.thigh,p.shin,p.foot,feet[i],pole.set(ang,.017,1),w);
      face(p.foot,0,ang,0,w);
      face(p.toes,0,ang,0,w);
    }
    // Pelvic tilt and shoulder tilt oppose each other on a resting leg.
    face(index.spine_01,.027+.011*breath,.64*yaw,.067*sway,w);
    face(index.spine_02,.039+.016*breath,-.6*yaw,.058*sway,w);
    face(index.spine_03,.035+.019*breath,-yaw,-.055*sway,w);
    face(index.neck_01,.079+.021*cos(time*.69),-.39*yaw,-.052*sway,w);
    face(index.Head,.042+.03*cos(time*.515),-.2*yaw,-.034*sway,w);
  }
  const fingers=['l','r'].map(side=>['index','middle','ring','pinky','thumb'].map(finger=>
    [1,2,3].map(j=>index[finger+'_0'+j+'_'+side])));
  const spread=[.041,.003,-.027,-.067,-.144];
  function loosen(p,i,rest,openness=0){
    const s=p.sign;
    for(let j=0;j<5;j++){
      let prev=p.hand;
      const thumb=j===4;
      const bend=thumb?.036+.055*rest:(.16+j*.062+rest*.08)*(1-.831*openness);
      for(let k=0;k<3;k++){
        const joint=fingers[i][j][k];
        parent.setFromRotationMatrix(matrices[prev]).normalize();
        now.setFromRotationMatrix(matrices[joint]).normalize().invert();
        const amount=bend*(k===1?1.217:k===0?.816:.618);
        curl.setFromAxisAngle(front,-s*amount);
        if(!k){
          curl.premultiply(rot.setFromAxisAngle(up,-s*spread[j]*(1+.862*openness)));
          if(thumb)curl.multiply(rot.setFromAxisAngle(front,s*.109));
        }
        spin(joint,parent.multiply(curl).multiply(now));
        prev=joint;
      }
    }
  }
  // Prepare just the unloaded side of a walking blend. Doing this
  // after the walk would pull a loaded shoe along with the hips.
  function balance(person,t){
    const seed=person.pace??person.style??.37,time=t*(.72+.49*seed)+seed*21.4;
    standing(seed,time,Math.round(sin(seed*37.87+1.32)),1);
  }
  function stance(person,t){
    const seed=person.pace??person.style??.37,time=t*(.72+.49*seed)+seed*21.4;
    const lean=.6*sin(time*.732)+.4*sin(time*.539+1.027);
    const restWeight=1-smooth(person.speed??0,.088,.909);
    // The local walker already has its own terrain-aware foot solver.
    const load=person.local?0:Math.round(sin(seed*37.87+1.32));
    if(restWeight>0){
      spin(index.spine_01,rot.setFromAxisAngle(front,.036*lean*restWeight));
      spin(index.spine_02,rot.setFromAxisAngle(up,.071*sin(time*.61+.64)*restWeight));
      if(person.local)spin(index.neck_01,rot.setFromAxisAngle(right,(.059+.033*cos(time*.46))*restWeight));
      spin(index.Head,rot.setFromAxisAngle(front,-.047*lean*restWeight));
    }
    for(let i=0;i<2;i++){
      const p=pair[i],s=p.sign;
      const rest=.43+.315*sin(time*.764+s*1.691)+.13*sin(time*1.32+s)-s*.135*load;
      if(restWeight>0){
        // Preserve shoulder rotation. Straighten the elbow slightly and
        // bias the resting hands to different depths beside each thigh.
        const flex=rest*rest;
        world(index.pelvis,base);
        world(p.arm,elbow);
        const x=base.x+s*(.256+.022*rest),z=base.z+.066+.188*flex;
        const length=.516-.068*flex;
        const drop=sqrt(Math.max(.105,length*length-(x-elbow.x)**2-(z-elbow.z)**2));
        reach(p.arm,p.fore,p.hand,wrist.set(x,elbow.y-drop,z),
          pole.set(s*(.29+.19*rest),-.38,-.928),restWeight*.905);
        world(p.hand,wrist);
        world(p.knuckle,hand).sub(wrist).normalize();
        aim(p.hand,p.knuckle,s*(.029-.128*rest),-1,hand.z*.33+.24*rest,.876*restWeight);
      }
      if(person.detail){
        const open=(person.emote==='wave'&&s<0)||person.emote==='cheer'||person.emote==='clap';
        loosen(p,i,rest,open?.92:0);
      }
    }
  }
  function sideline({kind,phase}){
    if(kind==='juggle'){
      // Keep-ups use the arms for balance. Relax the hand towards the
      // forearm as it rises instead of folding the wrist out sideways.
      for(let i=0;i<2;i++){
        const p=pair[i];
        world(p.hand,wrist).sub(world(p.fore,elbow));
        aim(p.hand,p.knuckle,wrist.x,wrist.y,wrist.z,.24);
        loosen(p,i,.46+.18*cos(phase*Math.PI*2+i),.22);
      }
      return;
    }
    // Release the inactive fist and soften the signalling hand, keeping
    // the keeper's grip and all ball and equipment contacts untouched.
    if(kind!=='beckon' && kind!=='listen' && kind!=='watch' && kind!=='applaud' && kind!=='instep' && kind!=='trap')return;
    for(let i=0;i<2;i++){
      const wave=kind==='beckon'&&i===1;
      const open=kind==='applaud'?.96:wave?.86+.098*Math.sin(phase*Math.PI*2):.024;
      loosen(pair[i],i,.51+.271*Math.cos(phase*Math.PI*2+i*1.32),open);
    }
  }
  return {balance,stance,sideline,loosen};
}
