import {PITCH_HZ,packInput,readFrame} from './pitch-wire.js';
import {angle} from './protocol.js';
import {MATCH_NUMBERS} from '../activities/kit-numbers.js';
import {sampleNetContact} from '../activities/goal-net.js';
import {COURTS,fieldPoint} from '../campus/architecture/sports-layout.js';

const lerp=(a,b,k)=>a+(b-a)*k;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// Render the two authoritative poses bracketing a short playout delay.
// Never slide the ball back to halfway for a restart or turn a player
// the long way round when facing crosses the ±π seam.
export function betweenFrames(a,b,t){
  const dt=b.time-a.time;
  const k=dt>0?Math.max(0,Math.min(1,(t-a.time)/dt)):1;
  const frame=k<.5?a:b;
  const reset=dt>.26 || (a.phase!==b.phase && (gap(a.ball,b.ball)>2 || b.phase==='restart'));
  const ball={...frame.ball};
  if(!reset && gap(a.ball,b.ball)<.16+dt*39){
    for(const key of ['x','y','z','vx','vy','vz'])ball[key]=lerp(a.ball[key],b.ball[key],k);
    // Under gravity the midpoint is above its chord. Ignore bounces and
    // traps, which do not have continuous velocity across the interval.
    if(a.ball.y>.112&&b.ball.y>.112&&Math.abs(a.ball.vy-b.ball.vy-9.81*dt)<.13)
      ball.y+=4.905*dt*dt*k*(1-k);
    if(b.phase==='goal')sampleNetContact(a,b,dt,k,ball);
  }
  const players=frame.players.map((p,i)=>{
    const from=a.players[i],to=b.players[i],out={...p,workout:p.workout&&{...p.workout}};
    if(reset||gap(from,to)>.45+dt*13)return out;
    for(const key of ['x','z','speed','stamina'])out[key]=lerp(from[key],to[key],k);
    out.yaw=from.yaw+k*angle(to.yaw-from.yaw);
    const stride=to.phase-from.phase;
    out.phase=(from.phase+k*(stride-Math.round(stride))+1)%1;
    if(out.workout&&from.workout&&to.workout&&from.workout.kind===to.workout.kind&&
      Math.abs(from.workout.phase-to.workout.phase)<.6){
      out.workout.phase=lerp(from.workout.phase,to.workout.phase,k);
      if(out.workout.kind==='parry'){
        const u=from.workout,v=to.workout;
        for(const key of ['lateral','height','depth'])out.workout[key]=lerp(u[key],v[key],k);
        out.workout.turn=u.turn+k*angle(v.turn-u.turn);
        // A 20 Hz chord between inbound and outbound positions can miss
        // the hands by 30 cm. Recover the 120 Hz hit tick from the
        // keeper's follow-through, splitting just this rendered flight.
        if(u.phase<=.44&&v.phase>.44&&dt>0&&dt<.12&&a.owner<0&&b.owner<0&&
          a.phase==='play'&&b.phase==='play'){
          const age=Math.round((v.phase-.44)*53/.56)/120;
          const at=1-age/dt;
          if(at>.0001&&at<1){
            const yaw=to.yaw+v.turn,s=Math.sin(yaw),c=Math.cos(yaw);
            const hit={x:lerp(from.x,to.x,at)+v.lateral*c+v.depth*s,
              y:v.height,z:lerp(from.z,to.z,at)-v.lateral*s+v.depth*c};
            const approach=Math.min(1,k/at),away=Math.max(0,(k-at)/(1-at));
            for(const key of ['x','y','z'])ball[key]=lerp(lerp(a.ball[key],hit[key],approach),b.ball[key],away);
            for(const key of ['lateral','height','depth'])out.workout[key]=lerp(u[key],v[key],approach);
            out.workout.phase=lerp(lerp(u.phase,.44,approach),v.phase,away);
            out.workout.turn=angle(yaw-(1-approach)*angle(yaw-from.yaw-u.turn)-out.yaw);
          }
        }
      }
    }
    return out;
  });
  return {...frame,score:frame.score.slice(),time:lerp(a.time,b.time,k),
    remaining:lerp(a.remaining,b.remaining,k),ball,players};
}

export function createRoomPitch({send,state,canShare,now,locatePeer}){
  let game=null,slots=null,wanted=false,reason='',me=-1,joinedAt=0;
  let result=null;
  let lastInput=null,queued=null,queuedAt=0,nextInput=0,sent=0;
  let offset=0,clock=0,lastFrame=0;
  const frames=[],cues=[];
  const last=()=>frames.at(-1);
  const done=()=>last()?.phase==='done';
  const online=()=>state.status==='online'&&canShare();
  const sendJoin=join=>online()&&send({type:'pitch',join});
  function clearStream(){
    frames.length=cues.length=0;
    offset=clock=lastFrame=0;
    game=slots=null;me=-1;
  }
  function stopControl(){
    lastInput=queued=null;
    nextInput=sent=joinedAt=0;
    wanted=false;
  }
  function clear(){
    clearStream();
    stopControl();
    result=null;
    reason='';
  }
  function error(t){
    if(reason)return reason;
    if(wanted&&me<0&&t-joinedAt>5)return 'No reply from the pitch. Try joining again.';
    if(wanted&&me>=0&&!done()&&t-(lastFrame||joinedAt)>3)return 'Match connection interrupted.';
    return '';
  }
  function status(t){
    if(result)return 'done';
    if(error(t))return 'error';
    if(wanted&&me<0)return 'joining';
    if(me>=0&&wanted)return done()?'done':'playing';
    return slots&&t-lastFrame<(done()?3:2)?'spectating':'idle';
  }
  function join(){
    if(online()&&wanted&&!done()&&!error(now()))return true;
    result=null;
    if(done())clearStream();
    stopControl();
    reason='';
    if(!sendJoin(true)){
      reason=online()?'The connection is busy. Try again.':'Join a room to play together.';
      return false;
    }
    wanted=true;
    joinedAt=now();
    return true;
  }
  function leave(){
    if(wanted&&!done())sendJoin(false);
    result=null;
    if(done())clearStream();
    stopControl();
    me=-1;
    reason='';
    return true;
  }
  // Stick changes coalesce to the snapshot rate. A resting stick only
  // sends a heartbeat, and a tap can survive two input samples in a frame.
  function flush(t){
    if(!queued||me<0||!wanted||done()||t<nextInput||!online())return;
    if(t-queuedAt>.28){queued=null;return;}
    if(!send({type:'pitch',cmd:queued}))return;
    lastInput=queued;
    queued=null;
    nextInput=t+1/PITCH_HZ-.002;
    sent=t;
  }
  function input(control){
    if(!wanted||done()||!online())return false;
    const packed=control&&packInput(control);
    if(!packed)return false;
    const t=now();
    if(queued?.[2]>=2&&packed[2]<2&&t-queuedAt<.28){
      // A thumb can lift between two packets. Keep the target vector
      // from the tap, including its original expiry time.
      flush(t);
      return true;
    }
    if(packed[2]<2&&lastInput&&t-sent<.31&&packed.every((v,i)=>v===lastInput[i])){
      queued=null;
      return true;
    }
    queued=packed;
    queuedAt=t;
    flush(t);
    return true;
  }
  function receive(p,t){
    if(p.error){reason=String(p.error);stopControl();me=-1;return;}
    if(Object.hasOwn(p,'slots')){
      if(!p.slots){
        if(game===p.game){
          if(me>=0&&wanted){reason='Your place was released after inactivity.';stopControl();}
          clearStream();
        }
        return;
      }
      if(!Array.isArray(p.slots)||p.slots.length!==8)return;
      if(game!==p.game)clearStream();
      slots=p.slots;
      game=p.game;
      const slot=slots.indexOf(state.id);
      if(wanted&&me>=0&&slot<0){
        reason='Your place was released after inactivity.';
        stopControl();
      }
      me=wanted?slot:-1;
      return;
    }
    if(!slots||game!==p.game)return;
    const f=readFrame(p.f);
    if(!f||last()&&f.time<=last().time)return;
    if(Number.isInteger(p.to)&&f.owner>=0&&p.to!==f.owner&&
      f.players[p.to]?.team===f.players[f.owner]?.team)f.receiver=p.to;
    // Estimate sender clock offset from arrivals. Do not chase late
    // packets. Reacquire after the tab was asleep or a long main-thread stall.
    const delta=t-f.time;
    if(!frames.length||t-lastFrame>.46){
      frames.length=cues.length=0;
      clock=f.time;
      offset=delta;
    }else offset=Math.min(offset+.001,delta);
    // Also drive the room map at frame cadence from the same authoritative
    // positions. The normal room pose is then only needed as a heartbeat.
    if(locatePeer)for(const p of f.players){
      const id=slots[p.id];
      if(!id||id===state.id)continue;
      const field=COURTS.football;
      locatePeer(id,{...fieldPoint(field,p.x,p.z),y:field.surfaceY,indoor:0,
        yaw:angle(p.yaw-field.yaw*Math.PI/180),speed:p.speed,ground:true,
        seat:null,bike:null,workout:null},t);
    }
    lastFrame=t;
    frames.push(f);
    while(frames.length>12)frames.shift();
    if(Array.isArray(p.e)){
      for(const e of p.e)if(Number.isFinite(e?.time))cues.push(e);
      while(cues.length>24)cues.shift();
    }
    // A friend can start their rematch while the result panel is open.
    // Keep this player's final snapshot until they leave or explicitly rejoin.
    if(done()&&wanted&&me>=0){
      result={state:f,slots,me,game,events:cues.filter(e=>f.time-e.time<.32)};
      cues.length=0;
      stopControl();
    }
  }
  function sample(){
    const t=now();
    if(!online())return null;
    if(result){
      const {state:f,slots,me,events,game}=result;
      result.events=[];
      return {state:betweenFrames(f,f,f.time),slots:slots.slice(),me,events,game};
    }
    if(!frames.length || wanted&&me<0 || t-lastFrame>(done()?3:2))return null;
    const delay=me>=0?.063:.095;
    clock=done()?last().time:Math.max(clock,Math.min(last().time,t-offset-delay));
    while(frames.length>1&&frames[1].time<=clock)frames.shift();
    const a=frames[0],b=frames[1]??a;
    const events=[];
    while(cues.length&&cues[0].time<=clock+.001){
      const e=cues.shift();
      if(clock-e.time<.32)events.push(e);
    }
    return {state:betweenFrames(a,b,clock),slots:slots.slice(),me,events,game};
  }
  // Menus read the last scoreboard without consuming interpolation frames
  // or kick cues. An old result can stay on screen while friends replay.
  function scoreboard(){
    const f=last();
    if(!online()||!slots||!f||done()||now()-lastFrame>2)return null;
    return {game,blue:f.score[0],amber:f.score[1],seconds:Math.ceil(f.remaining),
      mine:me,players:slots.filter(Boolean).length,capacity:slots.length};
  }
  // The map may identify a footballer without advancing the replay or
  // publishing the room's display names over the playing field.
  function shirt(id){
    if(!id||!online()||!slots||!frames.length||done()||now()-lastFrame>2)return '';
    const index=slots.indexOf(id);
    return index<0?'':'#'+MATCH_NUMBERS[index];
  }
  return {
    clear,receive,flush,
    covers:(id,t)=>!!frames.length&&!done()&&t-lastFrame<.32&&slots.includes(id),
    public:{join,leave,input,sample,scoreboard,shirt,get me(){return result?.me??me;},get status(){return status(now());},get error(){return error(now());}},
  };
}
