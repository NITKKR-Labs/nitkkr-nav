// Browser integration test using only synthetic, local device input. The
// receiving page measures the signal at the output of the voice mixer.
import {chromium} from 'playwright-core';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createCampusServer} from '../server/index.mjs';

const temp=mkdtempSync(join(tmpdir(),'nav-voice-')),wave=join(temp,'probe.wav');
const rate=48000,length=rate*8,bytes=Buffer.alloc(44+length*2);
bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);
bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);
bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*2,28);bytes.writeUInt16LE(2,32);
bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(length*2,40);
for(let i=0;i<length;i++){
  const t=i/rate;
  const y=5500*Math.sin(Math.PI*2*(450*t+4*Math.sin(8*t)))*(.72+.27*Math.sin(18*t));
  bytes.writeInt16LE(Math.round(y),44+i*2);
}
writeFileSync(wave,bytes);

const out=process.env.SHOTS;
if(out)mkdirSync(out,{recursive:true});
const campus=process.env.CAMPUS_URL?null:createCampusServer(process.env.ROOT);
if(campus)await new Promise(resolve=>campus.server.listen(0,'127.0.0.1',resolve));
const base=campus?'http://127.0.0.1:'+campus.server.address().port+'/':new URL('/',process.env.CAMPUS_URL).href;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+wave,'--mute-audio',
    '--enable-gpu','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--disable-dev-shm-usage',
    '--enable-webgl','--disable-background-timer-throttling']});
const errors=[],pages=[];
async function open(phone){
  const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1096,height:715},
    hasTouch:phone,isMobile:phone,deviceScaleFactor:1});
  pages.push(p);
  await p.context().grantPermissions(['microphone'],{origin:base});
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200));});
  await p.addInitScript(({compat})=>{
    // GPS privacy transition only. No OS location or real coordinates.
    Object.defineProperty(navigator,'geolocation',{value:{watchPosition:()=>42,clearWatch(){}}});
    if(compat)Object.defineProperty(window,'AudioDecoder',{value:undefined});
    const probe=window.probe={requests:0,tracks:[],packets:0,bytes:0,codec:'',played:0,audible:0};
    const media=navigator.mediaDevices,get=media.getUserMedia.bind(media);
    media.getUserMedia=async constraints=>{
      if(constraints.video||!constraints.audio)throw Error('Voice must be audio only');
      probe.requests++;
      if(probe.denied)throw new DOMException('Denied','NotAllowedError');
      const stream=await get(constraints);
      probe.tracks.push(...stream.getTracks());
      if(probe.hold)await new Promise(r=>probe.resolve=r);
      return stream;
    };
    const send=WebSocket.prototype.send;
    WebSocket.prototype.send=function(text){
      const p=JSON.parse(text);
      if(p.type==='speech'){probe.codec=p.codec;probe.packets++;probe.bytes+=text.length;}
      if(p.type==='join')probe.room=this;
      return send.call(this,text);
    };
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(dest,...rest){
      if(this instanceof GainNode&&dest===this.context.destination){
        const a=this.context.createAnalyser(),samples=new Float32Array(1024);
        a.fftSize=1024;connect.call(this,a);
        const observe=setInterval(()=>{
          if(this.context.state==='closed'){clearInterval(observe);return;}
          a.getFloatTimeDomainData(samples);
          const r=Math.sqrt(samples.reduce((s,v)=>s+v*v,0)/samples.length);
          if(r>.002){probe.audible++;probe.lastSignal=performance.now();}
        },20);
      }
      return connect.call(this,dest,...rest);
    };
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(Math.abs(this.buffer?.duration-.06)<1e-5)probe.played++;
      return start.apply(this,args);
    };
  },{compat:!!process.env.PORTABLE&&phone});
  await p.goto(base+'?step&hud&nopad&dpr=1&quality=low');
  await p.waitForSelector('body.ready',{timeout:100000});
  await p.evaluate(()=>{const g=window.__tg;g.tick(.033);g.tick(.033);g.ui.open('social');});
  return p;
}
const click=(p,selector)=>p.locator(selector+':visible').first().click({timeout:6000});
const act=(p,action)=>click(p,'[data-act="'+action+'"]');
const snap=async(p,name)=>{
  if(out)await p.screenshot({type:'jpeg',quality:91,path:join(out,name+'.jpg')});
};
const wait=(p,fn)=>p.waitForFunction(fn,null,{timeout:8000});
const status=p=>p.evaluate(()=>{
  const {social}=window.__tg,v=social.voice;
  const {requests,packets,bytes,codec,tracks,played,audible}=probe;
  return {requests,packets,bytes,codec,played,audible,live:tracks.filter(t=>t.readyState==='live').length,
    mode:v.mode,people:v.count,issue:v.issue,room:social.getState().status};
});
async function enter(p,name,code=''){
  await p.locator('#alias').fill(name);
  if(code)await p.locator('#code').fill(code);
  await click(p,'#join-now');
  await wait(p,()=>window.__tg.social.getState().status==='online');
  return p.evaluate(()=>window.__tg.social.getState().room);
}
async function matchCheck(phone){
  for(const p of pages)await p.evaluate(()=>{
    const a=window.__tg;
    a.ui.play('room-football');
    window.drive=setInterval(()=>a.activities.drive(.033,0,false),33);
  });
  try{
    for(const p of pages)await wait(p,()=>window.__tg.social.pitch.scoreboard()?.players===2);
    for(const [width,height] of [[320,568],[768,358],[390,844]]){
      await phone.setViewportSize({width,height});
      await phone.evaluate(()=>{for(let i=0;i<4;i++)window.__tg.tick(.04);});
      await wait(phone,()=>{
        const s=window.__tg.social,kit=s.pitch.shirt(s.getState().peers[0].id);
        return kit&&document.querySelector('#voice-speaking span').textContent===kit;
      });
      const covered=await phone.evaluate(()=>{
        const rect=s=>document.querySelector(s)?.getBoundingClientRect();
        const label=rect('#voice-speaking');
        if(!label?.width||!rect('#voice-mic')?.width)return ['missing controls'];
        const radar=rect('#pitch-radar'),camera=rect('#walk-dock');
        if(radar?.width&&camera?.width&&radar.right>camera.left&&radar.bottom>camera.top&&
          radar.left<camera.right&&radar.top<camera.bottom)return ['radar and camera'];
        return ['#voice-mic','#challenge .points','#pitch-radar','#walk-dock'].filter(s=>{
          const b=rect(s);
          return b?.width&&b.left<label.right&&b.right>label.left&&b.top<label.bottom&&b.bottom>label.top;
        });
      });
      await snap(phone,'match-'+width);
      assert.deepEqual(covered,[]);
    }
  }finally{
    for(const p of pages)await p.evaluate(()=>{clearInterval(window.drive);window.__tg.ui.stopGame();window.__tg.tick(.04);});
  }
}
try{
  const desktop=await open(false),phone=await open(true);
  const code=await enter(desktop,'Player 1');await enter(phone,'Player 2',code);
  await wait(desktop,()=>window.__tg.social.getState().peers.length===1);
  await snap(phone,'01-before');
  for(const p of pages){
    assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>/voice-(audio|processor)/.test(r.name))),false);
    await act(p,'voiceJoin');
    await wait(p,()=>window.__tg.social.voice.joined);
    assert.equal((await status(p)).requests,0);
  }
  await wait(desktop,()=>window.__tg.social.voice.count===2);
  await snap(desktop,'02-listen');
  await act(desktop,'voiceMic');
  await wait(phone,()=>probe.audible>=8&&probe.played>=5);
  await snap(phone,'03-speaker');
  const first=await status(desktop);
  console.log('First speaker',first,'listener',await status(phone));
  assert.equal(first.codec,process.env.PORTABLE?'ima':'opus');
  const peer='[data-act^="voiceMute/"]';
  await click(phone,peer);
  await phone.waitForTimeout(180);
  const quiet=await status(phone);
  await phone.waitForTimeout(400);
  assert.equal((await status(phone)).audible,quiet.audible);
  assert.equal((await status(phone)).played,quiet.played);
  await click(phone,peer);
  await phone.waitForFunction(n=>probe.audible>n+5,quiet.audible);
  await phone.evaluate(()=>probe.denied=true);
  await act(phone,'voiceMic');
  await wait(phone,()=>window.__tg.social.voice.issue.includes('blocked'));
  await snap(phone,'04-denied');
  assert.equal((await status(phone)).mode,'listen');
  await phone.evaluate(()=>probe.denied=false);
  await act(phone,'voiceMic');
  await wait(desktop,()=>probe.audible>=6);
  await snap(desktop,'05-duplex');
  for(const p of pages){
    await click(p,'#close-panel');
    await snap(p,p===phone?'06-mobile':'07-desktop');
  }
  if(process.env.MATCH)await matchCheck(phone);
  await phone.locator('#voice-mic').tap({timeout:5000});
  assert.equal((await status(phone)).live,0);
  await click(desktop,'#voice-mic');
  const muted=await status(desktop);
  assert.equal(muted.live,0);
  await desktop.waitForTimeout(240);
  assert.equal((await status(desktop)).packets,muted.packets);
  await desktop.keyboard.down('Backquote');
  await wait(desktop,()=>window.__tg.social.voice.mode==='talk');
  await desktop.keyboard.up('Backquote');
  assert.equal((await status(desktop)).live,0);
  await desktop.evaluate(()=>probe.hold=true);
  await desktop.keyboard.down('Backquote');
  await wait(desktop,()=>!!probe.resolve);
  await desktop.keyboard.up('Backquote');
  await desktop.evaluate(()=>{probe.resolve();probe.hold=false;});
  await wait(desktop,()=>probe.tracks.every(t=>t.readyState==='ended'));
  await click(desktop,'#voice-mic');
  await wait(desktop,()=>window.__tg.social.voice.mode==='talk');
  await desktop.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert.equal((await status(desktop)).live,0);
  assert.equal((await status(desktop)).mode,'listen');
  await click(desktop,'#voice-mic');
  await wait(desktop,()=>window.__tg.social.voice.mode==='talk');
  await desktop.keyboard.press('m');
  await click(desktop,'#voice-stop');
  assert.equal((await status(desktop)).live,0);
  await desktop.keyboard.press('Escape');
  await click(desktop,'#voice-mic');
  await wait(desktop,()=>window.__tg.social.voice.mode==='talk');
  await desktop.evaluate(()=>probe.room.close());
  await wait(desktop,()=>window.__tg.social.getState().status==='reconnecting');
  assert.equal((await status(desktop)).live,0);
  await wait(desktop,()=>window.__tg.social.getState().status==='online');
  assert.equal((await status(desktop)).mode,'off');
  await phone.keyboard.press('n');
  await act(phone,'voiceLeave');
  assert.equal((await status(phone)).mode,'off');
  assert.equal((await status(phone)).room,'online');
  await act(phone,'voiceJoin');await wait(phone,()=>window.__tg.social.voice.joined);
  await act(phone,'voiceMic');await wait(phone,()=>window.__tg.social.voice.mode==='talk');
  await act(phone,'disconnect');
  assert.equal((await status(phone)).live,0);
  assert.equal((await status(phone)).mode,'off');
  await desktop.keyboard.press('n');
  await act(desktop,'voiceJoin');await wait(desktop,()=>window.__tg.social.voice.joined);
  await act(desktop,'voiceMic');await wait(desktop,()=>window.__tg.social.voice.mode==='talk');
  await desktop.evaluate(()=>window.__tg.ui.toggleGPS());
  assert.equal((await status(desktop)).live,0);
  assert.equal((await status(desktop)).mode,'off');
  assert.equal((await status(desktop)).room,'offline');
  assert.deepEqual(errors,[]);
  console.log('Voice passed in two browsers',await status(desktop),await status(phone));
}catch(e){
  console.error(errors);
  for(const p of pages){
    console.log('Diagnostic',await status(p).catch(()=>null));
    await snap(p,'failed-'+pages.indexOf(p)).catch(()=>{});
  }
  throw e;
}finally{
  await browser.close();campus?.close();rmSync(temp,{force:true,recursive:true});
}
