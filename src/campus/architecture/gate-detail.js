// The night front view shows a thin illuminated return, broad fascia ribs,
// downlights and the recessed soffit. Clip 0001 at 30 s shows the paving
// and bronze letters in daylight. These stay in the gate's existing batch.
import { FINISH as F } from '../things/paint.js';
import { sRGB, INK, WHITE, tone } from './kit.js';

const steel=sRGB(0x5e5046), bronze=sRGB(0x995231), soffit=sRGB(0x624333);
const stucco=sRGB(0xc39381), orange=sRGB(0xd29362);
const both=[-1,1];
function use(m,c,f=F.plain,p=0,g=0){
  m.colour=c; m.finish=f; m.param=p; m.glow=g;
}
export function entryDetails(m,kerbAt) {
  const state=[m.colour,m.finish,m.param,m.glow];
  // The pair of raised edge channels flanking the names.
  for(const s of both) {
    const left=s*7.747;
    const edge=(u,v,d)=>[left+u+.213*v*s,5.006+v*1.288,2.306+.548*v+d];
    use(m,steel,F.metal,.16,.49);
    m.quad(edge(-.148,0,.039),edge(.141,0,.039),edge(.141,1,.039),edge(-.148,1,.039));
    use(m,bronze,F.enamel,.1,.96);
    m.quad(edge(-.09,0,.077),edge(.079,0,.077),edge(.079,1,.077),edge(-.09,1,.077));
    use(m,orange,F.enamel,.1,1.19);
    m.quad(edge(-.079,0,.079),edge(-.054,0,.081),edge(-.054,1,.081),edge(-.079,1,.081));
    for(let j=0;j<2;j++) {
      const a=s*(8.383+j*.794);
      use(m,soffit,F.metal,.14,.27);
      m.quad([a,5.011,2.312],[a+.027,5.011,2.312],[a+s*.071+.027,6.285,2.871],[a+s*.071,6.285,2.871]);
    }
    use(m,bronze,F.metal,.38,.8);
    m.box(-10.957,6.288,s*2.856-.036,10.957,6.368,s*2.856+.036,'');
    m.box(-9.491,4.947,s*2.313-.035,9.491,5.037,s*2.313+.035,'');
    use(m,sRGB(0xffbe6d),F.lamp,1.337);
    m.box(-10.913,6.244,s*2.851-.036,10.913,6.289,s*2.851+.036,'');
    // Vertical strips and darker skirting around the walk-through portals.
    const x=s*7;
    for(const side of both){
      const z=side*1.536;
      use(m,sRGB(0xbc8c7b),F.granite);
      for(const d of both){
        const a=x+d*1.088;
        m.box(a-.387,.154,z-.054,a+.384,.442,z+.057,'');
        const j=x+d*.727;
        m.box(j-.037,.186,z-.052,j+.037,2.373,z+.052,'');
      }
      use(m,steel,F.metal,.162);
      m.box(x-.461,2.418,z-.031,x+.461,2.812,z+.033,'');
      use(m,stucco,F.granite);
      m.box(x-.813,2.341,z-.142,x+.813,2.405,z+.149,'');
      if(side===1){
        m.sign(s<0?'in':'out',[x-.39,2.472,z+.046],[x+.39,2.472,z+.046],[x+.39,2.767,z+.046],[x-.39,2.767,z+.046],true);
      }
    }
    use(m,soffit,F.metal,.32);
    for(let j=0;j<5;j++) {
      const a=s*(.75+j*2.064);
      m.box(a-.034,4.938,-2.288,a+.034,4.988,2.282,'');
    }
    // Alternating rose quarter-circles, deep red borders and cream slabs
    // continue on both sides of each walk-through (0001, 36 s and 120 s).
    const tile=(a,b,c,d)=>m.quad([kerbAt(c,s)+a*s,.162,c],[kerbAt(c,s)+b*s,.162,c],
      [kerbAt(d,s)+b*s,.162,d],[kerbAt(d,s)+a*s,.162,d]);
    use(m,sRGB(0xa45850),F.slab,-.348);
    for(let i=-8;i<=5;i++){
      const z=3.348*i;
      tile(.507,3.064,z-.117,z+.117);
      tile(2.94,3.097,z+.118,z+3.228);
      if(i===0||i===-1)continue;
      const t=z+1.675;
      for(const u of both)for(const v of both){
        const x=1.744+u*.203;
        tile(x-.121,x+.121,t+v*.195-.139,t+v*.195+.139);
      }
    }
    // Black caps on each amber-tinted lamp over a granite gatepost.
    const spans=s>0?[[2.2,21.4,4,1.9]]:[[2.2,7.6,1,1.7],[16.4,21.4,1,1.7]];
    for(const [a,b,n,h] of spans)for(let i=0;i<=n;i++){
      const z=a+i*(b-a)/n, x=kerbAt(z,s)+3.298*s, y=h+.707;
      use(m,steel,F.metal,.24);
      m.box(x-.329,y-.05,z-.329,x+.329,y+.004,z+.329,'');
      m.box(x-.189,y+.255,z-.189,x+.189,y+.31,z+.189,'');
      for(const u of both)for(const v of both){
        const a=x+u*.154,b=z+v*.154;
        m.box(a-.023,y,b-.023,a+.023,y+.273,b+.023);
      }
    }
    for(let i=0;i<8;i++){
      use(m,sRGB(0x213738),F.enamel);
      const x=s*(1.53+i*.359);
      for(const j of both)m.post(x+j*.048,12.487,.013,.018,.066,.084,5);
    }
  }
  // Shallow joints in the canopy, timber-toned soffit and thin uplighting.
  use(m,soffit,F.metal,.25);
  for(let i=-5;i<=5;i++){
    if(Math.abs(i)<5)continue;
    const x=i*1.304;
    m.quad([x-.009,5.008,2.315],[x+.009,5.008,2.315],[x+.009,6.277,2.86],[x-.009,6.277,2.86]);
  }
  use(m,bronze,F.enamel,.152);
  for(let i=-3;i<=3;i++)m.box(-9.427,4.923,i*.61-.023,9.427,4.969,i*.61+.021,'');
  use(m,INK,F.enamel);
  for(const x of [-4.428,-2.59,2.59,4.428]) {
    m.post(x,1.734,.147,.147,4.901,4.962,10);
    use(m,sRGB(0xffdeaa),F.lamp,2.273);
    m.post(x,1.734,.112,.112,4.871,4.898,10);
    use(m,INK,F.enamel);
  }
  use(m,stucco,F.granite);
  m.box(-1.349,1.09,1.842,1.349,1.167,1.951,'');
  // Bronze crown cap and shaded aluminium separators.
  use(m,steel,F.metal,.34,.53);
  m.box(-8.367,7.99,-1.379,-5.632,8.051,1.383,'');
  m.box(-1.329,2.249,1.858,1.333,2.314,1.939,'');
  for(const x of [-.912,-.347,.082,.55,.984])m.box(x-.017,1.126,1.888,x+.017,2.276,1.926,'');
  use(m,tone(stucco,.672),F.granite);
  m.box(-1.721,2.929,-1.976,1.721,3.025,2.286,'');
  use(m,WHITE,F.plaster,.64);
  m.box(-1.176,.227,1.886,1.179,.361,1.937,'');
  // The low shrub at the front of the median is oval in plan, with red
  // bracts over dark foliage. Vary each tip instead of a flat-sided prism.
  const greens=[0x304624,0x537134,0x51622d,0x6b7143].map(sRGB);
  const petals=[0xc62731,0xb02a1d,0xa52c36].map(sRGB);
  use(m,greens[0],F.leaf,.24);
  m.at(0,11.91,0,()=>{
    for(let i=0;i<6;i++){
      const x=.222*Math.cos(i*2.39),z=.549*Math.sin(i*2.39);
      m.post(x,z,.293,.421,.19,.462,7,false);
      m.post(x,z,.421,.146,.461,.763+.086*Math.sin(i*2.87),7);
    }
    for(let i=0;i<392;i++){
      const a=2.4*i,g=i/392,s=Math.sqrt(1.-g*g);
      const x=(.647+.049*Math.sin(i*3.61))*Math.sin(a)*s;
      const z=(1.038+.062*Math.cos(i*1.86))*Math.cos(a)*s;
      const y=.291+.638*g+.048*Math.sin(i*6.078);
      const u=.126*Math.cos(a),v=-.126*Math.sin(a);
      use(m,i%5===0?petals[i%3]:greens[i%4],F.leaf,.088);
      m.quad([x*.91,y-.087,z*.91],[x-u*.67,y,z-v*.677],[x*1.13,y+.071,z*1.09],[x+u*.67,y,z+v*.677]);
    }
  });
  // The gear crest above the written name on the granite side wall.
  const cx=kerbAt(12,-1)-3.029;
  use(m,sRGB(0x907b65),F.granite);
  m.box(cx-.18,2.269,11.61,cx+.012,2.936,12.39,'');
  m.sign('gateCrest',[cx+.025,2.26,12.36],[cx+.025,2.26,11.64],[cx+.025,2.98,11.64],[cx+.025,2.98,12.36],3);
  // Layer individual leaves over the clipped red bed under the canopy.
  for(let i=0;i<158;i++) {
    const z=2.846+(i*.43276%7.433), x=(i*1.89176%1.739-.87)*(z>7?.71:1.);
    const a=2.413*i,u=.138*Math.sin(a),v=.148*Math.cos(a);
    const h=.927+.122*Math.sin(1.931*i);
    use(m,sRGB(i%3?0x853445:0x9f4241),F.leaf,.078);
    m.quad([x,.776,z],[x+v*.344,.884,z-u*.344],[x+u,h,z+v],[x-v*.346,.852,z+u*.347]);
  }
  [m.colour,m.finish,m.param,m.glow]=state;
}
