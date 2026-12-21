import * as T from 'three';
import {smooth} from './math.js';
const smoothDisplay=f=>smooth(.2,1,f);

// An analytic union gives one shadow on the ground under the animal,
// including separate contact patches for each planted foot. Project the
// current pose, then limit the quad to that silhouette and its penumbra.
const declaration=`
flat TYPE vec4 vBody,vHead,vTail,vKneeA,vKneeB,vPawA,vPawB,vSolesA,vSolesB,vUnder,vInfo,vSpread;
`;
const vertex=/* glsl */`
in vec4 aRect,aBody,aHead,aTail,aKneeA,aKneeB,aPawA,aPawB,aSolesA,aSolesB,aUnder,aInfo,aSpread;
${declaration.replace('TYPE','out')}
out vec2 point;
void main(){
  vBody=aBody;vHead=aHead;vTail=aTail;
  vKneeA=aKneeA;vKneeB=aKneeB;vPawA=aPawA;vPawB=aPawB;
  vSpread=aSpread;
  vSolesA=aSolesA;vSolesB=aSolesB;vUnder=aUnder;vInfo=aInfo;
  point=aRect.xy+position.xy*aRect.zw;
  gl_Position=projectionMatrix*viewMatrix*vec4(point.x,aInfo.x,point.y,1.);
}
`;
const fragment=/* glsl */`
uniform sampler2D tShade;
uniform vec2 uExtentMin;
uniform vec3 uSunColor;
uniform float uExtentInv,uNight,uCloudiness;
${declaration.replace('TYPE','in')}
in vec2 point;
layout(location=0) out vec4 outC;
float rod(vec2 a,vec2 b,float r){
  vec2 u=b-a,q=point-a;
  float t=clamp(dot(q,u)/max(.000001,dot(u,u)),0.,1.);
  return length(q-t*u)-r*vInfo.y;
}
float pair(vec2 root,vec4 knees,vec4 feet,float a,float b){
  float d=rod(root,knees.xy,a);
  d=min(d,rod(root,knees.zw,a));
  d=min(d,rod(knees.xy,feet.xy,b));
  return min(d,rod(knees.zw,feet.zw,b));
}
float soles(vec4 p){
  return min(length(point-p.xy),length(point-p.zw));
}
void main(){
  bool bird=vInfo.z>.5;
  vec2 hip=vBody.xy,chest=vBody.zw;
  float dist=rod(hip,chest,bird?.142:.114);
  dist=min(dist,rod(chest,vHead.xy,bird?.059:.069));
  dist=min(dist,rod(vHead.xy,vHead.zw,bird?.038:.047));
  dist=min(dist,rod(hip,vTail.xy,bird?.136:.027));
  dist=min(dist,rod(vTail.xy,vTail.zw,bird?.087:.021));
  dist=min(dist,pair(bird?mix(hip,chest,.51):chest,vKneeA,vPawA,bird?.016:.038,bird?.009:.019));
  if(!bird)dist=min(dist,pair(hip,vKneeB,vPawB,.053,.023));
  float feather=.032+.47*min(.063,fwidth(dist));
  float coverage=1.-smoothstep(-feather,feather,dist);
  if(vSpread.z>.01){
    vec2 across=vSpread.xy,high=vTail.zw-hip,offset=point-hip;
    float det=across.x*high.y-across.y*high.x;
    if(abs(det)>.016){
      vec2 uv=vec2(offset.x*high.y-offset.y*high.x,across.x*offset.y-across.y*offset.x)/det;
      float edge=length(uv)+.019*sin(44.*atan(uv.y,uv.x));
      float fan=(1.-smoothstep(.958,1.036,edge))*smoothstep(.012,.073,uv.y);
      coverage=max(coverage,fan*.79*vSpread.z);
    }
  }
  vec2 s=texture(tShade,(point-uExtentMin)*uExtentInv).rg;
  float light=clamp(dot(uSunColor,vec3(.25,.5,.25))*.75,.075,1.);
  float open=(1.-max(.84*s.x,smoothstep(.17,.74,s.y)))*(1.-.72*uNight);
  float ao=1.-smoothstep(-.093,.183,rod(vUnder.xy,vUnder.zw,.074));
  float feet=1.-smoothstep(.012,.114*vInfo.y,min(soles(vSolesA),soles(vSolesB)));
  float contact=max(ao*mix(.28,.43,step(.5,-vInfo.z)),feet*.56);
  float direct=coverage*light*open*(1.-.61*uCloudiness);
  outC=vec4(.005,.012,.022,(contact+(1.-contact)*direct*.50)*vInfo.w);
}
`;

export function contactShadows(group,field,capacity){
  const g=new T.InstancedBufferGeometry();
  const plane=new T.PlaneGeometry(1,1);
  g.setIndex(plane.index);
  g.setAttribute('position',plane.attributes.position);
  const keys=['Rect','Body','Head','Tail','KneeA','KneeB','PawA','PawB','SolesA','SolesB','Under','Info','Spread'];
  const attrs=keys.map(name=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4);
    g.setAttribute('a'+name,a.setUsage(T.DynamicDrawUsage));
    return a;
  });
  const mat=new T.ShaderMaterial({name:'Campus animal contacts',glslVersion:T.GLSL3,
    vertexShader:vertex,fragmentShader:fragment,uniforms:field.uniforms,
    side:T.BackSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-12,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor});
  const mesh=new T.Mesh(g,mat);
  mesh.name='Wildlife shadows';mesh.frustumCulled=false;mesh.visible=false;
  group.add(mesh);
  const scratchA=new T.Vector3(),scratchB=new T.Vector3();
  function add(row,s,form,world,fade) {
    const v=field.uniforms.uSunDir.value;
    const sx=v.x/Math.max(.17,v.y),sz=v.z/Math.max(.17,v.y);
    const [rear,chest,face,nose,a,b,c,d]=form.anchors;
    const [x,y,z,w]=form.knees,links=form.links;
    let minX=s.x,maxX=s.x,minZ=s.z,maxZ=s.z;
    function write(slot,p,q,project=true,foot=false) {
      const m=scratchA.copy(p).applyMatrix4(world),n=scratchB.copy(q).applyMatrix4(world);
      if(project){
        m.x-=sx*(m.y-s.y);m.z-=sz*(m.y-s.y);
        n.x-=sx*(n.y-s.y);n.z-=sz*(n.y-s.y);
      }
      minX=Math.min(minX,m.x,n.x);maxX=Math.max(maxX,m.x,n.x);
      minZ=Math.min(minZ,m.z,n.z);maxZ=Math.max(maxZ,m.z,n.z);
      if(foot){if(m.y>s.y+.057)m.x+=25;if(n.y>s.y+.057)n.x+=25;}
      attrs[slot].setXYZW(row,m.x,m.z,n.x,n.z);
    }
    write(1,rear,chest);write(2,face,nose);
    write(3,links[3],links[links.length-1]);
    write(4,x,y);write(5,z??x,w??y);
    write(6,a,b);write(7,c??a,d??b);
    write(8,a,b,false,true);write(9,c??a,d??b,false,true);
    write(10,rear,chest,false);
    const spread=smoothDisplay(s.display);
    const wx=1.42*world.elements[8]*spread,wz=1.42*world.elements[10]*spread;
    attrs[12].setXYZW(row,wx,wz,spread,0);
    if(spread>0){
      minX-=Math.abs(wx);maxX+=Math.abs(wx);
      minZ-=Math.abs(wz);maxZ+=Math.abs(wz);
    }
    attrs[0].setXYZW(row,(maxX+minX)/2,(maxZ+minZ)/2,maxX-minX+.62,maxZ-minZ+.62);
    attrs[11].setXYZW(row,s.y+.003,s.size,s.bird?1:(s.lie>.65?-1:0),fade);
  }
  function flush(n){
    mesh.visible=n>0;
    g.instanceCount=n;
    if(n)for(const a of attrs)a.needsUpdate=true;
  }
  return {mesh,add,flush};
}
