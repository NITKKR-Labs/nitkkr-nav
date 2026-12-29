import {clamp,delta,mix,smooth,vector,wrap} from './math.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const copy=p=>({x:p.x,y:p.y,z:p.z});
const split=(a,b,k)=>({x:mix(a.x,b.x,k),z:mix(a.z,b.z,k)});
const ease=(a,b,dt)=>mix(a,b,1-Math.exp(-11*dt));
const offsets=[.76,.26,0,.5],diagonal=[1,.5,.5,1];

// A moving paw spends less of its stride supporting a fast trot. Keep
// support in metres as the cadence changes, including an inside turn.
function gait(s,travel,turn,speed,dt){
  const trot=smooth(.82,2.71,speed),bound=smooth(3.,7.2,speed);
  const stride=s.size*(.573+.457*trot+.714*bound);
  const pace=travel+.146*Math.abs(turn);
  s.phase=wrap(s.phase+pace/stride);
  s.walk=ease(s.walk,smooth(.0,.47,pace/dt),dt);
  const stance=.624-.224*trot-.173*bound;
  for(let i=0;i<4;i++){
    const foot=s.feet[i],side=(i%2)*2-1;
    // Three-quarter-phase to zero is only a quarter turn forward.
    const offset=mix(offsets[i],diagonal[i],trot);
    const phase=wrap(s.phase+offset),swing=clamp((phase-stance)/(1-stance));
    const lift=Math.sin(Math.PI*swing)**2;
    const reach=(.5*stance-phase+smooth(0,1,swing))*stride/s.size;
    const bend=clamp(turn/Math.max(.01,pace),-1.4,1.4);
    foot.dx=s.walk*reach*(1-.074*side*bend);
    foot.dz=s.walk*clamp(bend*reach*(i<2?.18:-.19),-.067,.067);
    foot.lift=s.walk*lift*(.07+.033*trot+.027*bound);
    foot.rock=-lift*s.walk*(.57+.21*trot)*Math.sin(Math.PI*swing*1.36);
  }
}

// Follow the actual walk through entrances and around corners. Clear
// shortcuts are permitted, but no leg of a route may cross a wall, cut
// through water, or skip a step higher than the dog's forelegs.
export function createCompanion(runtime,animals,isWater=()=>false){
  const {player:p,walker}=runtime;
  const guests=new Map(),origin=vector(),ray=vector(),support={};
  let friend=null;
  const enabled=()=>!runtime.ui?.paused&&!runtime.ui?.drone?.mode&&!runtime.activities?.getState().id&&
    !runtime.cycle?.active&&!runtime.indoor?.key&&!runtime.locate?.on&&!runtime.privateMode?.()&&
    !runtime.social?.getState().seat;
  function floor(x,z){
    if(isWater(x,z))return NaN;
    const h=runtime.paving?.surfaceAt(x,z,support);
    if(support.water)return NaN;
    if(h!=null)return h;
    if(runtime.roadEdge?.(x,z)<.02)return .016;
    return runtime.field?.heightAt?.(x,z)??0;
  }
  function passage(a,b){
    const d=dist(a,b);
    if(d<.002)return true;
    if(d>12)return false;
    const steps=Math.ceil(d/.271);
    let y=a.y;
    for(let i=1;i<=steps;i++){
      const k=i/steps;
      const h=floor(mix(a.x,b.x,k),mix(a.z,b.z,k));
      if(!Number.isFinite(h)||Math.abs(h-y)>.251)return false;
      y=h;
    }
    if(!walker?.castBall)return true;
    origin.set(a.x,a.y+.421,a.z);
    ray.set(b.x-a.x,y-a.y,b.z-a.z);
    const length=ray.length();
    return walker.castBall(origin,ray.normalize(),length,.233)===null;
  }
  function nearby(){
    if(!enabled()||p.onGround===false||Math.hypot(p.vx||0,p.vz||0)>1.4)return null;
    const fx=-Math.sin(p.yaw||0),fz=-Math.cos(p.yaw||0);
    let chosen=null,best=3.26;
    for(const a of animals){
      if(a.s.bird||friend&&a!==friend.a)continue;
      const d=dist(a.s,p);
      if(d>2.58||Math.abs(p.y-a.s.y)>.55)continue;
      const facing=(fx*(a.s.x-p.x)+fz*(a.s.z-p.z))/Math.max(.01,d);
      if(facing<.22&&d>1.14&&a!==friend?.a)continue;
      const score=d+.48*(1-facing);
      if(score<best&&passage(a.s,p)){chosen=a;best=score;}
    }
    return chosen;
  }
  function approach(g){
    g.facing=runtime.isThird?.()&&Number.isFinite(walker?.yaw)?walker.yaw-Math.PI:p.yaw;
    g.side=(g.s.x-p.x)*Math.cos(g.facing)-(g.s.z-p.z)*Math.sin(g.facing)<-.16?-1:1;
  }
  function greet(){
    const a=nearby();
    if(!a)return false;
    if(!friend){
      const s=a.s;
      let visit=guests.get(a);
      if(!visit){
        visit={a,s,home:{...copy(s),heading:s.heading},back:[copy(s)],path:[],
          speed:0,side:1,time:0,last:copy(p)};
        guests.set(a,visit);
      }
      friend=visit;
      visit.mode='meet';
      visit.time=0;
      visit.last=copy(p);
      visit.path.length=0;
      approach(visit);
    }
    return true;
  }
  function release(){
    if(!friend)return;
    const g=friend;
    g.mode='home';g.action=null;g.path.length=0;
    friend=null;
  }
  function choose(action){
    if(!friend||!nearby())return false;
    const g=friend;
    if(action==='leave'){release();return true;}
    if(action==='pat'||action==='feed'){
      if(g.action===action)return false;
      if(action==='feed'){
        g.mode='walk';
        g.path.length=0;
      }
      g.action=action;g.play=0;g.time=0;
      approach(g);
    }else if(action==='walk'||action==='wait'){
      g.mode=action;g.time=0;
      g.last=copy(p);g.path.length=0;
    }else return false;
    return true;
  }
  function remember(g){
    const {s,back}=g;
    // Reuse a straight segment while it stays unobstructed. At a wall
    // its last safe bend becomes the next waypoint on the way home.
    const old=back.at(-2);
    if(old&&dist(old,s)<4.72&&passage(s,old))back.pop();
    back.push(copy(s));
  }
  function facePlayer(g){
    const {s}=g;
    // Approach the camera-side hand at a diagonal. A head-on approach
    // can otherwise disappear entirely behind the walker in third person.
    const fx=-Math.sin(g.facing),fz=-Math.cos(g.facing);
    const x=p.x+.552*fx-.721*g.side*fz,z=p.z+.552*fz+.721*g.side*fx;
    const point={x,z};
    if(passage(s,point)&&passage(p,point))return point;
    const angle=Math.atan2(s.z-p.z,s.x-p.x);
    const radius=.91;
    return {x:p.x+Math.cos(angle)*radius,z:p.z+Math.sin(angle)*radius};
  }
  function follow(g){
    const {s,path}=g;
    const speed=Math.hypot(p.vx,p.vz);
    if(!path.length||dist(path.at(-1),p)>.226)path.push(copy(p));
    const walking=speed>.38;
    const fx=walking?p.vx/speed:-Math.sin(p.yaw),fz=walking?p.vz/speed:-Math.cos(p.yaw);
    const lateral=(s.z-p.z)*fx-(s.x-p.x)*fz;
    const along=(s.z-p.z)*fz+(s.x-p.x)*fx;
    // A walker may suddenly pivot towards the dog. Give ground on
    // the nearer side before accelerating along the new heading.
    if(lateral*g.side<-.18&&dist(s,p)<1.73)g.side*=-1;
    if(along>-.36&&along<1.56&&Math.abs(lateral)<.79){
      const step={x:s.x-fz*(.998*g.side-lateral),z:s.z+fx*(.998*g.side-lateral)};
      if(passage(s,step))return step;
    }
    // Spring lag grows with speed. Lead the shoulder enough to stay
    // just in view in third person, even while sprinting downhill.
    const lead=walking?.154+.081*speed:.39;
    const side=g.side*.998;
    const point={x:p.x+fx*lead-fz*side,z:p.z+fz*lead+fx*side};
    if(passage(s,point)&&passage(p,point)){
      // When the walker reverses, go around their legs instead of
      // crossing the centre of the capsule to reach the other flank.
      const dx=point.x-s.x,dz=point.z-s.z;
      const k=clamp(((p.x-s.x)*dx+(p.z-s.z)*dz)/Math.max(.001,dx*dx+dz*dz));
      const foot=split(s,point,k);
      if(dist(foot,p)<.661){
        const sign=dx*(p.z-s.z)-dz*(p.x-s.x)<0?-1:1;
        const shift=sign*.853/Math.max(.01,Math.hypot(dx,dz));
        const around={x:p.x+dz*shift,z:p.z-dx*shift};
        if(passage(s,around))return around;
      }else{
        if(path.length>1)path.splice(0,path.length-1);
        return point;
      }
    }
    // A person can fit between two posts where the shoulder offset
    // cannot. Rejoin their line, allowing a gap before the next step.
    for(let j=path.length-1;j>=0;j--){
      const q=path[j];
      if(!passage(s,q))continue;
      if(j)path.splice(0,j);
      if(path.length>1)return q;
      return split(s,q,clamp(1-.932/Math.max(.01,dist(s,q))));
    }
    return s;
  }
  function animate(g,dt,wet,night){
    const {s}=g;
    s.time+=dt;g.time+=dt;
    const t=s.time;
    const distance=dist(s,p);
    const action=g.action;
    const yaw=delta(Math.atan2(p.z-s.z,p.x-s.x)-s.heading);
    const ready=distance<1.19&&g.speed<.51&&Math.abs(yaw)<.35;
    if(action&&(g.play>0||ready))g.play+=dt;
    if(g.play>2.08||g.time>4||distance>2.66||Math.hypot(p.vx||0,p.vz||0)>1.1)g.action=null;
    const weight=g.action?smooth(0,.429,g.play)*(1-smooth(1.39,2.06,g.play)):0;
    const resting=(g.mode==='wait'||g.mode==='meet')&&!g.action&&g.speed<.18;
    s.eat=action==='feed'?weight*smooth(.565,1.017,g.play):ease(s.eat||0,0,dt);
    s.pat=action==='pat'?weight:ease(s.pat||0,0,dt);
    s.sit=ease(s.sit||0,resting?smooth(.27,1.02,g.time):0,dt*.56);
    s.lie=ease(s.lie,0,dt*.48);
    s.sniff=ease(s.sniff,0,dt);
    const alert=g.mode==='home'?0:1-smooth(2,7,distance);
    s.alert=ease(s.alert,alert,dt*.44);
    s.happy=ease(s.happy||0,Math.max(weight,.63*alert),dt*.41);
    s.yaw=ease(s.yaw,clamp(yaw,-.83,.83)*s.alert*(1-s.walk*.73),dt*.67);
    s.pitch=ease(s.pitch,(.237+.17*s.pat)*s.alert*(1-s.walk),dt*.53);
    s.blink=1-smooth(.007,.095,Math.abs(wrap(t,4.96)-2.35));
    s.pant=clamp(.38+.46*s.walk-.24*wet-.18*night)*(1-s.eat);
  }
  function move(g,dt){
    const {s,mode,back}=g;
    let goal=s;
    if(mode==='home'){
      // Reverse the route. A small change in approach beside a railing
      // can put the next bend behind a post. Keep this waypoint until
      // a safe earlier one is in reach.
      if(back.length>1&&(dist(s,back.at(-1))<.071||g.speed===0)){
        for(let j=Math.max(0,back.length-4);j<back.length-1;j++){
          if(passage(s,back[j])){back.length=j+1;break;}
        }
      }
      goal=back.at(-1);
    }else if(g.action||mode==='meet')goal=facePlayer(g);
    else if(mode==='walk')goal=follow(g);
    const d=dist(s,goal);
    let aiming=d>.067?Math.atan2(goal.z-s.z,goal.x-s.x):
      mode==='home'?g.home.heading:Math.atan2(p.z-s.z,p.x-s.x);
    if(mode==='wait'&&!g.action&&(Math.abs(delta(aiming-s.heading))<.91||dist(s,p)>6))aiming=s.heading;
    const turn=clamp(delta(aiming-s.heading),-dt*5.87,dt*5.87);
    const facing=d>.067?.08+.92*Math.max(0,Math.cos(aiming-s.heading)):1;
    s.heading+=turn;
    const pace=mode==='walk'?Math.min(8.31,d*5.86):Math.min(mode==='home'?2.35:1.57,d*4.12);
    const bend=mode==='home'&&back.length>1;
    const target=bend?Math.max(.417,pace*facing):d>.023?pace*facing:0;
    g.speed+=clamp(target-g.speed,-19*dt,12.7*dt);
    const distance=Math.min(d,dt*g.speed);
    let step=0;
    if(distance>.0001&&(d>.015||bend)){
      const q=split(s,goal,distance/d);
      if(passage(s,q)){
        s.x=q.x;s.z=q.z;s.y=floor(q.x,q.z);
        s.slopeX=support.dx||0;s.slopeZ=support.dz||0;
        if(mode!=='home')remember(g);
        step=distance;
      }else g.speed=0;
    }
    gait(s,step,turn,g.speed,dt);
    if(mode==='home'&&back.length===1&&d<.024&&Math.abs(delta(s.heading-g.home.heading))<.12){
      g.a.locate();s.y=g.home.y;
      s.eat=s.pat=s.sit=s.happy=s.slopeX=s.slopeZ=0;
      guests.delete(g.a);
    }
  }
  function update(dt,wet,night){
    if(!guests.size||!(dt>0)||runtime.ui?.paused||runtime.ui?.drone?.mode)return;
    if(friend){
      const g=friend;
      if(dist(g.last,p)>2.72||dist(g.s,p)>(g.mode==='wait'?52:14.2)||g.path.length>68||
        g.mode==='meet'&&(dist(g.s,p)>3.09||g.time>12))release();
      else if(!enabled()){
        if(g.mode==='walk')g.mode='wait';
        g.action=null;
      }
      g.last.x=p.x;g.last.z=p.z;
    }
    for(const g of guests.values()){
      animate(g,dt,wet,night);move(g,dt);
    }
  }
  return {nearby,greet,choose,update,controls:a=>guests.has(a),
    get action(){return friend?.action;},get elapsed(){return friend?.play||0;},
    get mode(){return friend?.mode;},get busy(){return !!friend?.action;},
    get bite(){return friend?.action==='feed'?friend.play:0;},
    get pose(){return friend?.s??null;}};
}
