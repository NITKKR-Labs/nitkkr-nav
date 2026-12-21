// The small shrine beside the A3 staff quarters is visible in the public
// Pracheen Shiv Temple photograph. Reconstruct the exterior silhouette
// and gate, leaving the screened interior and iconography unspecified.
import { FINISH as F } from '../things/paint.js';
import { kit, sRGB, WHITE, CREAM, INK, STEEL, STONE, tone, rect } from './kit.js';
import { shrub } from './shrubs.js';

const plaster=sRGB(0xe3bfb4), band=sRGB(0x923338), red=sRGB(0x85332f);
const faded=sRGB(0xe8dcd2), pink=sRGB(0xcb8277), bronze=sRGB(0x96623d);
const dark=sRGB(0x552d20), tile=sRGB(0xa48b78);

// Three offset rows of light wells through the parapet.
function grille(k,side) {
  const width=1.293, x=side*.927;
  k.at(x,1.717,0,()=>{
    for(const [y,n] of [[3.043,4],[3.193,3]]){
      let start=-width/2;
      for(let i=0;i<n;i++){
        const centre=(i-(n-1)*.5)*.326;
        const end=centre-.042;
        k.box((start+end)*.5,y,0,end-start,.094,.151,faded,F.plaster);
        start=centre+.042;
      }
      k.box((start+width/2)*.5,y,0,width/2-start,.094,.151,faded,F.plaster);
    }
    k.box(0,3.137,0,width,.056,.151,faded,F.plaster);
  });
}

function spire(k) {
  const pi=Math.PI, levels=[[3.354,.691],[3.655,.598],[3.947,.487],[4.159,.39],[4.248,.341]];
  // Curved four-sided shikhara with softly flattened corners.
  const ring=([y,r])=>Array.from({length:8},(_,i)=>{
    const a=pi*(i+.5)/4;
    return [Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.41*r,y,.347+Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.41*r];
  });
  for(let j=1;j<levels.length;j++){
    const a=ring(levels[j-1]),b=ring(levels[j]);
    for(let i=0;i<8;i++){
      const m=(i+1)%8;
      k.draw(faded,F.plaster,.214).quad(a[i],a[m],b[m],b[i]);
    }
  }
  for(let j=0;j<3;j++){
    const r=.327-j*.079,y=4.238+j*.117;
    k.draw(pink,F.plaster).post(0,.347,r,.874*r,y,y+.043,12);
    k.draw(pink,F.plaster).post(0,.347,.874*r,r-.081,y+.043,y+.118,12);
  }
  k.draw(bronze,F.metal).post(0,.347,.065,.017,4.582,4.796,8);
  k.draw(bronze,F.metal).post(0,.347,.068,.024,4.744,4.815,8);
  const staff=[-.278,5.309,1.851];
  k.draw(bronze,F.metal).tube([0,3.352,1.806],staff,.015,5);
  k.draw(sRGB(0xb85330),F.timber).quad(staff,[-.225,4.957,1.852],[-.386,4.917,1.906],[-.335,5.072,1.895]);
}

function lattice(k) {
  const {box,draw}=k;
  box(0,.067,1.537,1.391,2.021,.021,dark,F.plaster);
  for(let i=0;i<=12;i++) {
    const x=(i-6)*.104;
    box(x,.083,1.672,.02,1.994,.024,i%2?red:band,F.metal);
    if(i===12)continue;
    for(const h of [.493,1.147,1.774]){
      for(const s of [-1,1]){
        draw(red,F.enamel).tube([x,h+s*.176,1.7],[x+.104,h-s*.176,1.7],.009,4);
      }
    }
  }
  for(const x of [-.634,.634])box(x,.037,1.702,.063,2.083,.096,band,F.metal);
  for(const y of [.053,2.062])box(0,y,1.702,1.337,.048,.117,band,F.metal);
  box(0,1.135,1.734,.202,.039,.033,STEEL,F.metal);
  box(0,1.092,1.757,.052,.067,.037,bronze,F.metal);
}

export function shivTemple(field) {
  const k=kit(field), {box,solid,draw}=k;
  box(0,.018,-.124,3.796,2.891,3.323,plaster,F.plaster,.614);
  solid(0,-.018,3.816,3.614,3.479);
  for(const side of [-1,1]){
    box(1.284*side,.013,1.664,1.226,2.863,.263,plaster,F.plaster,.648);
    for(let j=0;j<2;j++){
      box(side*(1.368+j*.089),2.43,1.804,.017,.247,.013,INK,F.metal);
    }
  }
  box(0,2.101,1.664,1.346,.728,.263,plaster,F.plaster);
  box(0,2.077,1.821,1.354,.064,.085,tile,F.tread);
  lattice(k);
  box(0,2.856,0,3.977,.108,3.792,band,F.enamel);
  box(0,2.962,0,3.784,.081,3.588,faded,F.plaster);
  box(0,3.287,0,3.784,.145,3.588,faded,F.plaster);
  for(const s of [-1,1]){
    box(1.731*s,3.038,0,.322,.25,3.589,faded,F.plaster);
    grille(k,s);
  }
  box(0,3.038,1.712,.566,.258,.161,faded,F.plaster);
  box(0,3.038,-1.71,3.746,.26,.156,faded,F.plaster);
  spire(k);
  box(0,2.732,1.828,1.347,.071,.056,STONE,F.enamel);
  k.downlight(0,2.694,1.848,1.236,.184,2.22);
  // A looping exposed cable between the pair of old bracket mounts.
  let last;
  for(let i=0;i<=9;i++){
    const t=i/9;
    const p=[-1.369+.773*t,2.461+.248*t-.105*Math.sin(Math.PI*t),1.817];
    if(last)draw(INK,F.metal).tube(last,p,.005,4);
    last=p;
  }
  box(0,.025,1.842,1.331,.046,.374,tile,F.tread);
  draw(tone(STONE,1.215),F.slab,-.635).flat(rect(.321,2.549,2.143,1.457),.036);
  draw(tone(tile,.65),F.timber).flat(rect(-.078,2.242,.728,.386),.044);
  for(let j=0;j<6;j++)box(-.071,.044,2.096+j*.058,.741,.004,.014,tile,F.timber);
  const c=sRGB(0x435434);
  for(const [x,z,h,r] of [[1.191,2.026,1.361,.563],[.835,2.297,.967,.457],[1.352,2.45,.815,.482],[1.447,2.106,1.717,.306]]){
    draw(tile,F.timber).tube([1.107,.024,2.147],[x,h*.731,z],.027,5);
    shrub(k.m,x,z,h*.22,r,h*.87,c,.04,71);
  }
  k.post(1.151,2.193,.573,1.336);
  return k.asThing();
}
