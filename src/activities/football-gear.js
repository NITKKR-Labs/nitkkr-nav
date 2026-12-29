import * as T from 'three';
import {COURTS} from '../campus/architecture/sports-layout.js';
import {kit,WHITE,STEEL,INK,sRGB,tone} from '../campus/architecture/kit.js';
import {FINISH as F} from '../campus/things/paint.js';
import {batch,gameBall,chevron,AQUA,SUN} from './art.js';
import {LESSON} from './passing.js';
import {FOURS} from './fours.js';
import {animateNet,netPanel,sidePanel,netDepth} from './goal-net.js';

const pitch=COURTS.football,blue=sRGB(0x245c9e),orange=sRGB(0xe95622),lime=sRGB(0xd6ec51);
const soft=sRGB(0xc3c9bd),black=sRGB(0x242934);
const sides=[-1,1];

function station(field,match){
  const k=kit(field),{draw,at,box}=k;
  const shade=[];
  function dish(x,z,c,stack=1){
    // Low collapsible markers with hollow centres and stacked lips.
    for(let i=0;i<stack;i++){
      const y=.002+i*.022;
      draw(tone(c,.79),F.enamel).post(x,z,.119,.118,y,y+.012,14);
      draw(c,F.enamel).post(x,z,.113,.061,y+.012,y+.043,14);
      draw(c,F.enamel).post(x,z,.061,.04,y+.043,y+.084,14);
      draw(black).post(x,z,.03,.03,y+.084,y+.085,12);
    }
    shade.push([x,z,.35,.35,0]);
  }
  function bottle(x,z,c,h){
    draw(tone(c,.82),F.enamel).post(x,z,.038,.041,.008,h-.063,11);
    draw(WHITE,F.enamel).post(x,z,.0414,.0414,h-.167,h-.126,12);
    draw(c,F.enamel).post(x,z,.041,.029,h-.063,h-.037,11);
    draw(INK).post(x,z,.03,.03,h-.037,h-.02,11);
    draw(c,F.enamel).post(x,z,.011,.011,h-.02,h,8);
    shade.push([x,z,.13,.13,0]);
  }
  function kitbag(x,z,a,c){
    at(x,z,a,()=>{
      const end=.298;
      draw(black).tube([-end,.136,0],[end,.136,0],.135,12);
      draw(c).tube([-.213,.14,0],[.213,.14,0],.14,12);
      box(0,.07,.101,.316,.14,.083,tone(c,.75));
      box(0,.221,.135,.316,.006,.004,STEEL);
      for(const s of sides){
        draw(INK).tube([s*.239,.14,0],[s*.214,.14,0],.145,12);
        draw(soft).tube([s*.269,.14,0],[s*.261,.14,0],.138,12);
        const strap=draw(black);
        strap.tube([s*.16,.25,0],[s*.087,.365,.032],.014,6);
        strap.tube([s*.087,.365,.032],[0,.38,.038],.014,6);
      }
    });
    shade.push([x,z,.818,.437,a]);
  }
  function portableGoal(){
    const w=FOURS.goalWidth*.5,h=FOURS.goalHeight,d=netDepth(.028),top=netDepth(h);
    for(const s of sides){
      const x=s*w;
      draw(WHITE,F.enamel).post(x,0,.038,.038,.008,h+.03,10);
      for(const y of [.041,h-.11])draw(black).post(x,0,.04,.04,y,y+.035,10);
      draw(WHITE,F.enamel).tube([x,.03,0],[x,.03,-d],.025);
      draw(WHITE,F.enamel).tube([x,h,0],[x,h,-top],.023);
      draw(WHITE,F.enamel).tube([x,h,-top],[x,.027,-d],.024);
      draw(INK).tube([x,.328,0],[x,.03,-.514],.016);
      sidePanel((points,normal)=>draw(soft,F.net,.112).face(points,normal),x);
      for(let i=0;i<6;i++)draw(INK).post(x,0,.041,.041,.212+i*.278,.224+i*.278,7);
    }
    draw(WHITE,F.enamel).tube([-w-.038,h,0],[w+.038,h,0],.036,10);
    draw(soft,F.net,.109).quad([-w,h,0],[w,h,0],[w,h,-top],[-w,h,-top]);
    netPanel((...args)=>draw(soft,F.net,.109).quad(...args));
    draw(INK).tube([-w,.028,-d],[w,.028,-d],.013);
  }
  if(match){
    const {x,z,minX,maxX,minZ,maxZ}=FOURS;
    for(const s of sides){
      const gz=s<0?minZ:maxZ;
      at(x,gz,s<0?0:Math.PI,portableGoal);
      for(const gx of [minX,maxX,x-11,x+11])dish(gx,gz,orange);
      for(const gx of [minX,maxX])for(const dz of [5.5,11,16.5])dish(gx,z+dz*s,lime);
      for(const end of sides)shade.push([x+end*2.1,gz+s*.64,.213,2.02,0]);
    }
    for(const gx of [minX,maxX])dish(gx,z,orange);
    kitbag(19.4,14.57,.827,blue);kitbag(19.96,15.41,1.65,tone(orange,.86));
    dish(19.78,16.19,lime,5);
    for(let i=0;i<5;i++)bottle(19.21+.067*Math.cos(i*4),15.14+i*.131,i%2?orange:blue,.245+i*.0133);
  }else{
    const [a,...receivers]=LESSON.points;
    for(const [i,p] of receivers.entries()){
      const yaw=Math.atan2(p.x-a.x,p.z-a.z),x=(p.x+a.x)*.5,z=(p.z+a.z)*.5;
      for(const s of sides)dish(x+s*.922*Math.cos(yaw),z-s*.922*Math.sin(yaw),[lime,orange,WHITE][i]);
    }
    at(15.2,-19,.393,()=>{
      // Folded training bibs on top of a soft equipment case.
      box(0,.008,0,.64,.214,.326,black);
      for(let i=0;i<6;i++)at((i%2)*.019,.01*i-.03,.083*Math.sin(3*i),()=>{
        const col=i<3?orange:lime;
        box(0,.225+i*.018,0,.291,.018,.218,tone(col,.842+.13*(i%2)));
      });
    });
    shade.push([15.2,-19,.88,.512,.393]);
    bottle(14.81,-18.68,blue,.244);bottle(14.96,-18.73,WHITE,.298);
    kitbag(15.38,-19.52,.18,blue);
    dish(15.72,-18.74,orange,6);
  }
  const set=k.build();
  set.name=match?'Portable goals and touchline markers':'First touch gates';
  // One feathered contact pass for all the small pieces of equipment.
  const contact=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI*.5),new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-27,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:'varying vec2 vUV; void main(){vUV=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 vUV; void main(){gl_FragColor=vec4(.011,.014,.019,.51*(1.-smoothstep(.17,1.,dot(vUV,vUV))));}'
  }),shade.length);
  const o=new T.Object3D();
  shade.forEach(([x,z,sx,sz,a],i)=>{
    o.position.set(x,.006,z);o.rotation.y=a;o.scale.set(sx,1,sz);o.updateMatrix();contact.setMatrixAt(i,o.matrix);
  });
  set.add(contact);
  return set;
}

export function teamGear(field,scene,match,equipment,onEvent){
  const root=station(field,match);
  root.position.set(pitch.x,pitch.surfaceY,pitch.z);
  root.rotation.y=-pitch.yaw*Math.PI/180;
  // Register only the solid kit. The net, contact shadows, cues and ball
  // must never cast opaque or frozen silhouettes on the pitch.
  const solid=root.children.find(o=>o.geometry?.attributes.aMark&&!o.material.transparent);
  const shadow=solid&&equipment?.(solid);
  const ball=gameBall(root,field,false,FOURS.radius);
  let net=null;
  if(match){
    const curtain=root.children.find(o=>o.geometry?.attributes.aMark?.getX(0)===F.net);
    const pos=curtain.geometry.attributes.position;
    pos.setUsage(T.DynamicDrawUsage);
    curtain.geometry.computeBoundingSphere();
    curtain.geometry.boundingSphere.radius+=.42;
    net=animateNet(pos,onEvent);
  }
  const rings=batch(root,field,new T.RingGeometry(.931,1,42).rotateX(-Math.PI/2),4,'Who to pass to',true);
  const arrows=batch(root,field,new T.BoxGeometry(),8,'Passing lane',true);
  function display(s,local,third,cue){
    root.visible=true;
    shadow?.show(true);
    ball.display(net?net.display(s):s.ball,0);
    const mark=(p,size,c)=>rings.place(p.x,.009,p.z,size,1,size,0,c);
    rings.reset();arrows.reset();
    if(local>=0){
      const own=s.players[local];
      if(match){
        if(third)mark(own,.591,AQUA);
        mark(s.ball,s.owner!==local||!third?.369:.225,SUN);
        if(s.owner===local){
          const {x,z}=s.ball,target=s.players[cue.receiver];
          if(target){
            mark(target,.678,SUN);
            const angle=Math.atan2(target.x-x,target.z-z);
            // In first person a pass behind the player would put a long
            // arrow off screen. Nest the wedge in the ball ring, with a
            // small allowance for foreshortening on the far side.
            const d=third?1.19:.262+.043*Math.cos(angle-cue.facing);
            chevron(arrows,x+d*Math.sin(angle),.022,z+d*Math.cos(angle),angle,third?.685:.17,SUN);
          }else if(cue.shot!==null){
            const side=Math.abs(cue.shot)>.23?Math.sign(cue.shot):0;
            const angle=Math.atan2(FOURS.x+1.4*side-x,(own.team?FOURS.maxZ:FOURS.minZ)-z);
            chevron(arrows,x+1.159*Math.sin(angle),.022,z+1.159*Math.cos(angle),angle,.733,AQUA);
          }
        }
      }else if(s.phase!=='done'){
        const target=s.players[s.caller];
        if(target!==own)mark(target,.577,SUN);
        if(s.owner===local&&s.to!==local&&s.phase!=='roll'){
          const angle=Math.atan2(target.x-own.x,target.z-own.z);
          for(const d of [1.07,1.68])chevron(arrows,s.ball.x+Math.sin(angle)*d,.019,s.ball.z+Math.cos(angle)*d,angle,.586,AQUA);
        }
      }
    }
    rings.flush();arrows.flush();
    if(!root.parent)scene.add(root);
  }
  return {root,display,hide(){root.visible=false;ball.display(null);shadow?.show(false);net?.reset();},dispose(){
    shadow?.dispose();
    root.removeFromParent();
    ball.dispose();arrows.dispose();rings.dispose();
    root.traverse(o=>{
      o.geometry?.dispose();
      if(o.isInstancedMesh){o.material.dispose();o.dispose();}
    });
  }};
}
