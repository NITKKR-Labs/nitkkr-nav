import { foldedLeaf, shoot } from './sprig.js';
// A low mixed border in the four existing beds along the lawn. The
// rooted leaves share the building batch and the hedge-tip wind hinge.
import { FINISH as F } from '../things/paint.js';
import { sRGB, tone } from './kit.js';
import { mulberry } from '../../lib/noise.js';

const tau=2*Math.PI;
const greens=[0x36714c,0x438043,0x4f8737,0x569849,0x789841].map(sRGB);
const flower=[0xff727b,0xff996e,0xff848f,0xffc7a2,0xfff0c5].map(sRGB);
const gold=sRGB(0xf9b43b);

export function flowerBorder(m,x,z,length,width,lite) {
  const glow=m.glow;
  m.planting?.(x,.019,z,length,width,.321,'flower');
  const seed=(Math.round(x*19343)^Math.round(z*373667))>>>0;
  const stations=Math.ceil(length/.207),half=.5*length;
  m.finish=F.leaf;m.glow=-24.019;
  function head(root,a,colour,rand){
    const reach=.016+.045*rand(),dx=reach*Math.cos(a),dz=reach*Math.sin(a);
    const y=root[1]+.177+.134*rand(),u=root[0]+dx,v=root[2]+dz;
    const r=.027+.018*rand();
    const point=(b,d,h)=>[u+r*Math.cos(b)*d,y+r*(h+(.51*Math.cos(a-b))*d),v+r*Math.sin(b)*d];
    const centre=[u,y,v];
    m.param=-1;
    m.colour=greens[1];
    m.quad([root[0]-.004,root[1],root[2]],[u-.003,y,v],[u+.003,y,v],[root[0]+.004,root[1],root[2]]);
    m.bud=centre;
    const petals=5;
    for(let j=0;j<petals;j++){
      const b=a+j*tau/petals;
      m.colour=tone(colour,.74+rand()*.49);
      const l=point(b+.471,.623,.134),r=point(b-.471,.614,.12);
      if(lite||j%2)m.quad(centre,l,point(b,1.01,.22),r);
      else{
        const end=point(b,1.021,.153);
        m.quad(centre,l,point(b+.276,.951,.28),end);
        m.colour=tone(m.colour,.84);
        m.quad(centre,end,point(b-.276,.943,.28),r);
      }
    }
    m.colour=gold;
    m.quad(point(a,.344,.133),point(a-1.57,.344,.133),point(a-3.14,.344,.133),point(a-4.71,.344,.133));
    m.bud=null;
  }
  // Arched low leaves cover the root. A second, taller rosette makes
  // the silhouette varied and leaves room for short turf between crowns.
  for(let i=0;i<=stations;i++){
    const rand=mulberry(seed+8101*i);
    const d=i*length/stations;
    const u=x+d-half+.03*(rand()-.5);
    const end=Math.sqrt(Math.min(1,.11+Math.min(d,length-d)*3.17));
    const v=z+.066*Math.sin(d*3.45+z)+.051*(rand()-.5);
    const angle=tau*rand();
    const root=[u,.026,v];
    const a=angle+1.974;
    shoot(m,root,a,.29+.49*rand(),.232+.136*rand(),greens[1],rand);
    if(!lite)shoot(m,root,a+2.73,.481,.31,greens[2],rand);
    const offset=width*(.119+.085*rand())*end;
    for(let j=-1;j<=1;j++){
      const rand=mulberry(seed+8101*i+(j+2)*129);
      const a=angle+j*2.417;
      const root=[u+.153*(rand()-.5),.018,v+offset*j];
      const tint=greens[(i*3+j+1)%greens.length];
      const count=lite?3:4;
      for(let k=0;k<count;k++){
        const b=a+k*2.4+.44*rand();
        const top=rand()**.89;
        const size=(.111+.097*rand())*end;
        const lift=.081+.871*top;
        const width=size*(.114+.071*rand());
        foldedLeaf(m,root,b,lift,size,width,size*(.135+.166*rand()),
          tone(tint,.84+.255*rand()+.47*top),lite);
      }
    }
  }
  // Leave gaps between drifts. Mobile keeps the root and pigment of
  // every retained stem even when drawing fewer leaves and petals.
  const blooms=mulberry(seed+223);
  for(let d=.14+blooms()*.44;d<length-.56;d+=.46+1.023*blooms()){
    const tint=flower[Math.floor(blooms()*4)];
    const count=4+Math.floor(blooms()*4);
    for(let j=0;j<count;j++) {
      const root=[x+d-half+.48*blooms(),.017,z+.206*(blooms()-.5)];
      const a=tau*blooms(),colour=blooms()<.21?flower[4]:tint;
      const shoot=mulberry(Math.round(blooms()*0xffffffff));
      if(!lite||j<3)head(root,a,colour,shoot);
    }
  }
  m.glow=glow;
}
