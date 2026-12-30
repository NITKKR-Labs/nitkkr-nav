import * as THREE from 'three';
import {mulberry} from '../lib/noise.js';

// Distance to each straight edge varies linearly on the water plane.
// Interpolating the four distances gives the actual shallows on both
// triangles of the surveyed lake, including the slight skew at its ends.
export function bankDistances([x,z],outline){
  return outline.map(([u,v],i)=>{
    const [a,b]=outline[(i+1)%outline.length];
    return Math.abs((x-u)*(b-v)-(z-v)*(a-u))/Math.hypot(a-u,b-v);
  });
}

// A single repeating field, filtered down to one texel. Its first two
// channels describe the shores of little wave lenses and the focus at a
// crossing. The other two describe the shaded face and colour of a pebble.
// Building it once keeps the cellular search out of the water shaders.
export function waterDetail(small=false){
  const n=small?128:256, data=new Uint8Array(n*n*4);
  const rng=mulberry(5712), points=new Float32Array(8*8*3);
  for(let k=0;k<points.length;k++)points[k]=rng();
  // Two samples per texel give both the integer and half-texel phases
  // of every harmonic. The map is a power of two on both profiles.
  const wave=new Float32Array(2*n);
  const mask=2*n-1;
  for(let k=0;k<wave.length;k++)wave[k]=Math.sin(Math.PI*k/n);
  for(let y=0;y<n;y++){
    const v=2*y+1,rise=.214*wave[2*v&mask]+.123*wave[5*v&mask];
    for(let x=0;x<n;x++){
      // All frequencies are whole turns. The bends, cells and lighting
      // agree across opposite edges even with anisotropic filtering.
      const u=2*x+1;
      const px=(x+.5)*8/n+rise+.117*wave[(3*u-4*v)&mask];
      const py=(y+.5)*8/n+.173*wave[3*u&mask]+.11*wave[(3*v+5*u+n/2)&mask];
      const ix=Math.floor(px),iy=Math.floor(py);
      let a=9,b=9,c=9,light=0,shade=0;
      for(let j=iy-1;j<=iy+1;j++){
        for(let i=ix-1;i<=ix+1;i++){
          const p=3*((i&7)+8*(j&7));
          const dx=px-i-.13-.74*points[p],dy=py-j-.13-.74*points[p+1];
          const d=dx*dx+dy*dy;
          if(d<a){
            c=b;b=a;a=d;
            light=.67*dx-.76*dy;
            shade=points[p+2];
          }else if(d<b){c=b;b=d;}else if(d<c)c=d;
        }
      }
      const edge=Math.sqrt(b)-Math.sqrt(a);
      const strand=Math.max(0,1-7.6*edge);
      const joint=Math.max(0,1-3.44*(c-a));
      const bevel=Math.min(1,edge*4.8);
      const k=4*(x+n*y);
      data[k]=255*strand*strand;
      data[k+1]=255*joint;
      data[k+2]=255*Math.max(0,Math.min(1,.12+bevel*(.57+.71*light)));
      data[k+3]=255*shade;
    }
  }
  const map=new THREE.DataTexture(data,n,n);
  map.name='Water lenses and river stones';
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

// Advect two different wavelengths along crossing currents. The small
// facets brighten a strand and then slip away. Motion of the water above
// the bed, including the swimmer, is already in the refracted coordinate.
export const waterLenses=/* glsl */ `
uniform sampler2D tWaterDetail;
// The shallow band ends partway through a fragment quad. Sample an
// explicit mip based on the continuous water plane, including at its edge.
float waterMip(float pixel){
  return log2(max(.001,float(textureSize(tWaterDetail,0).x)*pixel));
}
float lightNet(vec2 bed,vec2 bend,float pixel){
  vec2 phase=uCanopyFlow.z*vec2(.016,-.012);
  vec2 coord=bed+1.05*bend;
  float mip=waterMip(pixel);
  vec2 a=textureLod(tWaterDetail,coord*.236+phase,mip+log2(.236)).rg;
  vec2 crossing=vec2(.8*bed.x-.6*bed.y,.6*bed.x+.8*bed.y);
  vec2 b=textureLod(tWaterDetail,crossing*.333-.31*bend.yx-phase.yx,mip+log2(.333)).rg;
  float strand=a.x*(.72+.86*b.y)+b.x*(.41+.83*a.y)+.36*a.y*a.y;
  float crest=mix(strand,smoothstep(.13,.55,strand)+.44*strand,uCastInk);
  return crest*(1.-smoothstep(.049,.19,pixel));
}
`;

// Leaves collect in quiet eddies near a bank. The centred cells are
// metres in the basin, never view coordinates. The scroll is shared with
// the trees so both the leaf and its occasional small ring respect
// reduced motion. The expensive part only covers the immediate eddy.
export const leafDrift=/* glsl */ `
vec3 driftingLeaf(vec3 surface,vec2 p,vec2 span,float pixel,vec3 light,vec3 touch) {
  if(pixel>.075)return surface;
  vec2 cell=floor(p/span);
  vec2 d=p-(cell+.5)*span;
  if(max(abs(d.x),abs(d.y))>2.13)return surface;
  vec4 seed=hash42(cell+span);
  vec2 phase=seed.xy*TAU+.105*uCanopyFlow.xy;
  d-=(seed.zw-.5)*1.47+sin(phase)*.44;
  // A passing pressure pulse moves the leaf and deforms its rings.
  // The phase is different in each eddy even after long quiet spells.
  d+=touch.xy*(.22+.28*seed.x);
  float r=length(d);
  if(r>.78)return surface;
  float t=uCanopyFlow.z;
  float aa=clamp(.44*pixel,.001,.019);
  float visible=1.-smoothstep(.023,.075,pixel);
  float beat=fract((.217+.139*seed.y)*t+seed.y+.036*sin(phase.y))*.78;
  float crest=r-beat;
  float pulse=smoothstep(.015,.105,beat)*(1.-smoothstep(.286,.716,beat));
  float arc=1.-smoothstep(.002,.011+aa,abs(crest));
  float trough=1.-smoothstep(.003,.017+aa,abs(crest+.025));
  float side=dot(d,normalize(uSunDir.xz+vec2(.001)))/max(.01,r);
  // Attenuate what is already there on the unlit slope. Subtracting
  // light would leave a black crescent on shaded water.
  surface*=1.-.209*trough*pulse*visible;
  surface+=light*vec3(.145,.176,.159)*arc*pulse*visible*(.625+.56*side);
  if(r>.232)return surface;
  float angle=seed.w*TAU+.51*sin(phase.x)+.076*sin(t*1.7+seed.z*9.);
  vec2 axis=vec2(cos(angle),sin(angle));
  vec2 uv=vec2(dot(axis,d),dot(vec2(-axis.y,axis.x),d));
  float len=.081+.042*seed.z;
  float x=uv.x/len;
  float vein=uv.y-.016*(1.-x*x);
  float width=len*.436*max(0.,1.-x*x)*(.92+.12*x);
  float edge=max(abs(vein)-width,abs(uv.x)-len);
  float stalk=length(uv-vec2(clamp(uv.x,-1.31*len,-.9*len),.0))-.003;
  float shape=min(edge,stalk);
  float rim=1.-smoothstep(-aa,.011+aa,shape);
  float ink=1.-smoothstep(-aa,aa,shape);
  vec3 ochre=mix(vec3(.34,.07,.012),vec3(.87,.343,.037),.36+.59*seed.x);
  ochre*=.69+.34*smoothstep(-aa,aa,vein)+.16*x;
  float veins=abs(fract(x*3.6-abs(vein)*27.)-.5);
  ochre*=1.+(1.-smoothstep(.02,.068,veins))*.18*(1.-smoothstep(.003,.012,pixel));
  ochre+=vec3(.34,.2,.061)*(1.-smoothstep(.001,.003+aa,abs(vein)));
  vec3 leaf=surface*(1.-.59*rim);
  leaf=mix(leaf,ochre*light,ink);
  leaf+=light*(.13+.66*touch.z)*smoothstep(.4,.91,side)*rim*(1.-ink);
  return mix(surface,leaf,visible);
}
`;
