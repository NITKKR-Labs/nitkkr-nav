import {randomInt} from 'node:crypto';
import {TAG,insideTag} from '../src/activities/tag-rules.js';

// Run only for a room with volunteers. Clients supply ordinary poses and opt in
// or out. They never nominate a target or tell the server how many points to add.
export function createTagRound({broadcast,result,choose=randomInt}) {
  const players=new Map();
  let phase='waiting', it=null, then=0, next=0, end=0, grace=0;
  function report(now){
    broadcast({
      phase,it,remaining:Math.max(0,end-now),cooldown:Math.max(0,grace-now),
      players:Array.from(players,([id,p])=>({id,slot:p.slot,score:Math.floor(p.safe)})),
    });
    next=now+1;
  }
  function reset(now){
    phase='waiting';it=null;then=now;end=0;grace=0;
    for(const p of players.values())p.safe=0;
  }
  function enroll(c,now) {
    if(players.has(c.id))return;
    if(players.size===0)reset(now);
    const reserved=new Set(Array.from(players.values(),p=>p.slot));
    let slot=0;
    while(reserved.has(slot))slot++;
    players.set(c.id,{c,slot,safe:0,since:now});
    if(players.size>=2 && phase==='waiting'){
      phase='countdown';
      it=Array.from(players.keys())[choose(players.size)];
      end=now+TAG.countdown;
    }
    report(now);
  }
  function leave(c,now) {
    if(!players.delete(c.id))return;
    if(players.size<2)reset(now);
    else if(c.id===it){
      it=players.keys().next().value;
      grace=now+TAG.grace;
    }
    report(now);
  }
  function advance(now) {
    if(!players.size)return;
    if(phase==='countdown' && now>=end) {
      then=now;end=now+TAG.seconds;
      phase='playing';grace=now+1.5;next=0;
    }
    if(phase==='playing') {
      const inside=p=>insideTag(p.c.member) && now-p.c.lastPose<TAG.maxSilent;
      for(const p of players.values()){
        if(inside(p))p.outside=0;
        else {
          p.outside ||= now;
          // A vanished tab or a fast-traveller must not keep the round stuck.
          if(now-p.outside>5){leave(p.c,now);continue;}
        }
      }
      if(phase!=='playing')return;
      const dt=Math.max(0,Math.min(now,end)-then);
      const holder=players.get(it);
      const from=holder.c.member;
      let nearest=null, best=TAG.reach;
      for(const [id,p] of players) {
        if(id===it || !inside(p))continue;
        p.safe+=dt;
        if(now<grace || now-p.since<2 || !inside(holder)) continue;
        const target=p.c.member;
        const distance=Math.hypot(target.x-from.x,target.y-from.y,target.z-from.z);
        if(distance<best){best=distance;nearest=id;}
      }
      then=now;
      if(nearest && now<end) {it=nearest;grace=now+TAG.grace;next=0;}
      if(now>=end){
        phase='result';grace=0;it=null;
        for(const p of players.values())result(p.c,{game:'tag',score:Math.floor(p.safe),time:TAG.seconds});
        report(now);
        players.clear();
        return;
      }
    }
    if(phase!=='waiting' && now>=next)report(now);
  }
  return {enroll,leave,advance,get size(){return players.size;}};
}
