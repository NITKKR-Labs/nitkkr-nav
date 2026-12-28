import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Matrix4,PerspectiveCamera,Quaternion,Vector3} from 'three';
import {COURTS,fieldPoint,courtPoint} from '../src/campus/architecture/sports-layout.js';
import {createHalfCourt,halfCourtPeriod} from '../src/social/half-court.js';
import {practice} from '../src/social/recreation.js';
import {PART,studentGeometry} from '../src/social/outfit.js';
import {studentLod} from '../src/social/lod.js';
import {rig,man,anchor} from './student-fixture.mjs';

const court=COURTS.basketball,up=new Vector3(0,1,0);
const pair=()=>{const p=[{},{}];return {p,run:createHalfCourt(p)};};
const world=(p,local)=>new Vector3().copy(local).applyAxisAngle(up,p.yaw).add(p);
const ball=p=>world(p,p.workout.ball);

test('The sideline mesh never stitches a triangle between independently moving legs',()=>{
  const full=studentGeometry(man,rig.index,true),mid=studentLod(full);
  const {position,aPart}=mid.attributes,idx=mid.index.array;
  let checked=0;
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=[idx[i],idx[i+1],idx[i+2]];
    if(aPart.getX(a)!==PART.TROUSER||Math.max(position.getY(a),position.getY(b),position.getY(c))>.78)continue;
    const side=Math.sign(position.getX(a));
    assert.equal(side,Math.sign(position.getX(b)));
    assert.equal(side,Math.sign(position.getX(c)));
    checked++;
  }
  assert(checked>100);
  mid.dispose();full.dispose();
});

test('The ball survives a camera inside either actor without changing world position',()=>{
  const {p,run}=pair();
  for(const t of [.69,2.9,3.16,4.33,6.35,7.22,8.02,11.9,12.4,12.74,17.15,20.2]){
    run(0,t);
    const host=p.find(a=>a.workout.drawBall),prior=ball(host);
    run(0,t,null,null,host);
    const current=p.find(a=>a.workout.drawBall);
    assert.notEqual(host,current);
    assert(prior.distanceTo(ball(current))<.00001);
  }
});

test('A visitor crossing a waiting player gets a planted sidestep and a clean return',()=>{
  const {p,run}=pair();
  run(0,0);
  const actor=p[1],guest={x:actor.x,z:actor.z};
  const prior=[],buf=new Float32Array(rig.rowSize);
  let widest=0;
  for(let n=0;n<300;n++){
    const t=n/120;
    run(1/120,t,t<1.16?guest:null);
    rig.write(actor,t,buf,0);
    widest=Math.max(widest,Math.hypot(guest.x-actor.x,guest.z-actor.z));
    for(const [i,s] of ['l','r'].entries()){
      const at=world(actor,anchor(buf,'foot_'+s)),ground=actor.workout.feet[i].y<1e-8;
      if(prior[i]){
        const shift=at.distanceTo(prior[i].at);
        assert(shift<.038);
        if(ground&&prior[i].ground)assert(shift<.0001);
      }
      prior[i]={at,ground};
    }
  }
  assert(widest>1);
  assert(Math.hypot(guest.x-actor.x,guest.z-actor.z)<.03);
});

test('A single ball visits both players, crosses both releases and falls cleanly through the north rim',()=>{
  const {p,run}=pair();
  const dt=1/240;
  let last,peak=0,scores=0;
  for(let i=0;i<=halfCourtPeriod/dt;i++){
    run(dt,i*dt);
    const b=ball(p[0]),h=b.y-court.surfaceY;
    assert.equal(p.filter(a=>a.workout.drawBall).length,1);
    assert.ok(ball(p[1]).distanceTo(b)<1e-7);
    const spot=courtPoint(court,b.x,b.z);
    assert(h>=.121999&&h<4.2);
    peak=Math.max(peak,h);
    for(const a of [...p,b]){
      const {x,z}=courtPoint(court,a.x,a.z);
      assert(z<-4.5&&z>-court.length/2&&Math.abs(x)<court.width/2);
    }
    if(last){
      assert(last.distanceTo(b)/dt<11.2);
      const lateral=Math.hypot(spot.x,spot.z+court.rimZ);
      if(h<court.rimY&&last.y-court.surfaceY>=court.rimY){
        assert.ok(lateral<.025);
        scores++;
      }
      // Include the 9 mm wire when testing a descending, angled entry.
      assert(Math.hypot(lateral-court.rimR,h-court.rimY)>.122+.009);
    }
    last=b;
  }
  assert.equal(scores,2);
  assert(peak>4);
});

test('The pass, drive, jumper, rebound and outlet follow gravity between contacts',()=>{
  const {p,run}=pair();
  const sample=t=>{run(0,t);return ball(p[0]);};
  const dt=.001;
  for(const start of [0,halfCourtPeriod/2]){
    for(const t of [.52,1.31,2.07,3.24,4.53,5.34,6.6,6.97,7.31,7.82,8.23,9.64,11.0,12.066,12.5,13.68]){
      const a=sample(start+t-dt),b=sample(start+t),c=sample(start+t+dt);
      const accel=c.add(a).addScaledVector(b,-2).divideScalar(dt*dt);
      assert(accel.distanceTo(new Vector3(0,-9.81,0))<.00001);
    }
    for(const t of [.69,1.35,2.01,4.57,5.23,8.02,9.63,10.29,10.95,12.17,13.64]){
      const y=sample(start+t).y;
      assert(Math.abs(y-court.surfaceY-.122)<.00001);
      assert(sample(start+t-dt).y>y&&sample(start+t+dt).y>y);
    }
  }
});

test('Court sounds follow physical contacts across frame rates and fade away from the court',()=>{
  const camera=new PerspectiveCamera();
  camera.position.set(court.x,1.68,court.z);
  camera.updateMatrixWorld();
  const contacts=[];
  const audio={enabled:true,contact:(event,pan,gain,delay)=>contacts.push({event,pan,gain,delay})};
  const play=createHalfCourt([{},{}],{camera,ambientSound:()=>audio});
  for(const rate of [24,30,60,144]){
    contacts.length=0;
    for(let n=0;n<halfCourtPeriod*rate;n++)play(1/rate,n/rate);
    assert.equal(contacts.filter(c=>c.event.kind==='net').length,2);
    assert.equal(contacts.filter(c=>c.event.kind==='bounce').length,22);
    assert(contacts.some(c=>c.pan<-.25)&&contacts.some(c=>c.pan>.25));
    assert(contacts[0].event.force<contacts.find(c=>c.event.contact==='net'&&false)?.event.force||
      Math.max(...contacts.map(c=>c.event.force))>contacts[0].event.force+.15);
    for(const {event,gain,delay} of contacts){
      const y=event.kind==='net'?court.rimY:.122;
      assert(Math.abs(event.y-court.surfaceY-y)<.00001);
      assert(gain>0&&gain<.256&&delay>=0&&delay<.05);
      assert(!event.stop&&!event.result);
    }
  }
  contacts.length=0;
  play(0,.69);
  play(.28,.7);
  audio.enabled=false;
  play(.03,.7);
  audio.enabled=true;
  camera.position.z+=48;
  play(.03,.7);
  assert.equal(contacts.length,0);
});

test('Both wings finish a full possession with no skating, snapping, or broken wrist contacts',()=>{
  const {p,run}=pair();
  const dt=1/60,buf=new Float32Array(rig.rowSize);
  const last=[{},{}],m=new Matrix4();
  const get=id=>anchor(buf,id);
  for(let n=0;n<=Math.round(halfCourtPeriod/dt);n++){
    run(dt,n*dt);
    p.forEach((a,i)=>{
      const w=a.workout;
      rig.write(a,n*dt,buf,0);
      for(const [j,s] of ['l','r'].entries()){
        const foot=world(a,get('foot_'+s));
        const loaded=w.feet[j].y+w.jump<1e-7;
        if(loaded&&last[i][s]?.loaded)assert(foot.distanceTo(last[i][s].foot)<.0001);
        last[i][s]={loaded,foot};
        const wrist=get('hand_'+s),knuckle=get('middle_01_'+s);
        assert(wrist.clone().sub(get('lowerarm_'+s)).angleTo(knuckle.sub(wrist))<.96);
        for(const joint of ['hand_','lowerarm_','foot_']){
          const id=joint+s;
          const q=new Quaternion().setFromRotationMatrix(m.fromArray(buf,rig.index[id]*16)).normalize();
          if(last[i][id])assert(q.angleTo(last[i][id])<.34,id+' at '+n*dt);
          last[i][id]=q;
        }
      }
    });
  }
  const contacts=[[0,.36],[0,1.02],[0,2.34],[0,2.9],[1,3.54],[1,4.9],[1,6.35],
    [0,8.43],[0,9.96],[0,11.9],[1,12.74],[1,13.97]];
  for(const half of [0,1])for(const [index,t] of contacts){
    run(0,t+half*halfCourtPeriod/2);
    const a=p[index^half],w=a.workout;
    rig.write(a,t,buf,0);
    for(const s of ['l','r']){
      if(w.hand.one&&w.side!==(s==='l'?1:-1))continue;
      const range=Math.min(...['middle_01_','index_03_','thumb_03_'].map(id=>get(id+s).distanceTo(w.ball)));
      assert(range>.121&&range<.143,t+' hand gap '+range);
    }
  }
});

test('The floor stays active into the evening but clears for a game or a room guest shooting',()=>{
  let active;
  const run=practice(()=>active);
  const state={peers:[]};
  const player={x:0,z:0,y:0};
  const count=(hour=20.98,id='clear')=>{
    const nearby=[];
    run.fill(1/60,5.48,court,37,nearby,player,state,{id},hour);
    return nearby.filter(p=>p.workout?.kind==='half-court');
  };
  assert.equal(count().length,2);
  assert.equal(count(21).length,0);
  assert.equal(count(19,'snow').length,0);
  active='basketball';
  assert.equal(count().length,0);
  active=null;
  state.peers=[{...fieldPoint(court,0,-7),courtPose:{sport:'basketball'}}];
  assert.equal(count().length,0);
  state.peers[0].indoor=1;
  assert.equal(count().length,2);
  const [{x,z}]=count();
  Object.assign(player,{x,z});
  for(let n=0;n<66;n++)count();
  const [moved]=count();
  assert(Math.hypot(moved.x-x,moved.z-z)>1);
});
