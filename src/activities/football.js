// The teams, their visitor and room spectators share one pair of goals
// and one passing station. Distances and drives here stay in pitch metres.
import * as T from 'three';
import {COURTS,courtPoint,fieldPoint} from '../campus/architecture/sports-layout.js';
import {locateSound} from '../experience/pitch-sound.js';
import {compactFit} from '../social/ensembles.js';
import {createLesson,eveningSession,LESSON,shirt} from './passing.js';
import {MATCH_NUMBERS} from './kit-numbers.js';
import {createFours,FOURS} from './fours.js';
import {matchReplay} from './match-replay.js';
import {replayLens} from './replay-lens.js';
import {pitchContact} from './pitch-contact.js';

const pitch=COURTS.football,rad=Math.PI/180,rotation=-pitch.yaw*rad;
const world=p=>fieldPoint(pitch,p.x,p.z);
const ground=pitch.surfaceY;
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const {clamp,damp,lerp}=T.MathUtils;
const neutral={move:{x:0,y:0},look:{x:0,y:0}};
const band=['Blue','Amber'];
// Uniforms stay with the numbered station even when a room visitor takes
// over. The wearer's body, face, hair and glasses still come from inKit().
const shorts=1,layered=2,tracks=3,armband=32,keeper=64;
const chalk=0,graphite=4,coral=8,mint=12,citrus=16,iris=20;
const roster=[
  [MATCH_NUMBERS[0],0,5,1,tracks|keeper|citrus], [MATCH_NUMBERS[1],1,2,4,shorts|coral],
  [MATCH_NUMBERS[2],0,3,3,layered|chalk],         [MATCH_NUMBERS[3],1,8,2,tracks|mint],
  [MATCH_NUMBERS[4],1,4,2,layered|keeper|chalk], [MATCH_NUMBERS[5],0,0,3,shorts|iris],
  [MATCH_NUMBERS[6],1,9,3,layered|mint],         [MATCH_NUMBERS[7],0,6,1,tracks|graphite],
  [LESSON.numbers[0],0,5,5,shorts|graphite],
  [LESSON.numbers[1],1,7,5,shorts|citrus,{fit:compactFit,band:true,relief:[14,1,4,2]}],
  [LESSON.numbers[2],0,3,2,tracks|armband|coral],
  [LESSON.numbers[3],1,2,1,layered|armband|chalk],
];
const trainingLook=(body,hair,skin)=>({body,hair,skin,shirt:2,pants:2,bottom:2,glasses:false,pack:false});
const jersey=['#164f9c','#e47c1d'],keepers=['#299561','#9e3955'];
const kits=roster.map(([number,body,hair,skin,kit,details],i)=>{
  const side=i<8?i>>2:i%2;
  const bench=details?.relief;
  const relief=bench?{number:bench[0],look:trainingLook(...bench.slice(1))}:null;
  return {number,kit,look:trainingLook(body,hair,skin),fit:details?.fit,band:details?.band,relief,style:(.177+i*.36)%1,ground:true,
    color:i<8?i%4?jersey[side]:keepers[side]:['#dca43c','#4984b8','#b13a4e','#146377'][i-8]};
});
export {kits as footballKits};
const playable=id=>id==='fours'||id==='first-touch'||id==='room-football';
const playingNear=(eye,far)=>Math.abs(eye.x-pitch.x)<far+32&&Math.abs(eye.z-pitch.z)<far+53&&eye.y<far;
const pad=n=>String(n).padStart(2,'0');

export function createFootball({teamGear,equipment,scene,field,social,player,walker,climate,input,phone,camera,arrive,isThird,notify,sound,reduced,feedback}){
  const contacts=pitchContact({feedback,rotation,world,ground});
  const actors=kits.map(k=>({...k}));
  const ballers=[],practice=[],match=[];
  const lobby=social.pitch;
  const active={id:null,index:-1,model:null,shared:false,calls:new Float64Array(8).fill(-Infinity)};
  const cue={receiver:-1,shot:null,facing:null};
  let game=null,drill=null,small=null,cones=null,visible=false,round=1,viewing=null;
  let previousDrill=0,previousMatch=0;
  function suggestion(){
    const point=courtPoint(pitch,player.x,player.z);
    if(point.x< -30||point.x>30||Math.abs(point.z)>51)return;
    if(point.z< -33&&Math.abs(point.x)<12)return {title:'Take penalties',id:'football',icon:'Football'};
    const c=climate?.state(),on=social.getState().crowd&&c&&eveningSession(c.hour,c.weather);
    if(point.z>=-6&&point.z<=45&&point.x>=-26&&point.x<=21){
      if(viewing&&lobby?.status==='spectating'){
        const board=lobby.scoreboard();
        if(board){
          const full=board.players===board.capacity;
          return {title:(full?'Full match':'Join 4v4')+' · '+board.blue+'–'+board.amber,
            id:full?'match-info':'room-football',icon:'Football'};
        }
      }
      return {title:on?'Join 4v4':'Play 4v4',id:'fours',icon:'Football'};
    }
    if(point.z< -6&&point.z>=-31&&point.x>=-3&&point.x<=22)
      return {title:on?'Join passing practice':'Learn to pass',id:'first-touch',icon:'Football'};
  }
  const activitySound=e=>{
    if(!Number.isFinite(e.x+e.z))return;
    if(e.type==='call'){
      if(active.index<0||active.id==='first-touch'||e.player===active.index||e.team!==(active.index>>2))return;
      active.calls[e.player]=e.time;
    }
    const located=locateSound(camera,{...world(e),y:ground+(e.y??.15)});
    if(!located)return;
    const {gain,pan,delay}=located;
    const play=(key,amount=1,after=0)=>sound(key,amount*gain,pan,delay+after);
    if(e.type==='kick')play('kick',e.kind==='shoot'?1.12:clamp(.52+(e.speed??7)*.036,.64,.91));
    else if(['trap','tackle','block','intercept'].includes(e.type))play('trap',e.type==='trap'?.62:.8);
    else if(e.type==='save')play('parry');
    else if(e.type==='call')play('call',.84);
    else if(e.type==='net')play('mesh',clamp(.47+e.power*1.34,.52,1));
    else if(e.type==='goal')play('whistle',.61,.31);
    else if(e.type==='post')play('post');
    else if(e.type==='feedback'&&e.points>=2)play('claps',.85,.13);
  };
  const model=(lesson,manual,seed=1,tape=null)=>{
    const opts={wet:field.uniforms.uWet.value,onEvent:manual?e=>{
      tape?.event(e);activitySound(e);contacts.accept(e,active);
    }:activitySound};
    return lesson?createLesson({...opts,interactive:manual}):createFours({...opts,seed,duration:manual?90:182});
  };
  const dressed=new WeakMap();
  function inKit(look){
    if(!dressed.has(look))dressed.set(look,{...look,shirt:2,pants:2,bottom:2,pack:false});
    return dressed.get(look);
  }
  function fill(s,lesson,local,slots,visitors,playback=false,rotate=false){
    const clothes=playback?active.replay.outfits:null;
    const group=lesson?practice:match;
    group.length=0;
    for(const p of s.players){
      const idx=lesson?p.id+8:p.id,q=actors[idx],self=p.id===local;
      const peerId=slots?.[p.id]??null;
      const look=self?visitors.look:peerId?visitors.peers.find(v=>v.id===peerId)?.look:null;
      const pt=world(p);
      q.x=pt.x;q.y=ground;q.z=pt.z;
      q.peerId=peerId;q.local=self;q.hidden=!playback&&self&&!isThird();
      const slot=kits[idx],visitor=self||!!peerId;
      const uniform=rotate&&!visitor&&slot.relief?slot.relief:slot;
      q.number=uniform.number;
      q.fit=visitor?undefined:uniform.fit;
      q.band=!visitor&&!!uniform.band;
      q.look=clothes?.[p.id]??(look?inKit(look):uniform.look);
      q.yaw=rotation+p.yaw;q.speed=p.speed;q.phase=p.phase;
      q.workout=p.workout;
      group.push(q);
    }
    if(lesson)(cones??=teamGear(field,scene,false,equipment)).display(s,local,isThird());
    else (small??=teamGear(field,scene,true,equipment,activitySound)).display(s,playback?-1:local,isThird(),cue);
  }
  function hide(){
    if(!visible)return;
    social.setFootball(null);
    visible=false;
    ballers.length=practice.length=match.length=0;
    cones?.hide();small?.hide();viewing=null;
  }
  function display(dt,indoor,paused,suppress=false){
    const nearby=!indoor&&!suppress&&playingNear(camera.position,phone?77:149);
    if(!active.id&&!nearby){hide();return;}
    const user=social.getState();
    const s=climate?.state();
    const on=user.crowd&&s&&eveningSession(s.hour,s.weather);
    const practicing=active.id==='first-touch',playing=active.id&&!practicing;
    viewing=active.shared?active.packet:!playing?lobby?.sample():null;
    const shared=viewing?.state;
    if(!active.id&&!on&&!shared){hide();return;}
    const step=paused?0:dt;
    const playback=active.replay?.active;
    const next=playback?active.screen:playing&&!active.shared?active.model.state:shared;
    if(next){
      if(!active.shared&&viewing)for(const e of viewing.events)activitySound(e);
      fill(next,false,playing?active.index:-1,viewing?.slots,user,playback);
    }else if(on&&!playing){
      if(!game||game.state.phase==='done')game=model(false,false,round++);
      game.advance(step);
      fill(game.state,false,-1,null,user);
    }else{small?.hide();match.length=0;}
    if(practicing){
      fill(active.model.state,true,0,null,user);
    }else if(on){
      drill??=model(true,false);
      drill.advance(step);
      fill(drill.state,true,-1,null,user,false,s.hour>=19);
    }else{cones?.hide();practice.length=0;}
    previousDrill=practice.length;previousMatch=match.length;
    ballers.length=0;
    ballers.push(...match,...practice);
    visible=true;
    social.setFootball(ballers.length?ballers:null);
  }

  function start({state,finish}){
    contacts.reset();
    const lesson=state.id==='first-touch',shared=state.id==='room-football';
    const home=world(lesson?LESSON.points[0]:{x:FOURS.x,z:FOURS.z+1});
    arrive(home.x,home.z,pitch.yaw,ground);
    walker.speed=0;walker.vel.set(0,0,0);
    social.sit(null);
    const replay=lesson?null:matchReplay(),outfits=Array(8);
    const controlled=shared?{state:null}:model(lesson,true,round++,replay);
    if(shared&&!lobby.join())throw Error(lobby.error||'Room is unavailable');
    active.calls.fill(-Infinity);
    cue.receiver=-1;cue.shot=cue.facing=null;
    Object.assign(active,{id:state.id,shared,replay,screen:null,packet:null,model:controlled,index:lesson?0:shared?-1:1});
    let done=false,pending=null,held=0,down=false,reading=neutral,wait=0,shotUntil=0;
    let heading=Math.PI,tilt=0,lookTime=0,oldControl=NaN,lastThird,shiftLens=0;
    const eye=new T.Vector3(),focus=new T.Vector3(),aim=new T.Vector3();
    const set=(v,x,y,z)=>v.set(pitch.x+x*Math.cos(rotation)+z*Math.sin(rotation),ground+y,
      pitch.z-x*Math.sin(rotation)+z*Math.cos(rotation));
    function anchor(s,idx){
      const p=s.players[idx],p0=world(p);
      // The capsule stays parked until the activity releases the body.
      // The virtual coordinates still follow the actual feet for rooms.
      const yaw=p.yaw+rotation;
      player.x=p0.x;player.z=p0.z;player.y=ground;player.yaw=yaw-Math.PI;
      player.vx=Math.sin(yaw)*p.speed;player.vz=Math.cos(yaw)*p.speed;
      walker.yaw=yaw;walker.speed=p.speed;
      field.uniforms.uWalker.value.w=0;
    }
    function viewpoint(dt,s,idx){
      const third=isThird(),self=s?.players[idx],p=self||{x:FOURS.x,z:FOURS.z,team:0,yaw:Math.PI};
      const ball=s?.ball||p;
      const snap=oldControl!==idx||third!==lastThird;
      const side=lesson||!p.team?1:-1;
      if(snap){heading=side===1?Math.PI:0;tilt=0;}
      lastThird=third;oldControl=idx;
      const portrait=clamp((1.22-camera.aspect)*1.42,0,1);
      const lift=clamp(reading.look.y,-.4,.4);
      tilt=clamp(tilt+lift*1.78,-.66,.87);
      let fov,offset=0;
      if(lesson){
        const focusX=s?.phase==='weight'||s?.phase==='charge'||s?.phase==='strike'?s.players[s.caller].x:ball.x;
        const shift=clamp((focusX-p.x)*.13,-1,1);
        heading=wrap(heading-reading.look.x);
        heading=Math.PI+clamp(wrap(heading-Math.PI),-.53,.53);
        if(third){
          set(eye,p.x+1.84+shift*.32+Math.sin(heading)*2.2,2.43+portrait*.72+tilt,p.z+4.27+portrait*4.42);
          set(aim,p.x+.76+shift*(.96-portrait*.52)-Math.sin(heading)*2.55,.72+portrait*.16,p.z-3.93);
          fov=53+29*portrait;
        }else{
          // Look through the ball to the player calling for it. In portrait
          // the horizontal field of view alone misses the outer two cones.
          const target=s.owner===idx&&s.caller!==idx?s.players[s.caller]:ball;
          const lead=clamp(Math.atan2(target.x-p.x,Math.max(2.4,p.z-target.z)),-1,1);
          const gaze=heading-lead*(.18+.53*portrait);
          const wide=phone&&camera.aspect>1.45;
          set(eye,p.x-.362*Math.sin(gaze),1.574,p.z-.362*Math.cos(gaze));
          set(aim,p.x+Math.sin(gaze)*2.48,(wide?.637:.392)-tilt*1.67,p.z+Math.cos(gaze)*2.48);
          fov=wide?98:102+9*portrait;
          offset=wide?.138:.156;
        }
      }else if(third){
        // The same screen direction always attacks the other goal. Pull
        // back to include both the runner and the ball on a through pass.
        const dx=ball.x-p.x,dz=ball.z-p.z;
        const gap=clamp(Math.hypot(dx,dz),0,31);
        const x=lerp(p.x,ball.x,.31),z=lerp(p.z,ball.z,.29);
        const lift=1+portrait*.32;
        set(eye,x+side*3.32,(9.26+gap*.336+tilt*3.37)*lift,z+side*(7.36+gap*.24)*lift);
        set(aim,x+side*.61,.32,z-side*2.14);
        fov=58+14*portrait;
      }else{
        if(Math.abs(reading.look.x)>.0001)lookTime=1.1;
        else lookTime=Math.max(0,lookTime-dt);
        const towardBall=Math.atan2(ball.x-p.x,ball.z-p.z);
        const free=s?.owner!==idx&&Math.hypot(ball.x-p.x,ball.z-p.z)>1.72;
        if(!lookTime&&free&&Math.hypot(reading.move.x,reading.move.y)<.1)
          heading+=wrap(towardBall-heading)*(1-Math.exp(-5.5*dt));
        heading=wrap(heading-reading.look.x);
        const focusBall=s?.owner===idx||(s?.starter===idx&&(s.phase==='ready'||s.phase==='restart')&&!free);
        const drop=focusBall?1.428:.461,back=focusBall?.341:.166;
        set(eye,p.x-back*Math.sin(heading),1.589,p.z-back*Math.cos(heading));
        set(aim,p.x+Math.sin(heading)*2.67,1.59-drop-tilt*2.46,p.z+Math.cos(heading)*2.67);
        fov=(focusBall?103:94)+9*portrait;
        offset=focusBall?.151:.095;
      }
      const ease=snap?1:1-Math.exp(-dt*(reduced()?6.7:third?11.4:18));
      camera.position.lerp(eye,third?ease:1);
      focus.lerp(aim,ease);
      camera.lookAt(focus);
      if(Math.abs(camera.fov-fov)>.02){camera.fov=snap?fov:lerp(camera.fov,fov,ease);camera.updateProjectionMatrix();}
      // Shift the lens down the frame instead of pitching the whole camera
      // towards the boots. Vertical lines stay much closer to upright.
      shiftLens=snap?offset:lerp(shiftLens,offset,ease);
      if(third){
        if(camera.view?.enabled)camera.clearViewOffset();
      }else{
        const aspect=camera.aspect;
        if(!camera.view?.enabled||camera.view.fullWidth!==aspect||Math.abs(camera.view.offsetY-shiftLens)>.0001)
          camera.setViewOffset(aspect,1,0,shiftLens,aspect,1);
      }
      camera.updateMatrixWorld(true);
      // Read the smoothed optical axis in pitch coordinates. The runner
      // can be looking in a different direction from the visitor.
      const m=camera.matrixWorld.elements;
      cue.facing=third?null:Math.atan2(-m[8],-m[10])-rotation;
    }
    function lessons(s){
      const power=s.phase==='weight'||s.phase==='charge',ready=s.phase==='ready';
      const title=shirt(s.caller),coach=shirt(s.coach);
      let hint=ready?'Watch '+shirt(1)+' and '+shirt(2)+', then pass.':power?
        (s.phase==='charge'?'Release in the green zone':coach+' · '+s.cue+' Hold and release in green.'):
        !s.owner?s.cue:s.feedback||s.cue;
      const detail=power?'Pass to '+title+' · '+(s.round+1)+' / '+s.total:
        ready?'6 passes · 18 points':s.owner?s.round?'Return pass · '+s.round+' / '+s.total:'Watch the triangle':
        coach+' · '+(s.round?'Next pass':'Your turn');
      Object.assign(state,{phase:ready?'ready':'active',score:s.score,time:s.time,unit:'Points',detail,hint,
        action:ready?'Start drill':power?s.phase==='charge'?'Release':'Hold to pass':'',power:power?s.power:0,
        target:power?s.target:0,tolerance:2*s.tolerance,progress:s.round/s.total});
      if(s.phase==='done'){
        done=true;
        finish({detail:s.clean+' / '+s.total+' in the zone',hint:s.score===18?'Perfect weight on every pass.':'Try again for 18 points.'});
      }
    }
    function score(s,idx){
      const team=s.players[idx]?.team??0,owner=s.owner;
      // During a pass, owner is -1. Team remains authoritative until
      // someone receives the ball. Match the controller on both clients.
      const ours=s.team===team;
      if(down&&(owner!==idx||s.phase!=='play')){held=0;down=false;}
      let action=owner===idx?down?held>=.29?'Shoot!':'Release pass':'Pass / shoot':ours?'Call for it':'Challenge';
      let hint=owner===idx?'Steer to pick a pass. Tap to pass or hold to shoot.':ours?'Move into space and call for a pass.':'Close in and tap to win the ball.';
      const clock=Math.max(0,Math.ceil(s.remaining));
      let detail=band[team];
      if(down&&owner===idx)hint=held>=.29?'Release to shoot at goal.':'Keep holding to shoot.';
      state.charge=down&&owner===idx?Math.min(1,held/.29):0;
      if(s.phase==='ready'){action='';detail='Kick-off · '+band[team];hint=phone?'Steer with the stick. Tap to pass.':'WASD to steer · E to pass · Shift to sprint';}
      if(s.phase==='restart'){detail=band[s.team]+' '+s.restart;action='';hint=ours?'Find space for the restart.':'Pick up a runner.';}
      if(s.phase==='goal'){detail=band[s.team]+' score!';hint='Back to halfway';action='';}
      Object.assign(state,{phase:'active',action,hint,score:s.score[team],unit:band[team]+' · '+band[1-team],
        display:s.score[team]+' – '+s.score[1-team],detail:detail+' · '+Math.floor(clock/60)+':'+pad(clock%60),
        remaining:s.remaining,time:s.time,progress:clamp(s.time/(s.time+s.remaining||90),0,1)});
      if(s.phase==='done'){
        done=true;
        const diff=s.score[team]-s.score[1-team];
        finish({detail:diff===0?'Full time · Draw':'Full time · '+band[diff>0?team:1-team]+' win',
          hint:shared?'Room open for a rematch.':''});
      }
    }
    function steering(idx,{x,y}=reading.move){
      const theta=isThird()?idx>=4?0:Math.PI:heading;
      return {x:y*Math.sin(theta)-x*Math.cos(theta),z:y*Math.cos(theta)+x*Math.sin(theta),
        run:!!reading.sprint||phone&&Math.hypot(x,y)>.92};
    }
    function kickAim(){
      // Both thumbs can lift between draws. A fresh tilt takes priority,
      // otherwise keep the direction that drove the most recent highlight.
      // Reading the whole input again here would consume mouse and key edges.
      const {touch,keys}=input;
      if(!input.override&&touch&&Math.hypot(touch.x,touch.y)>.01)return steering(active.index,touch);
      if(!input.override&&keys){
        const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
        const y=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
        const len=Math.hypot(x,y);
        if(len)return steering(active.index,{x:x/len,y:y/len});
      }
      return steering(active.index);
    }
    function movement(idx){
      const request=steering(idx);
      if(!pending)return request;
      request.action=pending.action;
      // The room carries only one vector per packet. The next stick packet
      // resumes normal movement while the server retains this kick's aim.
      if(pending.aim){
        if(shared){request.x=pending.aim.x;request.z=pending.aim.z;}
        else request.aim=pending.aim;
      }
      pending=null;
      return request;
    }
    function drive(dt,paused){
      if(replay?.active){
        // Never put replay coordinates onto the walking body or room
        // stream. The live result, score and player position stay put.
        const step=paused?0:dt;
        active.screen=replay.update(step,activitySound);
        replayLens(camera,replay,active.screen);
        oldControl=NaN;
        display(step,false,paused);
        return;
      }
      reading=paused||done?neutral:input.read(dt);
      if(!paused&&!done&&down)held+=dt;
      if(!done){
        if(shared){
          const frame=lobby.sample();
          if(frame?.me>=0){
            wait=0;
            active.packet=frame;
            active.index=frame.me;
            controlled.state=frame.state;
            for(const e of frame.events){replay.event(e);activitySound(e);contacts.accept(e,active);}
            lobby.input(movement(frame.me));
          }else{
            wait+=dt;
            const msg=lobby.error;
            const failed=!!msg||wait>6.5||social.getState().status!=='online';
            Object.assign(state,{detail:'Joining the match…',hint:'Waiting for the room.',action:''});
            if(failed){
              done=true;
              finish({detail:'Match unavailable',hint:msg||'Check your connection and rejoin the room.'});
            }
          }
        }else if(!paused){
          if(lesson)controlled.advance(dt);
          else controlled.advance(dt,{1:movement(1)});
        }
      }
      const s=controlled.state;
      if(s){
        anchor(s,active.index);
        if(!lesson){
          const teammate=s.team===s.players[active.index].team;
          if(!teammate||s.phase!=='play')active.calls.fill(-Infinity);
          if(s.owner>=0)active.calls[s.owner]=-Infinity;
          const hasBall=s.owner===active.index&&s.phase==='play';
          if(hasBall&&down&&held>=.29)cue.shot=steering(active.index).x;
          else if(!hasBall||s.time>=shotUntil)cue.shot=null;
          cue.receiver=hasBall&&cue.shot===null?
            (shared?s.receiver??-1:controlled.receiver(steering(active.index))):-1;
        }
        if(!done&&replay){
          const visitors=social.getState();
          for(let i=0;i<8;i++){
            const peer=active.packet?.slots?.[i];
            const look=i===active.index?visitors.look:peer?visitors.peers?.find(v=>v.id===peer)?.look:null;
            outfits[i]=look?inKit(look):kits[i].look;
          }
          replay.record(s,outfits);
          if(s.phase==='done')replay.finish(active.index);
        }
        if(!done)(lesson?lessons:score)(s,active.index);
      }
      viewpoint(dt,s,active.index);
      display(dt,false,paused);
    }
    function press(){
      if(done)return false;
      if(lesson){const ok=controlled.press();lessons(controlled.state);return ok;}
      const s=controlled.state;
      if(!s||down||s.phase!=='play')return false;
      held=0;
      if(s.owner===active.index)down=true;
      else pending={action:s.team===s.players[active.index]?.team?'call':'tackle'};
      return true;
    }
    function release(){
      if(lesson)return controlled.release();
      if(!down)return false;
      down=false;pending={action:held>=.29?'shoot':'pass',aim:kickAim()};
      // The wind-up lasts several frames. Keep the chosen side of goal
      // through it even if a room snapshot still offers a pass.
      if(pending.action==='shoot'){
        shotUntil=controlled.state.time+.8;
        cue.shot=pending.aim.x;
      }
      return true;
    }
    function dispose(){
      if(camera.view?.enabled)camera.clearViewOffset();
      if(shared)lobby.leave();
      hide();input.release();
      Object.assign(active,{id:null,index:-1,model:null,packet:null,shared:false,replay:null,screen:null});
      const exit=world(lesson?{x:14.06,z:-14}:{x:18.04,z:17.9});
      arrive(exit.x,exit.z,lesson?327:274,ground);
    }
    return {model:controlled,press,release,drive,dispose};
  }
  // A small board for spectators on foot. Read the running match and
  // the drill directly. Switching sidelines never starts another game.
  function sideline(id){
    if(!visible||active.id||!practice.length||!match.length)return;
    if(id==='first-touch'){
      const s=drill?.state;
      if(!s)return;
      const passes=s.owner!==0;
      const printed=id=>'#'+(actors[8+id]?.number??LESSON.numbers[id]);
      const pair=printed(s.owner)+' → '+printed(s.to);
      const catching=s.owner===s.to;
      return {label:catching||passes?'First touch':'Tip from '+printed(s.coach),
        title:catching?printed(s.owner)+' receives':passes?pair:LESSON.tips[s.round],
        action:'touchline',button:'Watch 4v4'};
    }
    if(!['fours','room-football','match-info'].includes(id))return;
    const s=viewing?.state??game?.state;
    if(!s)return;
    const t=Math.ceil(s.remaining);
    return {label:(viewing?'Room · ':'')+'4v4 · '+Math.floor(t/60)+':'+pad(t%60),
      title:'Blue  '+s.score[0]+'  –  '+s.score[1]+'  Amber',
      action:'circle',button:'Watch drill'};
  }
  return {suggestion,start,playable,sideline,
  get replay(){return active.replay;},
  get replayState(){return active.replay?.active?active.screen:null;},
    // Watch from the west. The setting sun then falls across the teams.
    touchline:()=>({...world({x:FOURS.minX-1.62,z:FOURS.z-5.88}),face:90+pitch.yaw+15}),
    update(dt,indoor,paused,gameId){
    if(!active.id)display(dt,indoor,paused,gameId==='tag');
  },hide,
  radar:()=>active.id&&active.id!=='first-touch'&&active.model?.state&&active.index!==-1
    ? {s:active.model.state,index:active.index,...cue,calls:active.calls}:null,
  dispose(){hide();small?.dispose();cones?.dispose();},
  stats:()=>({visible,count:ballers.length,players:visible?previousMatch:0,learners:visible?previousDrill:0,
    shared:!!viewing,me:active.index,lesson:drill?.state.phase,ambient:game?.state.phase})};
}
