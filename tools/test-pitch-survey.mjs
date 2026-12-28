// Real sports geometry and collisions. Replace only labels and shader
// colour lookups so this can run without a canvas, the world bake or a GPU.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {PerspectiveCamera,Scene,Vector3} from 'three';
import {createActivities} from '../src/activities/index.js';
import {clearPaving} from '../src/campus/paving.js';
import data from '../src/campus/data/places.json' with {type:'json'};
import evidence from '../src/campus/data/evidence.json' with {type:'json'};
import {COURTS,HANDBALL,BALL_BADMINTON,KHO_KHO,PITCH_LIGHTS,fieldPoint,courtPoint} from '../src/campus/architecture/sports-layout.js';

const hooks=registerHooks({load(url,ctx,next){
  const source=code=>({format:'module',shortCircuit:true,source:code});
  if(url.endsWith('/campus/world.js'))return source("export const glsl=()=>'vec3(1.)', COLOUR={};");
  if(url.endsWith('/things/signs.js'))return source('export const signShape=()=>1, signUv=()=>[0,0,1,1], signSheet=()=>null;');
  if(url.endsWith('.json'))return source('export default '+readFileSync(new URL(url),'utf8'));
  return next(url,ctx);
}});
const {createSports}=await import('../src/campus/architecture/sports.js');
const {cleared,solidAt}=await import('../src/campus/things/index.js');
hooks.deregister();
const field={uniforms:{uWet:{value:0},uWalker:{value:{w:0}}}};
const grounds=createSports(field);
const {solids,lights}=grounds.userData;
const pitch=COURTS.football;
const place=id=>data.places.find(p=>p.id===id);
const near=(p,x,z,r=.001)=>Math.hypot(p.x-x,p.z-z)<r;
const stops=[
  ['football-ground',pitch,2,'seen'],['handball',HANDBALL,15,'inferred'],
  ['kho-kho',KHO_KHO,13,'virtual'],['ball-badminton',BALL_BADMINTON,14,'virtual'],
];

test('Playing, replay, room spectators and free walking select the correct chalk at the same ground',()=>{
  const chalk=grounds.getObjectByName('Courts and running track').material.uniforms.uSportsPlay;
  assert.equal(chalk.value,0);
  const noop=()=>{};
  const room={status:'idle',sample:noop,join:()=>true,leave:noop};
  const social={pitch:room,getState:()=>({status:'online',crowd:false,peers:[],look:{}}),
    setKeeper:noop,sit:noop,setFootball:noop,submitResult:noop};
  const player={x:0,y:0,z:0,yaw:0};
  const game=createActivities({field,social,player,walker:{vel:new Vector3()},camera:new PerspectiveCamera(),
    scene:new Scene(),input:{release:noop},isThird:()=>false,setThird:noop,arrive:noop});
  // A visitor arriving at the cones must be able to start the lesson
  // immediately and must not get the neighbouring keep-ups prompt.
  const arrival=place('football-ground').arrive;
  Object.assign(player,{x:arrival.x,z:arrival.z,onGround:true});
  assert.equal(game.offer(player)?.id,'first-touch');
  const step=expected=>{game.update(1/60,{paused:true});assert.equal(chalk.value,expected)};
  for(const [id,code] of [['track',2],['football',1],['first-touch',1],['fours',3],['room-football',3]]){
    assert.ok(game.start(id));
    step(code);
    if(id==='fours'){
      const replay=game.football.replay;
      replay.record(game.model.state);
      for(let i=0;i<60;i++){
        game.model.advance(1/60);
        replay.record(game.model.state);
      }
      assert.ok(replay.finish(1));
      assert.ok(replay.command('open'));
      // The post-match replay retains the id but uses the result phase.
      game.getState().phase='result';
      step(3);
      assert.ok(replay.command('close'));
    }
    game.stop();step(0);
  }
  room.status='spectating';step(3);
  room.status='idle';step(0);
  game.dispose();
});

test('Arrivals keep the player on their own court, clear of all nets and posts',()=>{
  for(const [id,site,,basis] of stops){
    const {arrive,short}=place(id);
    const {x,z}=courtPoint(site,arrive.x,arrive.z);
    assert.equal(evidence[id].basis,basis);
    if(basis==='virtual')assert.doesNotMatch(short,/^Virtual /);
    assert.ok(cleared(arrive.x,arrive.z)&&!solidAt(solids,arrive.x,arrive.z,.65),id);
    if(site===pitch){
      assert.ok(near({x,z},10.959495,-17.883497));
      assert.equal(arrive.face-site.yaw,325.5);
    }else if(site===KHO_KHO)assert.ok(near({x,z},2.4,11.5));
    else assert.ok(near({x,z},-3.7,-13.09));
  }
});

test('Large and small striped frames fit the two drone passes and face their own field',()=>{
  assert.ok(near(fieldPoint(pitch,0,-pitch.goalZ),86,-322,1.5));
  assert.ok(near(fieldPoint(HANDBALL,0,-20),54.5,-212,1.5));
  assert.ok(near(fieldPoint(HANDBALL,0,20),49.4,-172,1.5));
  for(const [site,w,d] of [[pitch,pitch.goalWidth/2,pitch.goalZ],[HANDBALL,1.539,20]]){
    for(const z of [-d,d]){
      for(const x of [-w,w]){
        const p=fieldPoint(site,x,z);
        assert.ok(solids.some(s=>near(s,p.x,p.z)&&s.high>2));
      }
      const middle=fieldPoint(site,0,z);
      assert.ok(!solidAt(solids,middle.x,middle.z));
    }
  }
});

test('Four observed and three supplementary floodlights face the pitch and leave the track free',()=>{
  const beams=lights.filter(l=>l.beam);
  assert.equal(PITCH_LIGHTS.length,7);
  assert.equal(beams.length,7);
  const west=PITCH_LIGHTS.filter(([x,z])=>courtPoint(pitch,x,z).x<0);
  assert.equal(west.length,4);
  assert.ok(west.some(([x,z])=>near({x,z},48,-332,1)));
  for(const [x,z,aim] of PITCH_LIGHTS){
    assert.ok(solids.some(s=>near(s,x,z)&&s.high>8));
    assert.ok(Math.abs(courtPoint(pitch,x,z).x)>pitch.width/2+4);
    const t=COURTS.track,u=courtPoint(t,x,z);
    assert.ok(Math.hypot(u.x/(t.width/2+5),u.z/(t.length/2+5))>1);
    const {at,beam}=beams.find(({at})=>Math.hypot(at[0]-x,at[2]-z)<1);
    const target=fieldPoint(pitch,0,aim);
    const dx=target.x-at[0],dz=target.z-at[2];
    assert.ok(Math.abs(dx*beam.z-dz*beam.x)<.01);
    assert.ok(dx*beam.x+dz*beam.z>0);
    const hot=courtPoint(pitch,at[0]+beam.x*beam.throw,at[2]+beam.z*beam.throw);
    assert.ok(Math.abs(hot.x)<pitch.width/2&&Math.abs(hot.z)<pitch.goalZ);
  }
});

test('Walkable turf stays level through the lines and slopes gently into the surrounding soil',()=>{
  const width=512;
  const map={value:{image:{width,data:new Uint8Array(width*width*4)}}};
  const ground=grounds.getObjectByName('Courts and running track');
  const {surfaceAt,covered}=clearPaving({uniforms:{tMap:map,uExtentMin:{value:{x:-128,y:-384}}}},[ground]);
  for(const [site,w,d,pad,y] of [[pitch,32,53,1.68,.032],[HANDBALL,10.7725,20.888,.65,.052],[KHO_KHO,8.84,15.5295,.65,.044]]){
    for(const [x,z] of [[w,0],[-w,0],[0,d],[0,-d]])for(const depth of [.01,.5,1.2]){
      const p=fieldPoint(site,x-Math.sign(x)*depth*pad,z-Math.sign(z)*depth*pad);
      const height=surfaceAt(p.x,p.z);
      assert.ok(covered(p.x,p.z));
      assert.ok(Math.abs(height-(.003+(y-.003)*Math.min(depth,1)))<.0001);
    }
  }
});

// Project actual padded quads onto both sets of edge normals. Testing
// centre points alone misses rotated corners and narrow shared margins.
function separated(a,b){
  return [a,b].some(poly=>[1,3].some(i=>{
    const x=poly[i].x-poly[0].x,z=poly[i].z-poly[0].z;
    const project=p=>p.x*z-p.z*x;
    const A=a.map(project),B=b.map(project);
    return Math.max(...A)<Math.min(...B)||Math.max(...B)<Math.min(...A);
  }));
}
test('Padded surfaces clear all tennis lanes, the oval and each other, with no stray colliders',()=>{
  const {court,position}=grounds.getObjectByName('Courts and running track').geometry.attributes;
  const quads=[];
  for(let i=0;i<court.count;){
    const kind=court.getZ(i);
    // The three tapered surfaces include four sloping outer strips.
    const rim=[2,13,15].includes(kind);
    const corners=rim?[i+6,i+12,i+18,i+24]:[i,i+2,i+1,i+4];
    const poly=corners.map(j=>({x:position.getX(j),z:position.getZ(j)}));
    quads.push({kind,poly,w:Math.abs(court.getX(corners[0])),d:Math.abs(court.getY(corners[0]))});
    i+=rim?30:6;
  }
  assert.equal(quads.filter(q=>q.kind===10).length,5);
  for(const [id,site,kind] of stops){
    const surface=quads.find(q=>q.kind===kind);
    const {poly,w,d}=surface;
    for(const other of quads)if(other!==surface)assert.ok(separated(poly,other.poly),id+' overlaps court '+other.kind);
    const local=solids.filter(s=>Math.hypot(s.x-site.x,s.z-site.z)<w+d+30);
    for(let i=0;i<=Math.ceil(4*w);i++)for(let j=0;j<=Math.ceil(4*d);j++){
      const u=Math.min(w,i*.5-w),v=Math.min(d,j*.5-d),p=fieldPoint(site,u,v);
      assert.ok(cleared(p.x,p.z),id+' planting mask');
      // Allow only the posts or net of this particular court.
      if(site===pitch&&Math.abs(Math.abs(v)-pitch.goalZ)<.5&&Math.abs(Math.abs(u)-pitch.goalWidth/2)<.5)continue;
      if(site===HANDBALL&&Math.abs(Math.abs(v)-20)<.5&&Math.abs(Math.abs(u)-1.539)<.5)continue;
      if(site===KHO_KHO&&Math.abs(u)<.5&&Math.abs(Math.abs(v)-11.776)<.5)continue;
      if(site===BALL_BADMINTON&&Math.abs(v)<.5&&Math.abs(u)<7.25)continue;
      if(solidAt(local,p.x,p.z))assert.fail(id+' obstacle at '+p.x+', '+p.z);
    }
  }
  // The old two-court clearing still protects the strip between fields.
  assert.ok(cleared(64,-188));
});

if(process.env.PITCH_SURVEY_DEEP==='1')test('The baked paths from the oval stay dry and clear of grass through the eastern fork',()=>{
  const read=name=>readFileSync(new URL('../'+name,import.meta.url));
  const {x_min,x_max,z_min,z_max}=JSON.parse(read('src/campus/data/campus.json')).frame.bbox_xz;
  const terrain=gunzipSync(read('public/world/terrain.nit'));
  const n=Math.sqrt((terrain.length-4)/6);
  const x0=Math.round((x_min+x_max)/2)-n/2,z0=Math.round((z_min+z_max)/2)-n/2;
  for(const [x,z] of [[36,-325],[54,-328.4],[78,-325.9],[92,-324.8],[127,-336],
    [119,-299],[117,-278],[114,-229],[112.5,-214.4],[126.1,-198.5],[197,-185],[255,-170.7],
    [37,-216.9],[56,-215.9],[84,-214.2],[103,-212.1]]){
    const k=4+Math.floor(x-x0)+n*Math.floor(z-z0);
    assert.ok(terrain[k]>170,'earth near '+x+', '+z);
    assert.equal(terrain[k+3*n*n],0,'grass near '+x+', '+z);
    assert.ok(!solidAt(solids,x,z));
  }
});
