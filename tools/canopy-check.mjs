// Exercise the same placements in ordinary and storm winds. Verify both
// exported matrices and the actual buffers seen by the GPU, including
// the far tree impostors and the fine plants along the road.
import {start} from './browser.mjs';
import {growthGLSL} from '../src/nature/tree-growth.js';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const out=process.env.SHOTS;
if(out)mkdirSync(out,{recursive:true});
const mobile=!!process.env.MOBILE;
const quality=process.env.QUALITY||(mobile?'low':'high');
// Maximum triangles per surveyed model, by kind and LOD. Count wood,
// hearts and cutouts together, including meshes currently out of view.
const triangleLimit={
  9:[15286,1619,74],10:[16062,1706,78],12:[18860,1970,90],13:[15244,1619,74],
  14:[18443,1897,90],15:[13594,1379,68],16:[10911,1180,54],17:[16426,1622,80],
  18:[11268,1264,54],19:[11954,1171,64],20:[712,324,184],21:[7847,684,32],
  22:[9804,849,78],23:[562,254,194],24:[15355,1387,66],25:[4145,791,44],
  26:[3070,605,38],27:[1427,609,409],28:[7082,631,30]
};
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
  // Read the actual vertex shader's answer without disturbing the game
  // renderer. The close folded leaves get their positions from CPU code.
  // Comparing the two catches drift in either implementation.
  if(!process.env.BASELINE)await page.evaluate(source=>{
    const gl=new OffscreenCanvas(1,1).getContext('webgl2');
    const program=gl.createProgram();
    function attach(type,body){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+body);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    attach(gl.VERTEX_SHADER,source+'\nin vec3 base; out vec3 tip; void main(){tip=growPoint(base);gl_Position=vec4(tip,1.);}');
    attach(gl.FRAGMENT_SHADER,'out vec4 color;void main(){color=vec4(1.);}');
    gl.bindAttribLocation(program,0,'base');
    gl.bindAttribLocation(program,1,'aGrowth');
    gl.transformFeedbackVaryings(program,['tip'],gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);
    gl.vertexAttribPointer(1,4,gl.UNSIGNED_BYTE,true,16,12);
    const results=gl.createBuffer();
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,results);
    window.projectTips=points=>{
      const positions=new Float32Array(points.length*4);
      const bytes=new Uint8Array(positions.buffer);
      points.forEach(({base,profile},i)=>{
        positions.set(base,i*4);
        bytes.set(profile.subarray(0,4),i*16+12);
      });
      const out=new Float32Array(points.length*3);
      gl.bufferData(gl.ARRAY_BUFFER,positions,gl.STREAM_DRAW);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,out.byteLength,gl.STREAM_READ);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS,0,points.length);
      gl.endTransformFeedback();
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,out);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Tree growth probe failed');
      return out;
    };
  },growthGLSL);
  const inventory=await page.evaluate(async ({limits,baseline})=>{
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
    if(!baseline){
      // Both the leaf and flower stencils must survive the packed upload.
      // In particular an alpha-premultiplied canvas erases unflowered leaves.
      const leaf=a.trees.group.children.find(m=>m.material.uniforms.tBrushLeaf);
      const {data,width,height}=leaf.material.uniforms.tLeaf.value.image;
      if(!data||width!==256||height!==256)throw Error('Unexpected spray atlas');
      const areas=[0,0,0];
      let plain=0;
      for(let i=0;i<data.length;i+=4){
        const area=i%1024<512?0:i<131072?1:2;
        if(data[i+3]>128)areas[area]++;
        else if(data[i+1]>128)plain++;
      }
      if(plain<1000||areas.some(n=>n<1200))throw Error('Damaged leaf or petal stencil '+[plain,...areas]);
    }
    const batches=new Map();
    for(const {instanceMatrix,geometry} of a.trees.group.children){
      const triangles=(geometry.index?.count??geometry.attributes.position.count)/3;
      batches.set(instanceMatrix,(batches.get(instanceMatrix)??0)+triangles);
    }
    if(batches.size!==3*kinds.length)throw Error('Expected three detail levels per tree');
    const costs=[...batches.values()];
    for(const [i,faces] of costs.entries()){
      const kind=kinds[Math.floor(i/3)],level=i%3;
      if(!limits[kind]||!(faces>0&&faces<=limits[kind][level])){
        throw Error('Geometry budget for tree '+kind+' LOD '+level+' is exceeded or missing: '+faces);
      }
    }
    let counts=0,shears=0,palms=0,joints=0;
    const caster=a.trees.casters.children,forms=new Set();
    for(let i=0;i<caster.length;i+=3) {
      const wood=caster[i],leaf=caster[i+2];
      const records=wood.userData.traits;
      if(!baseline&&(records?.length!==wood.count*2||records!==leaf.userData.traits))
        throw Error('Missing shared growth records');
      const bytes=new Uint8Array(records?.buffer);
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
      // The wood vertex and the hinge of its spray must receive the
      // same position, seed and direction for all phases of the gust.
      const twigs=wood.geometry.attributes;
      for(let j=0;j<(twigs.aWood?.count||0);j++){
        if(twigs.aWood.getY(j)===0)continue;
        const key=twigs.aWood.getY(j)+','+twigs.aWood.getZ(j);
        const tip=cards.get(key);
        if(tip===undefined)throw Error('Missing leaf on outer twig');
        for(const axis of ['getX','getY','getZ']){
          if(twigs.position[axis](j)!==attr.aPivot[axis](tip)||
             twigs.normal[axis](j)!==attr.aBall[axis](tip))
            throw Error('Misaligned branch tip '+key);
        }
        joints++;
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
        const m=M.subarray(k,k+16),profile=bytes.subarray(j*8,j*8+8);
        if(!baseline)forms.add(profile.join(','));
        roots.get(point).push({m,profile});
        if(!leaves.has(point))leaves.set(point,[]);
        leaves.get(point).push({attr,cards,m,profile});
        counts++;
      }
    }
    // Read the dynamic list on each visit. It can move between draw
    // groups, but each matrix must stay identical to a caster.
    window.checkTrees=()=>{
      let visible=0,triangles=0;
      const seen=new Map();
      a.trees.group.traverseVisible(mesh=>{
        if(!mesh.geometry)return;
        const g=mesh.geometry;
        triangles+=(g.index?.count||g.attributes.position.count)*mesh.count/3;
        const stream=g.attributes.aGrowth?.data;
        if(!baseline&&(!stream||g.attributes.aFlush?.data!==stream||stream.stride!==8))
          throw Error('Missing packed growth stream');
        if(seen.has(mesh.instanceMatrix)){
          if(seen.get(mesh.instanceMatrix)!==stream)throw Error('Wood and crown disagree');
          return;
        }
        seen.set(mesh.instanceMatrix,stream);
        for(let j=0;j<mesh.count;j++){
          const m=mesh.instanceMatrix.array,k=16*j;
          const source=roots.get(m[k+12]+','+m[k+14]);
          if(!source?.some(t=>t.m.every((v,n)=>v===m[k+n])&&
            (baseline||t.profile.every((v,n)=>v===stream.array[j*8+n]))))throw Error('Draw and caster disagree');
          visible++;
        }
      });
      // The new wind function is shared. Verify every input to it for
      // each folded leaf, using the parent card's original diagonal.
      const tips=a.scene.getObjectByName('Folded leaves');
      const points=[];
      let maxOffset=0;
      if(tips.parent.visible&&tips.visible&&Number.isFinite(tips.geometry.instanceCount)){
        const {aStart:s,aDir:d,aTint:t,aFlush:flush,aStem:stem}=tips.geometry.attributes;
        for(let j=0;j<tips.geometry.instanceCount;j++){
          const anchor=t.getW(j)+','+d.getW(j);
          const key=t.getX(j)+','+t.getY(j);
          let found=false;
          for(const {attr,cards,m,profile} of leaves.get(anchor)||[]){
            const b=cards.get(key);
            if(b===undefined)continue;
            if(!baseline&&['getX','getY','getZ','getW'].some((get,i)=>Math.round(255*flush[get](j))!==profile[4+i]))continue;
            if(!baseline&&(Math.abs(stem.getX(j)-profile[3]/255/m[5])>1e-6||
              Math.round(255*stem.getY(j))!==profile[2]))throw Error('Twig sway differs from parent');
            const p=attr.position,n=attr.aBall;
            const x=.5*(p.getX(b)+p.getX(b+2)),z=.5*(p.getZ(b)+p.getZ(b+2));
            const y=attr.aRand.getW(b);
            const along=new a.THREE.Vector3().fromBufferAttribute(n,b).transformDirection(new a.THREE.Matrix4().fromArray(m));
            const target=new a.THREE.Vector3().fromBufferAttribute(d,j).normalize();
            points.push({j,m,base:[x,y,z],profile,angle:target.distanceTo(along)});
            found=true;
            break;
          }
          if(!found)throw Error('Unattached folded leaf at '+anchor);
        }
        if(points.length){
          const tips=baseline?points.flatMap(p=>p.base):window.projectTips(points);
          points.forEach(({j,m,angle},i)=>{
            const x=tips[3*i],y=tips[3*i+1],z=tips[3*i+2];
            const u=m[12]+m[0]*x+m[4]*y+m[8]*z;
            const v=m[14]+m[2]*x+m[6]*y+m[10]*z;
            const h=m[13]+m[5]*y;
            maxOffset=Math.max(maxOffset,Math.hypot(u-s.getX(j),v-s.getZ(j),h-s.getY(j))+angle);
          });
        }
      }
      return {visible,triangles,tips:points.length,maxOffset};
    };
    const brush=a.scene.getObjectByName('North woodland')?.geometry;
    let violations=0;
    if(brush){
      for(let j=0;j<brush.instanceCount;j++){
        const base=brush.attributes.aBase,x=base.getX(j),z=base.getZ(j);
        if(a.landAt(x,z)!==0||a.roadEdge(x,z)<6||a.field.growthAt(x,z)<.034)violations++;
      }
    }
    return {counts,forms:forms.size,hash,shears,palms,joints,shrubs:brush?.instanceCount||0,violations,kinds:kinds.length,
      atlas:a.field.uniforms.tCanopy.value.image.width,profiles:costs.length};
  },{limits:triangleLimit,baseline:!!process.env.BASELINE});
  console.log('Trees',inventory);
  assert.equal(inventory.violations,0);
  assert.equal(inventory.atlas,mobile||quality==='low'?512:1024);
  assert.ok(inventory.counts>1000&&inventory.palms>20);
  if(!process.env.BASELINE)assert.equal(inventory.forms,inventory.counts);
  if(!process.env.BASELINE)assert.ok(inventory.shears>150&&inventory.shrubs>0&&inventory.joints>0);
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
          // The card pivot is buried in the core. Sample the flower
          // centre at UV y=.745 on the same unit plane as the shader.
          const head=g.attributes.aBase.getY(i)+.245*g.attributes.aV.getY(i);
          if(head>.49)raised++;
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
  if(!process.env.BASELINE&&!process.env.ONLY){
    const motion=await page.evaluate(()=>{
      const a=window.__tg;
      const field=a.field.uniforms;
      const flow=field.uCanopyFlow.value;
      const weather=a.scene.getObjectByName('Precipitation');
      const litter=a.scene.getObjectByName('Dry leaves, petals and pebbles').geometry;
      const {aDrop:d,aFold:f,aStart:s}=litter.attributes;
      const buds=weather.geometry.attributes.aBud;
      const step=n=>{for(let i=0;i<n;i++)a.tick(1/30);};
      const styles=()=>{
        const result=[];
        for(let j=0;j<litter.instanceCount;j++){
          if(d.getW(j)<=.001)continue;
          if(s.getZ(j)!==0)throw Error('An airborne leaf hid a piece of ground litter');
          result.push(f.getW(j));
        }
        return result;
      };
      const previous=a.reduced();
      a.setReduced(false);
      a.view={x:354,z:-29,y:1.6,turn:267,pitch:4,fov:60};
      a.climate.theme('native');a.climate.weather('clear');
      step(10);
      const normal=styles(),staticVersion=s.data.version;
      const t=flow.z;
      step(6);
      if(flow.z<=t||flow.w<.1)throw Error('Inactive wind');
      a.climate.theme('garden');
      a.climate.weather('leaves');step(5);
      if(field.uTreeCycle.value.w!==1)throw Error('Leaves weather should override spring blossom');
      const autumn=styles(),version=buds.version;
      const branches=Array.from({length:Math.ceil(weather.geometry.instanceCount/buds.meshPerAttribute)},
        (_,i)=>buds.getY(i)).filter(y=>y>0).length;
      step(4);
      if(buds.version!==version||s.data.version!==staticVersion)throw Error('Static buffers streamed every frame');
      a.climate.theme('autumn');
      a.climate.weather('blossom');step(6);
      if(field.uTreeCycle.value.w!==-1)throw Error('Petals weather should override autumn colour');
      const spring=styles();
      a.setReduced(true);step(3);
      const freeze=flow.clone();
      step(4);
      if(styles().length||weather.visible||flow.w!==0||!flow.equals(freeze))throw Error('Motion in reduced mode');
      a.setReduced(false);
      a.climate.weather('snow');step(10);
      if(styles().length||field.uTreeCycle.value.lengthSq()!==0)throw Error('Unexpected leaf fall or bloom in snow');
      a.climate.theme('native');
      a.climate.weather('clear');
      a.view={x:30,z:-142,y:1.69,turn:164,pitch:4,fov:68};
      step(30);
      if(styles().length)throw Error('Unexpected leaf fall in open court');
      a.setReduced(previous);
      if(a.renderer.getContext().getError())throw Error('Wind rendering error');
      return {normal,autumn,spring,branches};
    });
    for(const [list,expected] of [[motion.normal,5],[motion.autumn,6],[motion.spring,7]]){
      assert.ok(list.length&&list.every(k=>k===expected),'Unexpected seasonal debris '+JSON.stringify(motion));
    }
    assert.ok(motion.branches>0);
    console.log('Branches in seasonal draw',motion.branches);
  }
  assert.deepEqual(errors,[]);
  if(out)writeFileSync(out+'/stats.json',JSON.stringify({inventory,results},null,2));
}finally{await browser.close()}
