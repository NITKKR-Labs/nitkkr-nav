import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {LESSON,shirt} from '../src/activities/passing.js';
import {footballKits,createFootball} from '../src/activities/football.js';
import {createFours,FOURS} from '../src/activities/fours.js';
import {packInput,readInput} from '../src/social/pitch-wire.js';
import {pitchRadar} from '../src/ui/pitch-radar.js';

// Route simulated thumb events through the real controller. The room path
// deliberately round-trips the three integers the server actually receives.
function kickoff(shared,third=true){
  const dt=1/60,touch={x:0,y:0},look={x:0,y:0},keys=new Set();
  const cue={};
  const match=createFours();
  const pitch={
    join:()=>true,
    sample:()=>({state:match.state,me:1,events:[]}),
    input:control=>{
      const received=readInput(packInput(control));
      match.advance(dt,{1:received});
      match.state.receiver=match.receiver(received);
    },
  };
  const game=createFootball({
    input:{touch,keys,read:()=>({move:{...touch},look})},
    field:{uniforms:{uWalker:{value:{}},uWet:{value:0}}},
    player:{},walker:{vel:{set(){}}},camera:new PerspectiveCamera(65,1.72),phone:true,
    teamGear:()=>({display(s,local,third,hint){Object.assign(cue,hint)}}),
    social:{pitch,sit(){},setFootball(){},
      getState:()=>({crowd:false,look:{},status:'online'})},
    arrive(){},isThird:()=>third,sound(){},reduced:()=>false,
  });
  const controller=game.start({state:{id:shared?'room-football':'fours'}});
  function drive(n=1){for(let i=0;i<n;i++)controller.drive(dt,false)}
  drive(100);
  const s=controller.model.state;
  assert.equal(s.owner,1);
  return {touch,keys,look,controller,drive,s,game,cue};
}

for(const shared of [false,true]){
  const mode=shared?'room':'local';
  test(mode+' pass keeps the highlighted runner when both thumbs lift between frames',()=>{
    for(const order of ['stick first','button first']){
      const {touch,controller,drive,s,game,cue}=kickoff(shared);
      touch.x=-1;
      drive();
      assert.equal(game.radar().receiver,3);
      assert.equal(cue.receiver,3);
      assert.equal(cue.shot,null);
      assert.ok(controller.press());
      if(order==='stick first')touch.x=0;
      assert.ok(controller.release());
      touch.x=0;
      drive();
      assert.equal(game.radar().receiver,3);
      for(let i=0;i<50&&s.owner===1;i++)drive();
      assert.equal(s.owner,-1);
      assert.ok(s.ball.vx<0,'pass must travel to the left');
    }
  });
  test(mode+' shot takes the final steering change before release',()=>{
    for(const device of ['stick','keys']){
      const {touch,keys,controller,drive,s,cue}=kickoff(shared);
      touch.x=1;
      drive();
      assert.ok(controller.press());
      drive(19);
      assert.equal(cue.receiver,-1);
      assert.ok(cue.shot>.9,'hold to aim at the right side of goal');
      // Steer left after the last read, release, then immediately steer
      // right again. Neither adjacent frame has the kick direction.
      touch.x=device==='stick'?-1:0;
      if(device==='keys')keys.add('KeyA');
      assert.ok(controller.release());
      keys.clear();touch.x=1;
      drive();
      assert.equal(cue.receiver,-1);
      assert.ok(cue.shot<-.9,'show the change through the wind-up');
      for(let i=0;i<50&&s.owner===1;i++)drive();
      assert.equal(s.owner,-1);
      assert.equal(cue.shot,null);
      assert.ok(s.ball.vz<-12);
      const projected=s.ball.x+(FOURS.minZ-s.ball.z)*s.ball.vx/s.ball.vz;
      assert.ok(projected<FOURS.x-.5,'shot must aim for the left side');
    }
  });
}

test('the ground cue and the first-person compass track the actual camera in pitch space',()=>{
  assert.equal(kickoff(false).game.radar().facing,null);
  const {game,look,drive,cue}=kickoff(false,false);
  assert.ok(Math.cos(game.radar().facing)<-.999);
  look.x=Math.PI/2;
  drive();
  look.x=0;
  drive(30);
  assert.ok(Math.sin(game.radar().facing)>.999);
  assert.equal(cue.facing,game.radar().facing);
});

test('looking toward the attacking goal points up on both teams’ radars',()=>{
  let first,tip;
  const pen={clearRect(){tip=null},beginPath(){first=null},rect(){},arc(){},
    moveTo(x,y){first={x,y}},lineTo(){},fill(){},stroke(){},closePath(){tip=first}};
  const draw=pitchRadar({width:290,height:308,getContext:()=>pen});
  for(const team of [0,1]){
    const me={id:0,team,x:FOURS.x,z:FOURS.z};
    const s={players:[me],ball:me};
    const heading=team?0:Math.PI;
    draw({s,index:0,facing:heading});
    assert.deepEqual(tip,{x:145,y:127});
    draw({s,index:0,facing:heading-Math.PI/2});
    assert.deepEqual(tip,{x:172,y:154});
    draw({s,index:0,facing:null});
    assert.equal(tip,null);
  }
});
test('Twelve distinct kits identify the players on the field and the passing cues',()=>{
  const numbers=footballKits.map(p=>p.number);
  assert.equal(numbers.length,12);
  assert.equal(new Set(numbers).size,12);
  assert.deepEqual(numbers.slice(8),LESSON.numbers);
  assert.deepEqual(LESSON.numbers,[10,7,2,8]);
  for(const i of [0,1,2,3])assert.equal(shirt(i),'#'+numbers[8+i]);
  for(const [n,body] of [[7,1],[10,0]]){
    const {look}=footballKits.find(k=>k.number===n);
    assert.equal(look.body,body);
    assert.equal(look.skin,5);
  }
});
