import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {animal,HABITATS} from '../src/nature/fauna/routes.js';
import {dogSkin,dogPose} from '../src/nature/fauna/dog.js';
import {peafowlSkin,peafowlPose} from '../src/nature/fauna/peafowl.js';
import {MAX_BONES} from '../src/nature/fauna/pose.js';
import {campusFauna} from '../src/nature/fauna/index.js';
import {nearbySounds,synth} from '../src/nature/fauna/calls.js';
import {delta} from '../src/nature/fauna/math.js';

const absent={x:702,y:0,z:353};
for(const [name,skin,pose] of [['dog',dogSkin,dogPose],['peafowl',peafowlSkin,peafowlPose]]){
  test(name+' skins reference real joints and retain a bounded triangle budget',()=>{
    const {r}=pose();
    for(const low of [true,false]){
      const g=skin(low);
      const n=g.attributes.position.count;
      const a=g.attributes.aSkin;
      for(const attr of Object.values(g.attributes)){
        assert.equal(attr.count,n);
        assert(attr.array.every(Number.isFinite));
      }
      assert(g.index.array.every(i=>i<n));
      for(let i=0;i<n;i++){
        assert(r.m[a.getX(i)]&&r.m[a.getY(i)]);
        assert(a.getZ(i)>=0&&a.getZ(i)<=1);
      }
      assert(r.m.length<=MAX_BONES);
      assert(g.index.count/3<(low?4300:18000));
      g.dispose();
    }
  });
}
test('full gait cycles including turns preserve paw contacts',()=>{
  let contacts=0,peak=0,avg=0,n=0;
  for(const [i,h] of HABITATS.entries()){
    const a=animal(h,i),p=a.s.bird?peafowlPose():dogPose(),s=a.s;
    const last=[],start=s.clock;
    for(let j=0;j<Math.ceil(a.cycle/.017)+8;j++){
      const angle=s.heading;
      a.update(.017,absent,0,0,true);p.move(s);
      assert(Math.abs(delta(s.heading-angle))<.034,'angular velocity '+a.id);
      for(const m of p.r.m){
        const q=m.determinant();
        assert(q>.54&&q<1.45,'joint stretch '+a.id+' '+q);
      }
      for(const [k,v] of p.paws.entries()){
        assert(v.y>.005&&v.y<.13);
        const x=s.x+s.size*(Math.cos(s.heading)*v.x-Math.sin(s.heading)*v.z);
        const z=s.z+s.size*(Math.sin(s.heading)*v.x+Math.cos(s.heading)*v.z);
        if(s.walk>.9999&&s.feet[k].lift<.000001){
          if(last[k]){
            const drift=Math.hypot(x-last[k][0],z-last[k][1]);
            peak=Math.max(peak,drift);avg+=drift;n++;
          }else contacts++;
          last[k]=[x,z];
        }else last[k]=null;
      }
    }
    assert.notEqual(s.clock,start);
  }
  console.log({contacts,frames:n,peak,mean:avg/n});
  assert(contacts>200&&peak<.0018&&avg/n<.000038);
});
test('muzzle and bill remain at or above grade when feeding or lying down',()=>{
  const q=new Vector3(),r=new Vector3();
  for(const i of [0,7,8]){
    const a=animal(HABITATS[i],i);
    const p=a.s.bird?peafowlPose():dogPose();
    const g=a.s.bird?peafowlSkin():dogSkin();
    const {position,aSkin,aPaint}=g.attributes;
    let floor=Infinity,bone;
    for(let j=0;j<=78;j++){
      a.s.clock=j*a.cycle/79;
      a.update(0,absent,0,0,false);p.move(a.s);
      for(let k=0;k<position.count;k++){
        if(a.s.coat===7&&aPaint.getW(k)===10)continue;
        const b=aSkin.getX(k);
        q.fromBufferAttribute(position,k);
        r.copy(q).applyMatrix4(p.r.m[aSkin.getY(k)]);
        q.applyMatrix4(p.r.m[b]).lerp(r,aSkin.getZ(k));
        if(q.y<floor){floor=q.y;bone=b;}
      }
    }
    assert(floor>-.006,a.id+' joint '+bone+' minimum '+floor);
  }
});
function game(phone=false){
  const camera=new PerspectiveCamera(61,1.6,.055,900);
  camera.position.set(531,1.65,2.31);
  const u={uSunDir:{value:new Vector3(.71,1,.16).normalize()},uNight:{value:0},uWet:{value:0}};
  const player={x:528,y:0,z:-1.5};
  const time={date:'2026-06-16',hour:7.35,daylight:{rise:5.47,set:19}};
  const f=campusFauna({field:{uniforms:u},nature:{group:new Group()},camera,player,climate:{state:()=>time}},{phone});
  return {f,camera,u,time};
}
test('one batched skin and one shadow pass at the bench, no batches at altitude',()=>{
  for(const phone of [true,false]){
    const {f,camera}=game(phone);
    for(let i=0;i<64;i++)f.update(.017,false);
    assert.equal(f.stats.visible,2);
    assert.equal(f.stats.draws,2);
    assert(f.animals[0].s.alert>.87);
    const paused=JSON.stringify(f.animals.map(a=>a.s));
    for(let i=0;i<64;i++)f.update(.017,true);
    assert.equal(JSON.stringify(f.animals.map(a=>a.s)),paused);
    camera.position.set(531,130,0);
    f.update(.05,false);
    assert.equal(f.stats.visible,0);assert.equal(f.stats.draws,0);
  }
});
test('a summer morning display settles in winter and birds are culled at night',()=>{
  const {f,camera,time,u}=game();
  camera.position.set(-354,1.4,-62);
  camera.lookAt(-358,.78,-64);
  for(let i=0;i<112;i++)f.update(.03,false);
  const m=f.animals.find(o=>o.id==='peacock');
  assert.equal(m.s.display,1);
  assert.equal(f.stats.visible,2);
  const coverts=f.group.children.find(o=>o.name==='Indian peafowl nearby').material.uniforms.uCoverts;
  assert.equal(coverts.value,1);
  time.date='2026-12-14';
  for(let i=0;i<68;i++)f.update(.03,false);
  assert.equal(m.s.display,0);
  assert.equal(coverts.value,0);
  time.date='2026-03-18';
  f.update(.024,true);
  assert(coverts.value>.41&&coverts.value<.6);
  u.uNight.value=1;
  f.update(.03,false);
  assert.equal(f.stats.draws,0);
});
test('generated calls have quiet endpoints, finite samples and no output without an audio bus',()=>{
  for(const kind of ['keow','pad','inhale','train']){
    const wave=synth(kind,44100);
    assert.equal(Math.abs(wave[0]),0);assert(Math.abs(wave.at(-1))<.0001);
    assert(wave.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
    assert(wave.some(v=>Math.abs(v)>.03));
  }
  const audio=nearbySounds();
  audio.listen({},null,null);
  assert.deepEqual(Object.values(audio.events),[0,0,0,0]);
});

test('seeking the entrance survey seeks the dog beside the bench',()=>{
  const dog=animal(HABITATS[0],0);
  const start=dog.parkingCue(128).x;
  const near=dog.parkingCue(144);
  const snap=JSON.stringify(near);
  assert(start-near.x>3);
  assert(near.sniff>.93);
  assert(Math.hypot(near.x-527.2,near.z+2.53)<1.25);
  dog.parkingCue(138);
  dog.parkingCue(125);
  assert.equal(JSON.stringify(dog.parkingCue(144)),snap);
});

test('pairs on independent clocks can pass without intersecting',()=>{
  const samples=a=>Array.from({length:72},(_,i)=>{
    const q=a.route.sample(i*a.route.length/72,{});
    const c=Math.cos(q.yaw)*a.s.size,s=Math.sin(q.yaw)*a.s.size;
    const segment=[];
    for(let u=a.s.coat===6?-1.6:-.57;u<=.556;u+=.093){
      segment.push([q.x+c*u,q.z+s*u]);
    }
    return segment;
  });
  for(const [i,j] of [[0,1],[7,8]]){
    const a=samples(animal(HABITATS[i],i)),b=samples(animal(HABITATS[j],j));
    let minimum=Infinity;
    for(const m of a)for(const n of b)
      for(const [x,z] of m)for(const [u,v] of n)
        minimum=Math.min(minimum,(x-u)**2+(z-v)**2);
    assert(minimum>.51**2);
  }
});
test('train folds as rain begins and stays down near a walker',()=>{
  const a=animal(HABITATS[7],7);
  for(let i=0;i<100;i++)a.update(.031,absent,0,0,true);
  assert.equal(a.s.display,1);
  for(let i=0;i<65;i++)a.update(.031,absent,0,1,true);
  assert.equal(a.s.display,0);
  for(let i=0;i<66;i++)a.update(.031,{x:a.s.x+1.76,y:0,z:a.s.z},0,0,true);
  assert.equal(a.s.display,0);
});

test('raised tail feathers keep their length and separate on the reverse',()=>{
  const p=peafowlPose(),s=animal(HABITATS[7],7).s;
  const t=new Vector3(),ends=[];
  const tip=i=>{
    const u=i*.2-1,r=.235-.05*Math.abs(u),a=.245+u*u*.038,twist=-u*.13;
    return t.set(-.386-r*Math.cos(a)*Math.cos(twist),.443-r*Math.sin(a),.075*u-r*Math.cos(a)*Math.sin(twist));
  };
  for(let j=0;j<=80;j++){
    s.display=j/80;p.move(s);
    ends.length=0;
    for(let i=0;i<=10;i++){
      const m=p.r.m[22+i];
      assert(Math.abs(m.determinant()-1)<.008);
      const q=tip(i).applyMatrix4(m);
      if(j===80){
        assert(q.y>.671);
        if(i)assert(q.z>ends.at(-1));
      }
      ends.push(q.z);
    }
  }
  assert(ends[10]-ends[0]>.59);
});

