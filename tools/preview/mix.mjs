// Original 22-bar instrumental and production mix. The recorded cues use
// the same field audio generator as live matches. No external sound files.
import {mkdirSync,writeFileSync,readFileSync,renameSync,copyFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {shots,fps} from './shots.mjs';
import {fieldClip,pitchSounds} from '../../src/experience/pitch-sound.js';
const dir=process.env.SHOTS||'.cache/reel';
const beat=15/fps,rate=24000;
const seconds=shots.reduce((n,s)=>n+s.count,0)/fps;
const samples=seconds*rate;
const stem=()=>[new Float32Array(samples),new Float32Array(samples)];
const [L,R]=stem(),[dryL,dryR]=stem();
const tau=2*Math.PI, pitch=n=>440*2**((n-69)/12);
const clamp=x=>Math.min(1,Math.max(0,x));
const line=(t,a,b)=>clamp((t-a)/(b-a));
const env=(t,start,end,rise,tail)=>line(t,start,start+rise)*line(t,end,end-tail);
let state=62184;
const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
function add(sec,duration,level,pan,voice,dry=false){
  const a=dry?dryL:L,b=dry?dryR:R;
  const from=Math.round(sec*rate),n=Math.round(duration*rate);
  const l=level*Math.sqrt(.5-.5*pan),r=level*Math.sqrt(.5+.5*pan);
  for(let j=0;j<n&&j+from<samples;j++){
    const v=voice(j/rate,j)*clamp(j/42)*clamp((n-j)/180);
    if(from+j<0)continue;
    a[from+j]+=l*v;b[from+j]+=r*v;
  }
}
function bell(at,n,level,pan,duration=2.8){
  // A felt hammer and three softly detuned strings. Higher overtones decay first.
  const freq=tau*pitch(n);
  let noise=0;
  add(at*beat,duration,level,pan,t=>{
    const p=t*freq;
    noise+=.27*(random()-.5-noise);
    return (.55*Math.sin(p)+.255*Math.sin(p*1.00152)+.195*Math.sin(p*.99859))*
      Math.exp(-1.63*t)*clamp(t/.011)
      +(.28*Math.sin(2.002*p)+.12*Math.sin(3.009*p))*Math.exp(-3.95*t)*clamp(t/.007)
      +(.048*Math.sin(5.021*p)+.094*Math.sin(p*.499)+noise*.15)*Math.exp(-11.4*t);
  });
}
function string(at,n,pan,level){
  const freq=tau*pitch(n);
  add(at*beat,3.17,level,pan,t=>{
    const p=t*freq,phase=Math.sin(t*4.6)*.28;
    return env(t,0,3.17,.45,.94)*(.53*Math.sin(p+phase)+.43*Math.sin(p*1.0027-phase)
      +.14*Math.sin(p*2.0015)+.055*Math.sin(3*p-phase));
  });
}
function bass(at,n,level,duration){
  const f=tau*pitch(n);
  add(at*beat,beat*duration,level,0,t=>{
    const p=f*t-.052*Math.exp(-36*t);
    return env(t,0,beat*duration,.035,.24)*Math.exp(-t*.55)*(.84*Math.sin(p)+.29*Math.sin(p*2)+.082*Math.sin(p*3));
  });
}
function skin(at,hz,gain,pan){
  let l=0;
  add(at*beat,.56,gain,pan,t=>{
    l+=.45*(random()-.5-l);
    const p=tau*(hz*t+(1-Math.exp(-29*t))*Math.min(1.4,hz*.009));
    return Math.exp(-10*t)*(.89*Math.sin(p)+.22*Math.sin(p*2.01))+l*Math.exp(-76*t)*.74;
  });
}
function brush(at,level,pan){
  let l=0;
  add(at*beat,.18,level,pan,t=>{
    const w=random()*2-1;
    l+=.66*(w-l);
    return (w-l)*Math.exp(-35*t)*clamp(t/.009);
  });
}
// D major. Open fifths give the dolly shots space. The answering theme
// moves up an octave for the grounds and rests during the finish.
const D=[38,57,62,64,66,69],B=[35,54,57,62,66,73];
const G=[31,55,59,62,66,69],A=[33,52,57,61,64,71],E=[40,55,59,62,66,71];
const harmony=[D,D,G,A,B,G,D,A,G,D,E,A,B,G,D,A,B,G,E,A,G,D];
for(const [i,h] of harmony.entries()){
  const start=i*4,amp=i<2?.73:i===16?.33:i>16?.83:1;
  for(let j=1;j<=4;j++)string(start+.024*j,h[j],(j-2.5)*.41,.039*amp);
  bass(start,h[0],amp*.146,3.32);
  if(i>1&&i<16)bass(start+3,h[0]+(i%3?7:12),.082,1.02);
  if(i!==16){
    for(const [j,t] of [0,.75,1.5,2.5,3.5].entries()){
      if((i<2||i>=17)&&j%2)continue;
      const voice=[1,3,2,4,3][j];
      bell(start+t+(random()-.5)*.026,h[voice],(.094-.009*j)*amp,(j%2?.36:-.38)+.14*random(),1.97);
    }
  }
  if(i>=2&&i<16||i===19||i===20){
    const power=(i<6?.57:i<10?.78:1)*(i===15?.64:1);
    for(let j=0;j<8;j++)brush(start+.5*j+(j%2?.025:0),power*(j%2?.058:.032),Math.sin(j*3.14/4)*.48);
    skin(start+.015,59,.18*power,.02);
    skin(start+1.019,301,.061*power,.27);
    skin(start+2.52,96,.093*power,-.18);
    if(i>8&&i<15)skin(start+2,55,.132,0);
    skin(start+3.014,193,.088*power,-.24);
    if(i%2)skin(start+3.77,295,.057*power,.21);
  }
}
for(const [at,n,dyn=1] of [
  [.2,69],[1.5,74],[2,76,.65],[3,78],[5,76],[6,74,.75],[7.5,69,.8],
  [9,71],[10.5,69,.62],[11.5,66,.8],[12.5,64],[14,69],[15.5,73,.74],
  [16,74],[17.5,78],[18,81],[19.5,78,.67],[20,76],[21,74],[23,71],
  [24,69],[25,76,.55],[26.5,78],[28,76],[30,69,.58],[31.75,71,.72],
  [32,74],[34.5,71],[35,69,.6],[36,74],[37.5,78],[38,81],[39.5,78],
  [40,83,.8],[41,81,.61],[42,78],[43,76],[44,76],[45.5,69],[47,73,.5],
  [48,74],[50.5,78],[51.5,76,.5],[52,74],[54,71,.6],[55.5,69],[56,69],
  [58,74],[59.5,78,.74],[60.5,76],[62,73,.66],[63,69,.55],
  [68.5,71,.75],[70,74],[71,78,.6],[72.5,76],[74,71,.65],[76,69],
  [77,73],[78,76],[79,81],[80,83],[81.5,81,.78],[82,78],[83,76,.65],[84,74]
])bell(at,n,.116*dyn,.18*Math.sin(at*5.1));


// A pair of short stereo echoes with high frequencies rolled off for space.
for(const [sec,vol] of [[.079,.085],[.168,.088],[.313,.13],[.46875,.072]]){
  const offset=Math.round(rate*sec);let left=0,right=0;
  for(let i=offset;i<samples;i++){
    left+=.38*(R[i-offset]-left);right+=.38*(L[i-offset]-right);
    L[i]+=left*vol;R[i]+=right*vol;
  }
}
// Soft stereo canopy ambience, an occasional two-syllable call and the
// shower are generated for the film separately from the football cues.
for(const dir of [-1,1]){
  let lo=0,hi=0;
  add(0,seconds,.15,dir,t=>{
    const x=random()-.5;
    lo+=.015*(x-lo);hi+=.64*(x-hi);
    const rain=env(t/beat,73.5,77.9,.89,.92);
    const leaf=env(t/beat,0,88,.55,4)*(.47+.12*Math.sin(t*1.9+dir));
    return lo*(leaf+rain)+hi*.35*rain;
  },true);
}
for(const at of [.64,2.44,6.1,11.31,16.22,27.18,33.2,42.51,71.02,72.83,77.54]){
  const hz=1440+random()*600,pan=1.55*(random()-.5);
  for(const [i,time] of [0,.089,.24].entries()){
    const duration=.13+random()*.06;
    add(at*beat+time,duration,.009+random()*.006,pan,t=>{
      const p=tau*(t*(hz+i*48)+109*t*Math.sin(t*15)+55*t*t+(.06*Math.sin(t*112)));
      return Math.sin(p)*env(t,0,duration,.036,.098);
    },true);
  }
}
let elapsed=0,used=0;
const program=[];
for(const shot of shots){
  const cues=JSON.parse(readFileSync(dir+'/'+shot.id+'.json','utf8'));
  for(const [sec,kind,gain,pan,delay] of cues){
    if(!pitchSounds.includes(kind))continue;
    const pcm=fieldClip(kind,rate);
    add(elapsed+sec+delay,pcm.length/rate,1.5*gain,pan,(_,j)=>pcm[j],true);
    used++;
  }
  elapsed+=shot.count/fps;
  program.push("file '"+shot.id+".mp4'");
}
const output=Buffer.alloc(4*samples);
let peak=0,power=0;
for(let i=0;i<samples;i++){
  const t=i/rate;
  const duck=1-.34*env(t/beat,43,71,2,3)-.51*env(t/beat,63.6,67.7,.8,1.6);
  for(const [k,v] of [L[i]*duck+dryL[i],R[i]*duck+dryR[i]].entries()){
    const sample=.92*Math.tanh(v*2.36)*env(t,0,seconds,.075,1.37);
    if(!Number.isFinite(sample))throw Error('Invalid sample '+i);
    peak=Math.max(peak,Math.abs(sample));power+=sample*sample;
    output.writeInt16LE(Math.round(sample*32766),i*4+2*k);
  }
}
writeFileSync(dir+'/score.pcm',output);
writeFileSync(dir+'/program.txt',program.join('\n')+'\n');
console.log({seconds,used,dBpeak:20*Math.log10(peak),dBrms:10*Math.log10(power/(samples*2))});
if(!process.env.AUDIO_ONLY){
  mkdirSync('preview',{recursive:true});
  const tmp=resolve(dir+'/campus.mp4');
  const px=process.env.WIDTH||'1440';
  const {error,status}=spawnSync('ffmpeg',['-v','error','-y','-threads','2','-f','concat','-safe','0',
    '-i',dir+'/program.txt','-f','s16le','-ar',String(rate),'-ac','2','-i',dir+'/score.pcm',
    '-vf','scale='+px+':-2:flags=lanczos','-c:v','libx264','-pix_fmt','yuv420p','-crf',process.env.CRF||'22.7',
    '-preset','medium','-threads','3','-movflags','+faststart','-c:a','aac','-b:a','160k',
    '-metadata','title=NIT Kurukshetra','-shortest',tmp],{stdio:'inherit'});
  if(status!==0)throw error||Error('Encoding failed');
  renameSync(tmp,'preview/Campus.mp4');
  for(const [id,name] of [['study','Library'],['through','Evening'],['lights','Practice']]){
    const clip=shots.find(s=>s.id===id);
    if(!clip)continue;
    const middle=String(Math.floor(clip.count/2)).padStart(3,'0');
    const frame=dir+'/'+id+'-'+middle+'.jpg';
    if(existsSync(frame))copyFileSync(frame,'preview/'+name+'.jpg');
  }
}
