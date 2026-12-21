// Inspect placement in a fixed survey frame. No imagery is needed by this
// test. If requested, export a classification diagram at one pixel per m.
import {start} from './browser.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {COURTS} from '../src/campus/architecture/sports-layout.js';
const dir=process.env.OUT,phone=!!process.env.MOBILE;
if(dir)mkdirSync(dir,{recursive:true});
const {browser,page,errors}=await start({mobile:phone,width:phone?390:1220,height:phone?844:714,
  query:'step&dpr=1&nopad&quality='+(phone?'low':'high')});
try{
  const survey=await page.evaluate(({courts,show})=>{
    const a=window.__tg,{paving,field,trees,landAt,roadEdge}=a;
    const conflicts=[],roads=[],growing=[],thin=[],outside=[];
    const surfaces={};
    for(const [id,c] of Object.entries(courts)){
      const ts=c.yaw*Math.PI/180,s=Math.sin(ts),w=Math.cos(ts);
      let positive=0,count=0,paved=0;
      for(let j=-c.length/2+.027;j<c.length/2;j+=.279)
        for(let i=-c.width/2+.011;i<c.width/2;i+=.24){
          if(id==='track'&&Math.hypot(i*2/c.width,j*2/c.length)>1.03)continue;
          const x=c.x+i*w-j*s,z=c.z+i*s+j*w;
          if(field.growthAt(x,z)>.001)positive++;
          if(paving.covered(x,z))paved++;
          count++;
        }
      surfaces[id]={positive,count,paved};
      if(positive)growing.push(id);
    }
    let lawn=0,grass=0,empty=0,banks=0;
    const flags={};
    const c=document.createElement('canvas');c.width=1500;c.height=1572;
    const ctx=c.getContext('2d');
    const map=ctx.createImageData(c.width,c.height);
    for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
      const z=j-621+.5,x=i-720+.5;
      const index=i+j*1500,type=landAt(x,z),d=roadEdge(x,z),pct=field.growthAt(x,z);
      const covered=paving.covered(x,z);
      if(d<-.25&&pct>.001){
        if(roads.length<16)roads.push([x,z,pct]);
        banks++;
      }
      if((type===1||type===3)&&pct>.001&&outside.length<16)outside.push([x,z,pct]);
      if((type===5||type===6)&&d>.8&&!covered){
        lawn++;if(pct>.42)grass++;if(pct===0)empty++;
      }
      const color=covered?0xf6cf9a:type===1?0xeeeeea:type===3?0x5a90a8:d<0?0x414248:
        pct<.091?0x9d7853:pct<.41?0xd1ae6c:field.dryAt(x,z)>.58?0x9ba45b:0x50854c;
      map.data[4*index]=color>>16;
      map.data[4*index+1]=(color>>8)&255;
      map.data[4*index+2]=color&255;
      map.data[4*index+3]=255;
    }
    ctx.putImageData(map,0,0);
    const image=show?c.toDataURL().split(',')[1]:null;
    ctx.fillStyle='#072e25';
    for(const [x,z,k,scale] of trees.trees){
      if(!Number.isFinite(scale)||scale<=0||!Number.isFinite(k)||roadEdge(x,z)<-.08||landAt(x,z)===1||landAt(x,z)===3)conflicts.push([x,z,k,scale,roadEdge(x,z),landAt(x,z)]);
      if(paving.covered(x,z))thin.push([x,z,k]);
      ctx.fillRect(x+719,z+620,2.1,2.1);
      flags[k]=(flags[k]||0)+1;
    }
    return {image,wood:show?c.toDataURL().split(',')[1]:null,stats:paving.stats,surfaces,conflicts,roads,banks,growing,outside,
      lawn,grass,empty,wells:thin.length,trees:trees.trees.length,flags};
  },{courts:COURTS,show:!!dir});
  const {image,wood,...summary}=survey;
  if(dir){
    writeFileSync(dir+'/planting.png',Buffer.from(image,'base64'));
    writeFileSync(dir+'/trunks.png',Buffer.from(wood,'base64'));
    writeFileSync(dir+'/report.json',JSON.stringify(summary,null,2));
  }
  console.log(JSON.stringify(summary).slice(0,2800));
  if(dir&&process.env.NO_SHOTS!=='1'){
    const sites=process.env.STOPS?.split(',')||['h1','h7','h8','gh4','sports-complex','basketball-court','football-ground','swimming-pool','tennis-court','central-park','library','market'];
    const s=await page.evaluate(()=>window.__tg.places.list.map(p=>p.id));
    for(const id of sites){
      if(!s.includes(id)){console.warn('Unknown',id);continue;}
      const frame=await page.evaluate(id=>{
        const a=window.__tg;
        a.setThird(false);a.ui.travel(id);
        a.player.pitch=-.229;
        for(let i=0;i<5;i++)a.tick(.06);
        return a.canvas.toDataURL('image/jpeg',.933).split(',')[1];
      },id);
      writeFileSync(dir+'/'+id+'.jpg',Buffer.from(frame,'base64'));
    }
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(summary.growing,[]);
  assert.deepEqual(summary.outside,[]);
  assert.deepEqual(summary.roads,[]);
  assert.deepEqual(summary.conflicts,[]);
  assert(summary.grass>summary.lawn*.2);
}finally{await browser.close();}

