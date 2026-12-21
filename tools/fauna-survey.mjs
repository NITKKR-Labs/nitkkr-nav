// Optional habitat audit. Exports local occupancy diagrams for hand-picking
// short routes away from kerbs and paths. No satellite image is needed.
import {start} from './browser.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const dir=process.env.OUT||'/tmp/nit-fauna';
mkdirSync(dir,{recursive:true});
const zones=[
 ['gate',533,-6,15],['h1',398,277,26],['h2',273,256,26],
 ['h3',306,118,26],['h8',228,693,27],['h11',263,422,26],
 ['gh4',-227,267,30],['park',-369,-47,41],['lake',-329,597,31],
 ['west',-191,-82,30],['east',359,-26,35],['arch',148,76,28],
 ['gh1',-240,186,24],['h10',102,500,23]
];
const {browser,page,errors}=await start({query:'step&dpr=1&quality=medium&nopad',width:1066,height:600});
try{
  const data=await page.evaluate(zones=>{
    const a=window.__tg;
    const result=[];
    for(const [name,cx,cz,r] of zones){
      const c=document.createElement('canvas'),k=8,n=2*r*k;
      c.width=c.height=n;
      const ctx=c.getContext('2d'),image=ctx.createImageData(n,n);
      for(let j=0;j<n;j++)for(let i=0;i<n;i++) {
        const p=i+j*n,x=cx-r+i/k,z=cz-r+j/k,cover=a.landAt(x,z);
        const road=a.roadEdge(x,z),grass=a.field.growthAt(x,z),tile=a.paving.covered(x,z);
        const color=cover===1?0xada3a0:cover===3?0x5a90a8:tile?0xead5ae:road<0?0x293042:road<.76?0x674b51:
          grass<.05?0xac7b56:grass<.37?0xb9a157:grass<.65?0x85a553:0x467344;
        image.data.set([color>>16,(color>>8)&255,color&255,255],p*4);
      }
      ctx.putImageData(image,0,0);
      ctx.translate((r-cx)*k,(r-cz)*k);ctx.scale(k,k);
      const solids=a.things.solids.filter(o=>o.high>.15&&
        Math.abs(o.x-cx)<r+(o.radius??(o.wide+o.deep)/2)&&Math.abs(o.z-cz)<r+(o.radius??(o.wide+o.deep)/2));
      const trees=a.trees.trees.filter(([x,z])=>Math.abs(x-cx)<r+1&&Math.abs(z-cz)<r+1);
      ctx.fillStyle='#0b2231';
      for(const o of solids) {
        ctx.save();ctx.translate(o.x,o.z);ctx.rotate(-o.turn||0);
        if(o.radius!=null){ctx.beginPath();ctx.arc(0,0,o.radius,0,Math.PI*2);ctx.fill();}
        else ctx.fillRect(-o.wide/2,-o.deep/2,o.wide,o.deep);
        ctx.restore();
      }
      ctx.fillStyle='#3a1a10';
      for(const [x,z] of trees){ctx.beginPath();ctx.arc(x,z,.36,0,Math.PI*2);ctx.fill();}
      ctx.fillStyle='#8ec6ff73';ctx.font='1.05px monospace';
      for(let i=-r;i<=r;i++){
        if((cx+i)%5===0)ctx.fillRect(cx+i-.04,cz-r,.08,2*r);
        if((cz+i)%5===0)ctx.fillRect(cx-r,cz+i-.04,2*r,.08);
      }
      ctx.fillStyle='white';ctx.textAlign='center';
      for(let i=-r;i<=r;i++){
        if((cx+i)%10===0)ctx.fillText(String(cx+i),cx+i,cz-r+1.2);
        if((cz+i)%10===0)ctx.fillText(String(cz+i),cx-r+1.7,cz+i);
      }
      ctx.strokeStyle='#ff1200';ctx.lineWidth=.16;ctx.strokeRect(cx-.24,cz-.24,.48,.48);
      result.push({name,cx,cz,r,trees,solids,map:c.toDataURL().split(',')[1]});
    }
    return result;
  },zones);
  for(const {map,name,...meta} of data) {
    writeFileSync(dir+'/'+name+'.png',Buffer.from(map,'base64'));
    writeFileSync(dir+'/'+name+'.json',JSON.stringify(meta));
  }
  const views=[
    ['parking',544,2.1,3.2,-58,-7,67],['desk',533,1.4,2,-3,-8,62],
    ['tree',528,2.2,2.2,44,-8,65],['above',532,10,-4,0,-89,67],
    ['lane',537,1.1,-4,-86,-4,70],
  ];
  for(const [name,x,y,z,turn,pitch,fov] of views) {
    const shot=await page.evaluate(view=>{
      const a=window.__tg;
      a.view=view;
      for(let i=0;i<5;i++)a.tick(.035);
      return a.renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1];
    },{x,y,z,turn,pitch,fov});
    writeFileSync(dir+'/site-'+name+'.jpg',Buffer.from(shot,'base64'));
  }
  console.log('Surveyed',data.length,'habitats, WebGL status',await page.evaluate(()=>window.__tg.renderer.getContext().getError()));
  assert.deepEqual(errors,[]);
}finally{await browser.close()}

