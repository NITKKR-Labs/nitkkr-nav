import {start} from './browser.mjs';
import overrides from '../src/campus/data/overrides.json' with {type:'json'};
import {writeFileSync} from 'node:fs';
import {PNG} from 'pngjs';
const {browser,page,errors}=await start({width:512,height:360,query:'step&quality=low&dpr=1&nopad'});
try{
  const pts=overrides['way/258374580'].centre_line;
  const a=await page.evaluate(pts=>{
    const {trees,paving,roadEdge,landAt,things}=window.__tg;
    const all=trees.trees.filter(([x,z])=>x>-160&&x<583&&Math.abs(z-(.1578*x-79))<29);
    const solids=things.solids.filter(s=>s.x>-170&&s.x<590&&Math.abs(s.z-(.1578*s.x-79))<36&&s.high>.17).map(s=>({...s,a:Math.cos(s.turn||0),b:Math.sin(s.turn||0)}));
    const profiles=[];
    for(let i=0;i<1480;i++){
      const x=i*.5-158,j=pts.findIndex((p,k)=>k>0&&x<=p[0]);
      const [x1,z1]=pts[j-1],[x2,z2]=pts[j],z0=z1+(z2-z1)*(x-x1)/(x2-x1);
      const ts=all.filter(p=>Math.abs(p[0]-x)<1.3);
      const cs=solids.filter(p=>Math.abs(p.x-x)<((p.radius??((p.wide+p.deep)*.5))+1));
      let run='';
      for(let dz=80;dz>=-12;dz--){
        const z=z0-dz*.25,k=landAt(x,z);
        const solid=cs.some(s=>s.radius!==undefined?Math.hypot(x-s.x,z-s.z)<s.radius+.22:Math.abs((x-s.x)*s.a-(z-s.z)*s.b)<s.wide*.5+.22&&Math.abs((x-s.x)*s.b+(z-s.z)*s.a)<s.deep*.5+.22);
        run+=solid?'X':ts.some(t=>Math.hypot(t[0]-x,t[1]-z)<.67)?'T':k===1?'B':roadEdge(x,z)<.3?'R':paving.covered(x,z)?'P':'.';
      }
      profiles.push(run);
    }
    return {profiles,trees:all,solids};
  },pts);
  const file=process.env.OUT||'/tmp/nit-recon/avenue';
  writeFileSync(file+'.json',JSON.stringify(a));
  const picture=new PNG({width:a.profiles.length,height:a.profiles[0].length});
  const color={X:0xeb3f5c,B:0xd6b6a2,T:0x002615,P:0xf9d58e,R:0x515859,'.':0x90bb85};
  a.profiles.forEach((r,i)=>[...r].forEach((c,k)=>{
    const offset=4*(i+k*picture.width),val=color[c];
    picture.data.set([val>>16,val>>8&255,val&255,255],offset);
  }));
  writeFileSync(file+'.png',PNG.sync.write(picture));
  console.log(a.trees.length,a.solids.length,errors);
}finally{await browser.close()}
