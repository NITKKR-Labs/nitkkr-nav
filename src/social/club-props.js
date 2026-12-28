// Small portable equipment. Each set is a single opaque batch in the same
// linear-light space as the people, with no images, text or extra lights.
import * as T from 'three';
import {daypack} from './daypack.js';
import {courtLighting} from './court-light.js';
import {COMMON} from '../lib/glsl.js';

const {sin,cos,PI}=Math;
const rubber=0x23262d,steel=0x9ca6aa,grey=0x515864,linen=0xf3e8cc,vermilion=0xe64d2d,brass=0xc88f41;
const up=new T.Vector3(0,1,0);
function parts(){
  const points=[],dyes=[],indices=[];
  const color=new T.Color(),v=new T.Vector3(),q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3();
  function add(shape,x,y,z,paint,finish,rotation){
    const {position}=shape.attributes,offset=points.length/3;
    color.setHex(paint);
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i);
      if(rotation)v.applyQuaternion(rotation);
      points.push(x+v.x,y+v.y,z+v.z);
      dyes.push(color.r,color.g,color.b,finish);
    }
    for(const j of shape.index.array)indices.push(offset+j);
    shape.dispose();
  }
  function box(x,y,z,w,h,d,paint,finish=0){
    add(new T.BoxGeometry(w,h,d),x,y,z,paint,finish);
  }
  function rod(start,end,r,paint,r2=r,finish=0,n=10){
    a.fromArray(start);b.fromArray(end);
    const length=a.distanceTo(b);
    q.setFromUnitVectors(up,v.subVectors(b,a).normalize());
    a.lerp(b,.5);
    add(new T.CylinderGeometry(r2,r,length,n),a.x,a.y,a.z,paint,finish,q);
  }
  function quad(a,b,c,d,paint){
    color.setHex(paint);
    const i=points.length/3;
    for(const p of [a,b,c,d]){
      points.push(...p);
      dyes.push(color.r,color.g,color.b,0);
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  // Share the seam vertices of padded fabric. The top ring supplies the
  // flat dye for both triangles, and normals interpolate across the seam.
  function canvas(rings,n,point){
    const offset=points.length/3;
    for(let r=0;r<rings.length;r++){
      color.setHex(rings[Math.max(0,r-1)][4]);
      for(let j=0;j<n;j++){
        points.push(...point(r,j));
        dyes.push(color.r,color.g,color.b,-1);
        if(!r)continue;
        const a=offset+n*(r-1)+j,b=offset+n*(r-1)+(j+1)%n;
        indices.push(a,b,b+n,a,b+n,a+n);
      }
    }
  }
  function build(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('aDye',new T.Float32BufferAttribute(dyes,4));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }
  return {box,rod,quad,canvas,build};
}

// The two speaker rings pulse with the rehearsal. The little red camera
// timer runs only during a requested photograph, including when paused.
const vertexShader=/*glsl*/`
in vec4 aDye;
out vec3 vWorld,vNormal,vLocal;
flat out vec4 vDye;
void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  vWorld=world.xyz;
  vLocal=position;
  vNormal=mat3(modelMatrix)*normal;
  vDye=aDye;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
const fragmentShader=/*glsl*/`
${COMMON}
${courtLighting}
in vec3 vWorld,vNormal,vLocal;
flat in vec4 vDye;
uniform float uRehearsal,uTimer;
layout(location=0) out vec4 outC;
void main(){
  vec3 N=normalize(vNormal)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(cameraPosition-vWorld);
  float open=openAt(vWorld.xz)*(1.-builtShade(vWorld.xz));
  vec3 sky=mix(uBounceColor,uSkyColor,.61+.39*N.y);
  vec3 direct=uSunColor*open*max(.0,.85*dot(N,uSunDir)+.15)*.57;
  vec3 glint;
  vec3 lamp=lightOnCloth(vWorld,N,V,.0,.0,glint);
  vec3 light=sky+direct+lamp+vec3(.047+.034*uNight);
  float gloss=pow(max(.0,dot(N,normalize(V+uSunDir))),27.);
  float shine=vDye.w<1.5?max(0.,vDye.w):0.;
  float led=vDye.w>2.5?uTimer:vDye.w>1.5?uRehearsal:0.;
  vec3 col=vDye.rgb*(light+led/max(.1,uEye));
  col+=shine*(sky*.19+uSunColor*open*.37*gloss+glint*14.);
  if(vDye.w<0.){
    float x=abs(vLocal.x),y=vLocal.y,z=vLocal.z;
    float pack=1.-smoothstep(.06,.099,z);
    float pocket=smoothstep(.092,.114,z);
    float shadow=1.-smoothstep(.233,.278,y);
    float shade=1.-.52*pack*shadow*(1.-smoothstep(.103,.139,x))*smoothstep(.034,.073,z);
    shade-=.26*pocket*exp(-abs(y-.202)*97.);
    shade-=.24*(1.-smoothstep(.0,.067,y));
    // Folds below the gusset, a line of tiny stitches and canvas grain.
    float pull=sin(84.*vLocal.x+13.*y+.75*sin(y*39.));
    float ripples=.076*pull*exp(-abs(y-.096)*18.);
    float thread=sin((x+y+.63*z)*857.);
    float fabric=sin(493.*y-73.*z+.9*pull)*cos(601.*(x+z)+12.*y);
    float stitch=1.-smoothstep(.0006,.002,abs(y-.197));
    float near=1.-smoothstep(.0013,.004,fwidth(y)+fwidth(vLocal.x));
    float grain=near*(.096*fabric+.047*thread+.173*stitch*pocket*step(.22,thread));
    col*=max(.32,shade+.078*pull+ripples+grain);
    col+=glint*.47;
  }
  outC=vec4(applyFog(col,vWorld),.39);
}`;

function rehearsal({box,rod}){
  box(0,.32,0,.392,.614,.31,rubber);
  for(const s of [-1,1]){
    box(s*.19,.319,0,.018,.61,.321,grey);
    box(s*.109,.653,0,.023,.067,.048,grey);
    box(s*.141,.012,.007,.054,.024,.274,rubber);
  }
  box(0,.686,0,.241,.023,.049,rubber);
  for(const y of [.17,.453]){
    const disk=(z,r,c,finish=0)=>rod([0,y,z],[0,y,z+.007],r,c,r,finish,28);
    disk(.155,.143,grey);
    disk(.16,.129,0x46d9b8,2);
    disk(.166,.12,rubber);
    disk(.172,.098,0x39404a);
    disk(.178,.051,0x171922,.4);
  }
  for(const x of [-.129,-.078,.077,.126])rod([x,.627,.119],[x,.643,.119],.014,steel);
  for(const x of [.36,.525]){
    rod([x,.004,0],[x,.24,0],.047,x<.4?0x53848e:steel,.043,.6);
    rod([x,.24,0],[x,.271,0],.043,steel,.022,.4);
    rod([x,.271,0],[x,.299,0],.025,rubber);
  }
}

function nukkad({box,rod}){
  // A double-ended dholak on folded cotton, with crossed tuning cords
  // between the small treble head and the wider bass head.
  box(0,.04,0,.96,.071,.632,0xad3231);
  for(const side of [-1,1])for(const edge of [.41,.441])
    box(side*edge,.077,0,.014,.005,.63,0xe7b26b);
  const y=.244;
  for(const side of [-1,1]){
    const r=side<0?.144:.116;
    const section=(x,w,a,b,dye)=>rod([x*side,y,0],[(x+w)*side,y,0],a,dye,b,0,20);
    section(0,.244,.164,r,0x8e4526);
    section(.242,.023,r+.012,r+.012,brass);
    section(.26,.017,r,r,linen);
    section(.277,.004,r*.42,r*.42,0x4a342d);
    for(let j=0;j<12;j++){
      const a=j*PI/6;
      for(const shift of [-1,1]){
        const b=a+PI/12*shift;
        rod([.244*side,y+(r+.01)*cos(a),(r+.01)*sin(a)],
          [0,y+.169*cos(b),.169*sin(b)],.004,linen,.004,0,4);
      }
    }
  }
  for(const i of [-1,1])rod([.063*i,.244,0],[.069*i,.244,0],.171,brass,.171,.4,20);
}

function photography({box,rod}){
  for(let i=0;i<3;i++){
    const t=i*2*PI/3,leg=(r,h)=>[r*sin(t),h,r*cos(t)];
    rod(leg(.517,.014),leg(.226,.729),.012,steel,.016,.72);
    rod(leg(.23,.712),leg(.052,1.193),.022,rubber);
    rod(leg(.534,.007),leg(.501,.076),.027,rubber);
    rod(leg(.244,.68),leg(.221,.74),.025,vermilion);
    rod(leg(0,.61),leg(.306,.527),.008,grey);
  }
  rod([0,.51,0],[0,1.35,0],.026,grey);
  rod([0,1.133,0],[0,1.23,0],.081,rubber,.067);
  rod([0,1.311,0],[.197,1.204,-.29],.013,rubber);
  box(0,1.332,0,.139,.053,.115,rubber);
  box(0,1.423,0,.199,.127,.099,0x22262a);
  box(.083,1.423,.056,.041,.123,.047,grey);
  box(0,1.499,0,.087,.042,.071,rubber);
  box(0,1.426,-.052,.134,.091,.009,0x49676f,.7);
  box(-.075,1.461,.052,.011,.013,.009,0xff3a28,3);
  const barrel=(z,d,r,c,shine=0)=>rod([0,1.423,z],[0,1.423,z+d],r,c,r,shine,18);
  barrel(.049,.164,.06,rubber);
  for(let j=0;j<5;j++)barrel(.096+.012*j,.005,.063,grey);
  barrel(.178,.009,.062,vermilion);
  barrel(.212,.004,.052,0x203342,.9);
  barrel(.216,.002,.031,0x31505f,.8);
}

function chai({box,rod}){
  // Clear patch on the projecting counter between the covered pots,
  // plate rack and bottles. The stall owns the worktop and its light.
  box(0,.009,0,.591,.018,.219,steel,.7);
  for(const side of [-1,1])box(0,.024,.104*side,.59,.024,.01,grey,.6);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.132;
    const cup=(a,b,r,r2,c)=>rod([x,a,0],[x,b,0],r,c,r2,0,13);
    cup(.018,.12,.033,.052,0xb35b35);
    cup(.071,.078,.044,.046,0xe6a26c);
    cup(.12,.13,.055,.055,0xdd9662);
    cup(.13,.132,.048,.047,0x8d4e26);
    cup(.132,.133,.044,.044,0xba7644);
  }
}

// A foam chuck glider. +Z is the nose. Camber, a raised outer panel
// and a tapered trailing edge keep the wings readable in a bank.
function glider({quad,rod}){
  rod([0,.004,-.326],[0,.004,.055],.012,grey,.037);
  rod([0,.004,.055],[0,.004,.22],.037,vermilion,.029);
  rod([0,.004,.22],[0,.004,.27],.029,rubber,.012);
  for(const s of [-1,1]){
    const xs=[0,.116,.144,.352,.405,.437,.546,.572];
    const foil=x=>{
      const h=.036+.025*x+.236*Math.max(x-.352,0);
      const z=.121-.125*x-.86*Math.max(x-.546,0);
      const d=.185-.161*x;
      return [[s*x,h,z],[s*x,h+.017,z-.32*d],[s*x,h,z-d],[s*x,h-.006,z-.32*d]];
    };
    for(let j=0;j<xs.length-1;j++){
      const a=foil(xs[j]),b=foil(xs[j+1]);
      const c=[linen,grey,linen,vermilion,linen,vermilion,vermilion][j];
      for(let k=0;k<4;k++)quad(a[k],b[k],b[(k+1)%4],a[(k+1)%4],c);
      if(j===xs.length-2)quad(...b,vermilion);
    }
    quad([0,.015,-.254],[s*.158,.022,-.29],[s*.166,.021,-.348],[0,.015,-.342],linen);
  }
  quad([0,.014,-.216],[0,.132,-.301],[0,.132,-.344],[0,.015,-.338],vermilion);
}

const plans={rehearsal,nukkad,photography,chai,glider,daypack};

export function clubEquipment(scene,field){
  const clock={value:0},timer={value:0};
  const material=new T.ShaderMaterial({
    name:'Club equipment',glslVersion:T.GLSL3,side:T.DoubleSide,vertexShader,fragmentShader,
    uniforms:{...field.uniforms,uRehearsal:clock,uTimer:timer},
  });
  const group=new T.Group();
  group.name='Evening clubs';
  scene.add(group);
  function make(kind,x,y,z,yaw=0){
    const model=parts();
    plans[kind](model);
    const mesh=new T.Mesh(model.build(),material);
    mesh.name=kind;
    mesh.position.set(x,y,z);
    mesh.rotation.set(0,yaw,0,'YXZ');
    mesh.visible=false;
    group.add(mesh);
    return mesh;
  }
  function dispose(){
    group.removeFromParent();
    for(const geometry of new Set(group.children.map(mesh=>mesh.geometry)))geometry.dispose();
    group.clear();
    material.dispose();
  }
  return {make,clock,timer,dispose};
}
