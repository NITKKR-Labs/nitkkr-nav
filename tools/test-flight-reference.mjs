import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alignFlight,sourceSelection,createReferences} from '../src/experience/flight-reference.js';
import {WEST_FACE,DRIVE,facePoint,drivePier} from '../src/campus/architecture/sports-approach.js';
import {PITCH_LIGHTS} from '../src/campus/architecture/sports-layout.js';
import {fieldScrub,poolLawn,roughMargin} from '../src/campus/field-margin.js';
import {mulberry} from '../src/lib/noise.js';
const flights=JSON.parse(readFileSync(new URL('../src/experience/tracks.json',import.meta.url)));
function viewAt(id,time,aspect=16/9){
  const [,x,y,z,turn,pitch]=flights.find(f=>f.id===id).path.find(p=>p[0]===time);
  return alignFlight({x,y,z,turn,pitch,fov:54},id,time,aspect);
}
const R=Math.PI/180;
function pixel(v,x,z,y=0){
  const dx=x-v.x,dz=z-v.z,dy=y-v.y;
  const across=dx*Math.cos(v.turn*R)+dz*Math.sin(v.turn*R);
  const ahead=dx*Math.sin(v.turn*R)-dz*Math.cos(v.turn*R);
  const depth=ahead*Math.cos(v.pitch*R)+dy*Math.sin(v.pitch*R);
  const up=dy*Math.cos(v.pitch*R)-ahead*Math.sin(v.pitch*R);
  const f=540/Math.tan(v.fov*R*.5);
  return [960+across*f/depth,540-up*f/depth];
}

test('calibrated goal and four observed light poles agree with the survey frames',()=>{
  const pitchNorth=[79+51*Math.sin(7.5*R),-271-51*Math.cos(7.5*R)];
  const [north,...nearby]=PITCH_LIGHTS.map(([x,z])=>[x,z]);
  const lights=nearby.slice(0,3);
  const [px,py]=pixel(viewAt(4,124),...north);
  assert.ok(Math.hypot(px-806,py-738)<9,'Fourth western mast');
  for(const [id,t,goal,poles] of [
    [4,124,[1042,745],[null,[648,831],[501,915]]],
    [9,44,[129,718],[[278,777],[786,781],[1289,784]]],
    [9,54,[50,778],[]],
  ]){
    const v=viewAt(id,t);
    for(const [index,expected] of [goal,...poles].entries()){
      // The north-west pole merges with the ground in the Jubilee
      // pass. Use its paired lamps, visible above the band of green.
      if(!expected){
        const [x,y]=pixel(v,42.5,-292,8.38);
        assert.ok(Math.hypot(x-743,y-718)<10);
        continue;
      }
      const actual=pixel(v,...(index===0?pitchNorth:lights[index-1]));
      assert.ok(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<(index===0?14:26),
        JSON.stringify({id,t,index,actual,expected}));
    }
  }
});

test('the camera and object-fit cover retain the same centre and focal length on rotation',()=>{
  for(const aspect of [.45,1,16/9,2.16,3.2]){
    const v=viewAt(4,124,aspect);
    const f=540/Math.tan(v.fov*R*.5);
    assert.ok(Math.abs(f-1480*Math.max(1,aspect/(16/9)))<.001);
  }
  assert.equal(viewAt(1,40).turn,flights[0].path[20][4]);
  for(const f of flights)for(const [t] of f.path){
    const v=viewAt(f.id,t);
    assert.ok(Object.values(v).every(Number.isFinite)&&v.y>0&&v.fov>20&&v.fov<60);
  }
});

test('a multi-selection handles native file names, numbered copies, missing clips and duplicate numbers',()=>{
  const a={name:'Flight 04 - Golden Jubilee.mp4'},b={name:'example_0009.MP4'},c={name:'test.mp4'};
  const clips=sourceSelection([a,c,b,{name:'example_0004.mp4'}],flights,9);
  assert.equal(clips.id,9);
  assert.equal(clips.byId.size,2);
  assert.equal(clips.byId.get(4),a);
  assert.equal(sourceSelection([b],flights,4).id,9);
  assert.equal(sourceSelection([c],flights,4).id,4);
  assert.equal(sourceSelection([c,c],flights,4).byId.size,0);
});

test('switching clips releases the old URL, clips stay local and the fallback clock keeps advancing',async()=>{
  const v={src:null,paused:true,readyState:2,videoWidth:1920,videoHeight:1080,currentTime:0,duration:32,
    play(){return Promise.reject(Object.assign(Error('Playback disabled'),{name:'NotAllowedError'}));},
    pause(){this.paused=true;},load(){},removeAttribute(key){this[key]=null;}};
  const state={time:5,rate:1,running:true};
  let notices=0;
  const source=createReferences({notify:()=>notices++,onChange(){},getState:()=>state});
  const byId=new Map([[4,new Blob(['test'])],[9,new Blob(['test2'])]]);
  source.choose({byId},v);source.open(4);
  const url=v.src,old=v.onerror;
  assert.equal(v.src.startsWith('blob:'),true);
  v.onloadedmetadata();
  assert.equal(v.currentTime,5);
  await new Promise(r=>setImmediate(r));
  assert.equal(source.advance(5,.3,1),5.3);
  assert.equal(v.currentTime,5.3);
  source.open(9);old();
  assert.equal(notices,0);
  assert.notEqual(url,v.src);
  await assert.rejects(fetch(url));
  source.open(12);
  assert.equal(source.video,null);
  assert.equal(source.count,2);
  source.open(4);v.onerror();
  assert.equal(notices,1);
  assert.equal(source.count,1);
  source.clear();
  assert.equal(source.count,0);assert.equal(v.hidden,true);assert.equal(source.mode,'');
});

test('the rough plot and cut-through leave the football, nets, trail and pool clear',()=>{
  assert.equal(roughMargin(164,-273),1);
  assert.equal(roughMargin(139,-210),1);
  assert.equal(roughMargin(206,-201),1);
  assert.equal(poolLawn(208,-241),1);
  for(const [x,z] of [[214,-297],[208,-241],[79,-271],[116.2,-206.2],[115,-253],[119,-299],[129,-340],[127,-330],[200,-184],[114,-229]]){
    assert.equal(roughMargin(x,z),0,JSON.stringify([x,z]));
  }
  for(let x=110;x<258;x+=.5)for(let z=-339;z<-157;z+=.5){
    const rough=roughMargin(x,z),green=poolLawn(x,z);
    assert.ok(rough>=0&&rough<=1&&green>=0&&green<=1);
    assert.ok(green*rough===0);
  }
  const generate=small=>fieldScrub(mulberry(34897),x=>x>127,small);
  const high=generate(false),low=generate(true);
  assert.ok(high.length>low.length&&high.length<16*5000);
  const roots=data=>{
    const set=new Set();
    for(let i=0;i<data.length;i+=16){
      const [x,y,z]=data.slice(i,i+3);
      assert.ok(x>127&&y>0&&y<.4&&roughMargin(x,z)>.77);
      set.add(x+','+z);
    }
    return set;
  };
  assert.deepEqual(roots(high),roots(low));
  assert.deepEqual(fieldScrub(mulberry(8),()=>false,false),[]);
});
test('The sports sign, columns and gate coincide with the measured approach in Flight 08',()=>{
  const {width,project,signWidth:w,signBase:b,signHeight:h,front,bay}=WEST_FACE;
  const controls=[
    [facePoint(-w/2,project),b+h],[facePoint(w/2,project),b],
    [facePoint(-bay/2,front),.04],[facePoint(bay/2,front),.04],
    [facePoint(width/2),.06],[drivePier(-1),1.5],[drivePier(1),1.5],
    [drivePier(-1),.06],[drivePier(1),.06],
  ];
  // Whole 768 × 432 frames, without the crop used to pick the landmarks.
  for(const [t,targets] of [
    [42,[[285,138],[408,155],[318,205],[376,209],[608,206],[424,210],[612,216],[424,257],[611,268]]],
    [48,[[137,137],[278,158],[176,212],[245,215],[481,204],[295,216],[490,221],[295,270],[490,277]]],
    [52,[[63,136],[227,159],[110,222],[190,224],[447,208],[237,233],[472,236]]],
    [60,[null,[195,158],[53,235],[151,237],[455,216],[191,268],[545,274]]],
    [68,[null,[94,155],null,[31,280],[493,237]]],
    [72,[null,null,null,null,[517,250]]],
    [84,[[97,79],[655,144],[238,341],[493,348]]],
  ]){
    const v=viewAt(8,t);
    targets.forEach((expected,i)=>{
      if(!expected)return;
      const [pt,y]=controls[i], [u,w]=pixel(v,...pt,y);
      const error=Math.hypot(.4*u-expected[0],.4*w-expected[1]);
      assert.ok(error<8,JSON.stringify({t,i,error}));
    });
  }
  assert.ok(DRIVE.span-1.213>3.78);
});
