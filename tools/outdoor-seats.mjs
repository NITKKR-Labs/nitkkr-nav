import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {start} from './browser.mjs';
import {hallPose} from '../src/campus/architecture/hall-layout.js';
const folder=process.env.SHOTS;
if(folder)mkdirSync(folder,{recursive:true});
const mobile=!!process.env.MOBILE;
const {page,browser,errors}=await start({width:mobile?390:1080,height:mobile?844:641,mobile,
  query:'step&nopad&dpr=1&quality='+(mobile?'low':'high')});
try{
  const items=await page.evaluate(()=>{
    const {seating:{seats},social,things}=window.__tg;
    social.setStudent(true);social.setLook({body:1,hair:7,pants:1,shirt:7,bottom:3});
    const halls=seats.filter(a=>a.label);
    const stands=seats.filter(a=>a.x>122&&a.x<188&&a.z>95&&a.z<171);
    const issue=seats.some(a=>![a.x,a.z,a.y,a.yaw].every(Number.isFinite));
    return {total:seats.length,halls:halls.length,unique:new Set(halls.map(a=>a.label)).size,stands:stands.length,issue,
      seat:things.seats[0],step:stands.find(a=>a.y>1.1&&a.y<2&&Math.abs(a.z-131)<3)};
  });
  console.log(items);
  assert.equal(items.halls,450);assert.equal(items.unique,450);assert(!items.issue);
  const target=seat=>({x:seat.x-.945*Math.sin(seat.yaw),z:seat.z-.945*Math.cos(seat.yaw),y:seat.y-.4,face:-seat.yaw*180/Math.PI+180});
  const locations={bench:target(items.seat),jubilee:hallPose(3.49,-5.54,.01,270),centre:hallPose(3.361,-5.54,.01,270)};
  if(items.step)locations.amphitheatre=target(items.step);
  for(const [name,at] of Object.entries(locations)){
    const view=await page.evaluate(({name,at})=>{
      const a=window.__tg,{ui,player:p,seating,social}=a;
      a.setThird(false);a.arriveAt(at.x,at.z,at.face,at.y);
      const tick=(n=1)=>{for(let i=0;i<n;i++)a.tick(1/30);};
      tick(9);
      p.pitch=name==='centre'?-.274:-.624;
      const prompt=ui.actionPrompt();
      const {x,z,y,pitch,yaw}=p;
      const state={name,x,y,z,pitch,yaw,prompt:prompt?.title,free:p.onGround};
      if(!prompt?.anchor)return state;
      ui.act();tick(3);
      const atSeat=social.getState().seat;
      if(!atSeat)return state;
      state.label=prompt.anchor.label;
      state.seat=atSeat;
      state.sit=ui.actionPrompt()?.title==='Stand up';
      state.level=a.camera.position.y-atSeat.y;
      const shot=()=>a.canvas.toDataURL('image/jpeg',.93).split(',')[1];
      state.first=shot();
      a.setThird(true);p.yaw=atSeat.yaw+2.327;p.pitch=-.223;tick(3);
      state.third=shot();
      if(name==='bench'){a.input.keys.add('KeyW');tick();a.input.release();}
      else ui.act();
      tick(5);
      state.rose=!social.getState().seat;
      state.stayed=Math.hypot(p.x-x,p.z-z)<.31;
      ui.travel('h8');tick();
      state.travelled=!social.getState().seat;
      return state;
    },{name,at});
    const {first,third,...report}=view;
    console.log(report);
    if(first&&folder)for(const [mode,data] of Object.entries({first,third}))
      writeFileSync(folder+'/'+name+'-'+mode+'.jpg',Buffer.from(data,'base64'));
    if(!view.sit||!view.rose||!view.travelled||!view.stayed||Math.abs(view.level-.798)>.01)errors.push(name);
    if(name==='centre'&&view.label&&!view.label.endsWith('13'))errors.push('Middle seat unreachable '+view.label);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}

