import { checkContext } from './arch-context.mjs';
// Run against the live client, or against a served production snapshot by
// setting URL. The same checks apply to the world seen on screen and the
// solids handed to the walking controller.
import {start} from './browser.mjs';
const {browser,page,errors}=await start({width:640,height:360,query:'step&quality=low&dpr=1&hour=13&nopad'});
try {
 await checkContext(page);
  const result=await page.evaluate(()=>{
    const {buildings,things,places,canStand}=window.__tg;
    const invalid=[],blocked=[],geometries=new Set();
    let vertices=0,triangles=0,signs=0,verticesChecked=0;
    for(const group of [buildings,things.group]){
      group.traverse(node=>{
        const g=node.geometry;
        if(!g||!node.isMesh||geometries.has(g))return;
        geometries.add(g);
        const label=node.name||node.parent?.name||node.type;
        const count=g.attributes.position.count;
        vertices+=count;
        triangles+=(g.index?.count??count)/3;
        for(const [name,attr] of Object.entries(g.attributes)){
          if(attr.isInstancedBufferAttribute)continue;
          if(attr.count!==count)invalid.push(label+' '+name+' length mismatch');
          const a=attr.array;
          for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i])){
            invalid.push(label+' '+name+' contains a non-finite value at '+i);break;
          }
          verticesChecked+=a.length;
        }
        if(g.attributes.aLit && g.attributes.uv){
          if(count%6!==0)invalid.push(label+' incomplete lettering quads');
          const uv=g.attributes.uv.array;
          if(uv.some(x=>x<0||x>1))invalid.push(label+' lettering outside atlas');
          signs+=count/6;
        }
        if(!g.boundingBox)g.computeBoundingBox();
        if(!g.boundingBox.isEmpty()&&g.boundingBox.max.y>250)invalid.push(label+' elevation exceeds campus extent');
      });
    }
    for(const [i,s] of things.solids.entries()){
      const dims=s.radius===undefined?[s.wide,s.deep,s.high]:[s.radius,s.high];
      if(dims.some(d=>!(d>0&&Number.isFinite(d)))||![s.x,s.z,s.turn??0].every(Number.isFinite)){
        invalid.push('Bad solid '+i+' '+JSON.stringify(s));
      }
    }
    // Geometry and activity anchors share the same transforms, including
    // nested stalls. The temporarily closed OAT must emit no seats.
    const oat = buildings.getObjectByName('B10');
    if (oat?.userData.seats?.length) invalid.push('Public seats on the OAT works site');
    if (!oat?.userData.solids?.length || oat.userData.solids.length>125)
      invalid.push('Missing or excessively dense OAT perimeter colliders');
    const publicPin = places.list.find(p=>p.id==='oat');
    if (!publicPin || !canStand(publicPin.x,publicPin.z))
      invalid.push('OAT pin inaccessible from the public walk');
    for(let x=141;x<=155;x+=.25){
      if(canStand(x,111.46))invalid.push('OAT works fence is passable at '+x);
      if(!canStand(x,109.77))invalid.push('Walk beside OAT fence blocked at '+x);
    }
    const seats=[...buildings.children.flatMap(b=>b.userData.seats||[]),...(things.seats||[])];
    const occupied=new Set();
    for(const seat of seats){
      const {x,y,z,yaw}=seat;
      if(![x,y,z,yaw].every(Number.isFinite)||y<0||y>50)
        invalid.push('Invalid seat '+JSON.stringify(seat));
      const k=[x,y,z].map(n=>Math.round(n*25)).join(',');
      if(occupied.has(k))invalid.push('Coincident seat '+k);
      occupied.add(k);
    }
    const doors=buildings.children.flatMap(b=>(b.userData.entrances||[]).map(d=>({...d,label:b.name})));
    for(const d of doors){
      const key=d.label+' '+d.destination;
      if(![d.x,d.y,d.z,d.radius,d.level].every(Number.isFinite)||d.radius<=0)
        invalid.push('Invalid entrance '+key);
      const place=places.list.find(p=>p.id===d.destination);
      if(place?.building!==d.label)invalid.push('Entrance address mismatch '+key);
      // Upper B35 openings sit on actual walkable slabs. The campus mask
      // only describes the ground, so use the stairs route for those.
      if(d.y>.4)continue;
      let clear=false;
      for(const step of [.37,.65,.85,.97]){
        for(let i=0;i<24;i++){
          const a=i*Math.PI/12,r=d.radius*step;
          if(canStand(d.x+Math.cos(a)*r,d.z+Math.sin(a)*r)){clear=true;break;}
        }
        if(clear)break;
      }
      if(!clear)invalid.push('No accessible approach '+key);
    }
    for(const p of places.list){
      if(!p.arrive||![p.arrive.x,p.arrive.z,p.arrive.face].every(Number.isFinite))invalid.push('Invalid arrival '+p.id);
      else if(!canStand(p.arrive.x,p.arrive.z))blocked.push(p.id);
    }
    return {doors:doors.length,seats:seats.length,buildings:buildings.children.length,meshes:geometries.size,vertices,triangles,signs,
      numbersChecked:verticesChecked,solids:things.solids.length,arrivals:places.list.length,blocked,invalid};
  });
  console.log(result);
  if(!result.seats||!result.buildings||!result.vertices||!result.signs||!result.solids||!result.arrivals||
      result.invalid.length||result.blocked.length||errors.length)throw Error('Architecture audit failed');
}finally{await browser.close()}
