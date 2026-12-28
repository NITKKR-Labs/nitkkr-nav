import {Vector3} from 'three';
import {FOURS} from '../activities/fours.js';
import {$,icon,tool,duration,setText} from './common.js';
import {COURTS,fieldPoint} from '../campus/architecture/sports-layout.js';
import './match-replay.css';

export const replayHTML=()=>
  '<section id="match-replay" hidden aria-label="Match replay">'+
    '<canvas id="tactics" hidden aria-hidden="true"></canvas>'+
    '<div class="match-film-top"><div class="match-film-score glass"><span>'+icon('Film',16)+' Replay</span>'+
      '<b id="film-score"></b><time id="film-time"></time></div>'+
      tool('grab','Camera','Save this view (C)','glass')+tool('review/close','X','Back to full time (Esc)','glass')+'</div>'+
    '<div class="film-deck glass">'+
      '<div class="film-moment">'+tool('review/previous','ChevronLeft','Previous highlight')+
        '<button id="replay-event" data-act="review/repeat" aria-label="Replay this highlight"><small id="film-index"></small><strong id="film-event"></strong>'+icon('RotateCcw',15)+'</button>'+
        tool('review/next','ChevronRight','Next highlight')+
        '<span id="film-tip"></span></div>'+
      '<div class="film-timebar"><div id="film-spots"></div><input type="range" id="film-bar" aria-label="Match time" min="0" max="90" step=".001"></div>'+
      '<div class="film-actions">'+
        tool('review/play','Pause','Pause replay (Space)','', 'id="film-pause"')+
        tool('review/back','ArrowLeft','Step back (Left arrow)','film-step')+
        tool('review/ahead','ArrowRight','Step forward (Right arrow)','film-step')+
        '<button id="film-angle" title="Change camera (V)" data-act="review/angle">'+icon('Video',17)+'<span id="film-cam"></span></button>'+
        '<button id="film-speed" title="Change playback speed" data-act="review/speed"></button>'+
        '<button class="film-clean" title="Hide controls (U)" data-act="hud">'+icon('EyeOff',17)+'<span>Hide controls</span></button>'+
      '</div></div></section>';

// Project recorded positions through the very same camera that draws the
// overview. Keep the tactical layer out of the 3D frame and saved photos.
function chalk(canvas,camera,replay,s){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const scale=Math.min(2,window.devicePixelRatio||1);
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.lineCap=ctx.lineJoin='round';
  const team=['#82ceff','#ffac51'];
  const v=new Vector3();
  const place=p=>{
    const world=fieldPoint(COURTS.football,p.x,p.z);
    v.set(world.x,COURTS.football.surfaceY+(p.y??.25),world.z).project(camera);
    return [(1+v.x)*.5*w,(1-v.y)*.5*h];
  };
  // The tiny game has temporary goals and cones in the larger ground.
  // Outline its actual boundaries on the tactics view only.
  const {minX:L,maxX:R,minZ:N,maxZ:S,x:centre,z:half}=FOURS;
  const boundary=[[L,N],[R,N],[R,S],[L,S]].map(([x,z])=>place({x,z,y:0}));
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.moveTo(...boundary[0]);
  for(let k=1;k<4;k++)ctx.lineTo(...boundary[k]);
  ctx.closePath();ctx.fillStyle='#08191577';ctx.fill('evenodd');
  ctx.beginPath();ctx.moveTo(...boundary[0]);
  for(let k=1;k<4;k++)ctx.lineTo(...boundary[k]);
  ctx.closePath();ctx.strokeStyle='#eff6ff89';ctx.lineWidth=1.1;ctx.stroke();
  ctx.beginPath();ctx.moveTo(...place({x:L,z:half,y:0}));ctx.lineTo(...place({x:R,z:half,y:0}));
  ctx.setLineDash([4,6]);ctx.strokeStyle='#eff6ff55';ctx.stroke();ctx.setLineDash([]);
  for(const [z,side] of [[N,0],[S,1]]){
    ctx.beginPath();ctx.moveTo(...place({x:centre-FOURS.goalWidth/2,z,y:0}));
    ctx.lineTo(...place({x:centre+FOURS.goalWidth/2,z,y:0}));
    ctx.lineWidth=2.5;ctx.strokeStyle=team[side];ctx.stroke();
  }
  const trail=[];
  // Stop the trail at the last restart. A ball never travels from a
  // finished goal to halfway along an artificial diagonal.
  if(s.phase!=='restart'&&s.phase!=='ready'){
    trail.push(s);
    for(let i=1;i<=24&&replay.time-i/14>=replay.first;i++){
      const prev=trail.at(-1),old=replay.sample(replay.time-i/14);
      if(prev.time-old.time>.2||Math.hypot(prev.ball.x-old.ball.x,prev.ball.z-old.ball.z)>3.1)break;
      trail.push(old);
      if(old.phase==='restart')break;
    }
  }
  if(trail.length>1)for(let i=0;i<=8;i++){
    const ball=i===8,at=f=>place(ball?f.ball:f.players[i]);
    const [x,z]=at(trail[0]),[endX,endZ]=at(trail.at(-1));
    const stroke=ball?'#ffffff':team[i>>2];
    const fade=ctx.createLinearGradient(x,z,endX,endZ);
    fade.addColorStop(0,stroke);fade.addColorStop(1,stroke+'00');
    ctx.lineWidth=ball?3:1.7;ctx.strokeStyle=fade;
    ctx.beginPath();ctx.moveTo(x,z);
    for(let j=1;j<trail.length;j++)ctx.lineTo(...at(trail[j]));
    ctx.stroke();
  }
  for(const p of s.players){
    const [x,y]=place(p);
    ctx.beginPath();ctx.arc(x,y,Math.min(10,Math.max(5,w*.011)),0,2*Math.PI);
    ctx.strokeStyle=team[p.team];ctx.lineWidth=2;ctx.stroke();
  }
  const [x,y]=place(s.ball);
  ctx.beginPath();ctx.arc(x,y,4.4,0,2*Math.PI);
  ctx.fillStyle='#f6faff';ctx.fill();
  ctx.strokeStyle='#392e17';ctx.lineWidth=1.8;ctx.stroke();
}

export function replayHUD(r){
  const root=$('match-replay'),bar=$('film-bar'),tactics=$('tactics'),spots=$('film-spots');
  const play=$('film-pause'),entry=$('replay-entry'),controller=r.activities.football;
  const report=$('match-report');
  let prev=null,frame='',playing=false,chapter=-1,summary=null;
  function stats(replay){
    const available=!!replay?.ready;
    report.hidden=entry.hidden=!available;
    if(!available){
      if(summary){report.replaceChildren();summary=null;}
      return;
    }
    if(replay===summary)return;
    summary=replay;
    const badge=(team,key)=>{
      const value=document.createElement('b');
      value.className=team?'amber':'blue';
      value.textContent=replay.counts[team][key];
      return value;
    };
    const first=controller.stats().me>=4?1:0;
    report.replaceChildren(...['passes','shots','saves'].map(key=>{
      const col=document.createElement('span');
      const title=document.createElement('small');
      title.textContent=key;
      col.append(title,badge(first,key),document.createTextNode(' · '),badge(1-first,key));
      return col;
    }));
    if(replay.first>1.5){
      const note=document.createElement('small');
      note.textContent='Plays since you joined at '+duration(replay.first);
      report.append(note);
    }
  }
  bar.addEventListener('input',()=>controller.replay?.seek(bar.valueAsNumber));
  function update(rendered=false){
    const replay=controller.replay;
    const active=!!replay?.active;
    if(entry.hidden===!!replay?.ready||summary&&summary!==replay)stats(replay);
    if(root.hidden===active){
      root.hidden=!active;
      document.body.classList.toggle('reviewing',active);
      if(!active){prev=null;frame='';tactics.hidden=true;tactics.width=tactics.height=0;return;}
    }
    if(!active)return;
    if(prev!==replay){
      prev=replay;
      playing=null;chapter=-1;
      bar.min=replay.first;bar.max=replay.last;
      spots.replaceChildren(...replay.chapters.map(m=>{
        const node=document.createElement('i');
        node.style.left=100*(m.time-replay.first)/(replay.last-replay.first)+'%';
        node.className=m.type;
        return node;
      }));
    }
    if(playing!==replay.playing){
      playing=replay.playing;
      play.title=(playing?'Pause':'Play')+' replay (Space)';
      play.setAttribute('aria-label',play.title);
      play.innerHTML=icon(playing?'Pause':'Play',19);
    }
    const s=controller.replayState;
    if(!s)return;
    const t=replay.time;
    setText($('film-time'),duration(t)+'.'+Math.floor(t*10)%10);
    setText($('film-score'),s.score[0]+' – '+s.score[1]);
    setText($('film-speed'),replay.speed+'×');
    setText($('film-cam'),replay.camera);
    if(chapter!==replay.chapter){
      chapter=replay.chapter;
      const label=replay.moment.label;
      setText($('film-index'),(chapter+1)+' / '+replay.chapters.length);
      setText($('film-event'),label);
      setText($('film-tip'),replay.moment.hint);
      $('replay-event').title='Replay '+label+' at '+duration(replay.moment.time);
      [...spots.children].forEach((node,i)=>node.classList.toggle('current',chapter===i));
    }
    bar.value=t;
    tactics.hidden=replay.camera!=='Tactics';
    const projection=r.camera.projectionMatrix.elements;
    const key=t+'/'+window.innerWidth+'/'+window.innerHeight+'/'+replay.cut+'/'+projection[0]+'/'+projection[5];
    // Commands refresh labels immediately. A camera cut becomes real
    // only after the next draw. Never cache the outgoing projection.
    if(rendered&&!tactics.hidden&&frame!==key){frame=key;chalk(tactics,r.camera,replay,s);}
  }
  return {update};
}
