// Detail inside the existing bank collision. Shore stones and plants share
// the pond outline, with the rusty mesh only along the path by the water.
import * as THREE from 'three';
import { COMMON } from '../lib/index.js';
import { mulberry } from '../lib/noise.js';
import { onLake, mainLake } from './water.js';
import { batch } from './batch.js';

const vertex=/* glsl */ `
${COMMON}
in vec4 aPaint;
out vec3 vWorld;
out vec3 vNormal;
out vec4 vPaint;
out vec2 vUv;
void main() {
  vec4 p=vec4(position,1.);
  vec3 n=normal;
  vPaint=aPaint;
  #ifdef USE_INSTANCING
    // Chip each shared stone into its own shape. Duplicated vertices in
    // adjacent faces use the same displacement, keeping the seams closed.
    float lump=hash12(position.xz+position.y*.71+instanceMatrix[3].xz);
    p.xyz*=.79+.4*lump;
    p=instanceMatrix*p;
    mat3 m=mat3(instanceMatrix);
    // Soften weathered ridges, leaving an occasional chipped face.
    vec3 rounded=mix(normal,position,.51+.24*lump);
    n=normalize(m*(rounded/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
    vPaint=vec4(instanceColor,-1.);
  #endif
  vUv=uv;
  vWorld=(modelMatrix*p).xyz;
  vNormal=n;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}
`;

const fragment=/* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
uniform vec3 uSodium[4];
uniform vec2 uPerch[2];
uniform sampler2D tSign;
uniform sampler2D tDirt,tDirtN;
in vec3 vWorld;
in vec3 vNormal;
in vec4 vPaint;
in vec2 vUv;
vec3 lamps() {
  vec3 c=lampsAt(vWorld.xz,vWorld.y);
  if (uNight>.001) for(int i=0;i<4;i++) {
    vec3 d=uSodium[i]-vWorld;
    c+=vec3(1.,.5,.105)*lampsOn()*14./(2.+dot(d,d));
  }
  return c;
}
void main() {
  vec3 color=vPaint.rgb;
  vec3 n=normalize(vNormal);
  vec3 broad=texture(tNoise,vWorld.xz*.197+vWorld.y*.39).rgb;
  vec3 grain=texture(tNoise,vWorld.xz*1.38+vWorld.y*.7+broad.bg*.51).rgb;
  grain=mix(grain,broad,.34);
  if(vPaint.w>1.5) color=texture(tSign,vUv).rgb;
  else {
    if(vPaint.w<-.5) {
      vec2 rock=vWorld.xz*.97+vWorld.y*vec2(.87,-.69)+broad.rg*.18;
      vec3 dirt=texture(tDirt,rock).rgb;
      vec3 groove=texture(tDirtN,rock).xyz*2.-1.;
      n=normalize(n+.32*groove.xzy);
      color*=clamp(.43+1.82*dirt,vec3(.47),vec3(1.59));
      // The lower stones are wetted by waves even in fair weather.
      float damp=1.-smoothstep(.108,.196,vWorld.y+.041*(grain.g-.5));
      color*=1.-.34*damp;
      color=mix(color,vec3(.044,.071,.011),.52*damp);
      float contact=min(distance(vWorld.xz,uPerch[0]),distance(vWorld.xz,uPerch[1]));
      color*=.54+.46*smoothstep(.072,.37,contact);
    }
    float lichen=smoothstep(.52,.706,grain.r+.2*(.23-vWorld.y));
    color=mix(color,vec3(.075,.134,.024),.72*lichen);
    color*=.74+.53*grain.g;
    color*=.69+.31*smoothstep(.084,.29,vWorld.y);
    n=normalize(n+(grain-.5)*.45);
  }
  float visible=sunAt(vWorld);
  if(vPaint.w<-.5){
    // The coarse shadow map treats the overhanging branch as solid.
    // Carry the same sun flecks as the grass onto the bank below it.
    vec2 bend;
    float spot=texture(tNoise,dapplePoint(sunFoot(vWorld),bend)*.353).g;
    float breakUp=smoothstep(.451,.609,spot+.087*bend.y);
    visible=mix(visible,max(visible,.84*breakUp),.84);
  }
  float sun=max(.0,dot(n,uSunDir))*.69*visible;
  vec3 paint=color*(1.-.27*uWet);
  paint=mix(paint,vec3(.81,.86,.94),uSnow*smoothstep(.12,.74,n.y));
  vec3 light=lamps();
  vec3 lit=paint*(mix(uBounceColor,uSkyColor,.59+.39*n.y)+sun*uSunColor+light);
  if(vPaint.w<-.5){
    // Broad shadow shapes in the illustrated bank keep the same
    // dapple and waterline as the finer rough stone underneath.
    if(uCastInk>.0){
      float cut=smoothstep(.25,.43,visible+.16*(grain.g-.5));
      vec3 swatch=paint*mix(vec3(.328,.541,.817),vec3(1.06,.954,.68),cut);
      vec3 glaze=swatch*(paintedDaylight(cut)+light);
      lit=mix(lit,glaze,.77*uCastInk);
    }
    float shine=clamp(.93-smoothstep(.071,.232,vWorld.y)+uWet,0.,1.);
    vec3 halfRay=normalize(uSunDir+normalize(uCamPos-vWorld));
    float spec=pow(max(0.,dot(n,halfRay)),32.);
    lit+=uSunColor*sun*spec*.46*shine;
  }
  if(vPaint.w>.5&&vPaint.w<1.5) lit+=vec3(2.4,1.58,.42)*lampsOn()/max(.08,uEye);
  outC=vec4(applyFog(lit,vWorld),1.);
}
`;

const wireVertex=/* glsl */ `
out vec2 vUv;
out vec3 vWorld;
void main() {
  vUv=uv;
  vWorld=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
`;
const wireFragment=/* glsl */ `
${COMMON}
layout(location=0) out vec4 outC;
in vec2 vUv;
in vec3 vWorld;
void main() {
  vec2 p=vec2(vUv.x+vUv.y*.85,vUv.x-vUv.y*.85)/.067;
  vec2 wire=abs(fract(p+.5)-.5);
  vec2 pixel=max(fwidth(p),vec2(.0001));
  vec2 strength=clamp(.5+(.037-wire)/pixel,0.,1.);
  strength=min(strength,.074/pixel);
  float tied=1.-smoothstep(0.,max(fwidth(vUv.y),.002),abs(vUv.y-.688)-.0037);
  float alpha=max(tied,max(strength.x,strength.y))*(1.-smoothstep(10.,24.,distance(cameraPosition,vWorld)));
  if(alpha<.025) discard;
  vec3 paint=mix(vec3(.013,.039,.024),vec3(.147,.072,.029),texture(tNoise,vUv*.8).b);
  vec3 c=paint*(uSkyColor+uSunColor*.21+lampsAt(vWorld.xz,vWorld.y));
  outC=vec4(applyFog(c,vWorld),alpha);
}
`;

function signTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=144;
  const g=canvas.getContext('2d');
  g.fillStyle='#153e2d'; g.fillRect(0,0,512,144);
  g.strokeStyle='#d9e3c7'; g.lineWidth=4; g.strokeRect(8,8,496,128);
  g.textAlign='center'; g.fillStyle='#f5f6dd'; g.font='bold 68px sans-serif';
  g.fillText('ECO TRACK-1',256,96,453);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=2;
  return texture;
}

function fence(b,field) {
  const rust=[.091,.042,.023];
  const positions=[],uv=[],indices=[];
  const distance=2.72;
  const first=55;
  const last=19;
  const span=i=>.835+.026*Math.sin(2.7*i);
  for(let i=0;i<=last;i++) {
    const [x,z]=onLake(first+distance*i,53.73);
    const h=span(i);
    b.rod([x,.01,z],[x,h+.17,z],.039,rust);
    b.rod([x,.12,z],[x,h*.67,z],.041,[.38,.364,.3]);
    b.rod([x,h+.126,z],[x,h+.17,z],.04,[.035,.062,.039]);
    for(let j=0;j<=6 && i<last;j++) {
      const t=j/6;
      const [u,v]=onLake(first+distance*(i+t),53.73+.026*Math.sin(t*Math.PI));
      const top=h+(span(i+1)-h)*t-.035*Math.sin(Math.PI*t);
      const k=positions.length/3;
      positions.push(u,.17,v,u,top,v);
      uv.push((i+t)*distance,0,(i+t)*distance,.7);
      if(j>0) indices.push(k-2,k-1,k,k-1,k+1,k);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,vertexShader:wireVertex,fragmentShader:wireFragment,uniforms:field.uniforms,
    side:THREE.DoubleSide,transparent:true,depthWrite:false,
  }));
  mesh.name='Lower lake fence';
  return mesh;
}

function ecoTrack(b) {
  const [x,z]=onLake(105,53.7);
  const angle=-Math.atan2(mainLake[1][1]-mainLake[0][1],mainLake[1][0]-mainLake[0][0]);
  const iron=[.036,.054,.038];
  for (const sign of [-1,1]) {
    const [u,v]=onLake(105+sign*.48,53.7);
    b.rod([u,.02,v],[u,1.61,v],.026,iron);
  }
  b.box([x,1.41,z],[1.29,.39,.033],iron,0,0,angle);
  const [sx,sz]=onLake(105,53.73);
  b.object(new THREE.PlaneGeometry(1.26,.37),[sx,1.41,sz],[1,1,1],iron,2,0,angle);
}

function lamps(b,lights) {
  const iron=[.225,.206,.185];
  for (const [i,u] of [12,40,68,97].entries()) {
    const xz=(offset,y)=>{
      const [x,z]=onLake(u,offset);
      return [x,y,z];
    };
    b.rod(xz(-.49,.02),xz(-.49,5.52),.066,iron);
    b.rod(xz(-.49,.02),xz(-.49,.5),.143,[.18,.166,.149]);
    b.rod(xz(-.49,5.52),xz(-.34,5.75),.048,iron);
    b.rod(xz(-.34,5.75),xz(.16,5.96),.048,iron);
    b.rod(xz(.16,5.96),xz(.88,5.96),.048,iron);
    b.sphere(xz(.79,5.924),[.195,.105,.27],iron);
    b.sphere(xz(.79,5.858),[.179,.097,.222],[.84,.77,.59],1);
    lights[i].set(...xz(.79,5.785));
  }
}

function lightHalos(field,lights) {
  const geometry=new THREE.BufferGeometry().setFromPoints(lights);
  return new THREE.Points(geometry,new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,uniforms:field.uniforms,transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,
    vertexShader:/* glsl */ `
      ${COMMON}
      out float vGlow;
      void main() {
        vec4 p=viewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(4200./max(1.,-p.z),5.,200.);
        vGlow=lampsOn()/max(.08,uEye);
      }
    `,
    fragmentShader:/* glsl */ `
      layout(location=0) out vec4 outC;
      in float vGlow;
      void main() {
        float x=length(gl_PointCoord-.5)*2.;
        if(x>=1.) discard;
        float bright=exp(-x*3.75)*.16+exp(-x*x*102.)*.54+exp(-x*x*3200.);
        outC=vec4(vec3(1.0,.46,.11)*bright*vGlow,1.);
      }
    `,
  }));
}

function stones(material,small) {
  const random=mulberry(2457);
  const shape=new THREE.IcosahedronGeometry(1,0);
  const pose=new THREE.Object3D();
  const mats=[],tones=[],edge=[];
  for(let i=0;i<mainLake.length;i++) {
    const [x,z]=mainLake[i];
    const [u,v]=mainLake[(i+1)%mainLake.length];
    const length=Math.hypot(u-x,v-z);
    const dx=(u-x)/length,dz=(v-z)/length;
    const yaw=-Math.atan2(dz,dx);
    for(let row=-1;row<=(small?1:2);row++) {
      for(let d=0;d<=length;d+=.19+random()*(small?.26:.154)) {
        const shore=row*.214+.16*(random()-.5);
        const side=row===2?.54:.95;
        const landing=i===2 && d>7 && d<17.1 && row<=1;
        const height=(.118+random()*.158)*side*(landing?.41:1);
        pose.position.set(x+d*dx+dz*shore,.009+row*.009+random()*.045,z+d*dz-dx*shore);
        pose.scale.set((.172+.176*random())*side,height,(.132+.151*random())*side);
        pose.rotation.set(.49*(random()-.5),yaw+1.16*(random()-.5),.56*(random()-.5));
        pose.updateMatrix();
        if(row===-1)edge.push(mats.length);
        mats.push(pose.matrix.clone());
        const age=.06+.18*random();
        tones.push(new THREE.Color(age*1.14,age,age*(.74+.33*random())));
        if(i===2 && row===1 && random()>.68) {
          // Loose pebbles on the dry edge of the bank.
          for(let k=0;k<4;k++) {
            const s=d+random()*.47,b=.53+random()*.31;
            const w=.021+.054*random();
            pose.position.set(x+s*dx+dz*b,.009,z+s*dz-dx*b);
            pose.scale.set(w,w*.58,w*.82);
            pose.rotation.y+=1.39;
            pose.updateMatrix();
            mats.push(pose.matrix.clone());
            tones.push(new THREE.Color(age*1.43,age*1.21,age));
          }
        }
      }
    }
  }
  const mesh=new THREE.InstancedMesh(shape,material,mats.length);
  mats.forEach((m,i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,tones[i])});
  mesh.name='Rubble stone pitching';
  // Only the water-facing row breaks the reflection at the shoreline.
  // Use the actual transforms and pigments, including the low landing.
  const front=new THREE.InstancedMesh(shape,material,edge.length);
  edge.forEach((index,i)=>{front.setMatrixAt(i,mats[index]);front.setColorAt(i,tones[index]);});
  front.name='Waterline stones';
  return {mesh,front};
}

// Round the lip of each ledge and break up its plan without changing
// the number of faces. The high middle still supports the resting birds.
function landingStone(phase) {
  const block=new THREE.CylinderGeometry(.348,.436,.25,9);
  const {position,normal}=block.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    if(x===0&&z===0)continue;
    const a=Math.atan2(z,x);
    const scale=.983+.10*Math.sin(3*a+phase)+.064*Math.cos(5*a-phase);
    const drop=y<0?0:.021+.017*Math.sin(3*a-phase);
    position.setXYZ(i,x*scale,y-drop,z*scale);
    if(y>0){
      const k=.69/Math.hypot(x,z);
      normal.setXYZ(i,x*k,.724,z*k);
    }
  }
  return block;
}

export function shore(field,small,lights) {
  const group=new THREE.Group();
  const b=batch();
  const chain=fence(b,field);
  ecoTrack(b);
  // Two broad stones protrude at the waterline where the geese rest.
  const ledges=[.3,1.967,3.87,5.2].map(landingStone);
  const stops=[];
  for(const d of [94.6,99.2]) {
    const [x,z]=onLake(d,53.14);
    stops.push(new THREE.Vector2(x,z));
    b.object(ledges[stops.length-1],[x,.125,z],[1.39,1.,.96],[.24,.208,.143],-1,0,-.42);
  }
  // A low, rough shelf of packed soil and flattened stone projects from
  // the riprap. Its edge lies waterward of the path and below the mesh.
  const random=mulberry(44527);
  for(let d=92;d<101;d+=.43+random()*.24) {
    const [x,z]=onLake(d,53.06+random()*.15);
    const high=.147+.073*random();
    const age=.28+.18*random();
    b.object(ledges[Math.floor(d*5)%4],[x,high*.5,z],[1.6+.52*random(),high*4,1.24+random()],
      [age,age*.89,age*.57],-1,0,-.46);
    if(random()>.53) {
      const [sx,sz]=onLake(d,52.69);
      b.box([sx,.235,sz],[.27,.063,.135],[.239,.128,.061],-1,.07,-.77+random()*.55,.18);
    }
  }
  lamps(b,lights);
  const {tDirt,tDirtN}=field.ground.uniforms;
  const material=new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3,vertexShader:vertex,fragmentShader:fragment,
    uniforms:{...field.uniforms,tDirt,tDirtN,uSodium:{value:lights},uPerch:{value:stops},tSign:{value:signTexture()}},
    side:THREE.DoubleSide,
  });
  const fixtures=new THREE.Mesh(b.finish(),material);
  fixtures.name='Lakeside lamps and ironwork';
  const {mesh:rocks,front}=stones(material,small);
  const halos=lightHalos(field,lights);
  group.add(rocks,fixtures,chain,halos);
  const reflected=new THREE.Group();
  // The water shader resolves each lamp's glint and streak. Its reflected
  // head is in the fixture mesh, without a second screen-space halo.
  reflected.add(fixtures.clone(),front,chain.clone());
  const bounds=new THREE.Box3();
  for(const [x,z] of mainLake) bounds.expandByPoint(new THREE.Vector3(x,0,z));
  function update(camera) {
    const d=bounds.distanceToPoint(camera.position);
    group.visible=d<244;
    rocks.visible=d<(small?59:94);
    chain.visible=d<26;
    halos.visible=field.uniforms.uNight.value>.01;
  }
  return {group,reflected,update};
}
