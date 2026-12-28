import * as T from 'three';
import {TAG,tagSpot,insideTag,rangeFromCentre} from './tag-rules.js';
import {AQUA,VERMILION,SUN,WHITE,batch,chevron,celebration} from './art.js';

export function createTag({state,root,field,player,social,arrive,finish,stop,notify,feedback,reduced}){
  const lines=batch(root,field,new T.BoxGeometry(),112,'Tag arena',true);
  const rings=batch(root,field,new T.RingGeometry(0.87,1,32).rotateX(-Math.PI/2),32,'Players in tag',true);
  const streamers=celebration(root,field,reduced);
  const initial=social.getState().tag;
  let clock=0,spot=null,previousIt=null;
  state.hint='Joining the game…';
  state.detail='Keep inside the circle.';
  state.remaining=TAG.seconds;
  if(!social.setTag(true))throw new Error('Could not enter tag.');
  const reset=()=>arrive(spot.x,spot.z,spot.face);

  function draw(people,you,it,grace,focus){
    lines.reset();rings.reset();
    const danger=it===you;
    const boundary=rangeFromCentre(player)>TAG.radius-2?SUN:AQUA;
    const floor=TAG.floor+0.026;
    for(let i=0;i<72;i++){
      const angle=i*Math.PI/36;
      const x=TAG.x+Math.sin(angle)*TAG.radius,z=TAG.z+Math.cos(angle)*TAG.radius;
      lines.place(x,floor,z,1.14,0.027,0.14,angle,boundary);
      if(i%6===0)lines.place(x,floor+0.32,z,0.095,0.65,0.095,angle,boundary);
    }
    for(const {id,p} of people){
      const chase=id===it;
      const tint=chase?(grace>0?SUN:VERMILION):AQUA;
      const radius=chase?0.83+0.08*Math.sin(clock*6):0.66;
      rings.place(p.x,floor,p.z,radius,1,radius,0,tint);
      if(chase)rings.place(p.x,floor,p.z,0.54,1,0.54,0,tint);
      if(chase && p!==player){
        const h=3.87+0.08*Math.sin(clock*4);
        for(const s of [-1,1])lines.place(p.x+s*0.141,p.y+h,p.z,0.14,0.41,0.14,0,tint,-s*0.72);
      }
    }
    if(focus){
      const yaw=Math.atan2(focus.x-player.x,focus.z-player.z);
      const x=player.x+Math.sin(yaw)*2.72,z=player.z+Math.cos(yaw)*2.72;
      chevron(lines,x,floor+0.02,z,yaw,1.12,danger?WHITE:VERMILION);
    }
    lines.flush();rings.flush();
  }
  function press(){
    if(!spot || !state.action)return false;
    reset();
    return true;
  }
  function update(dt){
    clock+=dt;
    const room=social.getState(),you=room.id,game=room.tag;
    if(room.status!=='online'){stop();notify('Tag ended when the room disconnected.');return;}
    if(!game || game===initial){
      if(clock>6){stop();notify('Could not enter tag. Rejoin your room and try again.');}
      return;
    }
    const entry=game.players.find(p=>p.id===you);
    if(!entry){stop();notify('You left the tag arena.');return;}
    if(!spot){spot=tagSpot(entry.slot);reset();}
    const seconds=Math.max(0,performance.now()/1000-game.received);
    const grace=Math.max(0,game.cooldown-seconds);
    const people=[];
    let focus=null,nearest=Infinity;
    for(const item of game.players){
      const p=item.id===you?player:room.peers.find(q=>q.id===item.id);
      if(!p || p.indoor)continue;
      people.push({id:item.id,p});
      if(p===player || !insideTag(p))continue;
      const d=Math.hypot(p.x-player.x,p.z-player.z);
      if(d<nearest && (item.id===game.it || game.it===you)){focus=p;nearest=d;}
    }
    const youAreIt=game.it===you;
    const n=game.players.length;
    const countdown=Math.max(0,game.remaining-seconds);
    state.score=entry.score;
    state.phase=game.phase==='playing'?'playing':'ready';
    state.remaining=state.phase==='playing'?countdown:TAG.seconds;
    state.time=TAG.seconds-state.remaining;
    state.progress=state.time/TAG.seconds;
    state.action='';
    if(game.phase==='result'){
      const won=entry.score===Math.max(...game.players.map(p=>p.score));
      if(won)streamers.start(player.x,1.2,player.z);
      finish({detail:state.score+' safe seconds',hint:won?'Top score in the room!':'Round complete.'});
      return;
    }
    if(game.phase==='waiting'){
      state.hint='Ask a friend in this room to start Campus tag.';
      state.detail='Waiting for a second player';
    }else if(game.phase==='countdown'){
      state.detail='Starting in '+Math.ceil(countdown);
      state.hint=youAreIt?'You’re it. Run up to a friend.':'Stay clear of the red player.';
    }else{
      // Only a confirmed transfer involving this client counts. A
      // holder leaving the room can also reassign "it" on the server.
      if(previousIt && previousIt!==game.it){
        if(youAreIt)notify('You’re it!');
        else if(previousIt===you)notify('Tagged! Run away.');
        if(feedback&&(youAreIt||previousIt===you)&&game.players.some(p=>p.id===previousIt)){
          const {x,z,vx=0,vz=0}=player,pace=Math.min(1,Math.hypot(vx,vz)/7);
          feedback({kind:'skill',surface:'grass',x,z,y:TAG.floor,ground:TAG.floor,vx,vy:0,vz,
            force:pace,quality:youAreIt?0:.4+.6*pace,result:youAreIt?'miss':'clean',
            label:youAreIt?'Caught':'Tag'});
        }
      }
      state.detail=youAreIt?'You’re it':(focus?.name??'A friend')+' is it';
      const distance=focus?' · '+Math.round(nearest)+' m':'';
      state.detail+=distance;
      state.hint=grace>0?'No tags for '+grace.toFixed(1)+' s':youAreIt?'Run up to another player.':'Avoid the red player. Each safe second earns a point.';
    }
    previousIt=game.it;
    if(!insideTag(player)){
      state.hint='Get inside the circle within five seconds.';
      state.action='Return to arena';
      focus=TAG;
    }
    draw(people,you,game.it,grace,focus);
  }
  function dispose(){
    social.setTag(false);
    rings.dispose();lines.dispose();streamers.dispose();
  }
  return {update,press,dispose,after:streamers.update};
}
