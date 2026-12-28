// Exercise the same placements in ordinary and storm winds. Verify both
// exported matrices and the actual buffers seen by the GPU, including
// the far tree impostors and the fine plants along the road.
import {start} from './browser.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const out=process.env.SHOTS;
if(out)mkdirSync(out,{recursive:true});
const mobile=!!process.env.MOBILE;
const quality=process.env.QUALITY||(mobile?'low':'high');
const {page,browser,errors}=await start({mobile,width:mobile?844:1280,height:mobile?390:720,
  query:'step&nopad&dpr=1&quality='+quality});
const views=[
  ['pool',159.535,-305.155,32,98,-25,58,16.8],
  ['row',212,-336,1.68,336,12,75,14.3],
  ['grove',208,-359,2.1,41,6,68,14.3],
  ['path',61,-75.59,1.68,72,-4,63,14.1],
  ['bed',70,-73.59,1.11,92,-18,61,14.1],
  ['avenue',97,-66,3.82,280,-6,54,14.1],
  ['court',30,-142,1.69,164,4,68,16.82],
  ['admin',75,-61,10.5,10,-2,56,15.12],
  ['frond',37,-139,10.92,76,8,58,15.12],
  ['skin',41,-140,1.76,106,22,65,15.12],
  ['palms',54,-7,1.68,188,11,70,16.5],
  ['frontRow',54,-40,1.78,181,9,68,16.42],
  ['gate',584,20,1.67,288,6,65,16.5],
  ['high',26,-196,23,145,-12,58,15.12],
  ['rain',75,-61,10.5,10,-2,56,15.12,'storm'],
  ['gust',37,-139,10.92,76,8,58,15.12,'storm'],
  ['rainyRow',212,-336,1.68,336,12,75,14.3,'storm'],
  ['rainyPath',61,-75.59,1.68,72,-4,63,14.1,'storm'],
  ['illustrated',75,-61,10.5,10,-2,56,15.12,'clear','native','storybook'],
  ['snow',61,-75.59,1.68,72,-4,63,14.1,'snow','snow'],
  ['pathAgain',61,-75.59,1.68,72,-4,63,14.1],
];
try{
  const inventory=await page.evaluate(async()=>{
    const a=window.__tg;
    await Promise.all([a.nature.ready,a.field.materialsReady]);
    a.climate.calendar('2026-12-13');
    const roots=new Map(),survey=new Map(),leaves=new Map();
    let hash=0;
    for(const [x,z,k,scale] of a.trees.trees) {
      const list=survey.get(k)||[];
      list.push([x,z,scale]);
      survey.set(k,list);
      for(const v of [x,z,k,scale])hash=Math.imul(hash,31)+Math.round(v*4096)|0;
    }
    const kinds=[...survey.keys()].sort((a,b)=>a-b);
    let counts=0,shears=0,palms=0;
    const caster=a.trees.casters.children;
    for(let i=0;i<caster.length;i+=3) {
      const wood=caster[i],leaf=caster[i+2];
      const rows=survey.get(kinds[i/3]);
      if(wood.count!==rows.length)throw Error('Lost source trees');
      for(const mesh of [wood,leaf]){
        for(const attr of Object.values(mesh.geometry.attributes)) {
          if(!attr.array.every(Number.isFinite))throw Error('Invalid foliage geometry');
        }
      }
      const isPalm=leaf.geometry.attributes.aDab.getW(0)===2;
      if(isPalm)palms+=wood.count;
      const M=wood.instanceMatrix.array;
      const attr=leaf.geometry.attributes;
      const cards=new Map();
      for(let j=0;j<attr.aRand.count;j+=4){
        if(attr.aDab.getW(j)>=2)continue;
        cards.set(attr.aRand.getX(j)+','+attr.aRand.getY(j),j);
      }
      for(let j=0;j<rows.length;j++){
        const [x,z,s]=rows[j],k=16*j;
        if(M[k+12]!==Math.fround(x)||M[k+14]!==Math.fround(z)||M[k+13]!==0)throw Error('Shifted foot');
        if(Math.abs(Math.hypot(M[k],M[k+2])-s)>1e-5)throw Error('Changed growth radius');
        const tilt=Math.hypot(M[k+4],M[k+6])/s;
        if(tilt>.05201)throw Error('Excessive lean');
        if(tilt>1e-4)shears++;
        for(let v=0;v<16;v++){
          if(!Number.isFinite(M[k+v]))throw Error('Invalid transform');
          if(caster[i+1].instanceMatrix.array[k+v]!==M[k+v]||leaf.instanceMatrix.array[k+v]!==M[k+v])throw Error('Detached branch');
        }
        const point=M[k+12]+','+M[k+14];
        if(!roots.has(point))roots.set(point,[]);
        roots.get(point).push(M.subarray(k,k+16));
        if(!leaves.has(point))leaves.set(point,[]);
        leaves.get(point).push({attr,cards,m:M.subarray(k,k+16)});
        counts++;
      }
    }
    // Read the dynamic list on each visit. It can move between draw
    // groups, but each matrix must stay identical to a caster.
    window.checkTrees=()=>{
      let visible=0,triangles=0;
      const seen=new Set();
      a.trees.group.traverseVisible(mesh=>{
        if(!mesh.geometry)return;
        const g=mesh.geometry;
        triangles+=(g.index?.count||g.attributes.position.count)*mesh.count/3;
        if(seen.has(mesh.instanceMatrix))return;
        seen.add(mesh.instanceMatrix);
        for(let j=0;j<mesh.count;j++){
          const m=mesh.instanceMatrix.array,k=16*j;
          const source=roots.get(m[k+12]+','+m[k+14]);
          if(!source?.some(t=>t.every((v,n)=>v===m[k+n])))throw Error('Draw and caster disagree');
          visible++;
        }
      });
      // The new wind function is shared. Verify every input to it for
      // each folded leaf, using the parent card's original diagonal.
      const tips=a.scene.getObjectByName('Folded leaves');
      let count=0,maxOffset=0;
      if(tips.parent.visible&&tips.visible&&Number.isFinite(tips.geometry.instanceCount)){
        const {aStart:s,aDir:d,aTint:t}=tips.geometry.attributes;
        for(let j=0;j<tips.geometry.instanceCount;j++){
          const anchor=t.getW(j)+','+d.getW(j);
          const key=t.getX(j)+','+t.getY(j);
          let best=Infinity;
          for(const {attr,cards,m} of leaves.get(anchor)||[]){
            const b=cards.get(key);
            if(b===undefined)continue;
            const p=attr.position,n=attr.aBall;
            const x=.5*(p.getX(b)+p.getX(b+2)),z=.5*(p.getZ(b)+p.getZ(b+2));
            const y=attr.aRand.getW(b);
            const u=m[12]+m[0]*x+m[4]*y+m[8]*z;
            const v=m[14]+m[2]*x+m[6]*y+m[10]*z;
            const h=m[13]+m[5]*y;
            const along=new a.THREE.Vector3().fromBufferAttribute(n,b).transformDirection(new a.THREE.Matrix4().fromArray(m));
            const target=new a.THREE.Vector3().fromBufferAttribute(d,j).normalize();
            best=Math.min(best,Math.hypot(u-s.getX(j),v-s.getZ(j),h-s.getY(j))+target.distanceTo(along));
          }
          if(!Number.isFinite(best))throw Error('Unattached folded leaf at '+anchor);
          maxOffset=Math.max(maxOffset,best);count++;
        }
      }
      return {visible,triangles,tips:count,maxOffset};
    };
    const brush=a.scene.getObjectByName('North woodland')?.geometry;
    let violations=0;
    if(brush){
      for(let j=0;j<brush.instanceCount;j++){
        const base=brush.attributes.aBase,x=base.getX(j),z=base.getZ(j);
        if(a.landAt(x,z)!==0||a.roadEdge(x,z)<6||a.field.growthAt(x,z)<.034)violations++;
      }
    }
    return {counts,hash,shears,palms,shrubs:brush?.instanceCount||0,violations,kinds:kinds.length,
      atlas:a.field.uniforms.tCanopy.value.image.width};
  });
  console.log('Trees',inventory);
  assert.equal(inventory.violations,0);
  assert.equal(inventory.atlas,mobile||quality==='low'?512:1024);
  assert.ok(inventory.counts>1000&&inventory.palms>20);
  if(!process.env.BASELINE)assert.ok(inventory.shears>150&&inventory.shrubs>0);
  const results=[];
  for(const view of views) {
    if(process.env.ONLY&&!process.env.ONLY.split(' ').includes(view[0]))continue;
    const [info,photo]=await page.evaluate(({view,shots,reps})=>{
      const a=window.__tg;
      const [name,x,z,y,turn,pitch,fov,hour,weather='clear',theme='native',art='real']=view;
      a.view={x,z,y,turn,pitch,fov};
      a.climate.theme(theme);a.climate.art(art);
      a.climate.weather(weather);
      a.climate.hour(hour);
      for(let j=0;j<5;j++)a.tick(1/30);
      const gl=a.renderer.getContext();
      if(gl.isContextLost())throw Error('Lost rendering context');
      const pixel=new Uint8Array(4);
      const wait=()=>gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      wait();
      const before=performance.now();
      for(let i=0;i<reps;i++)a.tick(1/30);
      wait();
      const ms=Math.round((performance.now()-before)/reps*10)/10;
      const gpuError=gl.getError();
      if(gpuError!==gl.NO_ERROR)throw Error(name+' reported WebGL error '+gpuError);
      const flora=a.scene.getObjectByName('Nearby garden leaves');
      const g=flora.geometry;
      const count=flora.visible?g.instanceCount:0;
      let hash=0,flowering=0,raised=0;
      for(let i=0;i<count;i++){
        if(!Number.isFinite(g.attributes.aBase.getX(i)))throw Error('Invalid sprig');
        if(g.attributes.aColor.getW(i)>0){
          flowering++;
          if(g.attributes.aBase.getY(i)>.49)raised++;
        }
        for(let j=0;j<16;j++)hash=Math.imul(hash,31)+Math.round(g.attributes.aBase.data.array[i*16+j]*4096)|0;
      }
      const wind=a.field.uniforms.uWind.value.z;
      const info={name,ms,...window.checkTrees(),wind,count,flowering,raised,hash,draws:a.frame.stats.calls};
      return [info,shots?a.renderer.domElement.toDataURL('image/jpeg',.948).split(',')[1]:null];
    },{view,shots:!!out,reps:+process.env.REPS||3});
    results.push(info);
    if(photo)writeFileSync(out+'/'+view[0]+'.jpg',Buffer.from(photo,'base64'));
    console.log(JSON.stringify(info));
    if(!process.env.BASELINE)assert.ok(info.maxOffset<.00012,'Detached tips in '+info.name+' '+info.maxOffset);
    if(view[8]==='storm')assert.ok(info.wind>6);
    if(info.name==='path'&&!process.env.BASELINE)assert.ok(info.flowering>50&&info.raised>10);
  }
  if(!process.env.ONLY)assert.ok(results.some(r=>r.tips>0));
  const paths=results.filter(r=>['path','pathAgain','rainyPath'].includes(r.name));
  assert.ok(new Set(paths.map(r=>r.hash)).size<=1);
  assert.deepEqual(errors,[]);
  if(out)writeFileSync(out+'/stats.json',JSON.stringify({inventory,results},null,2));
}finally{await browser.close()}
