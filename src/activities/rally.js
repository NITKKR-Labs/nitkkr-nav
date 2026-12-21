// The table origin is at floor height below the centre of the net. The user
// plays from +z. The bat follows the ball in height, leaving horizontal footwork,
// timing and the contact point to the player.
import {TABLE} from './table.js';

const {radius:r,top,netHeight,halfWidth,halfLength}=TABLE;
const contact=halfLength+0.053, table=top+r, g=9.81;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const approach=(v,goal,step)=>v+clamp(goal-v,-step,step);
export const ROUND_SECONDS=60;

export function createRally(seed=3271){
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const p={x:0,y:1.08,z:contact,vx:0,vy:0,vz:0};
  const hero={x:0,y:1.01,z:contact,swing:0}, machine={x:0,y:1.01,z:-contact,swing:0};
  const game={p,hero,machine,phase:'ready',clock:0,started:false,score:0,rally:0,best:0,
    attempt:1,notice:'',incoming:false,eta:1,crossX:0,bounced:false};
  let serving=false,side=1,bounces=0,age=0,active=0,cool=0,batSpin=0,noticeUntil=0,intentX=0;
  function message(s,n=0.86){
    game.notice=s;
    noticeUntil=game.clock+n;
  }
  function ready(){
    Object.assign(p,{x:hero.x,y:1.08,z:contact,vx:0,vy:0,vz:0});
    Object.assign(game,{phase:'ready',rally:0,incoming:false,eta:1,bounced:false});
    active=cool=age=0;
  }
  function press(){
    if(game.phase==='ready'){
      game.started=true;
      game.phase='toss';
      age=0;
      game.notice='';
      return true;
    }
    if(game.phase!=='live' || cool>0)return false;
    hero.swing=0.28;
    cool=0.33;
    active=0.252;
    if(!game.incoming || game.eta>0.27)message('Too early',0.41);
    return true;
  }

  function serve(){
    p.x=hero.x;p.y=1.065;p.z=contact;
    const duration=0.246;
    p.vz=(0.575-p.z)/duration;
    p.vy=(table-p.y)/duration+0.5*g*duration;
    p.vx=(-0.23*p.x-p.x)/0.754;
    side=-1;serving=true;bounces=0;age=0;active=0;batSpin=0;
    hero.swing=0.22;
    game.phase='live';
  }

  function send(player){
    side=player?-1:1;
    const pace=Math.min(1,game.rally/12+game.clock/215);
    const duration=0.61-0.123*pace+random()*0.034;
    const z=side*(0.735+0.154*random());
    const lateral=player?
      clamp(-0.49*hero.x+(p.x-hero.x)*2.42,-0.53,0.53):
      clamp((random()-0.5)*(0.52+0.36*pace)-0.18*hero.x,-0.49,0.49);
    p.vx=(lateral-p.x)/duration;
    p.vz=(z-p.z)/duration;
    p.vy=(table-p.y)/duration+0.5*g*duration;
    batSpin=clamp(p.vx*0.49,-0.71,0.71);
    age=0;bounces=0;serving=false;
    if(!player)machine.swing=0.26;
    active=0;
    game.bounced=false;
  }

  function point(won,detail){
    if(game.phase!=='live')return;
    if(won)game.score+=2;
    message(detail,0.8);
    age=0;game.phase='reset';game.incoming=false;
    game.eta=1;
  }
  function bounce(){
    // A serve must bounce on each half. Every other stroke gets one bounce
    // beyond the net before the opponent can legally return it.
    const mySide=p.z*side<0;
    if(serving && bounces===0){
      if(!mySide){point(false,'Service fault');return;}
    }else if(mySide || bounces>=(serving?2:1)){
      point((mySide?side>0:side<0),mySide?'Net fault':'Two bounces');
      return;
    }else{
      game.bounced=true;
      if(!serving && side<0){
        game.score++;
        game.rally++;
        game.best=Math.max(game.best,game.rally);
        message('Return  +1',0.53);
      }
    }
    p.y=table;
    p.vy=-p.vy*0.896;
    p.vz*=0.986;
    p.vx=p.vx*0.97+batSpin*0.11;
    bounces++;
  }
  function step(dt){
    if(game.phase==='done')return;
    if(game.started)game.clock+=dt;
    if(game.clock>=ROUND_SECONDS){
      game.phase='done';game.clock=ROUND_SECONDS;game.incoming=false;return;
    }
    if(game.clock>noticeUntil)game.notice='';
    age+=dt;
    active=Math.max(0,active-dt);cool=Math.max(0,cool-dt);
    for(const paddle of [hero,machine])paddle.swing=Math.max(0,paddle.swing-dt);
    if(game.phase==='ready'){
      p.x=hero.x;
      if(game.started && age>1.2)press();
      return;
    }
    if(game.phase==='toss'){
      p.x=hero.x;
      p.y=1.065+1.92*age-0.5*g*age*age;
      if(age>3.84/g)serve();
      return;
    }
    const before=p.z;
    const oldY=p.y;
    p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt-0.5*g*dt*dt;
    p.vy-=g*dt;
    p.vx+=batSpin*dt*0.36;
    if(game.phase==='reset'){
      if(p.y<r){p.y=r;p.vy=Math.abs(p.vy)*0.46;}
      if(age>0.72){game.attempt++;ready();}
      return;
    }
    if(p.z*before<=0 && p.y<top+netHeight+r && Math.abs(p.x)<halfWidth+0.1525+r){
      p.vz*=-0.23;p.vx*=0.46;
      point(side>0,'Clipped the net');
      return;
    }
    if(oldY>table && p.y<=table && p.vy<0){
      if(Math.abs(p.x)<=halfWidth && Math.abs(p.z)<=halfLength)bounce();
      else point(side>0,'Outside the table');
    }
    const eta=(side*contact-p.z)/p.vz;
    const tx=p.x+p.vx*eta+batSpin*0.18*eta*eta;
    game.incoming=side>0;
    game.eta=eta;
    game.crossX=tx;
    if(side<0 && age>0.107){
      // A servo with a finite travel speed has a hard time with a well-placed
      // cross-table return. Its prediction is revised on every step.
      const aim=clamp(tx+0.027*Math.sin(7*game.clock),-0.83,0.83);
      machine.x=approach(machine.x,aim,dt*1.34);
    }else if(side>0)machine.x=approach(machine.x,0,dt*0.57);
    for(const paddle of [hero,machine]){
      const tracking=paddle.z*side>0 && eta<0.32 && game.bounced;
      paddle.y=approach(paddle.y,tracking?clamp(p.y,0.85,1.24):1.01,dt*2.65);
    }
    if(eta<=0 && game.phase==='live'){
      const player=side>0;
      const paddle=player?hero:machine;
      const gap=Math.abs(p.x-paddle.x);
      const legal=bounces===(serving?2:1);
      if(legal && gap<(player?0.154:0.117) && Math.abs(p.y-paddle.y)<0.151 && (!player || active>0)){
        p.z=side*contact;
        send(player);
      }else if(!legal)point(player,'Long return');
      else point(!player,player?(gap>=0.154?'Move under the ball':'Swing as it arrives'):'Winner  +2');
    }
  }
  function advance(dt,targetX){
    const count=Math.max(1,Math.ceil(dt*240));
    const h=dt/count;
    intentX=clamp(targetX,-0.87,0.87);
    for(let k=0;k<count;k++){
      hero.x=approach(hero.x,intentX,3.5*h);
      step(h);
    }
  }
  return {state:game,press,advance};
}
