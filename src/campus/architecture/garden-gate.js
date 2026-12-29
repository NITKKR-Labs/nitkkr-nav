// The west edge faces Library Road. The opposite approach is an open
// passage. Keep the rotating steel separate from all static mesh batches.
import * as THREE from 'three';
import { FINISH as F } from '../things/paint.js';
import { kit, sRGB, INK, WHITE, STEEL, tone } from './kit.js';
import { aeTurn, bridge } from './ae-layout.js';
import { createSpindle, gateCentre, spindle } from './turnstile.js';

const iron=sRGB(0x36433e), vermilion=sRGB(0xb46051), lime=sRGB(0xd7cabb);
const silver=sRGB(0xc1cecb), green=sRGB(0x366556), joint=sRGB(0x686b69);
const {u,v,r,height}=spindle;
const gap=1.468;
export function lawnBoundary(k){
  k.at(u,v,-Math.PI/2,()=>{
    for(const [x0,x1] of [[-9.345-v,-gap],[gap,66.646-v]]){
      const span=x1-x0, mid=(x0+x1)/2, n=Math.round(span/2.72);
      k.box(mid,-.03,0,span,.282,.216,vermilion,F.plaster,.482);
      k.box(mid,.248,0,span,.044,.246,tone(vermilion,1.23),F.cement,.34);
      k.face(mid,.325,0,span,.907,iron,F.net,-.078);
      for(const y of [.304,1.212])k.box(mid,y,0,span,.03,.026,iron,F.enamel);
      for(let j=0;j<=n;j++){
        const x=x0+span*j/n;
        k.box(x,.286,0,.043,.975,.046,iron,F.enamel);
        if(j%3===0&&j!==n){
          k.box(x,.037,0,.174,.244,.292,tone(vermilion,.936),F.masonry,.23);
          k.box(x,.278,0,.196,.03,.298,lime,F.cement,.33);
        }
      }
      k.solid(mid,0,span,.23,1.262);
    }
    // The paving widens under the swept area. The path across the bridge
    // enters the near half of the opening, clear of the anchored post.
    const north=bridge.z-v-bridge.width/2, south=north+bridge.width;
    const apron=[[north,-2.314],[south,-2.314],[gap+.192,-1.004],
      [gap+.192,1.004],[south,2.314],[north,2.314]];
    k.draw(lime,F.slab,.491).flat(apron,.051);
    for(const dir of [-1,1]){
      const z=dir*1.91;
      k.draw(tone(iron,.93),F.metal,.44).flat([[north,z],[south,z],[south,z+.044],[north,z+.044]],.054);
    }
    for(const dir of [-1,1]){
      const a=(gap+.058)*dir;
      k.box(a,.026,0,.221,.335,.294,vermilion,F.masonry,.32);
      k.box(a,.361,0,.244,.052,.329,lime,F.cement,.29);
      k.box(a,.413,0,.092,.823,.092,iron,F.enamel);
      k.box(a,1.236,0,.118,.044,.118,joint,F.alloy,.35);
      k.box(a,1.279,0,.083,.023,.083,green,F.enamel);
      k.post(a,0,.146,1.298);
    }
    k.draw(joint,F.cement,.25).post(0,0,.189,.166,.049,.121,16);
    k.draw(iron,F.enamel).post(0,0,.159,.154,.12,.158,18);
    for(let j=0;j<6;j++){
      const t=j*Math.PI/3;
      k.draw(STEEL,F.alloy,.38).post(.124*Math.cos(t),.124*Math.sin(t),.019,.014,.156,.181,6);
    }
    k.draw(green,F.enamel).post(0,0,.093,.077,.157,height-.118,16);
    for(const [a,b,c] of [[.16,.208,iron],[.312,.357,lime],[height-.21,height-.15,lime],[height-.15,height-.115,iron]]){
      k.draw(c,F.enamel).post(0,0,.096,.096,a,b,16);
    }
    k.draw(INK,F.alloy,.4).post(0,0,.081,.081,height-.115,height-.07,16);
    k.post(0,0,.127,height+.146);
  });
}

// A thin projected shadow moves with the arms. It costs one small
// rectangle close up. No extra render of the campus shadow atlas.
function penumbra(){
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{fade:{value:0}},
    vertexShader:`varying vec2 local;
      void main(){
        local=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 local;
      uniform float fade;
      float bar(vec2 p){
        p.x-=clamp(p.x,.11,1.14);
        return length(p);
      }
      void main(){
        vec2 p=vec2(local.x,abs(local.y));
        float d=min(bar(p),bar(mat2(-.5,-.8660254,.8660254,-.5)*p));
        d=min(d,length(p)-.089);
        float aa=min(.073,.42*fwidth(d));
        gl_FragColor=vec4(.039,.062,.096,fade*(1.-smoothstep(.004-aa,.081+aa,d)));
      }`
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.57,2.57),material);
  mesh.rotation.order='YXZ';
  mesh.rotation.x=-Math.PI/2;
  mesh.name='Gate arm shadow';
  mesh.visible=false;
  return mesh;
}

export function crossingRotor(field){
  const k=kit(field), gate=createSpindle(), h=height;
  for(const [bottom,top,a,b,colour] of [
    [-.1,-.071,.106,.139,joint],[-.071,.08,.139,.139,green],
    [.08,.103,.143,.135,silver],[.103,.137,.132,.068,iron],[.137,.146,.05,.046,STEEL]
  ])k.draw(colour,F.alloy,.21).post(0,0,a,b,h+bottom,h+top,18);
  for(let j=0;j<3;j++){
    k.at(0,0,-j*2*Math.PI/3,()=>{
      const bar=(a,b,radius,colour,finish=F.alloy)=>k.draw(colour,finish,.284).tube([a,h,0],[b,h,0],radius,12);
      bar(.117,.222,.053,iron,F.enamel);
      bar(.221,.243,.047,joint);
      bar(.237,r-.027,.032,silver);
      bar(.284,.339,.034,green,F.enamel);
      bar(r-.205,r-.057,.035,green,F.enamel);
      bar(r-.155,r-.119,.036,WHITE,F.enamel);
      bar(r-.057,r-.023,.036,joint);
      k.draw(INK,F.enamel).post(r-.024,0,.034,.034,h-.032,h+.032,12);
    });
  }
  const group=new THREE.Group(),arms=k.build(),shade=penumbra();
  group.add(arms,shade);
  group.name='Library Road turnstile';
  group.position.set(gateCentre[0],0,gateCentre[1]);
  arms.rotation.y=aeTurn-gate.state.angle;
  return {group,state:gate.state,update(dt,player){
    gate.update(dt,player);
    arms.rotation.y=aeTurn-gate.state.angle;
    const sun=field.uniforms.uSunDir.value;
    const dx=player.x-gateCentre[0],dz=player.z-gateCentre[1];
    shade.visible=dx*dx+dz*dz<36*36&&sun.y>.106;
    if(shade.visible){
      const slope=-(height-.054)/sun.y;
      shade.rotation.y=arms.rotation.y;
      shade.position.set(sun.x*slope,.058,sun.z*slope);
      const sunlit=Math.min(1,(sun.y-.106)*4)*(1-.941*field.uniforms.uCloudiness.value);
      shade.material.uniforms.fade.value=.453*sunlit;
    }
  }};
}
