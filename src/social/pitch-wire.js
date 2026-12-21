// The room carries phase, score, poses, ball and discrete audio cues. A
// controller never supplies a player index, game clock, goal or ball pose.
export const PITCH_HZ=20;
const actions=[null,'pass','shoot','call','tackle'];
const poses=[null,'instep','trap','coach','watch','applaud'];
const q=(n,f=100)=>Math.round(n*f);
const index=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;

// A keeper's save uses the same integer slot as a regular pose. The
// high digits carry contact coordinates in centimetres and the visual
// turn in milliradians. The largest code is below 2^44. An older client
// sees an unknown pose, keeping the frame layout and live play intact.
const parry=poses.length;
const quantize=(n,size)=>Math.max(0,Math.min(size-1,n));
function poseCode(p){
  if(!p)return 0;
  const t=q(p.phase,1000);
  if(p.kind==='parry'){
    if(t===0&&p.turn===0)return parry*1001;
    const x=quantize(q(p.lateral)+60,121);
    const y=quantize(q(p.height),181);
    const z=quantize(q(p.depth),61);
    const turn=quantize(q(p.turn,1000)+3142,6285);
    return (parry+1+x+121*(y+181*(z+61*turn)))*1001+t;
  }
  const k=poses.indexOf(p.kind);
  return k>0?k*1001+t:0;
}
function readPose(code){
  const k=Math.floor(code/1001),phase=code%1001/1000;
  if(k<parry)return poses[k]?{kind:poses[k],phase}:null;
  if(k===parry)return {kind:'parry',phase:0,lateral:0,height:1,depth:.55,turn:0};
  let v=k-parry-1;
  if(v>=121*181*61*6285)return null;
  const lateral=(v%121-60)/100;
  v=Math.floor(v/121);
  const height=v%181/100;
  v=Math.floor(v/181);
  const depth=v%61/100,turn=(Math.floor(v/61)-3142)/1000;
  return {kind:'parry',phase,lateral,height,depth,turn};
}

export function packInput({x=0,z=0,run=false,action=null}={}){
  const i=actions.indexOf(action);
  if(!Number.isFinite(x)||!Number.isFinite(z)||i<0||typeof run!=='boolean')return null;
  const f=127/Math.max(1,Math.hypot(x,z));
  return [q(x,f),q(z,f),i*2+Number(run)];
}

export function readInput(cmd){
  if(!Array.isArray(cmd)||cmd.length!==3)return null;
  const [x,z,mode]=cmd;
  if(!Number.isInteger(x)||!Number.isInteger(z)||!index(x+127,255)||!index(z+127,255)||!index(mode,2*actions.length))return null;
  const n=Math.max(127,Math.hypot(x,z));
  return {x:x/n,z:z/n,run:!!(mode&1),action:actions[mode>>1]};
}

// Snapshot positions and speeds in centimetres, angles in milliradians,
// action phases in thousandths. Arrays omit repeated keys, IDs and teams.
// Slot assignments are sent separately, only when the lineup changes.
export function packFrame(state){
  const {ball:b,score,owner,phase,team,starter,restart,players,time,remaining}=state;
  const frame=[q(time,1000),q(remaining,1000),phase,owner,team,starter,restart,score[0],score[1],
    q(b.x),q(b.y,1000),q(b.z),q(b.vx),q(b.vy),q(b.vz)];
  for(const p of players){
    frame.push(q(p.x),q(p.z),q(p.yaw,1000),q(p.speed),q(p.phase,1000),q(p.stamina),
      poseCode(p.workout));
  }
  return frame;
}

export function readFrame(f){
  if(!Array.isArray(f)||f.length!==71||!['ready','play','restart','goal','done'].includes(f[2]))return null;
  for(let i=0;i<f.length;i++){
    if(i!==2&&i!==6&&!Number.isSafeInteger(f[i]))return null;
  }
  const players=[];
  for(let id=0;id<8;id++){
    const i=15+id*7;
    players.push({id,team:id>>2,x:f[i]/100,z:f[i+1]/100,yaw:f[i+2]/1000,
      speed:f[i+3]/100,phase:f[i+4]/1000,stamina:f[i+5]/100,
      workout:readPose(f[i+6])});
  }
  return {time:f[0]/1000,remaining:f[1]/1000,phase:f[2],owner:f[3],team:f[4],starter:f[5],
    restart:f[6],score:[f[7],f[8]],ball:{x:f[9]/100,y:f[10]/1000,z:f[11]/100,
      vx:f[12]/100,vy:f[13]/100,vz:f[14]/100},players};
}
