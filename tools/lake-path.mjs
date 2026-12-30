import assert from 'node:assert/strict';
import {start} from './browser.mjs';
import map from '../src/campus/data/campus.json' with {type:'json'};

// Exercise the actual movement controller. The short rail by the water
// and the high concrete wall on the land side enclose a walked strip.
const [a,b,,d]=map.water.find(w=>w.id==='way/258375013').polygon;
const mobile=!!process.env.MOBILE;
const {browser,page,errors}=await start({
  query:'step&skip=1&nopad&dpr=1&quality='+(mobile?'balanced':'ultra'),
  width:mobile?390:960,height:mobile?844:540,mobile,uncapped:true,
});
try{
  const result=await page.evaluate(async({a,b,d})=>{
    const g=window.__tg,p=g.player,keys=g.input.keys;
    await Promise.all([g.field.materialsReady,g.nature.ready]);
    g.social.setCrowd(false);
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const along=[(b[0]-a[0])/len,(b[1]-a[1])/len];
    const across=[-along[1],along[0]];
    const width=(d[0]-a[0])*across[0]+(d[1]-a[1])*across[1];
    const face=Math.atan2(along[0],-along[1])*180/Math.PI;
    const bank=(u,v)=>[a[0]+along[0]*u+across[0]*v,a[1]+along[1]*u+across[1]*v];
    const coord=axis=>(p.x-a[0])*axis[0]+(p.z-a[1])*axis[1];
    const covered=[],blocked=[],moves=[];
    for(let u=1;u<len;u+=.5){
      for(let v=width+2.7;v<=width+4.8;v+=.35){
        const point=bank(u,v);
        if(!g.canStand(...point)||g.nature.water.level(...point,0))covered.push(point);
      }
      if([6.2,6.55,6.9,7.25,7.6].every(n=>g.canStand(...bank(u,width+n))))blocked.push(u);
    }
    for(const bike of [false,true]){
      for(const dir of [1,-1,0]){
        keys.clear();
        if(g.cycle.active)g.cycle.dismount();
        const u=dir===1?10:dir===-1?len-9:36;
        const centre=width+3.8;
        g.setThird(dir!==1);
        g.arriveAt(...bank(u,centre),face+(dir<0?180:dir?0:90),0,false,-8);
        for(let i=0;i<6;i++)g.tick(1/30);
        if(bike&&!g.cycle.mount())throw Error('Cannot mount on the lake path');
        keys.add('KeyW');
        if(bike)keys.add('ShiftLeft');
        let peak=0;
        for(let n=0;n<(dir?155:69);n++){
          g.tick(1/30);
          peak=Math.max(peak,Math.abs(coord(across)-centre));
        }
        keys.clear();
        moves.push({bike,dir,progress:dir*(coord(along)-u),side:coord(across)-centre,peak});
      }
    }
    return {covered:covered.slice(0,4),blocked:blocked.slice(0,4),moves,gl:g.renderer.getContext().getError()};
  },{a,b,d});
  console.log(result);
  assert.deepEqual(result.covered,[],'obstruction on the path');
  assert.deepEqual(result.blocked,[],'gap in the concrete wall');
  for(const {bike,dir,progress,peak,side} of result.moves){
    if(dir){
      assert.ok(progress>(bike?20:10),'stopped on the lake path');
      assert.ok(peak<1,'lost the centre of the lake path');
    }else{
      assert.ok(peak<3.55 && side>1.3,'wall crossed or reached too early');
    }
  }
  assert.equal(result.gl,0);
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();
}
