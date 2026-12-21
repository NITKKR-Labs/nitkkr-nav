// Executed in an isolated browser tab. Each shot is captured from the live
// WebGL drawing buffer. The only 2D work is typesetting chapter titles.
export async function installCamera(fps){
  const a=window.__tg;
  await a.field.materialsReady;
  await Promise.all(['520 84px Newsreader','italic 470 84px Newsreader']
    .map(font=>document.fonts.load(font)));
  const layer=document.createElement('canvas');
  const {width,height}=a.canvas;
  layer.width=width;layer.height=height;
  const pen=layer.getContext('2d',{alpha:false});
  const scale=width/1440,H=height/scale;
  const dt=1/fps;
  const sat=t=>Math.min(Math.max(0,t),1);
  const smooth=x=>(x=sat(x),x*x*(3-2*x));
  const angle=180/Math.PI;
  let active=null,sceneTime=0,cues=[],record=false,inside=null,last=-1,at=0;
  a.social.setStudent(true);a.social.setCrowd(true);
  const sound=a.ui.sound;
  sound.cue=(key,amount,pan,delay)=>{
    if(record)cues.push([sceneTime,key,amount??1,pan??0,delay??0]);
  };
  function title(s,frame){
    const opening=s.opening,t=frame/fps,left=(s.count-1-frame)/fps;
    const names={real:'Realism',anime:'Anime',storybook:'Storybook'};
    const style=s.styles?.[Math.floor(frame*s.styles.length/s.count)];
    if(!(s.title||opening||s.closing||style))return;
    const fade=smooth((t+.04)/.32)*smooth((left+.04)/.26);
    if(fade<=0)return;
    pen.save();pen.scale(scale,scale);pen.globalAlpha=fade;
    const g=pen.createRadialGradient(122,H-78,45,125,H-67,opening?868:587);
    g.addColorStop(0,'rgba(3,17,22,.72)');g.addColorStop(.58,'rgba(5,14,15,.27)');g.addColorStop(1,'rgba(7,15,22,0)');
    pen.fillStyle=g;pen.fillRect(0,0,1440,H);
    const size=opening?88:s.closing?55:46;
    const baseline=H-54-8*fade;
    pen.letterSpacing='-1.2px';pen.fillStyle='#fffdf2';
    pen.font='490 '+size+'px Newsreader';
    if(opening||s.closing){
      pen.fillText('NIT',61,baseline);
      const w=pen.measureText('NIT').width;
      pen.font='italic 470 '+size+'px Newsreader';
      pen.fillText('Kurukshetra',76+w,baseline);
    }else pen.fillText(names[style]||s.title,62,baseline);
    pen.restore();
  }
  function route(s,frame){
    if(s.mode==='pass')return null;
    const t=frame/(s.count-1),k=.76*t+.24*smooth(t);
    const [x,z,y,turn,pitch,fov]=s.from.map((p,i)=>p+k*(s.to[i]-p));
    if(s.relative){
      const yaw=inside.turn/angle;
      return {x:inside.x+x*Math.cos(yaw)+z*Math.sin(yaw),
        z:inside.z+x*Math.sin(yaw)-z*Math.cos(yaw),y:inside.y+y,turn:inside.turn+turn,
        pitch:inside.pitch+pitch,fov};
    }
    return {x,z,y,turn,pitch,fov};
  }
  function setup(s){
    record=false;cues=[];active=s;sceneTime=0;last=-1;
    a.activities.stop();
    if(a.indoor.key)a.indoor.leave();
    a.view=null;
    a.setThird(s.mode==='pass'||s.mode==='receive');
    a.climate.pass(0);a.climate.calendar(s.date||'2026-04-27');
    a.climate.theme(s.theme||'native');a.climate.weather(s.weather||'clear');a.climate.hour(s.hour);
    if(s.art)a.climate.art(s.art,1);
    if(s.room){
      if(!a.indoor.enter(s.room.id,s.room))throw Error('Missing room '+s.id);
      for(let i=0;i<7;i++)a.tick(dt);
      const c=a.camera;
      inside={...c.position,turn:-c.rotation.y*angle,pitch:c.rotation.x*angle};
    }
    if(['pass','receive'].includes(s.mode)){
      a.ui.play('first-touch');
      a.activities.press();
      for(let i=0;i<760&&a.activities.model.state.phase!=='weight';i++)a.activities.drive(1/60,0,false);
      if(a.activities.model.state.phase!=='weight')throw Error('No lesson');
      if(s.mode==='pass')a.activities.press();
    }
    a.view=route(s,0);
    if(s.at){
      // First score for seed 1 in Chromium. Run every physics step and
      // check the outcome in the take. No positions or scores are injected.
      if(!at){a.tick(1/120);at=1}
      const target=Math.round(s.at*120);
      if(at>target)throw Error('Capture the football shots in order');
      while(at<target){
        const h=Math.min(2,target-at);
        a.activities.football.update(h/120,0,false);
        at+=h;
      }
    }else{
      for(let i=0;i<4;i++)a.tick(dt);
      for(let i=0;i<Math.round((s.training||0)*60);i++)a.activities.football.update(1/60,0,false);
    }
    record=true;
    return {inside:s.relative?inside:null,quality:a.frame.stats.calls};
  }
  function frame(n){
    const s=active;
    for(let k=last+1;k<=n;k++){
      sceneTime=k/fps;
      if(s.mode==='pass'){
        const m=a.activities.model.state;
        if(m.phase==='charge'&&m.power>=m.target-.015)a.activities.release();
      }
      if(s.styles?.length&&k%(s.count/s.styles.length)===0)
        a.climate.art(s.styles[k*s.styles.length/s.count],1);
      a.view=route(s,k);
      if(k===n||s.mode){a.tick(dt*(s.rate??1));if(s.at)at+=120*dt*(s.rate??1)}
      else if(s.training)a.activities.football.update(dt,0,false);
    }
    last=n;
    if(s.mode==='goal'&&n===s.count-1&&a.activities.football.stats().ambient!=='goal')
      throw Error('Goal timing changed. Check tools/football-impacts.mjs');
    if(s.mode==='pass'&&n===s.count-1&&a.activities.model.state.score!==3)
      throw Error('Expected a clean pass');
    pen.drawImage(a.canvas,0,0);
    title(s,n);
    return layer.toDataURL('image/jpeg',.976).split(',')[1];
  }
  window.take={setup,frame,finish:()=>{
    record=false;
    if(active.mode==='goal'){
      for(let i=0;i<40*60;i++)a.activities.football.update(1/60,0,false);
    }
    return cues;
  }};
}

