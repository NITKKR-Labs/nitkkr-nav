import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';
import { FINISH as F } from '../things/paint.js';
import { INK, WHITE, STEEL, STONE, sRGB, tone } from './kit.js';
import { COURTS } from './sports-layout.js';

const court = COURTS.basketball;
const both = [-1,1];
const pale = sRGB(0xe3e5db), steel = sRGB(0x798585);
const orange = sRGB(0xd5521d), oxide = sRGB(0x97370f);

// A continuous tapered section follows the bend. Adjacent pieces share
// the same rings, so there are no open joints when seen from underneath.
function standard(k) {
  const { box, draw, solid } = k;
  const foot = -3.31;
  box(0,0,foot,.723,.207,.684,STONE,F.cement,.38);
  box(0,.207,foot,.41,.042,.41,steel,F.metal,.25);
  for(const x of both) for(const z of both) {
    draw(INK,F.metal,.22).post(x*.156,foot+z*.156,.03,.03,.249,.264,8);
    draw(STEEL,F.metal,.21).post(x*.156,foot+z*.156,.021,.021,.264,.299,6);
  }
  solid(0,foot,.281,.287,2.914);
  draw(steel,F.metal,.28).post(0,foot,.157,.148,.249,.342,12);
  draw(tone(pale,.73),F.enamel).post(0,foot,.15,.15,.342,.383,12);
  const sections=[
    [foot,.38,.137], [foot,1.64,.127], [-3.286,1.83,.126],
    [-3.215,2.006,.124], [-3.095,2.16,.121], [-2.145,3.114,.106],
    [-1.986,3.241,.103], [-1.793,3.322,.101], [-1.584,3.35,.099],
    [-.509,3.35,.085]
  ];
  const rings=sections.map(([z,y,r],i)=>{
    const a=sections[Math.max(0,i-1)], b=sections[Math.min(i+1,sections.length-1)];
    const angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
    return Array.from({length:12},(_,j)=>{
      const t=j*Math.PI/6;
      return [r*Math.cos(t),y-r*Math.sin(t)*Math.sin(angle),z+r*Math.sin(t)*Math.cos(angle)];
    });
  });
  for(let i=1;i<rings.length;i++) for(let j=0;j<12;j++) {
    const a=rings[i-1],b=rings[i],n=(j+1)%12;
    // The two banks light the flanks of the tube. Keep the underside
    // darker where the bracket turns horizontal in front of the pole.
    const angle=(j+.5)*Math.PI/6;
    const fill=.69+.31*Math.cos(angle)**2+.1*Math.sin(angle)*(1.-i/5);
    draw(tone(pale,fill),F.enamel).quad(a[j],b[j],b[n],a[n]);
  }
  // Stay tubes meet the frame behind the glass, leaving the target clear.
  box(0,3.212,-.491,.184,.28,.122,steel,F.enamel);
  for(const side of both) {
    draw(tone(pale,.77),F.enamel).tube([0,3.35,-1.69],[side*.76,3.74,-.48],.028,7);
    draw(tone(pale,.69),F.enamel).tube([0,3.35,-1.3],[side*.76,3.035,-.48],.025,7);
    box(side*.765,2.945,-.477,.042,.917,.036,steel,F.enamel);
    box(0,3.35+side*.389,-.475,1.551,.041,.034,steel,F.enamel);
  }
}

// Match the ballistics surface exactly. Its front plane is -0.400 m,
// its footprint is 1.8 by 1.05 m and the ring is centred at local z=0.
function basket(k,glass) {
  const { box, draw, face }=k;
  const { rimY:y, rimR:r }=court;
  standard(k);
  for(const side of both) {
    box(side*.874,y-.15,-.425,.052,1.05,.05,WHITE,F.enamel);
    box(0,y+.349+side*.499,-.425,1.696,.052,.05,WHITE,F.enamel);
    box(side*.841,y-.098,-.422,.014,.946,.017,INK,F.enamel);
    box(0,y+.368+side*.466,-.422,1.675,.014,.017,INK,F.enamel);
    face(side*.269,y,-.4,.05,.45,WHITE);
    face(0,y+.2+side*.2,-.4,.488,.05,WHITE);
    for(const row of both) {
      const h=3.35+row*.389;
      draw(INK,F.metal,.25).tube([side*.765,h,-.47],[side*.765,h,-.407],.021,7);
      draw(STEEL,F.metal,.19).tube([side*.765,h,-.414],[side*.765,h,-.401],.014,6);
    }
  }
  const at=(x,h)=>{const [wx,wz]=k.world(x,-.415);return [wx,h,wz]};
  glass.push(at(-.84,y-.094),at(.84,y-.094),at(.84,y+.844),at(-.84,y+.844));

  // Back plate, gussets and the short neck of the orange hoop.
  box(0,y-.108,-.382,.164,.165,.042,oxide,F.enamel);
  box(0,y-.023,-.291,.113,.033,.152,orange,F.enamel);
  for(const side of both){
    draw(oxide,F.enamel).tube([side*.056,y-.083,-.368],[side*.107,y,-.198],.011,7);
    for(const h of [-.079,.029])
      draw(STEEL,F.metal,.21).tube([side*.06,y+h,-.372],[side*.06,y+h,-.354],.01,6);
  }
  const node=(theta,radius,drop)=>[radius*Math.sin(theta),y-drop,radius*Math.cos(theta)];
  for(let j=0;j<36;j++){
    const a=j*Math.PI/18,b=(j+1)*Math.PI/18;
    draw(orange,F.enamel).tube(node(a,r,0),node(b,r,0),.011,7);
    if(j%3===0)draw(oxide,F.enamel).tube(node(a,r,.006),node(a,r,.025),.007,5);
  }
  // Twelve suspension points and staggered rows of knots. The lower
  // opening stays wider than the ball even at the narrowest diamond.
  const rows=[[r,.023],[.195,.119],[.169,.191],[.151,.253],[.136,.311],[.132,.367],[.136,.424]];
  const knot=(i,j)=>{
    const [radius,drop]=rows[i];
    const angle=(j+.5*(i%2))*Math.PI/6;
    const sag=i/6*(.007*Math.sin(3*angle)+.005*Math.cos(5*angle));
    return node(angle+.017*i,radius+sag*.38,drop+sag);
  };
  for(let i=0;i<rows.length-1;i++) for(let j=0;j<12;j++){
    const top=knot(i,j);
    draw(WHITE).tube(top,knot(i+1,j),.0037,3);
    draw(tone(WHITE,.91)).tube(top,knot(i+1,j+(i%2?1:-1)),.0037,3);
  }
}

// One transparent draw for both panes. Keep the sky and real supporting
// metal visible through the smoke tint without a second scene render.
function backboards(field,corners) {
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(corners.flat(),3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1, 0,0,1,0,1,1,0,1],2));
  geometry.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  geometry.computeVertexNormals();
  const material=new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,uniforms:field.uniforms,side:THREE.DoubleSide,
    transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:/* glsl */ `
      out vec2 vUv;
      out vec3 vWorld,vN;
      void main(){
        vUv=uv;vWorld=position;vN=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:/* glsl */ `
      ${COMMON}
      in vec2 vUv;
      in vec3 vWorld,vN;
      layout(location=0) out vec4 outC;
      void main(){
        vec3 V=normalize(uCamPos-vWorld);
        vec3 R=reflect(-V,vN);
        float graze=pow(1.-min(1.,abs(dot(vN,V))),3.);
        float grime=texture(tNoise,vUv*vec2(.47,.28)).g-.5;
        float drip=texture(tNoise,vUv*vec2(2.,.07)).a-.5;
        vec2 q=min(vUv,1.-vUv);
        float edge=1.-smoothstep(0.,.056,min(q.x*1.8,q.y));
        vec3 sky=mix(uFogColor,uSkyColor,smoothstep(.012,.66,R.y));
        float sun=pow(max(0.,dot(R,uSunDir)),190.)*(1.-uCloudiness);
        vec3 reflection=sky*vec3(.24,.335,.36)*(.52+.44*smoothstep(-.04,.19,R.y)+graze);
        reflection+=vec3(.035,.058,.069)*lampsOn()/uEye;
        reflection+=sun*uSunColor;
        reflection*=1.+.21*grime+(.05+.21*uWet)*drip-.42*edge;
        float alpha=.56+.32*graze+.11*edge+.05*grime;
        outC=vec4(applyFog(reflection,vWorld),alpha);
      }`
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Glass backboards';
  return mesh;
}

export function basketballCourt(k,field){
  const corners=[];
  // The court is open at both ends and along the sidelines.
  for(const side of both){
    k.at(0,side*court.rimZ,side>0?Math.PI:0,()=>basket(k,corners));
  }
  return backboards(field,corners);
}
