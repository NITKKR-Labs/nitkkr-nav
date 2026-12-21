// One authoritative small-sided game per active room. Players take over
// existing runners. A substitution never resets the ball or rewinds play.
import {randomInt} from 'node:crypto';
import {createFours} from '../src/activities/fours.js';
import {packFrame,readInput} from '../src/social/pitch-wire.js';

const TURNOVER=.65; // hold the last stick only across short network gaps
const EXPIRE=8;     // release a suspended tab even if WebSocket pongs continue
const order=[1,2,3,0]; // striker, wing, anchor, then keeper

export function createPitchRound({game,start,publish,emit,seed=randomInt(1,2**31),duration=90,wet=0}){
  const players=new Map(),slots=Array(8).fill(null),events=[];
  const match=createFours({seed,duration,wet,onEvent:e=>{
    if(events.length>=16)return;
    // Keep useful cues. Don't accidentally transmit a physics object.
    const {type,time,player,kind,team,from,target,own}=e;
    events.push({type,time:Math.round(time*1000)/1000,player,kind,team,from,target,own,
      speed:Number.isFinite(e.speed)?Math.round(e.speed*100)/100:undefined,
      x:Math.round(e.x*100)/100,y:Math.round(e.y*100)/100,z:Math.round(e.z*100)/100});
  }});
  let then=start;
  const roster=()=>({type:'pitch',game,slots:slots.slice()});
  function welcome(c){if(players.size)emit(c,roster());}
  function join(c,time){
    if(players.has(c.id))return welcome(c);
    if(players.size===8){
      emit(c,{type:'pitch',error:'All eight places are taken. Watch the game or try again when someone leaves.'});
      return false;
    }
    const a=slots.slice(0,4).filter(Boolean).length;
    // Prefer the team with fewer people. No-one changes sides mid-match.
    const base=a<=players.size-a?0:4;
    const slot=base+order.find(i=>!slots[base+i]);
    slots[slot]=c.id;
    players.set(c.id,{slot,since:time,control:null});
    publish(roster());
    return true;
  }
  function leave(c){
    const p=players.get(c.id);
    if(!p)return false;
    players.delete(c.id);
    slots[p.slot]=null;
    publish(players.size?roster():{type:'pitch',game,slots:null});
    return true;
  }
  function command(c,data,time){
    const control=readInput(data);
    if(!control)return false;
    const p=players.get(c.id);
    if(!p)return true; // a control already in flight at the final whistle
    // Keep a tap across two stick updates delivered in the same tick.
    if(p.control?.action){
      control.action=p.control.action;
      control.aim=p.control.aim||{x:p.control.x,z:p.control.z};
    }
    p.control=control;
    p.since=time;
    return true;
  }
  function advance(time){
    if(!players.size||time<=then)return;
    const dt=Math.min(time-then,.25);
    then=time;
    const inputs={};
    for(const [id,p] of players){
      const age=time-p.since;
      if(age>EXPIRE)leave({id});
      else if(p.control&&age<TURNOVER)inputs[p.slot]=p.control;
    }
    if(!players.size)return;
    match.advance(dt,inputs);
    for(const p of players.values())if(p.control)p.control.action=null;
    const packet={type:'pitch',game,f:packFrame(match.state)};
    // Only send a preview when a person controls the ball. A watcher
    // cannot steer it and an old client can ignore the extra field.
    const owner=match.state.owner;
    if(inputs[owner]){
      const target=match.receiver(inputs[owner]);
      if(target>=0)packet.to=target;
    }
    if(events.length)packet.e=events.splice(0);
    publish(packet);
    if(match.state.phase==='done')players.clear();
  }
  return {join,leave,command,advance,welcome,has:c=>players.has(c.id),get size(){return players.size;}};
}
