import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const TABLE=Object.freeze({halfWidth:0.7625,halfLength:1.37,top:0.76,netHeight:0.1525,radius:0.02});
const MARK=0xfff6dd, IRON=0x34414b, RUBBER=0x162028, POLISH=0xbac8d0, WOOD=0xbc814b;

function builder(field) {
  const parts=[];
  function put(geometry,hex,x,y,z,style=0){
    const color=new T.Color(hex);
    const count=geometry.attributes.position.count;
    const data=new T.Float32BufferAttribute(new Float32Array(count*4),4);
    for(let k=0;k<count;k++)data.setXYZW(k,color.r,color.g,color.b,style);
    geometry.setAttribute('surface',data);
    geometry.translate(x,y,z);
    parts.push(geometry);
  }
  function box(hex,x,y,z,w,h,d,style=0){put(new T.BoxGeometry(w,h,d),hex,x,y,z,style);}
  function tube(hex,p,q,r,style=0){
    const a=new T.Vector3(...p),b=new T.Vector3(...q);
    const angle=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());
    const shape=new T.CylinderGeometry(r,r,a.distanceTo(b),12).applyQuaternion(angle);
    a.lerp(b,0.5);
    put(shape,hex,a.x,a.y,a.z,style);
  }
  function build(name){
    const geometry=mergeGeometries(parts);
    for(const g of parts)g.dispose();
    const material=new T.ShaderMaterial({
      name,glslVersion:T.GLSL3,side:T.DoubleSide,
      uniforms:{uEye:field.uniforms.uEye,uNight:field.uniforms.uNight},
      vertexShader:`
        in vec4 surface;
        out vec4 vBase;
        out vec3 vP,vN,vWorld;
        void main(){
          vBase=surface;
          vP=position;
          vN=mat3(modelMatrix)*normal;
          vWorld=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
        }`,
      fragmentShader:`
        in vec4 vBase;
        in vec3 vP,vN,vWorld;
        uniform float uEye,uNight;
        layout(location=0) out vec4 outC;
        void main(){
          vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.);
          vec3 V=normalize(cameraPosition-vWorld);
          vec3 c=vBase.rgb;
          int style=int(vBase.w+.5);
          if(style==1 && N.y>.9){
            vec2 edge=vec2(.7625,1.37)-abs(vP.xz);
            float border=1.-smoothstep(.016,.021,min(edge.x,edge.y));
            float mid=1.-smoothstep(.0014,.0015+fwidth(vP.x),abs(vP.x));
            c=mix(c,vec3(.91,.91,.82),max(border,mid));
            c*=.77+.23*smoothstep(.025,.215,abs(vP.z));
            // Broad ceiling strips reflected in the satin laminate.
            vec3 ray=reflect(-V,N);
            vec2 ceiling=vP.xz+ray.xz*2.44/max(.1,ray.y);
            float bank=abs(fract(ceiling.y*.315+.41)-.5);
            float strips=1.-smoothstep(.02,.24,bank);
            c+=vec3(.019,.028,.032)*strips*(1.-smoothstep(.36,2.15,abs(ceiling.x)));
            c*=.975+.025*fract(sin(dot(floor(vP.xz*500.),vec2(29.1,73.1)))*932.);
          }else if(style==2){
            vec2 cell=fract(vP.xy*83.);
            vec2 gap=abs(cell-.5);
            vec2 width=fwidth(vP.xy*83.);
            if(gap.x>max(.065,.27*width.x) && gap.y>max(.065,.27*width.y))discard;
            c=mix(c,vec3(.032,.058,.081),smoothstep(.37,.86,max(width.x,width.y)));
          }else if(style==3){
            c*=.94+.09*sin(vP.x*730.+4.*sin(vP.y*28.));
          }else if(style==4){
            c*=.94+.08*sin(vP.x*1150.)*sin(vP.y*1150.);
          }
          vec3 roof=normalize(vec3(-.4,.96,.29));
          float spec=pow(max(0.,dot(reflect(-roof,N),V)),28.);
          vec3 light=mix(vec3(.4,.45,.52),vec3(1.2,1.19,1.16),.5+.5*N.y);
          light+=vec3(.35,.28,.22)*max(0.,dot(N,roof));
          vec3 paint=c*light+spec*(style==5?.52:.085);
          if(style==6)paint+=c*.5;
          outC=vec4(paint*(1.-uNight*.13)/max(.35,uEye),.39);
        }
      `,
    });
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;
    return mesh;
  }
  return {put,box,tube,build};
}

function shadow(width,length,density){
  const mesh=new T.Mesh(new T.PlaneGeometry(width,length).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{uDensity:{value:density}},
    vertexShader:`varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUV;uniform float uDensity;void main(){vec2 d=abs(2.*vUV-1.);gl_FragColor=vec4(.008,.012,.02,uDensity*(1.-smoothstep(.18,1.,dot(d,d))));}`,
  }));
  mesh.name='Contact';
  return mesh;
}

export function createTable(field){
  const b=builder(field);
  const {top:y,halfWidth:w,halfLength:d,netHeight:h}=TABLE;
  const group=new T.Group();
  group.name='Table tennis';
  // Two blue matt leaves, a powder-coated apron, taped top edge, net clamps and
  // locking castors. The collision model reads the same dimensions as the mesh.
  for(const s of [-1,1]){
    b.box(0x174f79,0,y-0.014,s*d*0.5,w*2,0.028,d-0.001,1);
    b.box(IRON,0,y-0.052,s*(d-0.034),1.48,0.052,0.043);
    b.box(0x1c3543,s*(w-0.03),y-0.052,0,0.043,0.052,2.71);
    b.box(0xd39658,0,y-0.031,s*(d-0.011),1.52,0.005,0.016);
    b.box(IRON,0,0.2,s*0.985,1.29,0.033,0.033);
    b.box(IRON,s*0.63,0.2,0,0.036,0.033,1.96);
    for(const t of [-1,1]){
      const x=0.63*s,z=0.985*t;
      b.box(IRON,x,0.401,z,0.046,0.597,0.046);
      b.box(POLISH,x,0.109,z,0.05,0.054,0.05,5);
      b.tube(IRON,[x,0.21,z],[x,0.698,0.415*t],0.014);
      b.tube(RUBBER,[x-0.018,0.049,z],[x+0.018,0.049,z],0.049);
      b.tube(POLISH,[x-0.021,0.049,z],[x+0.021,0.049,z],0.021,5);
      b.tube(POLISH,[x-.027,0.204,z],[x+.027,0.204,z],0.01,5);
    }
    const post=s*(w+0.1525);
    b.box(IRON,s*0.81,y-0.026,0,0.232,0.022,0.048);
    b.tube(POLISH,[post,y-0.04,0],[post,y+h+0.006,0],0.011,5);
    b.box(RUBBER,post,y-0.039,0,0.046,0.045,0.042);
    b.tube(MARK,[post,y,0],[post,y+h,0],0.004);
  }
  b.put(new T.PlaneGeometry(1.83,h),0x142135,0,y+h/2,0,2);
  b.box(MARK,0,y+h-0.007,0,1.836,0.014,0.004);
  const contact=shadow(2.93,4.06,0.35);
  contact.position.y=0.009;
  group.add(contact,b.build('Competition table'));
  group.userData.dispose=()=>{
    group.removeFromParent();
    for(const m of group.children){m.geometry.dispose();m.material.dispose();}
  };
  return group;
}

export function tableProps(field){
  function paddle(red){
    const b=builder(field);
    const face=(z,r,depth,color,style)=>b.put(new T.CylinderGeometry(r,r,depth,32).rotateX(Math.PI/2).scale(0.92,1,1),
      color,0,0,z,style);
    face(0,0.09,0.008,WOOD,3);
    face(0.005,0.089,0.003,red?0xcf2529:0x202835,4);
    face(-0.005,0.089,0.003,red?0x222534:0xcf2529,4);
    b.box(WOOD,0,-0.127,0,0.029,0.137,0.025,3);
    b.box(0x202b42,0,-0.14,0,0.012,0.111,0.026);
    b.box(POLISH,0,-0.188,0,0.031,0.005,0.028);
    return b.build(red?'Forehand':'Opponent');
  }
  const b=builder(field);
  b.put(new T.SphereGeometry(TABLE.radius,20,14),0xffbd40,0,0,0,6);
  const ball=b.build('Rally ball'),player=paddle(true),ai=paddle(false),contact=shadow(.071,.071,.48);
  // A compact practice robot at the far end carries the second bat. Its linear
  // carriage is driven by the same delayed controller as racket collisions.
  const rail=builder(field);
  for(const s of [-1,1]){
    rail.box(IRON,s*0.923,0.435,-1.684,0.047,0.87,0.048);
    rail.box(RUBBER,s*0.923,0.026,-1.684,0.217,0.052,0.388);
    rail.tube(POLISH,[-0.94,0.797+s*0.041,-1.676],[0.94,0.797+s*0.041,-1.676],0.016,5);
  }
  const mount=builder(field);
  mount.box(0x204b4d,0,0,0,0.172,0.14,0.14);
  mount.box(0x62f9bc,0,0.028,0.072,0.079,0.012,0.006,6);
  const shaft=builder(field);
  shaft.tube(POLISH,[0,0,0],[0,1,0],0.019,5);
  shaft.tube(IRON,[0,0,0],[0,0.56,0],0.027);
  return {ball,player,ai,contact,rail:rail.build('Practice robot rail'),drive:mount.build('Drive'),shaft:shaft.build('Bat pivot')};
}
