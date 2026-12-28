import {createWorkout,exerciseAt,poolEdge} from './fitness.js';
import {createFootball} from './football.js';
import {createKeepUps,nearKeepUps} from './keep-ups.js';
import {Group} from 'three';
import {createShootout,watchCourt} from './shootout.js';
import {createCricket,nearCrease} from './cricket.js';
import {createTrack} from './track.js';
import {createTag} from './tag.js';
import {createTableGame} from './table-game.js';

export {createTable} from './table.js';
export const TABLE_TENNIS=Object.freeze({id:'tabletennis',name:'Table tennis',description:'One-minute rally'});

export const ACTIVITIES = Object.freeze([
  {id:'first-touch',sport:'football',name:'First touch',description:'Six passes'},
  {id:'fours',sport:'football',name:'4v4 match',description:'90 seconds'},
  {id:'football',sport:'football',name:'Penalties',description:'Beat the keeper'},
  {id:'keep-ups',sport:'football',name:'Keep-ups',description:'Keep the ball in the air'},
  {id:'room-football',sport:'football',name:'Play with friends',description:'Room match'},
  {id:'basketball',name:'Basketball',description:'Five shots around the arc'},
  {id:'cricket',name:'Cricket',description:'Bat for one over'},
  {id:'swimming',name:'Swim laps',description:'Two timed lengths'},
  {id:'pool',name:'Free swim',description:'No timer'},
  {id:'circuit',name:'Gym circuit',description:'Pull-ups, jumping jacks and squats'},
  {id:'treadmill',name:'Treadmill',description:'Five speeds in one minute'},
  {id:'track',name:'Track',description:'Run a timed lap'},
  {id:'tag',name:'Campus tag',description:'One minute with friends'},
]);

const blank=()=>({
  id:null,name:'',phase:'idle',hint:'',action:'',aim:false,power:0,target:0,
  display:null,unit:'',charge:0,tolerance:0,score:0,time:0,remaining:0,progress:0,detail:'',attempt:0,total:0,
});

export function createActivities(options){
  const {social,scene,notify=()=>{},onChange=()=>{}}=options;
  const state=blank();
  const football=createFootball(options);
  const spectator=watchCourt({...options,state});
  const root=new Group();
  root.name='Campus activities';
  let current=null, settings={}, sinceChange=0, lastDisplay='';
  function change(force=false){
    // Keep the power marker fluid. A clock only needs tenths, and inactive
    // games register no callbacks at all.
    const next=[state.phase,state.action,state.hint,state.detail,state.attempt,state.score].join('|');
    if(!force && next===lastDisplay && sinceChange<(state.power>0||state.charge>0?1/30:0.1))return;
    lastDisplay=next;
    sinceChange=0;
    onChange(state);
  }
  function stop(){
    if(!state.id)return false;
    current?.dispose();
    current=null;
    root.removeFromParent();
    root.clear();
    root.position.set(0,0,0);
    root.rotation.set(0,0,0);
    Object.assign(state,blank());
    options.onRound?.(null,null);
    change(true);
    return true;
  }
  function finish({hint,detail}){
    Object.assign(state,{phase:'result',hint,detail,aim:false,power:0,charge:0,target:0,progress:1,remaining:0,action:'Play again'});
    // Room matches own their scores. Keep-ups records a personal best locally.
    if(!['tag','fours','room-football','keep-ups'].includes(state.id))social.submitResult({game:state.id,time:state.time,score:state.score});
    change(true);
  }
  function start(id,config={}){
    const table=id===TABLE_TENNIS.id;
    const activity=table?TABLE_TENNIS:ACTIVITIES.find(a=>a.id===id);
    if(!activity)return false;
    // Rejoining a live room would forfeit the local slot, while the clock,
    // teammates and score would keep running. Rematches open at full time.
    if(id==='room-football'&&state.id===id&&state.phase!=='result')return false;
    const space=table?(config.space||social.getState().indoor):(id==='circuit'||id==='treadmill')?config.space||0:0;
    if(id==='treadmill'&&(!space||!config.station))return false;
    if(table && !space){notify('Enter a games room to play table tennis.');return false;}
    if(id==='room-football'&&social.getState().status!=='online'){
      notify('Join a room to play with friends.');return false;
    }
    if(id==='tag' && social.getState().status!=='online'){
      notify('Join a room with a friend to play tag.');
      return false;
    }
    stop();
    spectator.clear();
    settings={...config,space};
    options.onRound?.(id,settings);
    Object.assign(state,{id,name:activity.name,phase:'ready'});
    scene.add(root);
    const workout=['swimming','pool','circuit','treadmill'].includes(id);
    const create=football.playable(id)?football.start:id==='keep-ups'?createKeepUps:
      id==='cricket'?createCricket:workout?createWorkout:table?createTableGame:
      id==='tag'?createTag:id==='track'?createTrack:createShootout;
    try{
      current=create({...options,notify,root,state,finish,stop,settings});
    }catch(error){
      stop();
      notify('Could not start '+activity.name+'.');
      console.warn('Campus activity failed to start',error);
      return false;
    }
    change(true);
    return true;
  }
  function press(){
    if(football.replay?.active)return football.replay.command('play');
    if(state.phase==='result')return start(state.id,settings);
    if(!current?.press?.())return false;
    change(true);return true;
  }
  function release(){
    if(!current?.release?.())return false;
    change(true);return true;
  }
  // Some activities replace the walking capsule for both camera modes.
  // Apply the pose before frustum selection, visibility and reflections.
  function drive(dt,indoor,paused){
    if(!current?.drive)return false;
    if((indoor||0)!==settings.space){stop();return false;}
    current.drive(options.impactTime?.(dt,state.id,paused)??dt,paused);
    sinceChange+=dt;
    if(!paused)change();
    return true;
  }
  function offer(p){
    if(state.id||p.y>.48||!p.onGround)return;
    if(nearKeepUps(p))return {title:'Play keep-ups',icon:'Football',id:'keep-ups'};
    const training=football.suggestion();
    if(training)return training;
    if(nearCrease(p))return {title:'Bat for one over',icon:'Cricket',id:'cricket'};
    const station=exerciseAt(p);
    if(station)return {title:'Start gym circuit',icon:'Activity',id:'circuit',options:{first:station.kind}};
    const spot=poolEdge(p);
    if(spot)return {title:'Get in the pool',icon:'Waves',id:'pool',options:{entry:spot}};
  }
  function update(dt,{indoor=false,paused=false}={}){
    football.update(dt,indoor,paused,state.id);
    // Replay keeps the match id. A visitor can also be watching a room
    // game on foot, without a local game id.
    const lines=options.field?.uniforms?.uSportsPlay;
    if(lines)lines.value=state.id==='track'?2:state.id==='football'||state.id==='first-touch'?1:
      state.id==='fours'||state.id==='room-football'||social.pitch?.status==='spectating'?3:0;
    if(current?.drive)return;
    if(!current){spectator.update(dt,indoor);return;}
    if((indoor||0)!==settings.space){stop();return;}
    current.eyeOnTable?.();
    // A shared tag round runs on the room clock even while a player opens a map.
    if(paused && state.id!=='tag')return;
    if(state.phase==='result'){current.after?.(dt);return;}
    sinceChange+=dt;
    current.update(options.impactTime?.(dt,state.id,paused)??dt);
    if(current && state.phase!=='result')change();
  }
  return {
    getState:()=>state,football,drive,offer,get controlsBody(){return !!current?.drive;},
    get model(){return current?.model;},
    start,stop,retry:()=>start(state.id,settings),
    press,release,update,dispose:()=>{stop();spectator.dispose();football.dispose();},
  };
}
