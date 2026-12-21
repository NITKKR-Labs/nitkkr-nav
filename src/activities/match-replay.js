// Local, disposable match replay. Take poses from the same match the
// player saw. No simulation rerun, live input, usernames or network traffic.
// Float32 keeps metre coordinates within micrometres of the original. A
// 30 Hz, 90 second recording takes about 1.2 MiB. Pages grow as we play.
import {betweenFrames} from '../social/pitch.js';

const PAGE=128,WIDTH=14+8*12,RATE=30;
const PHASE=['ready','play','restart','goal','done'];
const POSE=[null,'instep','trap','coach','watch','applaud','parry'];
const TEAM=['Blue','Amber'];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const SPEED=[.25,.5,1];
const CAMERAS=['Touchline','Goal line','Tactics'];

function write(a,i,s){
  const b=s.ball;
  a[i++]=s.time;a[i++]=s.remaining;a[i++]=PHASE.indexOf(s.phase);
  a[i++]=s.owner;a[i++]=s.team;a[i++]=s.starter;
  a[i++]=s.score[0];a[i++]=s.score[1];
  a[i++]=b.x;a[i++]=b.y;a[i++]=b.z;
  a[i++]=b.vx;a[i++]=b.vy;a[i++]=b.vz;
  for(const p of s.players){
    a[i++]=p.x;a[i++]=p.z;a[i++]=p.yaw;a[i++]=p.speed;a[i++]=p.phase;a[i++]=p.stamina;
    const w=p.workout;
    a[i++]=POSE.indexOf(w?.kind??null);
    a[i++]=w?.phase??0;a[i++]=w?.lateral??0;a[i++]=w?.height??0;
    a[i++]=w?.depth??0;a[i++]=w?.turn??0;
  }
}

function read(a,i){
  const time=a[i++],remaining=a[i++],phase=PHASE[a[i++]];
  const owner=a[i++],team=a[i++],starter=a[i++];
  const score=[a[i++],a[i++]];
  const ball={x:a[i++],y:a[i++],z:a[i++],vx:a[i++],vy:a[i++],vz:a[i++]};
  const players=[];
  for(let id=0;id<8;id++){
    const x=a[i++],z=a[i++],yaw=a[i++],speed=a[i++],stride=a[i++],stamina=a[i++];
    const kind=POSE[a[i++]];
    const workout=kind?{kind,phase:a[i],lateral:a[i+1],height:a[i+2],depth:a[i+3],turn:a[i+4]}:null;
    i+=5;
    players.push({x,z,yaw,speed,phase:stride,stamina,id,team:id>>2,workout});
  }
  return {time,remaining,phase,owner,team,starter,score,ball,players};
}

function moment(e){
  const team=TEAM[e.team];
  if(!team)return;
  const type=e.type==='kick'?e.kind==='shoot'?'shot':null:e.type;
  const pick={
    goal:[8,e.own?'own goal':'goal','Follow the last run before the finish.'],
    post:[7,'off the post','Watch the angle as the ball changes direction.'],
    save:[6,'save','Watch when the keeper commits to one side.'],
    shot:[5,'shot','Look for space between the keeper and the post.'],
    block:[4,'block','Watch how the defender closes the angle.'],
    intercept:[3,'interception','Look for the instant the passing lane closes.'],
    tackle:[3,'tackle','Watch the distance between the ball and the boot.'],
    pass:[2,'pass','Follow the receiver before the pass arrives.'],
  }[type];
  if(!pick)return;
  const [rank,label,hint]=pick;
  const attack=['save','block','intercept','tackle'].includes(type)?1-e.team:e.team;
  return {time:e.time,team:e.team,rank,type,attack,label:team+' · '+label,hint};
}

export function matchReplay(){
  const pages=[],events=[],looks=[],chapters=[];
  const counts=[{shots:0,passes:0,saves:0},{shots:0,passes:0,saves:0}];
  let n=0,first=0,last=-Infinity,next=0,phase,ready=false;
  let active=false,playing=false,time=0,chapter=0,angle=0,rate=1,end=0,cut=0;
  const page=k=>pages[Math.floor(k/PAGE)];
  const offset=k=>(k%PAGE)*WIDTH;
  const at=k=>page(k)[offset(k)];
  const readAt=k=>read(page(k),offset(k));
  function event(e){
    if(ready||!Number.isFinite(e.time))return;
    events.push({...e});
    const team=counts[e.team];
    if(!team)return;
    if(e.type==='pass')team.passes++;
    if(e.type==='kick'&&e.kind==='shoot')team.shots++;
    if(e.type==='save')team.saves++;
  }
  function record(s,outfits){
    const t=s.time;
    if(ready||!Number.isFinite(t)||t<last||t===last&&phase===s.phase)return;
    if(n&&t+.00001<next&&s.phase===phase)return;
    if(!n)first=next=t;
    phase=s.phase;
    if(t+.00001>=next)next=first+(1+Math.floor((t+.00001-first)*RATE))/RATE;
    if(t!==last){
      if(n%PAGE===0)pages.push(new Float32Array(PAGE*WIDTH));
      n++;
    }
    write(page(n-1),offset(n-1),s);
    last=t;
    // Keep outfit choices only when a substitute or a wardrobe changes.
    if(outfits&&outfits.some((o,i)=>o!==looks.at(-1)?.items[i]))
      looks.push({time:t,items:outfits.slice()});
  }
  function finish(local){
    if(ready||n<2||last-first<.6)return false;
    ready=true;
    const mine=local>>2;
    const order=(a,b)=>b.rank-a.rank||(b.team===mine)-(a.team===mine)||b.time-a.time;
    const actions=events.filter(e=>e.time>=first&&e.time<=last+.001).map(moment).filter(Boolean).sort(order);
    // An attempt, save, rebound and goal are usually the same move.
    for(const c of actions){
      if(chapters.length>=12&&c.type!=='goal')continue;
      if(chapters.every(prev=>Math.abs(prev.time-c.time)>2.35))chapters.push(c);
    }
    if(!chapters.length)chapters.push({time:last,team:mine,attack:mine,rank:0,
      label:'Final play',type:'final',hint:'Switch to Tactics to see both teams.'});
    const best=chapters[0];
    chapters.sort((a,b)=>a.time-b.time);
    chapter=chapters.indexOf(best);
    return true;
  }
  function index(t){
    let lo=0,hi=n-1;
    while(lo<hi){
      const mid=(lo+hi+1)>>1;
      if(at(mid)<=t)lo=mid;else hi=mid-1;
    }
    return lo;
  }
  function sample(t){
    if(!n)return null;
    const k=index(t);
    const a=readAt(k);
    if(k===n-1||a.time>=t)return a;
    const b=readAt(k+1);
    // Avoid animating fictitious runs across a dropped network interval.
    if(b.time-a.time>.26)return t<b.time?a:b;
    return betweenFrames(a,b,t);
  }
  // Smooth a camera target without ever smoothing the ball itself.
  function focus(t){
    const k=index(t);
    const p=page(k),i=offset(k)+8,bx=p[i],bz=p[i+2];
    let x=0,z=0,weight=0;
    for(let j=Math.max(k-12,0);j<=Math.min(k+12,n-1);j++){
      const a=page(j),m=offset(j);
      const w=1-Math.abs(a[m]-t-.035)/.39;
      if(w<=0||Math.hypot(bx-a[m+8],bz-a[m+10])>7)continue;
      x+=w*a[m+8];z+=w*a[m+10];weight+=w;
    }
    return weight?{x:x/weight,z:z/weight}:{x:bx,z:bz};
  }
  function jump(j){
    if(!ready)return;
    chapter=(j+chapters.length)%chapters.length;
    const m=chapters[chapter];
    time=Math.max(first,m.time-(m.type==='goal'?3.6:2.8));
    end=Math.min(last,m.time+(m.type==='goal'?1.3:.98));
    active=playing=true;
    cut++;
  }
  function seek(t){
    if(!active||!Number.isFinite(t))return;
    time=clamp(t,first,last);
    playing=false;end=last;
    let distance=Infinity;
    for(let i=0;i<chapters.length;i++){
      const d=Math.abs(chapters[i].time-time);
      if(d<distance){distance=d;chapter=i;}
    }
    cut++;
  }
  function command(key){
    if(!ready)return false;
    if(!active){
      if(key!=='open')return false;
      jump(chapter);return true;
    }
    switch(key){
      case 'close':active=playing=false;break;
      case 'play':
        if(time>=last-.001){time=first;cut++;}
        if(!playing)end=last;
        playing=!playing;break;
      case 'previous':jump(chapter-1);break;
      case 'next':jump(chapter+1);break;
      case 'repeat':jump(chapter);break;
      case 'speed':rate=(rate+1)%SPEED.length;break;
      case 'angle':angle=(angle+1)%CAMERAS.length;cut++;break;
      case 'back':seek(time-1/30);break;
      case 'ahead':seek(time+1/30);break;
      default:return false;
    }
    return true;
  }
  function update(dt,sound){
    if(playing&&dt>0){
      const prev=time;
      time=Math.min(time+dt*SPEED[rate],end);
      if(time>=end-.00001)playing=false;
      if(sound)for(const e of events)if(e.time>prev&&e.time<=time)sound(e);
    }
    return sample(time);
  }
  return {record,event,finish,update,sample,focus,seek,command,counts,chapters,
    get outfits(){for(let i=looks.length-1;i>=0;i--)if(looks[i].time<=time+.00001)return looks[i].items;},
    get active(){return active},get playing(){return playing},get ready(){return ready},
    get camera(){return CAMERAS[angle]},get speed(){return SPEED[rate]},get chapter(){return chapter},
    get moment(){return chapters[chapter]},get time(){return time},get first(){return first},get last(){return last},
    get cut(){return cut},get frames(){return n},get bufferBytes(){return pages.length*PAGE*WIDTH*4},
  };
}
