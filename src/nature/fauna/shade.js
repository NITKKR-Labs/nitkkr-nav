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
  float deck=aInfo.x+(aInfo.z>.5?0.:dot(point-aRect.xy,aSpread.xy));
  gl_Position=projectionMatrix*viewMatrix*vec4(point.x,deck,point.y,1.);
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
  float feather=.023+.49*min(.063,fwidth(dist));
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
  float open=(1.-max(.84*s.x,.94*smoothstep(.17,.74,s.y)))*(1.-.72*uNight);
  float ao=1.-smoothstep(-.111,.237,rod(vUnder.xy,vUnder.zw,.087));
  float radius=min(soles(vSolesA),soles(vSolesB))/vInfo.y;
  float feet=.32*(1.-smoothstep(.009,.141,radius))+.39*(1.-smoothstep(.023,.072,radius));
  float contact=max(ao*mix(.36,.58,step(.5,-vInfo.z)),feet);
  float direct=coverage*light*open*(1.-.69*uCloudiness);
  outC=vec4(.004,.008,.015,(contact+(1.-contact)*direct*.65)*vInfo.w);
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
    const dx=s.slopeX||0,dz=s.slopeZ||0;
    const rise=Math.max(.17,v.y-v.x*dx-v.z*dz);
    const sx=v.x/rise,sz=v.z/rise;
    const [rear,chest,face,nose,a,b,c,d]=form.anchors;
    const [x,y,z,w]=form.knees,links=form.links;
    let minX=s.x,maxX=s.x,minZ=s.z,maxZ=s.z;
    function write(slot,p,q,project=true,foot=false) {
      const m=scratchA.copy(p).applyMatrix4(world),n=scratchB.copy(q).applyMatrix4(world);
      const h=m.y-s.y-(m.x-s.x)*dx-(m.z-s.z)*dz;
      const k=n.y-s.y-(n.x-s.x)*dx-(n.z-s.z)*dz;
      if(project){
        m.x-=sx*h;m.z-=sz*h;
        n.x-=sx*k;n.z-=sz*k;
      }
      minX=Math.min(minX,m.x,n.x);maxX=Math.max(maxX,m.x,n.x);
      minZ=Math.min(minZ,m.z,n.z);maxZ=Math.max(maxZ,m.z,n.z);
      if(foot){if(h>.057)m.x+=25;if(k>.057)n.x+=25;}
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
    if(spread>0){
      minX-=Math.abs(wx);maxX+=Math.abs(wx);
      minZ-=Math.abs(wz);maxZ+=Math.abs(wz);
    }
    const cx=(maxX+minX)/2,cz=(maxZ+minZ)/2;
    const floor=s.y+(cx-s.x)*dx+(cz-s.z)*dz;
    attrs[0].setXYZW(row,cx,cz,maxX-minX+.62,maxZ-minZ+.62);
    attrs[11].setXYZW(row,floor+.007,s.size,s.bird?1:(s.lie>.65||s.sit>.63?-1:0),fade);
    // Only birds project a fan, leaving the same attribute free for
    // the slope under a walking dog on a ramp or bridge.
    attrs[12].setXYZW(row,s.bird?wx:dx,s.bird?wz:dz,spread,0);
  }
  function flush(n){
    mesh.visible=n>0;
    g.instanceCount=n;
    if(n)for(const a of attrs)a.needsUpdate=true;
  }
  return {mesh,add,flush};
}
