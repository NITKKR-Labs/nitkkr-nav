// Process the local player's authoritative match events once. Nobody
// watching a practice, replay or another room can collect points here.
export function pitchContact({feedback,rotation,world,ground}){
  const c=Math.cos(rotation),s=Math.sin(rotation);
  let pending=null;
  function reset(){pending=null;}
  function accept(e,active){
    const me=active.index;
    if(!feedback||me<0||!active.id||active.replay?.active||!Number.isFinite(e.x+e.z))return;
    const t=e.type,own=e.player===me,lesson=active.id==='first-touch';
    const match=active.model?.state;
    const ball=match?.ball,actor=match?.players[me];
    const send=(kind,force,quality,result,label,dx=0,dz=0,dy=0)=>{
      const p=world(e);
      feedback({kind,result,label,force:Math.min(1,force),quality,surface:'grass',voiced:true,
        x:p.x,y:ground+(e.y??.112),z:p.z,ground,vx:c*dx+s*dz,vz:c*dz-s*dx,vy:dy});
    };
    if(lesson){
      if(!own)return;
      if(t==='feedback'){
        send('skill',0,e.points===3?1:.63,e.points>=2?'clean':'miss',e.points===3?'Instep':e.points===2?'On target':'Off target');
      }else if(t==='kick'){
        const v=e.speed||0;
        send('kick',v/13,.32,null,'',v*Math.sin(actor.yaw),v*Math.cos(actor.yaw));
      }else if(t==='trap')send('kick',.26,.4);
      return;
    }
    if(t==='kick'&&own){
      const speed=e.speed||Math.hypot(ball.vx,ball.vz);
      pending={kind:e.kind,speed};
      send('kick',speed/23,.42,null,'',ball.vx,ball.vz,ball.vy);
      return;
    }
    if(t==='post'&&own){
      send('hit',Math.hypot(ball.vx,ball.vz)/14,.53,null,'',ball.vx,ball.vz,ball.vy);
      return;
    }
    if(t==='goal'){
      if(own)send('net',.32+Math.hypot(ball.vx,ball.vz)/25,1,e.own?'miss':'clean',
        e.own?'Own goal':'Goal',ball.vx,ball.vz,ball.vy);
      pending=null;
      return;
    }
    if(t==='pass'&&e.from===me){
      send('skill',0,Math.min(.94,.38+(pending?.speed||7)/27),'clean','Pass');
      pending=null;
    }else if(t==='tackle'||t==='intercept'||t==='save'||t==='block'){
      if(own)send('kick',.25+(actor.speed||0)/9,t==='tackle'?.81:.88,'clean',
        t==='intercept'?'Intercept':t==='tackle'?'Tackle':t==='save'?'Save':'Block');
      else if(e.from===me)send('skill',0,0,'miss',t==='save'?'Saved':t==='tackle'?'Turnover':'Cut out');
      if(e.from===me||own)pending=null;
    }else if(t==='restart'){
      if(pending&&actor.team!==e.team)send('skill',0,0,'miss',pending.kind==='shoot'?'Off target':'Out');
      pending=null;
    }else if(own&&t==='trap'){
      send('kick',.17+(actor.speed||0)/18,.38);
      pending=null;
    }
  }
  return {accept,reset};
}
