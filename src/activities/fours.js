// Small-sided evening football. This model is shared by the local simulation
// and the room server. x,z are metres in the full pitch's local frame, and
// y is measured from the grass. All decisions use the match clock.
export const FOURS=Object.freeze({
  x:-4,z:19,width:40,length:44,minX:-24,maxX:16,minZ:-3,maxZ:41,
  goalWidth:4.2,goalHeight:1.9,goalDepth:1.35,radius:.11,
});
const {minX:L,maxX:R,minZ:N,maxZ:S,x:X,z:Z,radius:B}=FOURS;
// Profile of the sloping back curtain. Rendered stays share this plane.
export const NET_LEAN=.28,NET_CLEARANCE=.1;
export const netLimit=y=>FOURS.goalDepth-NET_CLEARANCE-NET_LEAN*y;
const DT=1/120;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const wrap=x=>x-Math.PI*2*Math.floor((x+Math.PI)/(Math.PI*2));
const attack=t=>t?1:-1;
const goal=t=>t?S:N;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const bootX=yaw=>.367*Math.sin(yaw)-.145*Math.cos(yaw);
const bootZ=yaw=>.367*Math.cos(yaw)+.145*Math.sin(yaw);
function formation(id,team){
  const side=id>>2,sign=attack(side),yaw=side?0:Math.PI;
  const dx=[0,-2.5,9.8,-5.9][id%4],dz=[20.3,7.1,7.9,13.7][id%4];
  if(id===4*team+1)return {x:X-bootX(yaw),z:Z-bootZ(yaw),yaw};
  return {x:X-dx*sign,z:Z-dz*sign,yaw};
}
// Shared substep for match physics and the short segment between two
// received frames at a goal. Never integrate a remote frame beyond the
// two endpoints for which we have authoritative positions.
export function integrateBall(ball,h,rain,rolling=1.62+rain*.82,drag=.145){
  const airborne=ball.y>B||ball.vy>0;
  const speed=Math.hypot(ball.vx,ball.vz);
  const damp=airborne?1-drag*h:Math.max(0,1-h*(.063+rolling/Math.max(.001,speed)));
  ball.x+=ball.vx*h*(1+damp)*.5;ball.z+=ball.vz*h*(1+damp)*.5;
  ball.vx*=damp;ball.vz*=damp;
  if(airborne){
    ball.y+=h*(ball.vy-4.905*h);ball.vy-=9.81*h;
    if(ball.y<=B){
      ball.y=B;ball.vy=-ball.vy*(.48-.13*rain);
      if(ball.vy<.48)ball.vy=0;
      ball.vx*=.89;ball.vz*=.89;
    }
  }
}
export function insideNet(ball,end){
  const {goalWidth:w,goalHeight:h}=FOURS;
  const attackTeam=end===N?0:1;
  const dx=ball.x-X,deep=attack(attackTeam)*(ball.z-end);
  const net=netLimit(ball.y);
  if(ball.y>h-B){
    ball.y=h-B;
    ball.vy=-Math.abs(ball.vy)*.22;
  }
  if(deep>net){
    ball.z=end+attack(attackTeam)*net;
    ball.vz=-Math.abs(ball.vz)*attack(attackTeam)*.113;
    ball.vy*=.47;ball.vx*=.49;
  }
  if(Math.abs(dx)>w*.5-B){
    ball.x=X+Math.sign(dx)*(w*.5-B);ball.vx*=-.23;
  }
  if(deep<B){
    ball.z=end+attack(attackTeam)*B;ball.vz=0;
  }
}
export function createFours({seed=1,duration=90,wet=0,onEvent=()=>{}}={}){
  let rng=(seed>>>0)||1;
  const rand=()=>{
    rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;
    return (rng>>>0)/4294967296;
  };
  const players=Array.from({length:8},(_,id)=>({
    ...formation(id,0),id,team:id>>2,speed:0,phase:rand(),workout:null,stamina:1,
  }));
  const ball={x:X,y:B,z:Z,vx:0,vy:0,vz:0};
  const state={players,ball,score:[0,0],owner:-1,team:0,time:0,remaining:duration,
    phase:'ready',starter:1,restart:'kickoff'};

  const motion=players.map(p=>({
    vx:0,vz:0,tx:p.x,tz:p.z,pace:0,run:5.82+rand()*.5,skill:.84+rand()*.16,
    side:rand()<.5?-1:1,seed:6.28*rand(),kick:null,pose:{kind:'watch',phase:0},
    action:null,follow:0,trap:0,ask:0,lunge:0,cool:0,stun:0,
  }));
  // Rendering only. Never rotate the simulation's heading to face a
  // shot. That heading also drives challenges and the next touch.
  const keepers=[0,4].map(id=>({p:players[id],at:-1,facing:0,
    reaction:{kind:'parry',phase:0,lateral:0,height:1,depth:.55,turn:0}}));
  // The two banks can start a little wider or narrower. Never move a
  // kicker away from the centre mark, even for a seeded opening.
  for(const p of players)if(p.id>1&&p.id%4!==0){
    p.x+=(rand()-.5)*(p.id===5?5.42:2.56);
    p.z+=(rand()-.5)*1.17;
  }
  let ticks=0,credit=0,held=0,phaseTicks=0,lastTouch=1;
  let flight=null,spot=null,press=[5,1],setPlay='',recent=-1;
  const rain=clamp(wet);
  const drag=.145,rolling=1.62+rain*.82;
  function event(type,player,extra){
    onEvent({type,player,team:players[player]?.team??state.team,time:state.time,
      x:ball.x,y:ball.y,z:ball.z,...extra});
  }
  const to=(a,x,z,pace)=>{a.tx=x;a.tz=z;a.pace=pace;};
  const live=()=>state.phase==='play';
  const run=(p,a)=>a.run*(.76+.24*p.stamina);
  function pose(p,kind,phase){
    const work=motion[p.id].pose;
    work.kind=kind;work.phase=clamp(phase);
    p.workout=work;
  }
  function stopBall(x,z){
    Object.assign(ball,{x,y:B,z,vx:0,vy:0,vz:0});
  }
  function take(p,start=false,tackle=false){
    const a=motion[p.id],prev=state.owner;
    const afterPass=flight?.kind==='pass';
    state.owner=p.id;state.team=p.team;
    a.kick=null;a.follow=a.lunge=0;
    held=0;lastTouch=p.id;
    a.trap=start?0:26;
    a.trapX=ball.x;a.trapZ=ball.z;a.trapY=ball.y;
    a.trapYaw=Math.atan2(ball.x-p.x,ball.z-p.z)+.376;
    a.decide=start?Math.round(24+rand()*34):Math.round(47+rand()*43);
    a.carry=1.12+rand()*2.06;
    if(!start){
      setPlay='';
      pose(p,'trap',.08);
      if(tackle){
        recent=-1;
        const other=motion[prev];
        other.stun=65;other.kick=null;other.cool=118;
        event('tackle',p.id,{from:prev});
      }else if(flight&&flight.player!==p.id){
        recent=flight.player;
        if(players[recent].team!==p.team){
          if(!flight.parried)event(p.id%4===0?'save':'intercept',p.id,{from:recent});
        }else if(afterPass)event('pass',p.id,{from:recent});
      }
    }
    flight=null;
    if(a.ask>ticks)a.ask=0;
  }

  // Project an off-ball runner into space. Receivers begin steering onto
  // this line before the ball arrives. Passing across the defence is risky.
  function lead(q,d){
    const a=motion[q.id];
    const t=clamp(.058*d,.12,1.18);
    return {x:clamp(q.x+a.vx*t,L+.9,R-.9),z:clamp(q.z+a.vz*t,N+.9,S-.9)};
  }
  function lane(p,x,z,kick=false){
    const dx=x-p.x,dz=z-p.z,d2=Math.max(.1,dx*dx+dz*dz);
    let space=5;
    for(let j=4-4*p.team;j<8-4*p.team;j++){
      const q=players[j],a=motion[j];
      if(kick&&j%4===0)continue;
      const k=((q.x-p.x)*dx+(q.z-p.z)*dz)/d2;
      if(k<.045||k>1.14)continue;
      const t=clamp(k),delay=Math.sqrt(d2)*t/(kick?20:11);
      const rx=q.x+a.vx*Math.min(.32,delay)-p.x-dx*t;
      const rz=q.z+a.vz*Math.min(.32,delay)-p.z-dz*t;
      space=Math.min(space,Math.sqrt(rx*rx+rz*rz)-Math.min(1.53,Math.max(0,delay-.29)*(kick?1.2:2.34)));
    }
    return space;
  }
  function passTo(p,control){
    const towards=attack(p.team);
    let best=-100,target=-1;
    const x=control?.x||0,z=control?.z||0,aim=Math.hypot(x,z);
    for(let i=p.team*4;i<p.team*4+4;i++){
      const q=players[i];
      if(i===p.id)continue;
      const d=distance(p,q),m=lead(q,d),gap=lane(p,m.x,m.z);
      const better=(m.z-p.z)*towards;
      let score=clamp(better*.127,-1.08,1.82)+clamp(gap-.6,-2.1,1.3)
        -Math.max(0,d-17)*.12-Math.max(0,5-d)*.54-Math.max(0,2.64-d)*4-(i%4===0?2.43:0);
      if(control&&aim>.16)score+=5*((q.x-p.x)*x+(q.z-p.z)*z)/Math.max(.01,d*aim);
      else if(!control){
        if(i===recent)score-=.51;
        if(motion[i].ask>ticks&&d>=2.9)score+=3.69;
        score+=rand()*.44;
      }
      if(score>best){best=score;target=i;}
    }
    return {target,score:best};
  }
  function strike(p,kind,target,manual,aim=0){
    const a=motion[p.id];
    if(a.kick||a.trap>12||p.id!==state.owner)return false;
    const g=goal(p.team);
    let x,z;
    if(kind==='shoot'){
      const keeper=players[4-4*p.team],dx=keeper.x-X;
      const side=Math.abs(aim)>.23?Math.sign(aim):Math.abs(dx)>.21?-Math.sign(dx):
        Math.abs(p.x-X)>1?Math.sign(X-p.x):a.side;
      x=X+side*(manual?1.4:1.1+rand()*.61);z=g;
    }else{
      const q=players[target];
      ({x,z}=lead(q,distance(p,q)));
    }
    const yaw=Math.atan2(x-p.x,z-p.z);
    const turn=Math.abs(wrap(yaw-p.yaw));
    const length=kind==='shoot'?23:20;
    const prepare=Math.round(Math.max(0,turn-.54)*10);
    const reach=Math.hypot(ball.x-p.x-bootX(p.yaw),ball.z-p.z-bootZ(p.yaw));
    a.kick={kind,target,x,z,yaw,length,start:ticks,due:ticks+length+prepare,manual,reach};
    a.trap=a.follow=0;
    return true;
  }
  function release(p,k){
    // Resolve at the middle of the instep pose. The right boot starts
    // every strike at exactly the same local offset as the shared rig.
    const a=motion[p.id],shot=k.kind==='shoot';
    let x=k.x,z=k.z;
    if(!shot){
      const q=players[k.target];
      ({x,z}=lead(q,distance(p,q)));
      motion[k.target].ask=0;
    }
    const d=Math.max(.01,Math.hypot(x-ball.x,z-ball.z));
    const rough=(rand()+rand()+rand()-1.5)*(.95+rain*.14);
    let u,v;
    if(shot){
      x+=rough*(k.manual?.51:.53+d*.046);
      u=(17.6+rand()*4.4)*(.82+.21*a.skill);
      const t=-Math.log(Math.max(.35,1-d*drag/u))/drag;
      const height=clamp(.19+rand()*1.14+(k.manual?0:.24)*rough,.10,1.68);
      v=Math.min(7.56,(height-B)/t+4.905*t);
    }else{
      // A cushioned rolling pass should arrive with some pace left, even
      // when the course is damp. Only longer switches carry above ankles.
      u=clamp(Math.sqrt(6.5**2+2*d*rolling)+d*.241,6,16.32);
      v=d>19&&rand()<.58?2.52+rand():.0;
      x+=rough*.024*d;z+=rough*.011*d;
    }
    const denom=Math.max(.01,Math.hypot(x-ball.x,z-ball.z));
    ball.vx=(x-ball.x)*u/denom;ball.vz=(z-ball.z)*u/denom;ball.vy=v;
    flight={kind:k.kind,player:p.id,target:k.target,since:ticks,parried:false};
    state.owner=-1;
    lastTouch=p.id;
    a.kick=null;a.follow=23;a.decide=0;
    a.action=null;
    setPlay='';
    event('kick',p.id,{kind:k.kind,target:k.target,speed:u});
  }
  // Select one presser on each side. A moving ball has a different
  // interception point for every runner, even when the pass misses.
  function chasers(inputs){
    for(let team=0;team<2;team++){
      let best=Infinity,runner=-1;
      // A nearby visitor may be looking away or standing still. Send a
      // teammate for that loose ball. If all three outfield slots are
      // occupied and nobody comes, the nearer keeper can sweep up.
      const sweep=state.owner<0&&ticks-flight.since>336&&Math.hypot(ball.vx,ball.vz)<.45&&
        inputs[team*4+1]&&inputs[team*4+2]&&inputs[team*4+3]&&
        (Math.abs(ball.z-Z)<.1?team===state.team:team===Number(ball.z<Z));
      for(let j=team*4;j<team*4+4;j++){
        const p=players[j],a=motion[j],d=distance(p,ball);
        let x=ball.x,z=ball.z,cost=d;
        if(state.owner<0){
          const speed=Math.hypot(ball.vx,ball.vz);
          let t=.09;
          for(;t<2.2;t+=.129){
            const far=Math.min(t,speed/rolling);
            const move=ball.y>B?.95*t:far*(1-.5*far*rolling/Math.max(.01,speed));
            x=clamp(ball.x+ball.vx*move,L+.41,R-.41);
            z=clamp(ball.z+ball.vz*move,N+.41,S-.41);
            cost=Math.hypot(p.x-x,p.z-z);
            if(cost<(.52+run(p,a)*t)&&ball.y+t*(ball.vy-4.905*t)<.64)break;
          }
          cost=.61*cost+3*t;
          if(flight?.target===j)cost-=1.2;
          if(j===lastTouch)cost+=2.31;
        }else{
          const holder=motion[state.owner];
          x+=holder.vx*Math.min(.27,d*.058);
          z+=holder.vz*Math.min(.27,d*.058);
        }
        if(j%4===0&&!sweep&&(Math.hypot(X-x,goal(1-team)-z)>5.1||flight?.kind==='shoot'))continue;
        const u=inputs[j];
        if(u&&j!==state.owner&&((u.x||0)*(x-p.x)+(u.z||0)*(z-p.z))<.33*d)continue;
        if(a.stun>0||a.follow>0)cost+=4;
        if(j===press[team])cost-=.74;
        if(cost<best){best=cost;runner=j;}
        a.chaseX=x;a.chaseZ=z;
      }
      press[team]=runner;
    }
  }
  function guard(p,a){
    const line=goal(1-p.team),dir=attack(p.team);
    const dist=clamp(dir*(ball.z-line),0,44);
    let x=X+clamp((ball.x-X)*3.2/Math.max(6,dist),-1.63,1.63);
    let z=line+dir*clamp(.68+dist*.083,.68,3.18);
    if(state.owner===-1&&ball.vz*dir< -3&&flight&&ticks-flight.since>15){
      const t=(p.z-ball.z)/ball.vz;
      if(t>=0&&t<.82){
        x=X+clamp(ball.x+ball.vx*t-X,-1.77,1.77);
        z=p.z;
      }
    }
    to(a,x,z,5.42);
  }
  function support(p,a){
    const dir=attack(p.team),role=p.id%4,depth=dir*(ball.z-Z);
    if(Math.abs(ball.x-X)>2.7)a.wide=Math.sign(ball.x-X);
    const nearSide=a.wide||a.side;
    const laneSign=role===1? -nearSide:role===2? -dir:dir;
    const spread=role===2?11.83:role===3?7.93:5.06;
    let x=X+laneSign*spread+.13*(ball.x-X)+1.5*Math.sin(state.time*.85+a.seed);
    let area=role===1?depth*.66+10.85:role===2?depth*.75+6.13:depth*.55-4.1;
    if(role===2&&nearSide===laneSign)area+=3.1;
    let z=Z+dir*clamp(area+1.91*Math.cos(state.time*.88+a.seed),-16,19.42);
    if(Math.abs(x-ball.x)<6&&Math.abs(z-ball.z)<5)x-=nearSide*8;
    // Move out of a marker's cover shadow to open the diagonal.
    for(let j=4-4*p.team;j<8-4*p.team;j++){
      const q=players[j];
      const dz=ball.z-z;
      const t=Math.abs(dz)<.51?0:(q.z-z)/dz;
      if(t<-.08||t>.78)continue;
      const gap=x+(ball.x-x)*t-q.x;
      if(Math.abs(gap)<1.68)x+=(Math.sign(gap)||a.side)*(2.28-Math.abs(gap));
    }
    to(a,clamp(x,L+2.31,R-2.31),z,role===3?4.23:5.38);
  }
  function mark(p,a){
    const dir=attack(p.team),line=goal(1-p.team);
    let m=null,risk=-Infinity;
    for(let j=5-4*p.team;j<8-4*p.team;j++){
      const q=players[j];
      if(q.id===state.owner||q.id===press[q.team])continue;
      const score=-.5*Math.abs(q.z-line)-.95*distance(p,q)+.4*Math.abs(q.x-ball.x);
      if(score>risk){m=q;risk=score;}
    }
    let x=X+.46*(ball.x-X),z=line+dir*clamp(.55*dir*(ball.z-line),2.6,22.3);
    if(m&&p.id%4!==3){
      x=m.x+.23*(ball.x-m.x);
      z=m.z-dir*2.48;
    }else if(m)x+=clamp((m.x-x)*.26,-2.1,2.1);
    to(a,clamp(x,L+2,R-2),clamp(z,N+1.35,S-1.35),5.29);
  }
  function carry(p,a){
    const dir=attack(p.team),line=goal(p.team);
    const zNear=Math.abs(line-p.z),goalDist=Math.hypot(p.x-X,zNear);
    let nearest=100,x=X;
    for(let i=4-4*p.team;i<8-4*p.team;i++){
      const d=distance(p,players[i]);
      if(d<nearest){nearest=d;x=players[i].x;}
    }
    const width=p.x-X;
    const dodge=clamp((6.5-nearest)*.26)*clamp((p.x-x)*1.73+a.side,-1,1);
    const tx=p.x-clamp(width*.71,-6.72,6.72)+dodge*4.09;
    to(a,clamp(tx,L+1.47,R-1.47),line-dir*.87,nearest>4.48?5.01:4.26);
    if(a.kick||a.trap>0||held<21)return;
    const pick=passTo(p);
    const called=pick.target>=0&&motion[pick.target].ask>ticks;
    const opening=lane(p,X,line,true);
    const central=Math.abs(width)<1.59*zNear+2;
    if(held<a.decide&&nearest>2.06&&!called&&!(goalDist<14.6&&opening>.35&&held>34))return;
    a.decide=held+Math.round(24+rand()*34);
    if(!setPlay&&central&&goalDist<=17.9&&
       (goalDist<8.82||opening>.06&&rand()<(18.7-goalDist)*.203)){
      strike(p,'shoot',-1,false);
      return;
    }
    const underPressure=nearest<2.28||held>408||!central&&zNear<5.39;
    if(called||setPlay||p.id%4===0||underPressure&&pick.score>-.99||
       (held/120>a.carry||goalDist>17&&pick.score>2.89)&&pick.score>.49){
      strike(p,'pass',pick.target,false);
    }else if(zNear<1.38){
      if(goalDist<4.5)strike(p,'shoot',-1,false);
      else strike(p,'pass',pick.target,false);
    }
  }
  function tactics(inputs){
    chasers(inputs);
    for(let i=0;i<8;i++){
      if(inputs[i])continue;
      const p=players[i],a=motion[i];
      if(i===state.owner)carry(p,a);
      else if(i===press[p.team]&&(p.team!==state.team||state.owner<0)){
        const opening=setPlay==='kickoff'&&phaseTicks<106;
        to(a,a.chaseX,a.chaseZ,opening?1.59:run(p,a));
        if(state.owner>=0&&a.cool<=0&&distance(p,ball)<1.31&&held>28){
          a.lunge=24;a.cool=128;
        }
      }else if(i%4===0)guard(p,a);
      else if(state.team===p.team)support(p,a);
      else mark(p,a);
    }
  }
  function control(p,a,u){
    const x=clamp(u.x||0,-1,1),z=clamp(u.z||0,-1,1);
    const mag=Math.hypot(x,z);
    const speed=(u.run?6.78*(.72+.28*p.stamina):4.46)*Math.min(1,mag);
    to(a,p.x+x*6,p.z+z*6,mag>.067?speed:0);
    if(!a.action||a.until<ticks)return;
    // A challenge or call sent just before a change of possession must
    // not turn into an unrequested pass when the room delivers it.
    if(p.id===state.owner){
      if(a.action==='call'||a.action==='tackle'){a.action=null;return;}
      const shot=a.action==='shoot';
      const aim=a.aim??u;
      if(strike(p,shot?'shoot':'pass',shot?-1:passTo(p,aim).target,true,clamp(aim.x||0,-1,1)))a.action=null;
    }else if(a.action==='call'||a.action==='tackle'){
      if(p.team===state.team){
        if(a.action==='call'&&a.ask<ticks){
          a.ask=ticks+177;
          event('call',p.id,{x:p.x,z:p.z,y:1.5});
        }
      }else if(a.action==='tackle'&&a.cool<=0){
        a.lunge=29;a.cool=84;
      }
      a.action=null;
    }
  }
  function move(p,a){
    if(a.cool>0)a.cool--;
    if(a.stun>0)a.stun--;
    let x=a.tx-p.x,z=a.tz-p.z;
    const own=p.id===state.owner;
    if(a.lunge>0){
      a.lunge--;
      if(!own){x=ball.x-p.x;z=ball.z-p.z;}
    }
    if(p.x<=L+.41&&x<0||p.x>=R-.41&&x>0)x=0;
    if(p.z<=N+.41&&z<0||p.z>=S-.41&&z>0)z=0;
    const d=Math.hypot(x,z);
    let speed=Math.min(a.lunge>0?6.5:a.pace,d*3.2)*(own?.887:1);
    if(a.kick||a.follow||a.trap||a.stun)speed=0;
    // A plant and a recovery. Brake before the supporting foot bears
    // weight or it skates across the turf throughout the animation.
    const accel=DT*(a.kick||a.trap?Math.max(21,p.speed*25):speed<p.speed?14.31:9.14);
    const dx=(d>1e-6?x/d*speed:0)-a.vx,dz=(d>1e-6?z/d*speed:0)-a.vz;
    const s=Math.min(1,accel/Math.max(.0001,Math.hypot(dx,dz)));
    a.vx+=dx*s;a.vz+=dz*s;
    p.x+=a.vx*DT;p.z+=a.vz*DT;
    p.speed=Math.hypot(a.vx,a.vz);
    let yaw=p.yaw;
    let turn=DT*(own?7.54:9.45);
    p.workout=null;
    if(a.kick){
      const k=a.kick,until=k.due-ticks;
      if(until<=k.length)pose(p,'instep',.5-.5*until/k.length);
      yaw=k.yaw;
      turn=Math.abs(wrap(yaw-p.yaw))/Math.max(1,1+until-.68*k.length);
    }else if(a.trap){
      const t=27-a.trap--;
      pose(p,'trap',t<=11?.08+t*.42/11:.5+(t-11)*.5/15);
      yaw=a.trapYaw;
      turn=DT*12;
    }else if(a.follow){
      pose(p,'instep',1-(--a.follow)/46);
    }else if(state.phase==='goal'&&p.team===state.team&&phaseTicks<148){
      pose(p,'applaud',phaseTicks/148);
      yaw=Math.atan2(X-p.x,goal(p.team)-p.z);
    }else if(p.speed>.17)yaw=Math.atan2(a.vx,a.vz);
    else if(!own&&state.phase!=='ready'){
      yaw=Math.atan2(ball.x-p.x,ball.z-p.z);
      if(a.ask>ticks&&live())pose(p,'coach',1-(a.ask-ticks)/177);
      else if(p.id%4===0||!live())pose(p,'watch',p.phase);
    }
    p.yaw=wrap(p.yaw+clamp(wrap(yaw-p.yaw),-turn,turn));
  }
  function separate(){
    // Keep enough space for the supporting foot at the line. A side-on
    // contest can pin someone into a corner, so project crowded pairs
    // again only while a correction exceeds a centimetre.
    let largest=1;
    for(let sweep=0;sweep<8&&largest>.009;sweep++){
      largest=0;
      for(let i=0;i<8;i++){
        const p=players[i],a=motion[i];
        for(let j=i+1;j<8;j++){
          const q=players[j],b=motion[j];
          const dx=q.x-p.x,dz=q.z-p.z,d2=dx*dx+dz*dz;
          if(d2>.61*.61)continue;
          const d=Math.sqrt(d2),nx=d?dx/d:1,nz=d?dz/d:0;
          const push=(.61-d)*.5;
          largest=Math.max(largest,push);
          p.x-=nx*push;p.z-=nz*push;
          q.x+=nx*push;q.z+=nz*push;
          const slow=Math.max(0,((a.vx-b.vx)*nx+(a.vz-b.vz)*nz)*.51);
          a.vx-=slow*nx;a.vz-=slow*nz;
          b.vx+=slow*nx;b.vz+=slow*nz;
        }
        const x=clamp(p.x,L+.41,R-.41),z=clamp(p.z,N+.41,S-.41);
        if(x!==p.x){largest=Math.max(largest,Math.abs(p.x-x));p.x=x;a.vx=0;}
        if(z!==p.z){largest=Math.max(largest,Math.abs(p.z-z));p.z=z;a.vz=0;}
      }
    }
    for(let i=0;i<8;i++){
      const p=players[i],a=motion[i];
      p.speed=Math.hypot(a.vx,a.vz);
      if(p.speed>6.8){
        a.vx*=6.8/p.speed;a.vz*=6.8/p.speed;
        p.speed=6.8;
      }
      const effort=p.speed/6.1;
      p.stamina=clamp(p.stamina+DT*(.042-.081*effort*effort),.03,1);
      // This phase also determines the ball's position on each touch in
      // historical replays. Keep it independent of visual gait retiming.
      const stride=p.speed>5.6?3.2:p.speed>2.8?2.7:1.52;
      p.phase=(p.phase+DT*(p.speed>.07?p.speed/stride:.29))%1;
    }
  }
  function dribble(p){
    const a=motion[p.id],oldX=ball.x,oldZ=ball.z,oldY=ball.y;
    const t=clamp((26-a.trap)/11);
    const stride=Math.min(1,p.speed/4.74);
    const push=a.kick?a.kick.reach*clamp(1-(ticks-a.kick.start)/11):
      a.trap?0:stride*.34*(.5-.5*Math.cos(p.phase*4*Math.PI))*clamp((held-26)/11);
    const x=p.x+bootX(p.yaw)+Math.sin(p.yaw)*push;
    const z=p.z+bootZ(p.yaw)+Math.cos(p.yaw)*push;
    ball.x=a.trap?a.trapX+(x-a.trapX)*t:clamp(x,L+.03,R-.03);
    ball.z=a.trap?a.trapZ+(z-a.trapZ)*t:clamp(z,N+.03,S-.03);
    ball.y=a.trap?B+(a.trapY-B)*(1-t):B+.04*push;
    ball.vx=(ball.x-oldX)/DT;ball.vz=(ball.z-oldZ)/DT;ball.vy=(ball.y-oldY)/DT;
    if(a.trap===15)event('trap',p.id);
    if(a.kick&&a.kick.due<=ticks){
      release(p,a.kick);
      return;
    }
    if(held<40)return;
    for(let i=4-4*p.team;i<8-4*p.team;i++){
      const other=motion[i],q=players[i];
      if(other.stun||other.follow)continue;
      const d=distance(q,ball);
      const front=(ball.x-q.x)*Math.sin(q.yaw)+(ball.z-q.z)*Math.cos(q.yaw);
      const toward=(q.x-p.x)*Math.sin(p.yaw)+(q.z-p.z)*Math.cos(p.yaw);
      const reach=other.lunge?.693:other.cool>0?.193:.316;
      if(d<reach&&front>-.132&&toward>.108&&distance(p,q)>d+.045){
        take(q,false,true);
        return;
      }
    }
  }
  function restart(team,kind,x,z){
    state.phase='restart';phaseTicks=0;state.team=team;state.restart=kind;
    flight=null;state.owner=-1;
    stopBall(x,z);
    let best=Infinity,starter=4*team;
    for(const p of players){
      const a=motion[p.id];
      a.trap=a.lunge=a.stun=a.follow=0;a.kick=null;
      if(p.team!==team||kind==='goal kick'||p.id%4===0)continue;
      const d=distance(p,ball);
      if(d<best){best=d;starter=p.id;}
    }
    state.starter=starter;
    let yaw=team?0:Math.PI;
    if(kind==='corner')yaw=x<X?Math.PI/2:-Math.PI/2;
    if(kind==='kick-in')yaw=x<X?Math.PI/2:-Math.PI/2;
    spot={x:x-bootX(yaw),z:z-bootZ(yaw),yaw};
    event('restart',starter,{kind});
  }
  function lineup(){
    const team=state.team;
    for(let i=0;i<8;i++){
      const p=players[i],a=motion[i];
      if(state.phase==='goal'&&phaseTicks<148){to(a,p.x,p.z,0);continue;}
      if(state.phase==='restart'&&i===state.starter){
        to(a,spot.x,spot.z,6.21);
      }else if(state.phase==='goal'||state.restart==='kickoff'){
        // The nearest outfielder sometimes takes the restart. Swap
        // assignments so the usual centre forward leaves the spot free.
        const slot=state.phase==='restart'&&i===4*team+1?state.starter:i;
        const t=formation(slot,state.phase==='goal'?1-team:team);
        to(a,t.x,t.z,5.43);
      }else if(i%4===0)guard(p,a);
      else if(team===p.team)support(p,a);
      else if(distance(p,ball)<3){
        to(a,X,Z,3.8);
      }else mark(p,a);
      if(state.phase==='restart'&&i!==state.starter){
        const d=distance(p,spot);
        if(d<1.54){
          const dx=p.x-spot.x,dz=p.z-spot.z;
          to(a,p.x+dx*3+.25,p.z+dz*3-.17,3.31);
        }
      }
    }
  }
  function hit(x,y,z){
    const dx=ball.x-x,dy=ball.y-y,dz=ball.z-z;
    const d=Math.hypot(dx,dy,dz);
    if(d>B+.054||d<1e-6)return;
    const impulse=(dx*ball.vx+dy*ball.vy+dz*ball.vz)/d;
    if(impulse>=0)return;
    const factor=1.67*impulse/d;
    ball.vx-=factor*dx;ball.vy-=factor*dy;ball.vz-=factor*dz;
    const push=(B+.054-d)/d;
    ball.x+=push*dx;ball.y+=push*dy;ball.z+=push*dz;
    event('post',lastTouch);
  }
  function collide(){
    const {goalHeight:h,goalWidth:w}=FOURS;
    const end=ball.z<Z?N:S;
    if(Math.abs(ball.z-end)<B+.054){
      const post=X+(ball.x<X?-1:1)*w*.5;
      hit(post,clamp(ball.y,0,h),end);
      hit(clamp(ball.x,X-w*.5,X+w*.5),h,end);
      ball.y=Math.max(B,ball.y);
    }
    const attackTeam=end===N?0:1,defenseTeam=1-attackTeam;
    if(state.phase==='goal'){
      insideNet(ball,end);
      return;
    }
    if(ball.z<N-B||ball.z>S+B){
      const corner=ball.x<X?L+.87:R-.87;
      if(Math.abs(ball.x-X)<w*.5-B&&ball.y<h-B){
        state.team=attackTeam;
        state.score[attackTeam]++;
        state.phase='goal';phaseTicks=0;
        event('goal',lastTouch,{team:attackTeam,own:players[lastTouch].team===defenseTeam});
      }else if(players[lastTouch].team===defenseTeam){
        restart(attackTeam,'corner',corner,end-attack(attackTeam)*.9);
      }else restart(defenseTeam,'goal kick',X,end-attack(attackTeam)*2.32);
    }else if(ball.x<L-B||ball.x>R+B){
      restart(1-players[lastTouch].team,'kick-in',ball.x<L?L+.87:R-.87,clamp(ball.z,N+1,S-1));
    }
  }
  function reachFor(k,vx,vz,dx,dz,height,phase){
    const {p,reaction:r}=k;
    // Square to the path of the ball, opening a little towards a wide
    // shot. The remaining lateral component tells the lead foot and
    // nearest palm which side is taking the load.
    const incoming=Math.hypot(vx,vz)>.15?Math.atan2(-vx,-vz):Math.atan2(dx,dz);
    const offset=wrap(Math.atan2(dx,dz)-incoming);
    const heading=k.facing=incoming+.32*offset;
    const s=Math.sin(heading),c=Math.cos(heading);
    r.lateral=clamp(c*dx-s*dz,-.59,.59);
    r.depth=clamp(s*dx+c*dz,0,.59);
    r.height=clamp(height,B,1.76);
    r.phase=phase;
    r.turn=wrap(heading-p.yaw);
    p.workout=r;
  }
  function keeperAction(k){
    const {p,reaction:r}=k;
    if(!live()||state.owner===p.id){k.at=-1;return;}
    const elapsed=ticks-k.at;
    if(k.at>=0&&elapsed<53){
      // Contact was sampled before the bounce, down to the actual
      // flight substep. Recover on the same side even after a rebound.
      r.phase=.44+.56*elapsed/53;
      r.turn=wrap(k.facing-p.yaw);
      p.workout=r;
      return;
    }
    k.at=-1;
    if(p.workout&&p.workout.kind!=='watch')return;
    if(state.owner<0&&flight&&flight.player!==p.id){
      const vx=ball.vx,vz=ball.vz,speed=Math.hypot(vx,vz);
      const dx=ball.x-p.x,dz=ball.z-p.z;
      if(speed>2.5&&dx*dx+dz*dz<110){
        // Anticipate a ball on its way in. Use a short, bounded lead
        // for a shuffling keeper. A forecast can animate a missed
        // attempt but only intercept() can stop a shot or award a save.
        const a=motion[p.id];
        const lead=Math.min(1,.14*speed/Math.max(.01,Math.hypot(dx,dz)-.55));
        const ux=vx-a.vx*lead,uz=vz-a.vz*lead,closing=Math.max(.1,Math.hypot(ux,uz));
        const ahead=-(dx*ux+dz*uz)/closing;
        const lateral=(dz*ux-dx*uz)/closing;
        const depth=Math.sqrt(Math.max(0,.588**2-lateral*lateral));
        let tau=Math.max(0,(ahead-depth)/closing);
        // A ball already inside the horizontal reach may still be
        // dropping from above head height. Meet it on the descent.
        if(ball.y+tau*(ball.vy-4.905*tau)>1.72){
          const drop=(ball.vy+Math.sqrt(Math.max(0,ball.vy**2+19.62*(ball.y-1.72))))/9.81;
          tau=Math.min(ahead/closing,drop);
        }
        const y=ball.y+tau*(ball.vy-4.905*tau);
        if(ahead>0&&tau<.36&&Math.abs(lateral)<.855&&y<2.02&&
          (y>.66||speed>13.89&&p.id!==flight.target)){
          reachFor(k,vx,vz,dx+ux*tau,dz+uz*tau,y,.44*(1-clamp(tau/.36)));
          return;
        }
      }
    }
    // Stay square to the attacker while shuffling back to the line.
    // Turning the model to face its velocity would put its back to a
    // shot. Sweeping up outside the goal area still uses a running pose.
    if(state.team!==p.team&&Math.hypot(p.x-X,p.z-goal(1-p.team))<6.2){
      r.phase=r.lateral=0;r.height=1;r.depth=.55;
      r.turn=wrap(Math.atan2(ball.x-p.x,ball.z-p.z)-p.yaw);
      p.workout=r;
    }
  }
  function intercept(){
    const power=Math.hypot(ball.vx,ball.vz);
    let best=Infinity,winner=null;
    for(let i=0;i<8;i++){
      const p=players[i],a=motion[i];
      if(a.stun||a.follow||i===lastTouch&&ticks-flight.since<28)continue;
      const dx=ball.x-p.x,dz=ball.z-p.z;
      const d2=dx*dx+dz*dz;
      if(d2>1)continue;
      if(dx*ball.vx+dz*ball.vz>0&&power>1.1)continue;
      const keeper=i%4===0&&Math.hypot(p.x-X,p.z-goal(1-p.team))<5.6;
      const fast=power>12.74&&i!==flight.target;
      const height=fast||keeper?1.72:.66;
      const reach=keeper?.588:fast?.373:i===flight.target?.706:power<1?.79:.55;
      if(ball.y>height||d2>reach*reach||d2>=best)continue;
      winner=p;best=d2;
    }
    if(!winner)return;
    const p=winner;
    if(ball.y>.68||power>13.89&&p.id!==flight.target){
      const keeper=p.id%4===0;
      const sign=ball.x>p.x?1:-1;
      const prev=lastTouch;
      if(keeper){
        const k=keepers[p.team];
        k.at=ticks;
        reachFor(k,ball.vx,ball.vz,ball.x-p.x,ball.z-p.z,ball.y,.44);
      }
      ball.vx=sign*power*(.23+.15*rand());
      ball.vz=-ball.vz*(.23+.21*rand());
      ball.vy=.8+rand()*1.57;
      motion[p.id].stun=31;lastTouch=p.id;
      flight={kind:'block',player:p.id,target:-1,since:ticks,parried:true};
      state.team=p.team;
      event(keeper?'save':'block',p.id,{from:prev});
    }else take(p);
  }
  function roll(){
    // Two substeps keep a driven shot's travel below a ball radius.
    const h=DT*.5;
    for(let n=0;n<2;n++){
      integrateBall(ball,h,rain,rolling,drag);
      collide();
      if(state.phase==='restart')break;
      if(live()){
        intercept();
        if(state.owner>=0)break;
      }
    }
  }
  function start(){
    const p=players[state.starter];
    if(spot){p.x=spot.x;p.z=spot.z;p.yaw=spot.yaw;}
    else p.yaw=Math.PI;
    setPlay=state.restart;
    state.phase='play';phaseTicks=0;
    state.restart=null;
    take(p,true);
    event('start',p.id,{kind:setPlay});
  }
  function step(inputs){
    state.time=Math.min(duration,++ticks*DT);
    state.remaining=duration-state.time;
    phaseTicks++;
    if(state.phase==='ready'&&ticks>=180)start();
    else if(state.phase==='goal'&&phaseTicks>=256)restart(1-state.team,'kickoff',X,Z);
    else if(state.phase==='restart'&&phaseTicks>86&&distance(players[state.starter],spot)<.072)start();
    if(live()){
      held++;
      if(phaseTicks%10===1)tactics(inputs);
      for(let i=0;i<8;i++)if(inputs[i])control(players[i],motion[i],inputs[i]);
    }else if(state.phase!=='ready'&&phaseTicks%10===1)lineup();
    for(let i=0;i<8;i++)move(players[i],motion[i]);
    separate();
    if(state.owner>=0)dribble(players[state.owner]);
    else if(live()||state.phase==='goal')roll();
    keeperAction(keepers[0]);keeperAction(keepers[1]);
    if(!state.remaining){
      state.phase='done';
      event('done',state.owner);
    }
  }
  function advance(dt,inputs={}){
    if(!Number.isFinite(dt)||dt<=0||state.phase==='done')return state;
    for(let i=0;i<8;i++){
      const action=inputs[i]?.action;
      if(!inputs[i])motion[i].action=null;
      else if(action==='pass'||action==='shoot'||action==='call'||action==='tackle'){
        motion[i].action=action;
        // The runner may immediately change direction. Preserve the
        // tap's vector until this action is consumed or expires.
        const u=inputs[i].aim??inputs[i];
        motion[i].aim={x:u.x||0,z:u.z||0};
        motion[i].until=ticks+45;
      }
    }
    credit+=dt*120;
    const n=Math.floor(credit+1e-8);
    credit-=n;
    for(let i=0;i<n&&state.phase!=='done';i++)step(inputs);
    return state;
  }
  // Previewing a manual pass must never draw another random value from
  // the model. The CPU's decision branch only runs without a control.
  function receiver(steer={}){
    const i=state.owner;
    if(state.phase!=='play'||i<0)return -1;
    const pending=motion[i].kick;
    if(pending)return pending.kind==='pass'?pending.target:-1;
    const a=motion[i];
    if(a.action&&a.until>=ticks){
      if(a.action==='shoot')return -1;
      if(a.action==='pass')return passTo(players[i],a.aim).target;
    }
    return passTo(players[i],steer??{}).target;
  }
  return {state,advance,receiver};
}
