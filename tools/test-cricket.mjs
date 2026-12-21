import test from 'node:test';
import assert from 'node:assert/strict';
import {batFrame,bowlerRelease} from '../src/social/cricket.js';
import {BALL,OVER,createOver,crease,delivery,stroke,overRope,ropeAt,facing} from '../src/activities/cricket-model.js';
import {COURTS,fieldPoint,courtPoint} from '../src/campus/architecture/sports-layout.js';
import {workoutOf} from '../src/social/protocol.js';

const near=(a,b,tolerance=1e-5)=>assert(Math.abs(a-b)<tolerance,a+' vs '+b);
const ground=COURTS.cricket;
test('Run-up meets the ball in the hand and stumps match the pose',()=>{
  const h=bowlerRelease(),p=facing();
  const local=courtPoint(ground,p.x,p.z);
  near(local.x,crease.x);near(local.z,crease.z);
  for(let i=0;i<OVER;i++){
    const b=delivery(i);
    const hand=b.sample(0);
    near(hand.x,b.bowler.x+h.x);near(hand.z,b.bowler.z+h.z);near(hand.y,h.y);
    near(b.sample(b.t1).y,BALL);
    near(b.sample(b.t1-1e-7).z,b.sample(b.t1+1e-7).z);
    assert(b.sample(b.t1+.01).y>BALL);
    const middle=batFrame(.5);
    near(crease.z-middle.z,b.contact.z);
    near(crease.x-middle.x,b.contact.x,.07);
    near(middle.y,b.contact.y,.119);
    near(b.sample(b.wicketTime).z,ground.wicketZ);
    for(const aim of [-1,-.3,0,.4,1]){
      const pose={...p,kind:'bat',aim,y:ground.surfaceY,yaw:-ground.yaw*Math.PI/180,phase:.5};
      assert.equal(workoutOf(pose,pose,0).kind,'bat');
    }
  }
});
test('Every point on the visible boundary is inside the track and consistent with scoring',()=>{
  for(let i=0;i<720;i++){
    const p=ropeAt(i*Math.PI/360),w=fieldPoint(ground,p.x,p.z);
    const q=courtPoint(COURTS.track,w.x,w.z);
    assert((q.x/40)**2+(q.z/78.6)**2<1);
    assert.equal(overRope(p.x*1.001,p.z*1.001),true);
    assert.equal(overRope(p.x*.999,p.z*.999),false);
  }
});
function face(model,{fps=30,aim=0,error=0,hold=.6,leave=false,rate=1}={}){
  const s=model.state;
  function seek(t){
    for(let i=0;s.clock<t-1e-10;i++){
      assert(i<fps*10);
      const dt=Math.min(1/fps,(t-s.clock)/rate);
      model.advance(dt);
    }
  }
  model.advance(.01,0,(aim-s.aim)/1.274);
  assert(model.press());
  assert.equal(model.release(),false);
  const due=s.delivery.contactTime,release=due-model.downswing+error;
  if(!leave){
    seek(release-hold);
    assert.equal(model.press(),true);
    assert.equal(model.press(),false);
    seek(release);
    assert.equal(model.release(),true);
    assert.equal(model.release(),false);
  }
  seek(due+.001);
  assert(s.shot);
  if(s.shot.hit){
    assert(s.shot.quality<=1&&s.shot.quality>=0);
    near(s.phase,.5,.003);
  }
  for(let n=0;s.mode==='outfield';n++){
    assert(n<fps*9);
    if(s.ball)assert(s.ball.y>=BALL-.00001&&isFinite(s.ball.x+s.ball.z));
    model.advance(1/fps);
  }
  assert(!s.ball);
  assert.equal(s.results.length,s.balls);
  return s.shot;
}
test('Hitting the middle gives sixes from mobile to high refresh rate',()=>{
  for(const fps of [12,23,30,60,120,165]){
    for(const rate of [.78,1]){
      const m=createOver({reaction:rate});
      for(let i=0;i<OVER;i++){
        const shot=face(m,{fps,rate,aim:i%2?.514:-.61});
        assert(shot.hit&&shot.runs===6);
      }
      assert.equal(m.state.score,36);
      assert(m.state.completed);
      assert.equal(m.press(),false);
      const old=m.state.elapsed;
      m.advance(5);
      assert.equal(m.state.elapsed,old);
    }
  }
});
test('Early releases, leaves, ground drives and lofts have separate outcomes',()=>{
  const cues=[];
  const m=createOver({sound:k=>cues.push(k)});
  const early=face(m,{error:-.214});
  assert(early.bowled&&!early.hit&&early.reason==='Too early');
  assert(!face(m,{leave:true}).hit);
  const ground=face(m,{hold:.015,aim:-.98});
  assert.equal(ground.runs,4);
  assert(ground.landing<ground.cross);
  assert(face(m,{hold:.42,aim:.72}).runs===6);
  assert(face(m,{hold:.02,error:.095}).runs<4);
  assert(!face(m,{leave:true}).bowled);
  assert(cues.includes('wicket')&&cues.includes('bat')&&cues.includes('boundary'));
  assert.equal(cues.filter(k=>k==='pitch').length,6);
});
test('Shot distance, run count and wet outfield resistance are consistent',()=>{
  const scores=new Set();
  for(let i=0;i<OVER;i++){
    const b=delivery(i);
    for(let j=0;j<=20;j++)for(const error of [-.18,-.141,-.081,0,.048,.11,.136,.172]){
      for(const power of [0,.35,.7,1]){
        const dry=stroke(b,error,-1+j/10,power,0),wet=stroke(b,error,-1+j/10,power,1);
        assert(wet.distance<=dry.distance+.001);
        assert(wet.runs<=dry.runs);
        assert(dry.runs>=0&&dry.runs<=6);
        if(isFinite(dry.cross)){
          const before=dry.sample(dry.cross-.0001),after=dry.sample(dry.cross+.0001);
          assert(!overRope(before.x,before.z)&&overRope(after.x,after.z));
        }
        scores.add(dry.runs);
      }
    }
  }
  assert.deepEqual([...scores].sort(),[0,1,2,3,4,6]);
});
test('The timing indicator targets the same instant as the swing',()=>{
  const game=createOver(),s=game.state;
  game.press();game.advance(game.windup);
  assert.equal(s.mode,'delivery');
  const pose=game.pose();
  near(pose.bowler.phase,.6);near(pose.bowler.z,s.delivery.bowler.z);
  game.press();
  game.advance(s.delivery.contactTime-game.downswing-game.windup);
  near(s.target,s.power);
  game.release();game.advance(game.downswing);
  near(s.phase,.5);
  assert.equal(s.shot.runs,6);
  near(game.pose().bowler.z,s.delivery.bowler.z+1.97);
});


test('Fielding contacts line up with the actual catch and pickup poses',()=>{
  for(const [hold,kind] of [[.12,'catch'],[.08,'pickup']]){
    const m=createOver(),s=m.state;
    m.advance(.01,0,-.6/1.274);m.press();
    m.advance(s.delivery.contactTime-m.downswing-hold);m.press();m.advance(hold);m.release();
    m.advance(m.downswing);
    const event=s.shot.fielded;
    assert.equal(event.kind,kind);
    m.advance(event.time);
    const f=m.pose().fielders[event.i];
    near(f.phase,event.hand.phase);
    near(f.x-Math.sin(f.yaw)*event.hand.z,s.ball.x);
    near(f.z-Math.cos(f.yaw)*event.hand.z,s.ball.z);
    near(s.ball.y,event.hand.y);
    assert.equal(event.kind==='catch',s.shot.caught);
    assert(s.shot.runs===0);
    m.advance(.05);
    assert.equal(s.ball,null);
    m.advance(1);
    assert.equal(s.mode,'review');
  }
});

