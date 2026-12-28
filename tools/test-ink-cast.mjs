import {after,test} from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Quaternion,Vector3} from 'three';
import {joints,man,rig,surfaceProbe} from './student-fixture.mjs';
import {PART,studentGeometry} from '../src/social/outfit.js';
import {performer,period,sampleRoutine} from '../src/social/routine.js';

const model=studentGeometry(man,rig.index,true);
after(()=>model.dispose());
const {position,aPart,aJoints,aWeights}=model.attributes;
const point=i=>new Vector3().fromBufferAttribute(position,i);
const sides=[['l',1],['r',-1]];

// Store each directed edge with the third corner of its triangle. The
// opposite direction must come from the neighbouring face. Work entirely
// with indices, so two overlapping caps cannot masquerade as a joined wrist.
function armSurface(side,sign){
  const links=new Map(),weights=new Set();
  for(let i=0;i<position.count;i++){
    if(aPart.getX(i)!==PART.SKIN||sign*position.getX(i)<.1)continue;
    links.set(i,new Map());
    for(let k=0;k<4;k++)if(aWeights.getComponent(i,k)>0)weights.add(aJoints.getComponent(i,k));
  }
  let faces=0,volume=0;
  function edge(i,j,k){
    const fan=links.get(i);
    assert(!fan.has(j),'duplicate directed edge '+i+' to '+j);
    fan.set(j,k);
  }
  assert(model.index);
  const index=model.index.array;
  for(let f=0;f<index.length;f+=3){
    const i=index[f],j=index[f+1],k=index[f+2];
    if(!links.has(i)&&!links.has(j)&&!links.has(k))continue;
    assert(links.has(i)&&links.has(j)&&links.has(k),'arm triangle crosses into another surface');
    edge(i,j,k);edge(j,k,i);edge(k,i,j);
    const a=point(i),normal=point(j).sub(a).cross(point(k).sub(a));
    assert(normal.lengthSq()>1e-16,'collapsed triangle at '+f/3);
    volume+=a.dot(normal)/6;
    faces++;
  }
  assert(volume>0,'inward-facing arm '+side);
  for(const [i,fan] of links){
    assert(fan.size>=3,'orphaned vertex '+i);
    for(const j of fan.keys())assert(links.get(j).has(i),'open edge '+i+' to '+j);
    // A pinched point can have two complete fans but still pass edge counts.
    const around=new Set(),start=fan.keys().next().value;
    let j=start;
    while(!around.has(j)){around.add(j);j=fan.get(j);}
    assert(j===start&&around.size===fan.size,'broken triangle fan at '+i);
  }
  const reached=new Set([links.keys().next().value]);
  for(const i of reached)for(const j of links.get(i).keys())reached.add(j);
  assert.equal(reached.size,links.size,'detached skin on '+side);
  assert.equal(links.size-3*faces/2+faces,2,'unexpected hole in arm '+side);
  const bones=['upperarm','lowerarm','radius','cuff','carpus','hand'];
  for(const finger of ['thumb','index','middle','ring','pinky']){
    for(const segment of ['01','02','03'])bones.push(finger+'_'+segment);
  }
  for(const bone of bones)assert(weights.has(rig.index[bone+'_'+side]),'missing skin on '+bone+'_'+side);
  return {links,faces};
}

// The magnitude of the vector area is invariant under rigid motion.
function area(points){
  let x=0,y=0,z=0;
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    x+=a.y*b.z-a.z*b.y;
    y+=a.z*b.x-a.x*b.z;
    z+=a.x*b.y-a.y*b.x;
  }
  return Math.hypot(x,y,z)/2;
}

function wristSections(links,skin){
  const sections=new Map(),bridges=[];
  for(const i of skin.vertices){
    const x=position.getX(i);
    if(!sections.has(x))sections.set(x,[]);
    sections.get(x).push(i);
    for(const j of links.get(i).keys()){
      if(j<i||!skin.points[j]||position.getX(j)===x)continue;
      bridges.push({a:skin.points[i],b:skin.points[j],length:point(i).distanceTo(point(j))});
    }
  }
  const rings=[];
  for(const [x,vertices] of sections){
    // Walk the actual cross-section edges regardless of buffer ordering.
    const loop=new Set();
    let previous,current=vertices[0];
    while(!loop.has(current)){
      loop.add(current);
      const next=[...links.get(current).keys()].filter(j=>position.getX(j)===x);
      assert.equal(next.length,2,'wrist ring at '+x);
      [previous,current]=[current,next[0]===previous?next[1]:next[0]];
    }
    assert(current===vertices[0]&&loop.size===vertices.length&&loop.size>=8);
    rings.push({rest:area([...loop].map(point)),posed:[...loop].map(i=>skin.points[i])});
  }
  assert(rings.length>=6&&bridges.length>0,'insufficient wrist coverage');
  return {rings,bridges};
}

for(const [side,sign] of sides)test((sign>0?'Left':'Right')+' arm stays connected from shoulder to fingertips through the full performance',t=>{
  const {links,faces}=armSurface(side,sign);
  const skin=surfaceProbe(model,(part,x)=>part===PART.SKIN&&x*sign>=.65&&x*sign<=.75);
  const {rings,bridges}=wristSections(links,skin);
  const actor=performer(),data=new Float32Array(rig.rowSize);
  const hand=rig.index['hand_'+side],wrist=joints[hand];
  const proximal=['lowerarm','radius','cuff','carpus'].map(name=>rig.index[name+'_'+side]);
  const m=new Matrix4(),at=new Vector3(),other=new Vector3(),axis=new Vector3(sign,0,0);
  const parent=new Quaternion(),child=new Quaternion();
  const fps=60,degrees=180/Math.PI;
  let minArea=1,maxArea=1,minEdge=1,maxEdge=1,maxGap=0;
  let minBend=180,maxBend=0,minTwist=180,maxTwist=0;
  assert.equal(period,40);
  for(let frame=0;frame<fps*period;frame++){
    const time=frame/fps;
    rig.write(sampleRoutine(actor,time),time,data,0);
    rig.fitDigits(data,0);
    skin.pose(data);
    // Every intermediate twist frame pivots on the same physical wrist.
    m.fromArray(data,16*hand);
    at.copy(wrist).applyMatrix4(m);
    child.setFromRotationMatrix(m).normalize();
    for(const id of proximal){
      m.fromArray(data,16*id);
      maxGap=Math.max(maxGap,other.copy(wrist).applyMatrix4(m).distanceTo(at));
      if(id===proximal[0])parent.setFromRotationMatrix(m).normalize();
    }
    const relative=parent.invert().multiply(child).normalize();
    const bend=other.copy(axis).applyQuaternion(relative).angleTo(axis)*degrees;
    const twist=2*Math.atan2(Math.abs(relative.x),Math.abs(relative.w))*degrees;
    minBend=Math.min(minBend,bend);maxBend=Math.max(maxBend,bend);
    minTwist=Math.min(minTwist,twist);maxTwist=Math.max(maxTwist,twist);
    for(const {rest,posed} of rings){
      const ratio=area(posed)/rest;
      minArea=Math.min(minArea,ratio);
      maxArea=Math.max(maxArea,ratio);
    }
    for(const {a,b,length} of bridges){
      const ratio=a.distanceTo(b)/length;
      minEdge=Math.min(minEdge,ratio);
      maxEdge=Math.max(maxEdge,ratio);
    }
  }
  t.diagnostic(links.size+' vertices, '+faces+' faces, '+rings.length+' sections, '+bridges.length+
    ' connecting edges over '+fps*period+' frames. Minimum area '+(100*minArea).toFixed(2)+
    '%, max bend '+maxBend.toFixed(2)+'°, max twist '+maxTwist.toFixed(2)+'°, pivot gap '+(1000*maxGap).toFixed(5)+' mm');
  assert(maxGap<.00001,'wrist pivot separation '+maxGap);
  assert(minArea>.96&&maxArea<1.02,'area ratios '+[minArea,maxArea]);
  assert(minEdge>.4&&maxEdge<1.75,'edge length ratios '+[minEdge,maxEdge]);
  // A frozen hand should not pass the upper limits by avoiding the motion.
  assert(maxBend-minBend>50&&maxBend<60,'wrist bend range '+[minBend,maxBend]);
  assert(maxTwist-minTwist>80&&maxTwist<98,'wrist twist range '+[minTwist,maxTwist]);
});
