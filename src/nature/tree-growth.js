// Individual growth over the shared branch skeletons. The survey measures
// crown scale. Maturity and the side favoured by the light are estimates.
// Work in the tree's own coordinates so a change of view, season, detail
// level or planting order cannot move a branch.
const clamp=x=>Math.min(1,Math.max(0,x));
const byte=x=>Math.round(255*clamp(x));
const step=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};

// Relative mature size, freedom to spread, mean green, October colour,
// spring flush and proportion of pink ornamentals in the Spring preset.
// Low flush values give new growth a copper tint. The two flowering
// species have their own dated sprays of scarlet and hanging gold.
const profiles={
  shade:       [.75,1, .42,.57,.53,.41],
  shade2:      [.74,1, .54,.43,.58,.36],
  shadeDeep:   [.92,1, .39,.49,.49,.28],
  avenue1:     [.86,1, .41,.72,.53,.46],
  avenue2:     [.94,1, .48,.60,.57,.31],
  avenue3:     [.88,1, .24,.085,.13,0], // broad, evergreen mango
  avenue4:     [.92,.96,.51,.31,.61,0], // airy neem
  round:       [.64,.59,.75,.58,.60,.58],
  gulmohar:    [.67,1, .46,.68,.58,0],
  amaltas:     [.63,.95,.68,.60,.62,0],
  eucalyptus:  [1.43,1, .25,.08,.43,0],
  palm:        [.93,.75,.37,.02,.49,0],
  small:       [1,  .40,.61,.42,.53,.38],
  ashoka:      [.92,.29,.39,.04,.35,0],
  fanpalm:     [1,  .45,.38,.02,.5, 0],
  araucaria:   [1,  .22,.24,.02,.49,0],
  shadeFar:    [1.21,.96,.44,.53,.55,.32],
  eucalyptusFar:[1.26,.94,.26,.08,.45,0],
  youngPalm:   [1.44,.36,.62,.03,.49,0],
  mastTrim:    [.93,.22,.54,.04,.36,0],
};
function mixBits(k){
  k=Math.imul(k^(k>>>16),0x7feb352d);
  k=Math.imul(k^(k>>>15),0x846ca68b);
  return (k^(k>>>16))>>>0;
}

// Each record is two RGBA8 attributes. Copying the two words alongside
// the matrix costs eight bytes for each changed slot and zero at rest.
export function planGrowth(trees,kinds){
  const n=trees.length,cell=18;
  // A wrapped cell table avoids map lookups in the inner neighbour loop.
  // Any overlap outside the campus still fails the real distance test.
  const mask=n<128?15:127;
  const bins=new Uint32Array((mask+1)**2),next=new Uint32Array(n);
  const position=new Float64Array(n*2),size=new Float32Array(n*2);
  const count=new Uint32Array(kinds.length);
  for(let i=0;i<n;i++){
    const [x,z,k,s]=trees[i],o=kinds[k].o;
    count[k]++;
    const key=(Math.floor(x/cell)&mask)*(mask+1)+(Math.floor(z/cell)&mask);
    next[i]=bins[key];bins[key]=i+1;
    position[2*i]=x;position[2*i+1]=z;
    size[2*i]=s*(o.frond ? .78*o.frond : .5*o.crown+.85*o.clump);
    size[2*i+1]=s*(o.trunk+o.rise);
  }
  const plans=Array.from(count,m=>new Uint8Array(m*8));
  count.fill(0);
  for(let i=0;i<n;i++){
    const [x,z,k,s,turn]=trees[i];
    const o=kinds[k].o;
    const [typical,spread,green,autumn,flush,pink]=profiles[o.name]||profiles.shade;
    const radius=size[i*2],h=size[i*2+1];
    let dx=0,dz=0,shade=0;
    const cx=Math.floor(x/cell),cz=Math.floor(z/cell);
    // An avenue tree should respond to the other trees in the avenue,
    // not a knee-high shrub in the bed below it. Only overlapping crowns
    // of comparable height or taller contribute to the direction.
    for(let a=cx-1;a<=cx+1;a++)for(let b=cz-1;b<=cz+1;b++){
      const key=(a&mask)*(mask+1)+(b&mask);
      for(let j=bins[key]-1;j>=0;j=next[j]-1){
        if(j===i||size[2*j+1]<h*.45)continue;
        const rx=x-position[2*j],rz=z-position[2*j+1],r2=rx*rx+rz*rz;
        const reach=Math.min(cell,radius+size[2*j]+1.6);
        if(r2>=reach*reach||r2<.0001)continue;
        const d=Math.sqrt(r2);
        const w=(1-d/reach)*clamp((size[2*j+1]/h-.45)*1.51);
        shade+=w;dx+=rx*w/d;dz+=rz*w/d;
      }
    }
    const seed=mixBits(Math.imul(Math.round(x*1000),46337)^Math.imul(Math.round(z*1000),65537)^k);
    const fine=mixBits(seed+1337),r=(seed&255)/255;
    const lit=1/(1+.59*shade);
    const age=clamp(.48+.38*(r-.5)+.55*(s/typical-1)+.12*(lit-.5));
    // Even an isolated leader has a preferred direction. In a dense
    // stand the local light gap dominates, with some individual scatter.
    const turn0=(seed>>>8&65535)*.0000958738;
    dx+=.24*Math.cos(turn0);dz+=.24*Math.sin(turn0);
    const length=Math.sqrt(dx*dx+dz*dz);
    const gain=spread*Math.min(.98,.40+.4*length+.18*(fine&255)/255)/Math.max(.008,length);
    const c=Math.cos(turn)*gain,t=Math.sin(turn)*gain;
    const bytes=plans[k],at=8*count[k]++;
    bytes[at]=byte(.5+.5*(c*dx-t*dz));
    bytes[at+1]=byte(.5+.5*(t*dx+c*dz));
    bytes[at+2]=byte(age);
    bytes[at+3]=byte(1/Math.max(1,o.trunk));
    // A little local agreement, then differences between adjacent trees.
    // A delayed flush, a thinner crown and an early colour change are
    // independent, so old trees need not all look faded.
    const patch=Math.sin(.066*x+.037*z)+Math.sin(.105*z-.062*x);
    const hue=(fine>>>8&255)/255,ripe=(fine>>>16&255)/255,bud=(fine>>>24)/255;
    bytes[at+4]=byte(green+.48*(hue-.5)+.26*(.5-age)+.16*(lit-.5)+.052*patch);
    bytes[at+5]=byte(autumn+Math.min(.84,autumn*1.32)*(ripe-.5+.13*patch+.19*(lit-.5)));
    bytes[at+6]=byte(bud<pink ? .79+.21*bud/pink : flush+.14*(bud-.53));
    bytes[at+7]=byte(.16+.69*(seed>>>24)/255+.16*lit-.17*age);
  }
  return plans;
}

// The smooth map is shared by the trunk, secondary forks and leaf pivots.
// In plan it shortens branches on the crowded side and fans the shoulders
// sideways. Juveniles keep a narrow leader. Older crowns settle at the top.
// The leader can curve into a gap. The bend fades over the outer limbs
// so it leaves room for the crown inside the original shadow volumes.
export const growthGLSL=/* glsl */ `
in vec4 aGrowth;
vec3 growPoint(vec3 p){
  vec2 axis=aGrowth.xy*2.-1.;
  float age=aGrowth.z;
  float h=p.y*aGrowth.w;
  float head=smoothstep(.19,1.15,h);
  vec2 q=p.xz*aGrowth.w;
  float along=clamp(dot(q,axis),-1.,1.);
  float side=clamp(dot(q,vec2(-axis.y,axis.x)),-1.,1.);
  float top=smoothstep(1.13,2.59,h);
  float fine=1.-age;
  float cut=clamp(.025+.201*fine+.047*top*age-.328*along+.078*side*side,.034,.428);
  float loss=mix(.19*fine,cut,head);
  float fall=min(loss,head*(.008+.158*age*top+.108*max(0.,-along)+.064*side));
  float twist=head*(.187*side+.131*along+.19*(age-.5)*(2.*top-1.));
  float flex=max(0.,1.-10.25*dot(q,q));
  float bend=head*flex*flex*p.y;
  p.xz=(p.xz+vec2(-p.z,p.x)*twist)*((1.-loss)*(1.-.5*twist*twist));
  p.xz+=bend*(.072*axis+.109*(top-.4)*vec2(-axis.y,axis.x));
  p.y*=1.-max(0.,fall);
  return p;
}
`;

// Keep the midpoint of every leaf spray attached to its twig. The
// shadow camera uses the same scale and hinge as the walking camera.
export const leafGrowthGLSL=/* glsl */ `
in vec4 aFlush;
float sparseBranch(float phase){
  // Give each tree different windows through its crown. Phase belongs to
  // a whole fork so the inner tuft, sprays and far cutout stay together.
  float distanceToGap=abs(fract(phase+.86*aFlush.x+.69*aGrowth.z)-.5);
  float gap=1.-smoothstep(.051,.264,distanceToGap);
  return gap*(1.-.85*aFlush.w);
}
float spraySize(float phase){
  return .925+.041*aFlush.w-.32*sparseBranch(phase);
}
vec3 sprayArm(vec3 arm,float phase,float stamp,float tip){
  if(stamp!=2.)return arm*spraySize(phase);
  // Royal palms have continuous ribs. The pivot of each vertex is the
  // vertex itself. The base stays fixed, older fronds bow at the tip.
  float bow=.27*aGrowth.z+.64*sparseBranch(phase);
  float extent=tip*tip*(1.-.88*aGrowth.w);
  return vec3(0.,-extent*bow,0.);
}
`;

// Mirror growPoint for the few physical tips near the walker. Read the
// packed bytes, including quantisation, so even a leaf at eye level joins.
export function growPoint(out,x,y,z,bytes,at=0){
  if(!bytes){out.x=x;out.y=y;out.z=z;return out;}
  const u=bytes[at]/127.5-1,v=bytes[at+1]/127.5-1;
  const age=bytes[at+2]/255,k=bytes[at+3]/255;
  const h=y*k,head=step(h,.19,1.15),top=step(h,1.13,2.59);
  const along=Math.min(1,Math.max(-1,k*(x*u+z*v)));
  const side=Math.min(1,Math.max(-1,k*(z*u-x*v)));
  const fine=1-age;
  const cut=Math.min(.428,Math.max(.034,.025+.201*fine+.047*top*age-.328*along+.078*side*side));
  const loss=.19*fine*(1-head)+cut*head;
  const fall=Math.min(loss,head*(.008+.158*age*top+.108*Math.max(0,-along)+.064*side));
  const twist=head*(.187*side+.131*along+.19*(age-.5)*(2*top-1));
  const flex=Math.max(0,1-10.25*k*k*(x*x+z*z));
  const bend=head*flex*flex*y;
  const radius=(1-loss)*(1-.5*twist*twist);
  out.x=(x-z*twist)*radius+bend*(.072*u-.109*(top-.4)*v);
  out.y=y*(1-Math.max(0,fall));
  out.z=(z+x*twist)*radius+bend*(.072*v+.109*(top-.4)*u);
  return out;
}
