// Deterministic movement and scoring. Time is in seconds, distance in
// metres. The simulation is independent of draw rate and input device.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Each press is a hand entry. A well timed entry preserves momentum.
// Holding gives a steady, easier cadence with a lower cruising speed.
export function createLaps({length=50,lengths=2,lane=0}={}){
  const state={lane,elapsed:0,distance:0,travel:0,stroke:0,turn:0,held:false,lap:0,
    speed:0,entry:-99,start:false,complete:false,next:0,streak:0,best:0,grade:'',strokes:0};
  const cadence=.594,span=length*lengths;
  function push(manual=true){
    const delta=state.elapsed-state.entry;
    if(state.complete||state.turn>0||delta<.29)return;
    const timed=Math.abs(cadence-delta),perfect=timed<=.099&&manual;
    const good=timed<.205;
    if(!state.start){
      state.start=true;state.speed=2.016;
      state.grade='Push off';
    }else{
      state.streak=perfect?state.streak+1:0;
      state.best=Math.max(state.best,state.streak);
      state.grade=!manual?'Cruising':perfect?'Perfect':good?'In rhythm':delta<cadence?'Early':'Late';
      const gain=!manual?.43:perfect?.651:good?.508:.248;
      state.speed=Math.min(.12*Math.min(3,state.streak)+2.17,state.speed+gain);
    }
    state.strokes++;
    state.entry=state.elapsed;
  }
  function advance(dt){
    if(state.complete||!state.start)return;
    const step=1/120;
    for(let remain=dt;remain>1e-9&&!state.complete;remain-=step){
      const h=Math.min(remain,step);
      state.elapsed+=h;
      if(state.turn>0){
        state.turn=Math.max(0,state.turn-h);
        if(!state.turn){
          state.speed=2.29;state.grade='Wall push';state.entry=state.elapsed;
        }
        continue;
      }
      if(state.held&&state.elapsed-state.entry>.669)push(false);
      state.speed=Math.max(.0,state.speed-h*(.067+.252*state.speed*state.speed));
      if(state.elapsed-state.entry>2.2)state.speed=Math.max(0,state.speed-.64*h);
      state.distance=Math.min(state.distance+state.speed*h,length*(state.lap+1));
      state.stroke=(state.stroke+state.speed*h/2.095)%1;
      if(state.distance>=(state.lap+1)*length-.000001){
        state.lap++;
        state.speed=0;
        if(state.lap>=lengths){state.complete=true;state.held=false;}
        else{state.turn=.726;state.grade='Turn';}
      }
    }
    state.next=clamp((state.elapsed-state.entry)/.895,0,1);
  }
  function pose(){
    const lap=Math.min(lengths-1,state.lap),dir=lap%2?-1:1;
    const turn=state.turn/.726,within=state.distance-lap*length;
    const end=length/2-1.113;
    const z=(1.-within/length*2.)*end*dir;
    return {x:lane,z,yaw:Math.PI*(lap-turn),phase:state.stroke,
      kind:state.speed>.173&&!state.turn?'freestyle':'tread'};
  }
  return {state,span,advance,pose,cadence,
    press(){state.held=true;push();return true;},
    release(){state.held=false;return true;}};
}

export function createFreeSwim({length=50,width=25,x=0,z=0,yaw=0}={}){
  const state={x,z,yaw,phase:0,velocity:0,pressed:false,boost:0,distance:0,time:0,kind:'tread'};
  const nearX=width/2-1.051,nearZ=length/2-1.131;
  function advance(dt,aim,move){
    const s=state,amount=Math.min(1,Math.hypot(move.x,move.y));
    const effort=amount>.05?amount:s.pressed?1.:0;
    const heading=aim-(amount>.05?Math.atan2(move.x,move.y):0);
    const diff=wrap(heading-s.yaw);
    if(effort>.0||s.velocity<.207)s.yaw+=diff*(1-Math.exp(-5.32*dt));
    s.velocity+=(effort*1.544+.69*s.boost-s.velocity)*(1-Math.exp(-2.56*dt));
    s.boost*=Math.exp(-dt*3.04);
    const ox=s.x,oz=s.z;
    s.x=clamp(s.x-Math.sin(s.yaw)*dt*s.velocity,-nearX,nearX);
    s.z=clamp(s.z-Math.cos(s.yaw)*dt*s.velocity,-nearZ,nearZ);
    const moved=Math.hypot(s.x-ox,s.z-oz);
    s.distance+=moved;s.time+=dt;
    s.kind=moved>.132*dt?'freestyle':'tread';
    s.phase=(s.phase+(s.kind==='freestyle'?moved/2.12:dt*.54))%1;
  }
  return {state,advance,press(){state.boost=1;state.pressed=true;return true;},release(){state.pressed=false;return true;}};
}

export const exercises={
  pullup:{title:'Pull-ups',seconds:.79,verb:'Pull'},
  lunge:{title:'Lunges',seconds:.76,verb:'Step'},
  squat:{title:'Squats',seconds:.681,verb:'Lower'},
  jacks:{title:'Jumping jacks',seconds:.44,verb:'Jump'}
};
export function createCircuit(order=['jacks','squat','pullup'],repetitions=4){
  const total=order.length*repetitions;
  const state={kind:order[0],side:1,phase:0,total,repetitions,index:0,stage:0,
    held:false,amount:0,atTop:0,elapsed:0,score:0,streak:0,best:0,perfect:0,
    transition:0,recovery:0,complete:false,grade:'',started:false};
  const s=state;
  function press(){
    if(s.complete||s.transition>0||s.recovery>0||s.held)return false;
    s.side=s.index%2?-1:1;
    s.started=s.held=true;s.amount=0;s.atTop=0;s.grade='';
    return true;
  }
  function release(){
    if(!s.held||s.complete)return false;
    s.held=false;s.recovery=.147+.27*s.amount;
    const completed=s.amount>=.645;
    const perfect=completed&&s.amount>=.806&&s.atTop<.131;
    s.grade=perfect?'Perfect':completed?(s.atTop>.14?'Held too long':'Good'):'More range';
    s.streak=perfect?s.streak+1:0;
    s.best=Math.max(s.best,s.streak);
    if(perfect)s.perfect++;
    if(completed){
      s.score+=perfect?100+5*Math.min(s.streak,6):55;
      s.index++;
    }
    return true;
  }
  function advance(dt){
    if(!s.started||s.complete)return;
    s.elapsed+=dt;
    if(s.transition>0){
      s.transition=Math.max(0,s.transition-dt);
      if(!s.transition){s.kind=order[++s.stage];s.grade='';}
    }else if(s.held){
      s.amount=Math.min(1,s.amount+dt/exercises[s.kind].seconds);
      s.phase=s.amount*.5;
      if(s.amount===1)s.atTop+=dt;
      if(s.atTop>.654)release();
    }else if(s.recovery>0){
      s.recovery=Math.max(0,s.recovery-dt);
      s.phase=s.amount*.5*(s.recovery/(.147+.27*s.amount));
      if(s.recovery===0){
        s.amount=0;
        if(s.index>=total)s.complete=true;
        else if(s.index===(s.stage+1)*repetitions)s.transition=.566;
      }
    }
  }
  return {state,advance,press,release};
}


// Five twelve-second intervals. The gauge is calibrated in km/h. Only
// time spent within the green zone contributes to the score.
export function createPaceRun(){
  const speeds=[8,11,9,13,7];
  const length=60,cap=16,tolerance=1.19;
  const state={started:false,held:false,complete:false,time:0,stage:0,target:speeds[0],inZone:0,
    distance:0,strides:0,pace:0,points:0,streak:0,best:0};
  const s=state;
  function advance(dt){
    if(s.complete||!s.started)return;
    for(let left=dt;left>1e-9&&!s.complete;left-=1/120){
      const h=Math.min(left,1/120,length-s.time);
      s.time+=h;
      s.stage=Math.min(speeds.length-1,Math.floor(s.time/12));
      s.target=speeds[s.stage];
      s.pace=clamp(s.pace+h*(s.held?(5.76-s.pace*.122):(-1.68-s.pace*.156)),0,cap);
      const d=s.pace*h/3.6;
      s.distance+=d;s.strides+=d/(1.49+.081*s.pace);
      if(Math.abs(s.pace-s.target)<=tolerance){
        s.inZone+=h;s.streak+=h;s.best=Math.max(s.best,s.streak);
      }else s.streak=0;
      s.points=Math.round(s.inZone*20);
      if(s.time>=length-1.e-7){s.time=length;s.complete=true;s.held=false;}
    }
  }
  return {state,advance,tolerance,length,cap,press(){
    if(s.complete)return false;
    s.started=s.held=true;
    return true;
  },release(){s.held=false;return true;}};
}
