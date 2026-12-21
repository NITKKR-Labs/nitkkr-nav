import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {createFootball} from '../src/activities/football.js';
import {COURTS,fieldPoint} from '../src/campus/architecture/sports-layout.js';

const pitch=COURTS.football,noop=()=>{};
const sizes=[[320,568],[320,720],[360,780],[375,667],[768,1024],[780,360],[1280,720]];

// Exercise the game camera and controls with no GPU, clock or local server.
function replay(id,third,width,height){
  const camera=new PerspectiveCamera(53,width/height,.05,3000);
  const read={move:{x:0,y:0},look:{x:0,y:0}};
  const state={id},phone=width<1000;
  const team=createFootball({
    teamGear:()=>({display:noop,hide:noop}),
    field:{uniforms:{uWet:{value:0},uWalker:{value:{w:0}}}},
    social:{pitch:{sample:noop},sit:noop,getState:()=>({look:{},peers:[],crowd:false}),setFootball:noop},
    player:{},walker:{vel:new Vector3()},climate:{state:noop},input:{read:()=>read,release:noop},
    phone,camera,arrive:noop,isThird:()=>third,notify:noop,sound:noop,reduced:noop,
  });
  const game=team.start({state,finish:noop});
  const model=game.model.state;
  const project=(p,y)=>{
    const spot=fieldPoint(pitch,p.x,p.z);
    const q=new Vector3(spot.x,pitch.surfaceY+y,spot.z).project(camera);
    return {x:(q.x+1)*width/2,y:(1-q.y)*height/2,visible:
      Math.abs(q.z)<=1&&Math.abs(q.x)<1&&Math.abs(q.y)<1};
  };
  const frame=()=>game.drive(1/40,false);
  frame();
  return {model,game,state,project,frame,camera};
}

for(const third of [false,true]){
  const view=third?'third person':'first person';
  test('all six passing targets fit in '+view,()=>{
    for(const [w,h] of sizes){
      const {model:m,game,project,frame,camera}=replay('first-touch',third,w,h);
      assert.ok(game.press());
      let passes=0;
      for(let i=0;i<4000&&m.phase!=='done';i++){
        frame();
        if(m.phase==='weight'){
          // Let the view settle on the new caller, as a player reading the cue would.
          for(let j=0;j<24;j++)frame();
          const label=w+'×'+h+' pass '+(m.round+1);
          const caller=m.players[m.caller],ball=project(m.ball,m.ball.y);
          for(const y of [.9,1.77])
            assert.ok(project(caller,y).visible,label+' receiver at height '+y);
          assert.ok(ball.visible,label+' ball');
          if(!third){
            for(const r of m.players.slice(1)){
              const toe=project(r,.06),head=project(r,1.76);
              if(!toe.visible||!head.visible)continue;
              const lean=Math.abs(Math.atan((toe.x-head.x)/(toe.y-head.y)))*180/Math.PI;
              assert.ok(lean<20,label+' excessive perspective distortion '+lean);
              if(r===caller)assert.ok(lean<16,label+' receiver tilt '+lean);
            }
          }
          // Portrait has its action control and power meter below the ball.
          // Compact landscape moves both to the right of the scene.
          if(w<=h)assert.ok(ball.y<h*.77,label+' ball too low at '+ball.y);
          assert.ok(game.press());
          passes++;
        }
        if(m.phase==='charge'&&m.power>=m.target-.005)game.release();
      }
      assert.equal(passes,6);
      assert.equal(m.phase,'done');
      assert.equal(m.score,18);
      game.dispose();
      assert.ok(!camera.view?.enabled,'Lens shift leaked into exploration');
    }
  });

  test('football visibility and possession prompts in '+view,()=>{
    for(const [w,h] of [[360,780],[1280,720]]){
      const {model:m,game,project,frame,state}=replay('fours',third,w,h);
      let total=0,visible=0,controlled=0,visibleAtFoot=0,ownPass=0,kickoff;
      // Play a full match with the stick centred, tapping on possession.
      for(let i=1;i<3750&&m.phase!=='done';i++){
        frame();
        if(i===12){
          const start=project(m.ball,m.ball.y);
          assert.ok(start.visible&&start.y<h*.8,'Kickoff ball hidden during the ready phase on '+w+'×'+h);
        }
        if(m.phase!=='play')continue;
        const ball=project(m.ball,m.ball.y);
        if(!kickoff&&m.time>2.12)kickoff=ball;
        total++;
        if(ball.visible)visible++;
        if(m.owner===1){
          controlled++;
          if(ball.visible)visibleAtFoot++;
          if(i%197===0){game.press();game.release()}
        }
        if(m.owner<0&&m.team===0){
          ownPass++;
          assert.notEqual(state.action,'Challenge','A Blue pass is still a Blue possession');
        }
      }
      assert.equal(m.phase,'done');
      assert.ok(kickoff?.visible&&kickoff.y<h*.8,'Kickoff ball overlaps the lower controls at '+w+'×'+h);
      assert.ok(ownPass>0&&controlled>0&&total>0);
      assert.ok(visible/total>.75,'Too much of the game is off screen');
      assert.ok(visibleAtFoot/controlled>.78,'Ball at own feet too often out of shot');
      game.dispose();
    }
  });
}
