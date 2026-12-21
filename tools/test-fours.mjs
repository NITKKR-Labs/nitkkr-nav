import test from 'node:test';
import assert from 'node:assert/strict';
import {createFours,FOURS as field} from '../src/activities/fours.js';
import {COURTS,fieldPoint,courtPoint} from '../src/campus/architecture/sports-layout.js';

const {x:X,z:Z,minX:L,maxX:R,minZ:N,maxZ:S,goalHeight:H,goalWidth:W,radius:B}=field;
const step=1/120;
const deep=process.env.FOURS_DEEP==='1';
const close=(a,b,tolerance=1e-6)=>assert(Math.abs(a-b)<tolerance,a+' vs '+b);
const idle=()=>Array.from({length:8},()=>({x:0,z:0,run:false,action:null}));

function trial(opts={}){
  const events=[];
  const game=createFours({...opts,onEvent:e=>events.push(e)});
  return {...game,events,of:type=>events.filter(e=>e.type===type)};
}
test('Both goals, their nets and every corner fit the real pitch frame',()=>{
  const pitch=COURTS.football;
  assert.equal(W,4.2);assert.equal(H,1.9);
  close(X,(L+R)/2);close(Z,(N+S)/2);
  close(field.width,R-L);close(field.length,S-N);
  for(const x of [L,X-W*.5,X+W*.5,R]){
    for(const z of [N-field.goalDepth,N,Z,S,S+field.goalDepth]){
      const p=fieldPoint(pitch,x,z);
      const local=courtPoint(pitch,p.x,p.z);
      close(local.x,x);close(local.z,z);
      assert(Math.abs(local.x)<pitch.width/2);
      assert(Math.abs(local.z)<pitch.length/2);
      assert(local.z>-8); // the pass lesson occupies the north end
    }
  }
});

test('Ready, first possession and full-time are clocked independently of frames',()=>{
  const {state:s,advance,events}=trial({duration:5.05});
  assert.equal(s.phase,'ready');assert.equal(s.starter,1);
  assert.deepEqual(s.players.map(p=>p.team),[0,0,0,0,1,1,1,1]);
  assert.deepEqual(s.score,[0,0]);assert.equal(s.owner,-1);
  for(const dt of [-1,0,NaN,Infinity])advance(dt);
  close(s.time,0);
  const all=idle();
  advance(1.5-step,all);
  assert.equal(s.phase,'ready');
  advance(step,all);
  assert.equal(s.phase,'play');assert.equal(s.owner,1);
  close(s.ball.x,X);close(s.ball.z,Z);close(s.ball.y,B);
  advance(8,all);
  close(s.time,5.05);assert.equal(s.remaining,0);assert.equal(s.phase,'done');
  const last=structuredClone(s);
  advance(8);assert.deepEqual(s,last);
  assert.deepEqual(events.map(e=>e.type),['start','done']);
});

test('The wing receives a directional pass and returns the call into space',()=>{
  for(let seed=1;seed<=6;seed++){
    const g=trial({seed});
    const user={x:0,z:0,run:false};
    g.advance(1.8,{1:user});
    // A single tap arriving between two physics steps must not disappear.
    const command=Object.freeze({x:1,z:0,action:'pass'});
    g.advance(.001,{1:command});
    g.advance(1.44,{1:user});
    assert.equal(g.state.owner,2);
    g.advance(step,{1:{action:'call'}});
    g.advance(2.3,{1:user});
    assert.equal(g.of('call').length,1);
    assert.deepEqual(g.of('pass').slice(0,2).map(e=>[e.from,e.player]),[[1,2],[2,1]]);
    assert.deepEqual(g.of('kick').slice(0,2).map(e=>e.target),[2,1]);
  }
});

test('A challenge requires a reachable foot and a team switch',()=>{
  const g=trial(),all=idle(),p=g.state.players[5];
  g.advance(1.6,all);
  all[5].action='tackle';
  g.advance(step,all);all[5].action=null;
  g.advance(.84,all);
  assert.equal(g.state.owner,1);
  let attempted=false;
  for(let n=0;n<400&&g.state.owner===1;n++){
    const b=g.state.ball;
    const dx=b.x-p.x,dz=b.z-p.z,d=Math.hypot(dx,dz);
    const press=!attempted&&d<1.09;
    all[5]={x:dx/d,z:dz/d,run:true,action:press?'tackle':null};
    g.advance(step,all);
    attempted||=press;
  }
  assert(attempted);
  assert.equal(g.state.owner,5);assert.equal(g.state.team,1);
  const hit=g.of('tackle')[0];
  assert.equal(hit.from,1);assert.equal(hit.player,5);
  assert(Math.hypot(hit.x-p.x,hit.z-p.z)<.7);
});

test('A sprint consumes stamina, easing off restores it and a vacant slot rejoins play',()=>{
  const g=trial(),all=idle(),p=g.state.players[2];
  g.advance(1.6,all);
  all[2]={x:0,z:-1,run:true};
  g.advance(2.38,all);
  const used=p.stamina;
  assert(used<.95&&used>.75);assert(p.speed>5.8&&p.speed<=6.8);
  g.advance(2.32,idle());assert(p.stamina>used);
  const x=p.x,z=p.z;
  g.advance(2.8);
  assert(Math.hypot(x-p.x,z-p.z)>1);
});

// Launch a real controlled shot. For each contact experiment then choose a
// repeatable initial position and velocity for the loose ball. All further
// movement, contact, scoring and restarts use the production simulation.
function shot(overrides={}){
  const g=trial(),all=idle(),s=g.state;
  g.advance(1.8,all);
  all[1].action='shoot';
  g.advance(step,all);
  all[1].action=null;
  for(let n=0;n<90&&s.owner===1;n++)g.advance(step,all);
  const kick=g.of('kick')[0];
  assert.equal(kick.kind,'shoot');assert.equal(kick.player,1);
  assert(kick.speed>15&&kick.speed<23);
  assert(s.ball.vz<0&&s.ball.vy>0);
  s.players.forEach((p,i)=>{p.x=i%2?L+3:R-3;p.z=4+i*4;});
  Object.assign(s.ball,{x:X,y:B,z:N+.24,vx:0,vy:0,vz:-12,...overrides});
  return {...g,go:dt=>g.advance(dt,all)};
}
test('A whole ball over the line counts once, the net catches it, the other side restarts',()=>{
  const {go,state:s,of}=shot();
  go(3*step);
  assert(s.ball.z<N&&s.ball.z>N-B);
  assert.deepEqual(s.score,[0,0]);assert.equal(s.phase,'play');
  go(step);
  assert.equal(s.phase,'goal');assert.deepEqual(s.score,[1,0]);
  assert.equal(of('goal')[0].own,false);
  for(let i=0;i<230;i++){
    go(step);
    assert(s.ball.z>=N-field.goalDepth&&s.ball.z<=N-B+1e-6);
    assert(s.ball.y>=B&&s.ball.y<=H-B);
  }
  go(.45);assert.equal(s.restart,'kickoff');assert.equal(s.team,1);
  go(6);assert.equal(of('goal').length,1);assert.equal(s.phase,'play');
  assert.equal(s.players[s.owner].team,1);
});

test('Crossbar and both uprights reflect the ball before a goal can be given',()=>{
  for(const [x,y] of [[X,H],[X+W*.5,B],[X-W*.5,B]]){
    const g=shot({x,y,z:N+.94,vz:-21});
    g.go(.073);
    assert.equal(g.of('post').length,1);
    assert(g.state.ball.vz>0);assert.equal(g.of('goal').length,0);
  }
});

test('Keepers only stop reachable shots, parrying high balls and trapping slow ones',()=>{
  for(const [x,power,y] of [[X,19,1.2],[X,9,B],[X+1.48,19,1.2]]){
    const g=shot({x,y,z:N+2.32,vz:-power});
    const p=g.state.players[4];
    p.x=X;p.z=N+1.17;
    g.go(.17);
    if(x===X){
      assert.equal(g.of('save').length,1);assert.equal(g.of('save')[0].player,4);
      if(power>14)assert(g.state.ball.vz>0);
      else assert.equal(g.state.owner,4);
    }else{
      assert.equal(g.of('save').length,0);assert.equal(g.of('goal').length,1);
    }
  }
});

test('Goal kicks, corners, kick-ins on both wings and own goals respect last touch',()=>{
  for(const [kind,init] of [
    ['goal kick',{y:H+.34}],['corner',{x:X+5,z:S-.24,vz:12}],
    ['kick-in',{x:L+.27,z:Z,vx:-12,vz:0}],['kick-in',{x:R-.27,z:Z,vx:12,vz:0}],
  ]){
    const g=shot(init);
    g.go(.22);
    assert.equal(g.state.restart,kind);assert.equal(g.state.phase,'restart');
    assert.equal(g.state.team,1);
    assert.equal(g.of('goal').length,0);
    g.go(9);
    assert.equal(g.state.phase,'play');
    assert.equal(g.state.players[g.state.owner].team,1);
  }
  const g=shot({z:S-.24,vz:12});
  g.go(.18);
  assert.deepEqual(g.state.score,[0,1]);assert.equal(g.of('goal')[0].own,true);
});

test('Gravity, bounce damping, grass drag and damp turf change a loose ball',()=>{
  const g=shot({z:Z,x:X,y:1.54,vx:3,vy:.96,vz:0});
  g.go(.5);close(g.state.ball.y,1.54+.96*.5-.5*9.81*.25);
  g.go(.21);assert(g.state.ball.vy>0&&g.state.ball.vy<3);
  g.go(2);close(g.state.ball.y,B);
  assert(Math.abs(g.state.ball.vx)<1.2);
  const travel=wet=>{
    const a=trial({wet}),u=idle();
    a.advance(1.6,u);u[1].action='pass';a.advance(step,u);
    u[1].action=null;
    for(let i=0;i<80&&a.state.owner===1;i++)a.advance(step,u);
    Object.assign(a.state.ball,{x:X,y:B,z:Z-4,vx:6,vy:0,vz:0});
    a.advance(.82,u);
    return a.state.ball.x;
  };
  assert(travel(0)>travel(1)+.2);
});

test('Quiet human slots cannot strand a loose ball when a teammate is available',()=>{
  for(const ids of [[1,5],[1,5,2,6],[1,5,2,6,3,7]]){
    const g=shot({x:X,z:Z,vz:0});
    const s=g.state,inputs=Object.fromEntries(ids.map(i=>[i,{}]));
    Object.assign(s.players[1],{x:X-1.8,z:Z});
    Object.assign(s.players[5],{x:X+1.8,z:Z});
    for(let j=0;j<8*120&&s.owner===-1;j++)g.advance(step,inputs);
    assert(s.owner>=0&&!ids.includes(s.owner),'A CPU teammate should collect the ball');
    if(ids.length===6)assert.equal(s.owner%4,0);
  }
});

test('A delayed challenge or call cannot give away a newly won ball',()=>{
  const g=trial(),all=idle();
  g.advance(1.57,all);
  for(const command of ['call','tackle']){
    all[1].action=command;
    g.advance(step,all);
    all[1].action=null;
    g.advance(.68,all);
    assert.equal(g.state.owner,1);
    assert.equal(g.of('kick').length,0);
    assert.equal(g.of('call').length,0);
  }
});

function replay(rate){
  const g=trial({seed:501,wet:.41,duration:30});
  const move=[null,'pass','call','tackle','shoot'];
  for(let second=0;second<30;second++){
    const inputs={};
    if(second<23){
      // Late join, a disconnect, a CPU replacement and an opposite-side
      // visitor. Edges land at the same match instant at every refresh rate.
      for(const id of [1,6]){
        if(id===6&&second<5||id===1&&second>=16)continue;
        const a=second+id;
        inputs[id]={x:Math.sin(a),z:Math.cos(a),run:second%2===0,action:move[a%move.length]};
      }
    }
    for(let i=0;i<rate;i++){
      g.advance(1/rate,inputs);
      if(i===0)for(const p of Object.values(inputs))p.action=null;
    }
  }
  return {events:g.events,state:g.state};
}

test('Mixed input, CPU substitution, scores and every movement agree across refresh rates',()=>{
  const reference=replay(120);
  assert(reference.events.some(e=>e.type==='kick'));
  const rates=deep?Array.from({length:154},(_,i)=>i+12):[12,20,25,30,60,75,90,144,165];
  for(const rate of rates)assert.deepEqual(replay(rate),reference,'Divergence at '+rate+' Hz');
});

test('Eight simultaneous sprints into one corner resolve shoulders without crossing a touchline',()=>{
  const g=trial(),all=idle();
  for(const u of all)Object.assign(u,{x:-1,z:-1,run:true});
  for(let frame=0;frame<480;frame++){
    g.advance(1/30,all);
    for(const p of g.state.players){
      assert(p.x>L&&p.x<R&&p.z>N&&p.z<S);
      for(const q of g.state.players)if(p.id<q.id)assert(Math.hypot(p.x-q.x,p.z-q.z)>.54);
    }
  }
  for(const p of g.state.players)assert(p.speed<1.3);
});

test('Boot contact, crowd separation and possession balance hold across dry to wet matches',t=>{
  const count=deep?120:10;
  const totals={goals:0,shots:0,passes:0,attempts:0,blocks:0,stops:0,posts:0,
    steals:0,intercepts:0,tiesAtZero:0,contacts:0,teams:[0,0]};
  const restarts=new Set();
  let minGap=2,peak=0,maxWait=0,maxError=0;
  for(let seed=1;seed<=count;seed++){
    let idleTime=0,wait=0;
    const g=createFours({seed,wet:seed%5*.25,onEvent:e=>{
      if(e.type==='kick'||e.type==='trap'){
        const p=g.state.players[e.player];
        const x=p.x-.145*Math.cos(p.yaw)+.367*Math.sin(p.yaw);
        const z=p.z+.145*Math.sin(p.yaw)+.367*Math.cos(p.yaw);
        const error=Math.hypot(e.x-x,e.y-B,e.z-z);
        assert(error<.001);
        assert.equal(p.workout.kind,e.type==='kick'?'instep':'trap');
        close(p.workout.phase,.5);
        maxError=Math.max(error,maxError);
        totals.contacts++;
      }
      if(e.type==='kick')totals[e.kind==='shoot'?'shots':'attempts']++;
      if(e.type==='pass')totals.passes++;
      if(e.type==='tackle')totals.steals++;
      if(e.type==='intercept')totals.intercepts++;
      if(e.type==='save')totals.stops++;
      if(e.type==='block')totals.blocks++;
      if(e.type==='post')totals.posts++;
      if(e.type==='restart')restarts.add(e.kind);
      if(e.type==='goal'){
        assert(Math.abs(e.x-X)<W/2-B&&e.y<H-B);
        assert(e.team?e.z>S+B:e.z<N-B);
        totals.goals++;
      }
    }});
    const s=g.state;
    for(let i=0;i<4500;i++){
      g.advance(.02);
      const b=s.ball;
      assert(Number.isFinite(b.x+b.y+b.z+b.vx+b.vy+b.vz));
      assert(b.y>=B&&b.z>-8&&b.z<S+field.goalDepth+.01&&b.x>L-1&&b.x<R+1);
      if(s.owner>=0)assert.equal(s.team,s.players[s.owner].team);
      idleTime=s.phase==='play'&&s.owner<0&&Math.abs(b.vx)+Math.abs(b.vz)<.01?idleTime+.02:0;
      wait=s.phase==='restart'?wait+.02:0;
      assert(idleTime<3.7&&wait<7,'Stalled restart or unattended ball in match '+seed);
      maxWait=Math.max(maxWait,wait);
      peak=Math.max(peak,Math.hypot(b.vx,b.vy,b.vz));
      for(let j=0;j<8;j++){
        const p=s.players[j];
        assert(p.speed>=0&&p.speed<=6.8&&p.phase>=0&&p.phase<1&&Number.isFinite(p.yaw));
        assert(p.x>L&&p.x<R&&p.z>N&&p.z<S&&p.stamina>0&&p.stamina<=1);
        if(p.workout)assert(p.workout.phase>=0&&p.workout.phase<=1);
        for(let k=j+1;k<8;k++){
          const q=s.players[k],dx=p.x-q.x,dz=p.z-q.z;
          minGap=Math.min(minGap,dx*dx+dz*dz);
        }
      }
    }
    assert.equal(s.phase,'done');assert.equal(s.remaining,0);
    if(s.score[0]+s.score[1]===0)totals.tiesAtZero++;
    totals.teams[0]+=s.score[0];totals.teams[1]+=s.score[1];
  }
  assert.equal(totals.goals,totals.teams[0]+totals.teams[1]);
  assert(totals.goals>=count*.7&&totals.goals<count*5);
  assert(totals.shots>count*2&&totals.stops>count*.5);
  assert(totals.passes>count*15&&totals.passes<totals.attempts);
  assert(totals.steals>count*3&&totals.intercepts>count);
  assert(totals.teams.every(n=>n>=.22*totals.goals));
  assert(minGap>.54*.54);assert(peak<25);
  if(deep)assert(restarts.size>=3);
  t.diagnostic(JSON.stringify({count,...totals,restarts:[...restarts],minGap:Math.sqrt(minGap),
    peak,maxError,maxWait}));
});

test('the highlighted runner receives a tap made just between physics steps',()=>{
  for(const x of [1,-1]){
    const g=trial({seed:7});
    g.advance(1.8,{1:{}});
    const target=g.receiver({x});
    assert.equal(target,x===1?2:3);
    assert.equal(g.receiver({x:-x}),x===1?3:2);
    g.advance(.001,{1:{x,z:0,action:'pass'}});
    assert.equal(g.receiver({x:-x}),target);
    g.advance(.8,{1:{x:0,z:0}});
    assert.equal(g.of('kick')[0].target,target);
  }
});

test('a runner calling for the ball is heard at the runner, away from the ball',()=>{
  const g=trial({seed:7}),input={1:{},2:{x:.16,z:-1}};
  g.advance(1.72,input);
  const {x,z}=g.state.players[2];
  input[2].action='call';g.advance(1/120,input);
  const call=g.of('call')[0];
  assert.equal(call.player,2);
  assert.ok(Math.hypot(call.x-x,call.z-z)<.08);
  assert.ok(Math.hypot(call.x-g.state.ball.x,call.z-g.state.ball.z)>6);
});

