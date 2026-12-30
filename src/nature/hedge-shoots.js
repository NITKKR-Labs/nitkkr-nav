import {mulberry} from '../lib/noise.js';

export const HEDGE = { height: .85, width: .7 };
// The flowering border against the kerb is lower and broader.
export const LOW = {height:.55,width:.9};
// Leave the last few centimetres of each measured hedge for leaves.
const skin=({height,width})=>({height:height-.186,width:width-.172});
export const cores=[skin(HEDGE),skin(LOW)];

// The centre, shoulders and sides of a clipped shrub. One five-spray
// section still fits ten triangles. Shoots fan across the row so the
// shape survives when looking straight down the pavement.
export function growHedge(buffer,used,{x,z,dx,dz,end,low,seed,along,last},core,small){
  const random=mulberry(seed);
  const count=Math.ceil(end/(small ? .354 : .223));
  const half=core.width*.5;
  const h=core.height;
  // The envelope uses distance along the unbroken planting. A metre
  // boundary is only a storage partition, never a break in the hedge.
  const phase=dx*4.7+dz*2.4;
  for(let i=0;i<count;i++){
    const offset=(i+.5)*end/count;
    const s=along+offset;
    const crest=.5+.5*Math.cos(s*6.43+.81*Math.sin(s*2.4)+phase);
    const growth=.5+.5*Math.sin(s*4.71+phase+1.8*Math.sin(s*1.17));
    const spike=random()>.62?random()*.039:0;
    const bloom=low&&random()<.363+.488*growth?Math.floor(random()*3):-1;
    for(let slot=0;slot<5;slot++){
      if((used+1)*16>buffer.length)return used;
      const crown=slot===2,outer=slot>2;
      const side=slot===0||slot===3?-1:1;
      const t=offset+(random()-.5)*end/count*.66;
      const across=crown?(random()-.5)*.044:
        side*(outer?half-.004:half-.197+.07*random());
      const sway=(random()-.5)*.042;
      const flower=bloom===slot;
      const head=outer?h-.084-random()*(h-.272):
        h+(crown ? .05 : -.014)+sway+.077*crest+spike+(flower ? .034 : 0);
      const roll=(i+slot)%2===0?1:-1;
      const yaw=roll*(crown ? .053+random()*.671 : outer ? .177+.47*random() : .366+.774*random());
      const width=(crown ? .398 : outer ? .429 : .418)*(.82+.31*random());
      const u=width*Math.cos(yaw),v=width*Math.sin(yaw);
      // The buried end grows from inside the clipped core. A pair of
      // young branches opens over the shoulders toward the pavement.
      // Lay the terminal sprays across the ridge. Upright cards
      // disappear under the flying camera and expose a flat line.
      const out=crown ? roll*(.242+.063*random()) : side*(outer ? .153 : .226+.092*random());
      const span=crown ? .212+.087*random() : outer ? .343+.069*random() : .236+.084*random();
      // The atlas has a transparent gutter. Put the first visible bud
      // (12% up each cutout) inside the core, even on the tallest spray.
      const root=Math.min(head-.38*span,h-(outer ? .2 : .028));
      const top=Math.min(head+.48*span,h+.226);
      const lift=(top-root)/.86;
      const y=root+.38*lift;
      const leaning=crown ? -roll*(.047+.089*random()) : (random()-.5)*.217;
      const lean=Math.min(2*t,Math.max(-2*(end-t),leaning));
      const green=(.33+.42*crest+.245*random())*(crown ? 1 : outer ? .456 : .758);
      const copper=!outer&&growth>.63&&random()<.21 ? .59+.244*random() : 0;
      const fresh=outer ? .333*random()+.17*crest : growth*.66+.34*random();
      const m=used++*16;
      buffer[m]=x+dx*t+dz*across;
      buffer[m+1]=y;
      buffer[m+2]=z+dz*t-dx*across;
      buffer[m+3]=random();
      buffer[m+4]=dx*u+dz*v;
      buffer[m+5]=(random()-.5)*(outer?.202:.168);
      buffer[m+6]=dz*u-dx*v;
      buffer[m+7]=5;
      buffer[m+8]=dz*out+dx*lean;
      buffer[m+9]=lift;
      buffer[m+10]=-dx*out+dz*lean;
      buffer[m+11]=.011+.008*random();
      buffer[m+12]=green;
      buffer[m+13]=fresh;
      buffer[m+14]=copper;
      buffer[m+15]=flower?2:0;
      // Fold the two outside sprays over a cut end. Internal tile
      // boundaries stay continuous and we spend no new triangles.
      const cap=i===0&&along===0?-1:last&&i===count-1?1:0;
      if(cap&&outer){
        const edge=cap>0?end:0,shift=half*side*.391;
        const reach=cap*Math.min(.144,1.12*end);
        const angle=.053*side;
        const breadth=core.width*.713;
        buffer[m]=x+dx*edge+dz*shift;
        buffer[m+1]=h*.671;
        buffer[m+2]=z+dz*edge-dx*shift;
        buffer[m+4]=dz*breadth+dx*angle;
        buffer[m+6]=-dx*breadth+dz*angle;
        buffer[m+8]=dx*reach-dz*.043*side;
        buffer[m+9]=h*.987;
        buffer[m+10]=dz*reach+dx*.043*side;
        buffer[m+12]=.276+.246*crest;
        buffer[m+13]=.417*growth;
      }
    }
  }
  return used;
}
