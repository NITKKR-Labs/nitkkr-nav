import { checkContext, textureUsage } from './arch-context.mjs';
import {start} from './browser.mjs';
import fs from 'node:fs';
const out = process.env.OUT || '/tmp/nit-arch';
const width = Number(process.env.WIDTH) || 1056;
const height = Number(process.env.HEIGHT) || Math.round(width * .5625);
const query = 'step&nopad&dpr=1&quality='+(process.env.QUALITY || 'low')+'&paint=0&hour='+(process.env.HOUR||'15')+'&'+(process.env.QUERY||'');
const {page, browser, errors} = await start({width,height,query,mobile:process.env.PHONE==='1'});
fs.mkdirSync(out,{recursive:true});
try {
 await checkContext(page);
 const stats = await page.evaluate(()=>{
   const a=window.__tg;
   return {count:a.buildings.children.length,triangles:a.renderer.info.render.triangles,draw:a.renderer.info.render.calls,solids:a.things.solids.length};
 });
 console.log(stats, await textureUsage(page));
 function along(x,z,turn,pitch=0,fov=62,height=1.677,angle=8.8){
   const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
   return [x*c-z*s,height,x*s+z*c,(turn+angle+360)%360,pitch,fov];
 }
 const views = {
  hallFront:along(48.237,1.288,164,6,73),
  northLink:along(45.071,32.498,180,1),electric:along(44.942,98.692,0,3),
  mechGate:along(45.828,121.857,-27,4,70),mechSign:along(48.997,120.081,289.5,4,67),
  workEntry:along(44.833,120.79,90,4,68),applied:along(44.929,185.133,185,4),
  southLink:along(44.044,248.71,180,3),abBlock:along(44.867,233.77,270,3),
  siemensDoor:along(-43.332,278.462,90,18,67),siemensRoof:along(-56.321,311.543,62,-15,52,19.281),
  siemensGap:along(-33.963,292.849,91,8,57),linkAir:along(14.429,248.372,45,-62,64,108.145),
  managementWest:along(-39.314,322.641,84,5,57,1.713,9.9),
  managementDoor:along(15.343,352.792,0,10,60,1.735,9.9),
  managementRoof:along(-33.831,323.492,91,-19,57,27.37,9.9),
  h1gym:[366.351,1.715,305.791,284.162,0,54], h1vent:[407.311,7.751,372.667,321.217,-4.61,54],
  h1dining:[395.327,5.819,354.4,26.39,-8.2,58], h6drive:[432.501,1.705,148.419,204.63,1,55],
  h1board:[398.958,1.61,281.881,182.414,-4,66], h1brick:[391.653,1.48,284.314,204.414,-13,70],
  h2yard:[268.577,1.71,270.511,186.414,-4,64], h3yard:[300.915,1.71,131.598,186.607,-4,64],
  golWorkshop:[121,1.68,342,5,-8,70],
  market:[149,1.8,-91,8,8,64], marketWide:[147,5,-74,6,0,60], marketFront:[146,1.8,-98,5,5,78], library:[-71,1.8,63,278,6,72], libraryAir:[-54,43,74,290,-31,52],
  sharmaCounter:[198.765,1.695,171.081,256.07,-1.5,65],foodCounter:[208.917,1.688,114.628,9,0,65],
  foodTree:[216,1.663,116.2,34,-6,61],foodStalls:[210,1.69,120.74,2,0,55],
  OATramp:[155.27,4.62,131.978,275.5,-17.12,53],OAT:[146.63,1.67,102.72,154.5,5,57], OATworks:[141,1.71,105.5,145,5,64], OATair:[94,55,98,107,-33,56],
  sports:[-123,1.7,-255,91,6,52], sportsAir:[-26,51,-217,294,-30,56], track:[-40,55,-174,12,-36,56], football:[66,2,-239,3,2,60], cricket:[-15,1.6,-256,183,-7,66],
  basketball:[-99,1.7,-185,184,0,60], basketballAir:[-99,28,-180,0,-90,69], pool:[217,4,-263,354,-11,72],
  admin:[77,1.7,-90,6,14,67], adminFar:[82,2.8,-52,355,11,56], exam:[131,1.68,85,9,7,50], senate:[143,1.7,-17,124,9,58], gol:[118,2,366,8,7,56],
  H8:[230,1.8,696,20,10,58], gate:[600,1.7,16,279,6,48], main:[56,1.7,-24,189,8,56], park:[-369,1.8,-56,180,0,63],
  nescafe:[156,1.7,533,110,4,58], walk:[241,1.7,74,100,6,56], guest:[-191,1.7,-207,265,7,52], jubilee:[-85,1.7,142,270,6,57],
  ...JSON.parse(process.env.VIEWS||'{}')
 };
 await page.evaluate(()=>{
   const css=document.createElement('style');css.textContent='body>*:not(canvas){display:none!important}';document.head.appendChild(css);
   document.body.classList.add('playing'); const a=window.__tg; a.frame.paint=0;
 });
 for(const name of process.argv.slice(2)){
   const v=views[name];
   const info=await page.evaluate(({v,name})=>{
     const a=window.__tg;
     if(v?.length===3){a.view=null;const [x,z,bearing]=v;a.arriveAt(x,z,bearing)}
     else if(v){const [x,y,z,turn,pitch,fov]=v; a.view={x,y,z,turn,pitch,fov}}
     else {
       a.view=null;
       const first=name.endsWith('~first');
       if(first||name.endsWith('~third'))a.setThird(!first);
       a.places.goTo(name.replace(/~(first|third)$/,''));
     }
     a.tick(1/60);a.tick(1/60);
     return {xyz:a.camera.position.toArray(),player:[a.player.x,a.player.z],walkable:a.canStand(a.player.x,a.player.z),stand:a.canStand(a.camera.position.x,a.camera.position.z), calls:a.renderer.info.render.calls, triangles:a.renderer.info.render.triangles};
   },{name,v});console.log(name,info);
   await checkContext(page,name);
   if(process.env.CHECK_HDR){
     const data=await page.evaluate(()=>window.__tg.frame.checkHighlights());
     console.log('HDR',name,JSON.stringify(data));
     if(Array.isArray(data)&&data.some(t=>t.count))errors.push('Non-finite HDR pixels '+name);
   }
   if(process.env.CANVAS==='1'){
     const pixels=await page.evaluate(()=>{
       const a=window.__tg;
       a.tick(.03);
       const gl=a.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight, bytes=new Uint8Array(w*h*4);
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
       let black=0;
       for(let i=0;i<bytes.length;i+=4)if((bytes[i]+bytes[i+1]+bytes[i+2])<3)black++;
       return {black,frac:black/(w*h),data:a.renderer.domElement.toDataURL('image/jpeg',.91).split(',')[1]};
     });
     console.log('Black '+name,pixels.black,pixels.frac);
     fs.writeFileSync(out+'/'+name+'-read.jpg',Buffer.from(pixels.data,'base64'));
   }
   await page.screenshot({path:out+'/'+name+'.jpg',quality:91});
 }
 if(errors.length) throw new Error('WebGL or JS errors: '+errors.length);
} finally {await browser.close();}
