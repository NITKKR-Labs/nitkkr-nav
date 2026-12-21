import { checkContext } from './arch-context.mjs';
// Deterministic traversal of the three surveyed hostel plans. The test
// exercises real Rapier collisions in both directions. Skip GPU submission
// after initialisation so the 20,000 physics steps do not dominate the run.
import { start } from './browser.mjs';
const { browser,page,errors }=await start({width:640,height:360,query:'step&nopad&quality=low&dpr=1&hour=15'});
let failures=0;
try {
 await checkContext(page);
 const buildings=await page.evaluate(()=>{
   const a=window.__tg;
   a.renderer.render=()=>{};
   return a.walkIns.map(b=>[b.label,b.route.length,b.solids.length]);
 });
 console.log('Entrance and interiors',buildings);
 if(buildings.length!==3)throw Error('Expected H7, H8 and H9');
 const wanted=process.argv.slice(2);
 for (const [label] of buildings) {
   if(wanted.length&&!wanted.includes(label))continue;
   for(const third of [true,false]) {
    const result=await page.evaluate(({label,third})=>{
      const a=window.__tg;
      const route=a.walkIns.find(b=>b.label===label).route;
      const idle=()=>({move:{x:0,y:0},walk:false,sprint:false,strafe:false,jump:false,look:{x:0,y:0},zoom:0,device:'keyboard'});
      const [,x0,y0,z0]=route[0];
      a.keys.clear();
      a.input.override=idle;
      a.setThird(third);
      a.player.y=y0;
      a.standAt(x0,z0,0,y0);
      Object.assign(a.player,{x:x0,z:z0,vx:0,vz:0});
      for(let i=0;i<26;i++)a.tick(1/30);
      let count=0,success=true,stop=null,frames=0;
      const go=([name,x,y,z])=>{
        const from=a.player.y;
        let last=99, blocked=0;
        for(let n=0;n<490;n++){
          const dx=x-a.player.x,dz=z-a.player.z,d=Math.hypot(dx,dz);
          if(d<.35 && Math.abs(a.player.y-y)<.41){ count++; return; }
          if(Math.abs(last-d)<.001) blocked++; else blocked=0;
          if(blocked>64 || a.player.y<Math.min(from,y)-1.05)break;
          last=d;
          if(third){
            a.follow.yaw=Math.atan2(dx,dz);
            a.input.override=()=>({...idle(),move:{x:0,y:1}});
          }else{
            a.player.yaw=Math.atan2(-dx,-dz);a.input.override=()=>({...idle(),move:{x:0,y:1}});
          }
          a.tick(1/30);frames++;
        }
        const {x:ax,y:ay,z:az}=a.player;
        const near=[];
        a.physics.forEachCollider(c=>{
          const p=c.translation();
          const h=c.shape.halfExtents;
          const q=c.projectPoint({x:ax,y:ay+.7,z:az},true).point;
          const d=Math.hypot(ax-q.x,az-q.z);
          if(d<1.31 && Math.abs(ay-q.y)<2.3)near.push([p.x,p.z,p.y,h||c.shape.radius,c.rotation().y,q]);
        });
        stop={name,at:[ax,ay,az],target:[x,y,z],count,near};
        success=false;
      };
      for(const point of [...route.slice(1),...route.slice(0,-1).reverse()]){
        go(point); if(!success)break;
      }
      a.keys.clear();a.input.override=idle;
      return {label,third,success,count,frames,stop};
    },{label,third});
    console.log(JSON.stringify(result));
    if(!result.success)failures++;
   }
 }
 if(errors.length||failures)throw Error(failures+' hostel traversals failed, '+errors.length+' renderer errors');
} finally {await browser.close()}
