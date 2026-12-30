// Distant crowns keep every bough in its surveyed tree. A single cutout at
// each bough replaces dozens of sprays and an icosphere. The sun rotates
// across the cutout in view space, independent of the camera bearing.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { mulberry } from '../lib/noise.js';
import { STEM_WIND, CROWN_LIGHT } from './foliage.js';
import {growthGLSL,leafGrowthGLSL} from './tree-growth.js';
import {treeStream,treeView} from './tree-stream.js';
import {treeColours} from './tree-calendar.js';
import { paintedCanopy, leafHeads, packSigned, packedTexture } from './painted-foliage.js';

const vertex = /* glsl */ `
${COMMON}
${STEM_WIND}
${CROWN_LIGHT}
${growthGLSL}
${leafGrowthGLSL}
${treeColours}
in vec4 aHead; // radius, open sky, phase, bark lightness or negative leaf aspect
in vec4 aTint; // pigment or limb direction, then the rise of the outer leaves
out vec2 vShape;
out vec2 vMask;
out vec3 vWorld;
flat out vec3 vTone;
flat out vec3 vSun;
flat out vec3 vSky;
flat out float vBark;
flat out vec4 vPaint;
flat out vec4 vCoat;
flat out vec3 vLamp;
flat out vec4 vSpin;  // cutout rotation, gust and flowering direction
void main() {
  mat4 m = instanceMatrix;
  vec3 p = (m*vec4(growPoint(position+vec3(0.,aTint.w,0.)),1.)).xyz;
  float gust=gustAt(m[3].xz);
  vec2 response=stemResponse(aGrowth.w/m[1].y,aGrowth.z);
  p.xz+=stemBend(m[3].xz,p.y,gust,response);
  vec3 right = vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
  vec3 up = vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
  float radius = aHead.x * length(m[0].xyz);
  vBark=aHead.w;
  vPaint=vec4(0.);
  vCoat=vec4(0.);
  vShape=uv;
  vMask=uv;
  vSun=vec3(.0);
  vSky=vec3(.0);
  vLamp=vec3(0.);
  vSpin=vec4(1.,0.,0.,0.);
  if(aHead.w>=0.) {
    // Face the branch's projected axis rather than always extruding
    // horizontally. At side angles a horizontal twig otherwise vanishes.
    vec3 axis=normalize(mat3(m)*aTint.xyz);
    vec3 side=cross(axis,cross(right,up));
    side*=inversesqrt(max(.001,dot(side,side)));
    p+=side*(uv.x*radius*(.824+.176*aGrowth.z));
    vec3 bark=mix(vec3(.067,.051,.033),vec3(.139,.113,.084),aHead.w);
    float age=aGrowth.z;
    if(aHead.w>.52) bark=mix(bark,mix(vec3(.11,.092,.073),vec3(.27,.249,.206),age),uRealism);
    vTone=bark*(.68+.63*age)*(1.-.21*uWet);
    vPaint.x=age;
    vMask=vec2(dot(side,uSunDir),dot(cross(side,axis),uSunDir));
    vSky=uSkyColor*.36+uBounceColor*.61+lampsAt(p.xz,p.y);
    vSun=uSunColor*(.07+.24*age);
  } else {
    radius*=spraySize(aHead.z)*(1.+.103*uCastInk);
    float phase=(aHead.z+hash12(m[3].xz*.029))*TAU;
    vec2 turn=vec2(cos(phase),sin(phase));
    vMask=mat2(turn,vec2(-turn.y,turn.x))*uv;
    float dye=chlorophyll(aFlush,aHead.z);
    float open=aHead.y;
    float light=crownLight(p);
    float transmission=max(0.,dot(normalize(p-uCamPos),uSunDir));
    vPaint=vec4(open,dye,light,transmission*transmission*transmission);
    vCoat=leafColour(aFlush,aHead.z,open,aTint.rgb);
    bool flower=aTint.r>.8&&vCoat.r>.8&&uTreeCycle.w<=0.;
    float tint=flower?0.:vCoat.a;
    float age=.64*dye+.16*aHead.z+.11;
    vec3 green=mix(vec3(.029,.088,.043),vec3(.209,.289,.051),age*age);
    green=mix(green,vCoat.rgb*.64,tint);
    green*=mix(.61,1.04,open)*(1.-.20*uWet);
    vec3 classic=mix(vec3(.017,.133,.11),vec3(.13,.37,.115),open*open);
    classic=mix(classic,vCoat.rgb*.86,tint);
    vTone=mix(classic,green,uRealism);
    vec3 ambient=mix(uBounceColor*1.3,uSkyColor,.77);
    vLamp=lampsAt(p.xz,p.y);
    vSky=mix(ambient,vec3(dot(ambient,vec3(.27,.53,.2)))*vec3(.96,1.04,.85),.47)
      * (.78+.86*open) + vLamp*.81;
    vSun=uSunColor*light*(.29+.97*open);
    // The gusts that cross the near trees go on down the avenue. A whole
    // crown leans as one passes and each bough rolls a little on its own.
    float beat=uCanopyFlow.z*(2.15+1.73*aHead.z)*(.74+.26*response.x)+33.4*aHead.z+dot(m[3].xz,vec2(.71,.43));
    float sway=sin(beat+gust*1.44);
    float speed=min(uCanopyFlow.w,8.)*(.25+.75*smoothstep(.19,6.,p.y));
    vSpin=vec4(turn,gust*min(1.,.68*speed)*(.65+.35*sway),flower?(aTint.g>.5?-1.:1.):0.);
    p.xz+=uWind.xy*speed*(.004+.034*gust+(.006+.010*gust)*sway);
    p.y+=speed*(.007+.013*gust)*sway;
    float roll=(.012+.025*gust)*sway*min(3.,speed);
    float spread=(.99+.13*turn.x)*(-aHead.w);
    float lift=.84+.13*turn.y;
    p+=(right*(uv.x*spread+uv.y*(.18*turn.x+roll))+up*(uv.y*lift+.5*roll*uv.x))*radius;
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
flat in vec4 vCoat;
flat in vec3 vLamp;
flat in vec4 vSpin;
${paintedCanopy}
void main() {
  vec3 color=vTone;
  if(vBark<0.) {
    vec4 leaf=texture(tCrown,vMask*.5+.5);
    float reach=max(fwidth(vMask.x),fwidth(vMask.y));
    if(leaf.g<mix(.43,.24,smoothstep(.018,.23,reach))) discard;
    leaf/=max(leaf.g,.01);
    // The way a head of leaf leans is written on the cutout. Turn it back
    // with the cutout, so each one takes the sun on its true side and the
    // far boughs keep the same rounded form as the ones overhead.
    float tone=leaf.a;
    vec2 tuft=leaf.rb*2.-1.;
    tuft=vec2(vSpin.x*tuft.x+vSpin.y*tuft.y,vSpin.x*tuft.y-vSpin.y*tuft.x);
    float tilt=.25*tuft.x;
    vec3 normal=normalize(vec3(.73*vShape+.91*tuft,.61));
    float dotSun=dot(normal,mat3(viewMatrix)*uSunDir);
    float sky=dot(normal,mat3(viewMatrix)[1]);
    // Keep gold at the hanging tips of amaltas and scarlet on the
    // sunward side of gulmohar when many sprays become a single image.
    vec4 wash=vCoat;
    if(vSpin.w!=0.){
      float top=sky*vSpin.w;
      float cluster=top+.81*(tone-.5)+.23*tuft.x;
      wash.a*=smoothstep(-.21,.63,cluster);
      color=mix(color,wash.rgb*.69,wash.a);
    }
    if(uCastInk<1.){
      float direct=max(.0,.43*dotSun+.13+(tone-.5)*.49);
      direct+=vPaint.w*(.093+.34*dot(vShape,vShape))*vPaint.x;
      color=mix(color,vec3(.76,.82,.89),uSnow*smoothstep(.05,.83,sky+.22*tone));
      color*=(vSky*(.79+.29*sky)+vSun*direct)*max(.16,2.22*tone-.231);
    }
    if(uCastInk>0.){
      // Use the same sample as the natural crown. Sampling a camera-
      // facing plane in world space made pools of lamplight slide.
      // Backlight only gathers round the open boughs. On all of them it
      // would draw a bright ring about every cutout inside the crown.
      float rim=vPaint.w*(.20+.70*vPaint.x*vPaint.x*smoothstep(.12,.72,dot(vShape,vShape)));
      vec3 ink=leafWash(sky,dotSun,vPaint.z,min(1.,vPaint.x*(.74+.42*tone)),vPaint.y,
        tone+.10*vSpin.z,.5+tilt,rim,0.,wash,vLamp);
      color=mix(color,canopyDepth(ink,vWorld),uCastInk);
    }
  } else {
    // Recover the light and shade of a round trunk across the narrow
    // projected strip. A broad vertical streak varies bark between trees.
    float x=vShape.x,h=sqrt(max(.0,1.-x*x));
    float direct=max(.0,dot(vMask,vec2(x,h)));
    float ridge=texture(tNoise,vec2(x*.43,vWorld.y*.074)+vWorld.xz*.047).b;
    if(vBark>.52) ridge+=uRealism*.23*(smoothstep(.34,.62,ridge)-.45);
    if(uCastInk<1.){
      color*=(vSky*(.51+.46*h)+vSun*direct)*(.46+ridge*.92);
      color*=.63+.37*smoothstep(.06,1.3,vWorld.y);
    }
    if(uCastInk>0.){
      float mark=smoothstep(.41,.57,ridge);
      vec3 ink=mix(vec3(.134,.104,.087),vec3(.219,.197,.173),vBark);
      ink*=(vSky*1.48+vSun*.61*direct)*(.74+.28*mark+.22*vPaint.x);
      color=mix(color,canopyDepth(ink,vWorld),uCastInk);
    }
  }
  outC=vec4(applyFog(color,vWorld),vBark<0.?plantMask():1.);
}
`;

// Group outer shoots along a handful of forks. At a distance the small
// mips keep the gaps between those forks, the inner leaves and the lit
// facets. All are premultiplied by coverage in the same four channels.
function clumpTexture() {
  const size=256,half=size/2,random=mulberry(17699),heads=[];
  for(let i=0;i<8;i++) {
    const a=i*2.4+.53*random();
    const length=67+34*random(),bend=(random()-.5)*.76;
    const strength=.77+.34*random();
    for(let j=0;j<8;j++){
      const t=(j+.28+.37*random())/8;
      const angle=a+t*bend+(j%2?-1:1)*(.32-.28*t+.21*random());
      const d=t*length;
      const r=(15+10*random())*(1.28-.566*t);
      heads.push({x:half+d*Math.cos(angle),y:half+d*Math.sin(angle),r,
        level:strength*(1.17-.48*t*t)+.28*random(),relief:.48*r/23});
    }
  }
  const {rise,lean,mark}=leafHeads(size,false,heads,random);
  const data=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++) {
    if(rise[i]<0)continue;
    const out=Math.max(0,Math.min(1,(rise[i]-.5)/1.5));
    data[i*4]=packSigned(lean[i*2]);
    data[i*4+1]=255;
    data[i*4+2]=packSigned(lean[i*2+1]);
    data[i*4+3]=255*Math.min(1,.11+.34*mark[i]+.36*out);
  }
  return packedTexture(data,size);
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
  // Cull a reflected tree by its branches, independently of how the
  // camera-facing leaf masks are fitted. Include room for wind at the rim.
  const bounds=new THREE.Box3(),edge=new THREE.Vector3();
  function include(p,r){
    const extent=1.38*Math.fround(r)+.32;
    edge.set(Math.fround(p.x),Math.fround(p.y),Math.fround(p.z));
    bounds.expandByPoint(edge.addScalar(-extent));
    bounds.expandByPoint(edge.addScalar(2*extent));
  }
  function plane(base,tip,r0,r1,open,phase,bark,dye,rise=0) {
    if(bark>=0){include(base,r0);include(tip,r1);}
    const start=position.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      const p=v>0?tip:base;
      position.push(p.x,p.y,p.z);
      shape.push(u,v);
      heads.push(v>0?r1:r0,open,phase,bark);
      colors.push(...dye,rise);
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
  // Match the outline at the last detail transition. A round cutout
  // otherwise makes a column of pendant leaves wider as it recedes.
  const column=o.name==='ashoka'||o.name==='mastTrim';
  const clipped=o.name==='small';
  const width=column ? .862 : clipped ? .904 : o.name==='shadeFar' ? .803 :
    o.name==='eucalyptus' ? .903 : o.name==='eucalyptusFar' ? 1.017 : o.name==='round' ? .915 : .86;
  const height=column?1.35:clipped?1.1:o.name==='shadeFar'?.98:1;
  const lift=clipped ? .54 : column ? .29 : tall ? .245 : .14;
  // One distant sample stands for the outer sprays and the shaded heart.
  // More of a narrow or clipped crown is exposed to the sky.
  const sky=column||clipped ? .22 : o.dab?.hang||o.far ? .123 : .041;
  for(const {c,r,open,phase,limb} of clumps) {
    include(c,r*1.49);
    if(limb&&o.girth>.2) plane(top,c,o.girth*.49,o.girth*.14,0,0,o.pale??0,[c.x-top.x,c.y-top.y,c.z-top.z]);
    const topOnly=o.dab?.where==='top';
    const dye=o.dab && (!topOnly || c.y>crownY-r*.48) && (o.dab.hang||random()<o.dab.share) ? o.dab.colour : clear;
    const size=r*1.49*height;
    const crest=column?Math.max(0,c.y-o.trunk)*(o.name==='ashoka'?.191:.31):0;
    const exposure=open+sky*(1-open);
    // Keep the branch joint in the source geometry. Only the visible
    // cutout extends higher to represent the uppermost sprays.
    plane(c,c,size,size,exposure,phase,-width/height,dye,r*lift+crest);
    // An ashoka's boughs hang down over one another. Close the waist under
    // each, or far off the column comes apart into a stack of balls.
    if(o.name==='ashoka') {
      const low={x:c.x,y:c.y-.5*r,z:c.z};
      include(low,r*1.49*.84);
      plane(low,low,size*.84,size*.84,exposure*.8,(phase+.37)%1,-width/height,dye);
    }
  }
  // Palms only use this simplified silhouette in a reflected view.
  if(o.fronds) {
    for(let i=0;i<12;i++) {
      const a=i*2.39996;
      const r=o.frond*(.19+.42*random());
      const c={x:top.x+Math.cos(a)*r,y:top.y+o.frond*(random()-.44)*.55,z:top.z+Math.sin(a)*r};
      include(c,o.frond*.52);
      plane(c,c,o.frond*.52,o.frond*.52,.8,random(),-1,clear);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(shape,2));
  geometry.setAttribute('aHead',new THREE.Float32BufferAttribute(heads,4));
  geometry.setAttribute('aTint',new THREE.Float32BufferAttribute(colors,4));
  geometry.setIndex(indices);
  geometry.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
  return geometry;
}

// Instancing lists are deliberately separate from the main view's. The lake
// must reflect trees behind the camera and must never mutate the walking LOD.
export function reflectedTrees(sets,material,include) {
  const group=new THREE.Group();
  const matrix=new THREE.Matrix4();
  for(const {n,all,crown,traits} of sets) {
    const chosen=[];
    for(let i=0;i<n;i++) {
      const offset=i*16;
      if(include(all[offset+12],all[offset+14])) chosen.push(offset);
    }
    if(!chosen.length) continue;
    const profiles=treeStream(chosen.length,false);
    const mesh=new THREE.InstancedMesh(profiles.bind(treeView(crown)),material,chosen.length);
    mesh.geometry.boundingSphere=crown.boundingSphere;
    // Compaction changes each batch centre. Keep coplanar leaves in a
    // stable order when a different tree enters at the edge of the water.
    mesh.renderOrder=1+group.children.length;
    chosen.forEach((offset,i)=>{
      mesh.setMatrixAt(i,matrix.fromArray(all,offset));
      profiles.words[2*i]=traits[offset/8];
      profiles.words[2*i+1]=traits[offset/8+1];
    });
    mesh.frustumCulled=false;
    group.add(mesh);
  }
  return group;
}
