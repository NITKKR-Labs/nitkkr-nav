import assert from 'node:assert/strict';
import {test} from 'node:test';
import {COURTS,courtPoint,GYM_STATIONS} from '../src/campus/architecture/sports-layout.js';
import {ballHeight,practice} from '../src/social/recreation.js';

function scene(){
  const activities=practice();
  const state={workout:null,peers:[]};
  const player={x:0,z:0};
  const frame=(time,eye,id='clear',hour=15,temp=26)=>{
    const group=[];
    activities.fill(1/30,time,eye,71,group,player,state,{id,temp},hour);
    return group;
  };
  return {frame,state,player};
}

test('Ambient swimmers stay in their assigned outside lanes through several lengths',()=>{
  const {frame}=scene();
  const layout=COURTS.swimming;
  const xs=[-11.25,-8.75,8.75,11.25],turns=new Uint16Array(4);
  for(let j=0;j<=320;j++){
    const actors=frame(j*.41,layout);
    assert.equal(actors.length,4);
    for(const [i,actor] of actors.entries()){
      const p=courtPoint(layout,actor.x,actor.z);
      assert(Math.abs(p.x-xs[i])<.001);
      assert(Math.abs(p.z)<layout.length/2-1.3);
      assert.equal(actor.ground,false);
      assert.equal(actor.y,layout.surfaceY);
      if(actor.workout.kind==='tread'){
        turns[i]++;
        assert(Math.abs(p.z)>layout.length/2-1.41);
      }else assert.equal(actor.workout.kind,'freestyle');
      assert(actor.workout.phase>=0&&actor.workout.phase<=1);
    }
  }
  assert(turns.every(t=>t>4));
});

test('Practice gives way to late hours, bad weather, and players using the equipment',()=>{
  const {frame,state,player}=scene();
  for(const eye of [COURTS.swimming,GYM_STATIONS[0]]){
    assert.equal(frame(0,eye,'clear',23).length,0);
    assert.equal(frame(0,eye,'storm').length,0);
    assert.equal(frame(0,eye,'snow').length,0);
    assert(frame(1,eye).length>=3);
  }
  assert.equal(frame(0,COURTS.swimming,'clear',14,9).length,0);
  assert.equal(frame(0,{x:500,z:500}).length,0);
  const [bar,lanes,weights]=GYM_STATIONS;
  Object.assign(player,lanes);
  state.workout=bar;
  state.peers.push({...weights,indoor:0});
  assert.equal(frame(0,bar).length,2);
  state.peers[0].workout={kind:'squat',phase:.24};
  assert.equal(frame(0,bar).length,1);
  let actors;
  for(let i=0;i<40;i++)actors=frame(i/30,bar);
  for(const a of actors){
    const station=lanes;
    assert.equal(a.workout,null);
    assert(Math.hypot(a.x-station.x,a.z-station.z)>1.7);
  }
});

test('Court warmups follow parabolic flights with a 9.81 m/s² downwards acceleration',()=>{
  const {frame}=scene();
  const dt=.001;
  for(const court of [COURTS.basketball,COURTS.football]){
    const height=t=>frame(t,court).filter(a=>a.workout?.rise).map(a=>ballHeight(a.workout));
    const left=height(2-dt),centre=height(2),right=height(2+dt);
    assert(centre.length>=2);
    for(let i=0;i<centre.length;i++){
      const a=(left[i]-2*centre[i]+right[i])/(dt*dt);
      assert(Math.abs(a+9.81)<.001);
    }
  }
});
