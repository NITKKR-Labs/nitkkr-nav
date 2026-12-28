// Distant crowns keep every bough in its surveyed tree. A single cutout at
// each bough replaces dozens of sprays and an icosphere. The sun rotates
// across the cutout in view space, independent of the camera bearing.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { mulberry } from '../lib/noise.js';
import { paintedCanopy } from './painted-foliage.js';

const vertex = /* glsl */ `
${COMMON}
in vec4 aHead; // radius, open sky, phase, off-white bark (or -1 for leaf)
in vec3 aTint;
out vec2 vShape;
out vec2 vMask;
out vec3 vWorld;
flat out vec3 vTone;
flat out vec3 vSun;
flat out vec3 vSky;
flat out float vBark;
flat out vec4 vPaint;
flat out vec3 vSpray;
void main() {
  mat4 m = modelMatrix*instanceMatrix;
  vec3 p = (m*vec4(position,1.)).xyz;
  vec3 right = vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
  vec3 up = vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
  float radius = aHead.x * length(m[0].xyz);
  vBark=aHead.w;
  vPaint=vec4(0.);
  vSpray=aTint;
  vShape=uv;
  vMask=uv;
  vSun=vec3(.0);
  vSky=vec3(.0);
  if(aHead.w>=0.) {
    // Face the branch's projected axis rather than always extruding
    // horizontally. At side angles a horizontal twig otherwise vanishes.
    vec3 axis=normalize(mat3(m)*aTint);
    vec3 side=cross(axis,cross(right,up));
    side*=inversesqrt(max(.001,dot(side,side)));
    p+=side*(uv.x*radius);
    vec3 bark=mix(vec3(.067,.051,.033),vec3(.139,.113,.084),aHead.w);
    float age=hash12(m[3].xz*.196);
    if(aHead.w>.52) bark=mix(bark,mix(vec3(.11,.092,.073),vec3(.27,.249,.206),age),uRealism);
    vTone=bark*(.68+.63*age)*(1.-.21*uWet);
    vPaint.x=age;
    vMask=vec2(dot(side,uSunDir),dot(cross(side,axis),uSunDir));
    vSky=uSkyColor*.36+uBounceColor*.61+lampsAt(p.xz,p.y);
    vSun=uSunColor*(.07+.24*age);
  } else {
    float phase=(aHead.z+hash12(m[3].xz*.029))*TAU;
    vMask=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*uv;
    float dye=hash12(m[3].xz*.1379+.42);
    float open=aHead.y;
    float light=1.-texture(tShade,extentUv(p.xz+uSunDir.xz*27.)).r*.64;
    float transmission=max(0.,dot(normalize(p-uCamPos),uSunDir));
    vPaint=vec4(open,dye,light,transmission*transmission*transmission);
    float tint=step(.001,dot(aTint,aTint));
    vec3 green=mix(vec3(.018,.054,.026),vec3(.112,.171,.039),dye*dye);
    green+=vec3(.007,.022,.002);
    green=mix(green,aTint.g>aTint.r?vec3(.139,.218,.032):aTint*.59,tint);
    green*=mix(.57,1.09,open)*(1.-.18*uWet);
    vec3 classic=mix(vec3(.017,.133,.11),vec3(.13,.37,.115),open*open);
    classic=mix(classic,aTint*.86,tint);
    vTone=mix(classic,green,uRealism);
    float autumn=max(.0,uSeason),spring=max(.0,-uSeason);
    vTone=mix(vTone,mix(vec3(.304,.059,.008),vec3(.66,.303,.026),aHead.z),autumn*(.62+.34*dye));
    vTone=mix(vTone,vec3(.79,.443,.41),spring*smoothstep(.5,.78,dye+.42*(aHead.z-.5)));
    vec3 ambient=mix(uBounceColor*1.3,uSkyColor,.77);
    vSky=mix(ambient,vec3(dot(ambient,vec3(.27,.53,.2)))*vec3(.96,1.04,.85),.47)
      * (.44+.62*open) + lampsAt(p.xz,p.y)*.72;
    vSun=uSunColor*light*(.16+.64*open);
    p.xz+=uWind.xy*uWind.z*(.02+.012*sin(uTime*.75+phase));
    float spread=.99+.13*cos(phase);
    float lift=.84+.13*sin(phase);
    p+=(right*(uv.x*spread+.18*uv.y*cos(phase))+up*uv.y*lift)*radius;
  }
  vWorld=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;

const fragment = /* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
uniform sampler2D tCrown;
in vec2 vShape;
in vec2 vMask;
in vec3 vWorld;
flat in vec3 vTone;
flat in vec3 vSun;
flat in vec3 vSky;
flat in float vBark;
flat in vec4 vPaint;
flat in vec3 vSpray;
${paintedCanopy}
void main() {
  vec3 color=vTone;
  if(vBark<0.) {
    vec3 leaf=texture(tCrown,vMask*.5+.5).rgb;
    float reach=max(fwidth(vMask.x),fwidth(vMask.y));
    if(leaf.g<mix(.34,.16,smoothstep(.01,.19,reach))) discard;
    float tone=leaf.r/max(leaf.g,.01);
    float tilt=leaf.b/max(leaf.g,.01)-.5;
    vec3 normal=normalize(vec3(vShape+vec2(.58*tilt,.61*(tone-.5)),.69+.36*tilt));
    float dotSun=dot(normal,mat3(viewMatrix)*uSunDir);
    float direct=max(.0,.37*dotSun+.1+(tone-.5)*.45);
    float sky=dot(normal,mat3(viewMatrix)[1]);
    color=mix(color,vec3(.76,.82,.89),uSnow*smoothstep(.05,.83,sky+.22*tone));
    color*=(vSky*(.77+.31*sky)+vSun*direct)*(.34+1.27*tone);
    if(uCastInk>0.){
      vec3 ink=leafWash(sky,dotSun,vPaint.z,vPaint.x,vPaint.y,
        tone,.5+tilt,vPaint.w,0.,vSpray,lampsAt(vWorld.xz,vWorld.y));
      color=mix(color,canopyDepth(ink,vWorld),uCastInk);
    }
  } else {
    // Recover the light and shade of a round trunk across the narrow
    // projected strip. A broad vertical streak varies bark between trees.
    float x=vShape.x,h=sqrt(max(.0,1.-x*x));
    float direct=max(.0,dot(vMask,vec2(x,h)));
    float ridge=texture(tNoise,vec2(x*.43,vWorld.y*.074)+vWorld.xz*.047).b;
    if(vBark>.52) ridge+=uRealism*.23*(smoothstep(.34,.62,ridge)-.45);
    color*=(vSky*(.51+.46*h)+vSun*direct)*(.46+ridge*.92);
    color*=.63+.37*smoothstep(.06,1.3,vWorld.y);
    if(uCastInk>0.){
      float mark=smoothstep(.41,.57,ridge);
      vec3 ink=mix(vec3(.134,.104,.087),vec3(.219,.197,.173),vBark);
      ink*=(vSky*1.48+vSun*.61*direct)*(.74+.28*mark+.22*vPaint.x);
      color=mix(color,canopyDepth(ink,vWorld),uCastInk);
    }
  }
  outC=vec4(applyFog(color,vWorld),1.);
}
`;

// Red stores leaf value, green coverage and blue a local fold. The
// silhouette is a group of twigs, with gaps between their outermost tips.
function clumpTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const g=canvas.getContext('2d');
  const random=mulberry(17699);
  g.fillStyle='#000';
  g.fillRect(0,0,256,256);
  g.translate(128,128);
  function dab(x,y,a,w,ratio,value,fold) {
    g.beginPath();
    g.ellipse(x,y,w,w*ratio,a,0,Math.PI*2);
    g.fillStyle='rgb('+Math.floor(value)+',255,'+Math.floor(fold)+')';
    g.fill();
  }
  for(let i=0;i<33;i++) {
    const a=i*2.39996;
    const r=69*Math.sqrt(random())*(.91+.15*Math.cos(a*5));
    dab(r*Math.cos(a),r*Math.sin(a),a,21+random()*17,.71,55+random()*55,27+random()*154);
  }
  for(let i=0;i<44;i++) {
    const a=i*2.39996;
    const r=Math.sqrt(random())*(77+9*Math.sin(5*a));
    const x=r*Math.cos(a),y=r*Math.sin(a);
    const cast=88+random()*128,fold=17+random()*210;
    for(let j=0;j<11;j++) {
      const theta=j*2.39996+random()*.72;
      const len=10+random()*25;
      const light=cast*(.61+random()*.61);
      for(let k=1;k<7;k++) {
        const b=theta+.17*Math.sin(k*.71);
        const u=x+Math.cos(b)*k*len/6, v=y+Math.sin(b)*k*len/6;
        const w=3+random()*4;
        dab(u,v,b-(k%2?.93:-.91),w,.38+random()*.39,
            light*(.72+random()*.60),.63*fold+random()*90);
      }
    }
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.anisotropy=1;
  return texture;
}

export function crownMaterial(field) {
  return new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:fragment,
    uniforms:{...field.uniforms,tCrown:{value:clumpTexture()}},
  });
}

export function crownGeometry({clumps,top,o,crownY,seed}) {
  const position=[],shape=[],heads=[],colors=[],indices=[];
  const random=mulberry(seed^0x901e);
  const clear=[0,0,0];
  function plane(base,tip,r0,r1,open,phase,bark,dye) {
    const start=position.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      const p=v>0?tip:base;
      position.push(p.x,p.y,p.z);
      shape.push(u,v);
      heads.push(v>0?r1:r0,open,phase,bark);
      colors.push(...dye);
    }
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  const tall=o.name==='eucalyptus'||o.name==='eucalyptusFar';
  const base={x:0,y:-.1,z:0};
  const neck=tall?.58:.75;
  if(tall){
    const lean=Math.atan2(top.z,top.x)+1;
    const bend=new THREE.Vector3(Math.cos(lean)*o.girth*.59,top.y*.45,Math.sin(lean)*o.girth*.59);
    // Use a single projected normal across the joint so the two cards
    // have no cracks when seen from above.
    plane(base,bend,o.girth*1.17,o.girth*.81,0,0,o.pale,top.toArray());
    plane(bend,top,o.girth*.81,o.girth*neck,0,0,o.pale,top.toArray());
  } else {
    plane(base,top,o.girth*1.08,o.girth*neck,0,0,o.pale??0,top.toArray());
  }
  // Extend the taper behind the upper sprays. This keeps the bole from
  // ending in a flat stump when a visitor looks up at an open crown.
  if(!o.fronds && o.girth>.2) {
    const delta=new THREE.Vector3(.51*Math.sin(seed),(crownY-top.y)*1.12,.51*Math.cos(seed));
    plane(top,top.clone().add(delta),o.girth*neck,.018,0,0,o.pale??0,delta.toArray());
  }
  for(const {c,r,open,phase,limb} of clumps) {
    if(limb&&o.girth>.2) plane(top,c,o.girth*.49,o.girth*.14,0,0,o.pale??0,[c.x-top.x,c.y-top.y,c.z-top.z]);
    const topOnly=o.dab?.where==='top';
    const dye=o.dab && (!topOnly || c.y>crownY) && random()<o.dab.share ? o.dab.colour : clear;
    const size=r*1.57;
    plane(c,c,size,size,open,phase,-1,dye);
  }
  // Palms only use this simplified silhouette in a reflected view.
  if(o.fronds) {
    for(let i=0;i<12;i++) {
      const a=i*2.39996;
      const r=o.frond*(.19+.42*random());
      const c={x:top.x+Math.cos(a)*r,y:top.y+o.frond*(random()-.44)*.55,z:top.z+Math.sin(a)*r};
      plane(c,c,o.frond*.52,o.frond*.52,.8,random(),-1,clear);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(shape,2));
  geometry.setAttribute('aHead',new THREE.Float32BufferAttribute(heads,4));
  geometry.setAttribute('aTint',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  return geometry;
}

// Instancing lists are deliberately separate from the main view's. The lake
// must reflect trees behind the camera and must never mutate the walking LOD.
export function reflectedTrees(sets,material,include) {
  const group=new THREE.Group();
  const matrix=new THREE.Matrix4();
  for(const {n,all,crown} of sets) {
    const chosen=[];
    for(let i=0;i<n;i++) {
      const offset=i*16;
      if(include(all[offset+12],all[offset+14])) chosen.push(offset);
    }
    if(!chosen.length) continue;
    const mesh=new THREE.InstancedMesh(crown,material,chosen.length);
    chosen.forEach((offset,i)=>mesh.setMatrixAt(i,matrix.fromArray(all,offset)));
    mesh.frustumCulled=false;
    group.add(mesh);
  }
  return group;
}
