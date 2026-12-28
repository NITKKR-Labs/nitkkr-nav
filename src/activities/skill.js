// A local side score. The simulation, room clock and leaderboards never
// consume it. Bank now to protect a run, or keep the multiplier for the
// next successful action. A miss only loses the unsecured points.
const clamp=t=>Math.max(0,Math.min(1,t||0));
export function createSkill({read=()=>0,write=()=>{},positive=()=>{}}={}){
  const state={revision:0};
  let round=null;
  function begin(id=null,key=null){
    if(round===key&&state.id===id)return;
    round=key;
    const best=id?Number(read(id)):0;
    Object.assign(state,{id,pending:0,total:0,combo:0,longest:0,multiplier:1,closed:false,
      best:Number.isSafeInteger(best)&&best>0?best:0,record:false,label:'',change:0,event:'',age:0});
    state.revision++;
  }
  begin();
  function publish(event,label,change){
    Object.assign(state,{event,label,change,age:0});
    state.revision++;
  }
  function resetChain(){
    state.pending=state.combo=0;
    state.multiplier=1;
  }
  function bank(final=false){
    if(!state.pending||state.closed)return false;
    const amount=state.pending;
    state.total+=amount;
    if(state.total>state.best){
      state.record=true;
      state.best=state.total;
      write(state.id,state.best);
    }
    if(!final)positive(Math.min(1,.42+.115*state.combo),'bank');
    resetChain();
    publish('bank','Banked',amount);
    return true;
  }
  function accept(e){
    if(state.closed||!state.id)return;
    if(e.result==='miss'&&state.combo){
      const lost=state.pending;
      resetChain();
      publish('miss',e.label||'Miss',-lost);
    }
    if(e.result!=='clean')return;
    state.longest=Math.max(state.longest,++state.combo);
    state.multiplier=Math.min(5,state.combo);
    const timing=clamp(e.quality);
    const reward=(8+Math.round(17*timing*timing))*state.multiplier;
    state.pending+=reward;
    publish('clean',e.label||'Clean',reward);
    positive(.18+.38*timing+.084*state.multiplier,'clean');
  }
  function finish(){
    if(!state.id||state.closed)return;
    bank(true);
    state.closed=true;
    state.revision++;
  }
  function update(dt){
    if(state.event&&state.age<1.45){
      state.age+=dt;
      if(state.age>=1.45){state.event='';state.revision++;}
    }
  }
  return {state,begin,accept,bank:()=>bank(),finish,update};
}

// A local impact briefly holds the ball, then gives back elapsed time at
// 12% over ordinary speed. Never alter a shared or timed game's clock.
const canHold=new Set(['basketball','football','cricket']);
export function createImpactClock(){
  const state={hold:0,debt:0,count:0};
  let id;
  function reset(){state.hold=state.debt=0;id=null;}
  function request(activity,e){
    if(!canHold.has(activity)||!e.stop||state.debt>.007||state.hold>0)return;
    id=activity;
    const strength=clamp(e.force)*(.55+.45*clamp(e.quality));
    if(strength<.24)return;
    state.hold=.012+.032*strength;
    state.count++;
  }
  function slice(dt,activity,paused=false){
    if(!id)return dt;
    if(id!==activity){reset();return dt;}
    if(paused||dt<=0)return dt;
    if(state.hold>0){
      const delta=Math.min(dt,state.hold);
      state.hold-=delta;
      state.debt+=delta;
      return dt-delta;
    }
    const extra=Math.min(state.debt,dt*.12);
    state.debt-=extra;
    if(state.debt<=0)reset();
    return dt+extra;
  }
  return {state,request,slice,reset};
}
