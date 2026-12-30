// NIT's pool page specifies 50 × 25 m and diving heights of 3, 5 and 7 m.
// The stepped white structure stands at the north end of the traced deck.
import { FINISH as F } from '../things/paint.js';
import { WHITE, INK, STEEL, STONE, sRGB, rect, tone } from './kit.js';
import { both, plaques, railing } from './parts.js';
import { COURTS } from './sports-layout.js';

const pool=COURTS.swimming;
const X=pool.width/2,Z=pool.length/2;
const y=pool.surfaceY;
const blue=sRGB(0x2664a4),teal=sRGB(0x188095),navy=sRGB(0x275271);
const yellow=sRGB(0xf3b42c),red=sRGB(0xd2492f),tile=sRGB(0xd7b590),deep=sRGB(0x1b4a69);

function tower(k) {
  const {box,draw,solid}=k;
  for(const i of [-1,0,1]){
    const x=i*2.919,h=y+[3,7,5][i+1],z=-Z-3.267;
    const slab1=-Z+1.595,slab0=-Z-4.411;
    box(x,.086,z,1.101,h-.4,1.853,WHITE,F.cement,.38);
    solid(x,z,1.113,1.883,h);
    box(x,h-.334,(slab0+slab1)/2,2.047,.249,slab1-slab0,WHITE,F.cement,.224);
    box(x,h-.094,-Z+.481,1.353,.094,4.611,blue,F.tread);
    box(x,h-.096,-Z+2.741,1.361,.048,.111,WHITE,F.enamel);
    box(x,h-.486,z,1.636,.211,2.395,STONE,F.cement,.236);
    for(const s of both){
      const bx=x+s*.974;
      draw(STEEL,F.enamel).tube([x+s*.463,h-1.561,z+.667],[x+s*.667,h-.281,-Z+.089],.07,6);
      railing(k,bx,slab0,bx,-Z+.398,h-.107,1.081,STEEL);
      for(let j=0;j<4;j++){
        const a=z+.197+j*.667;
        draw(STEEL,F.metal,.19).post(bx,a,.019,.019,h-.101,h+.916,5);
      }
      const lx=x+s*.344,lz=slab0-.061;
      draw(STEEL,F.metal,.28).post(lx,lz,.034,.034,.088,h+.995,7);
      draw(STEEL,F.enamel).tube([lx,h+.995,lz],[lx,h+.995,lz+.502],.032,6);
      draw(STEEL,F.enamel).post(lx,lz+.502,.032,.032,h-.076,h+.995,6);
      k.at(x+s*1.035,slab0+.643,s*Math.PI*.5,()=>{
        k.sign('dive'+Math.round(h-y),0,h-.336,.018,.629,.247);
      });
    }
    for(let j=0;j<Math.round(h/.31);j++){
      const rung=h-.182-.31*j;
      box(x,rung,slab0-.066,.689,.046,.093,STEEL,F.tread);
    }
    solid(x,slab0-.061,.733,.071,h+.946);
    k.sign('dive'+Math.round(h-y),x,h-.335,slab1+.009,.731,.237);
  }
}

function ladder(k,side,z){
  k.at(side*X,z,side*Math.PI/2,()=>{
    const {draw,box}=k;
    for (const x of [-.32,.32]) {
      const path=[[x,.12,.67],[x,.72,.59],[x,.87,.41],[x,.90,.12],[x,.82,-.15],[x,.57,-.28],[x,.04,-.28]];
      for (let j=1;j<path.length;j++)draw(STEEL,F.enamel).tube(path[j-1],path[j],.027,7);
      draw(STEEL,F.enamel).post(x,.67,.092,.059,.083,.175,7);
      draw(tone(STEEL,.56),F.metal,.34).post(x,.67,.069,.069,.175,.197,7);
      draw(WHITE,F.metal,.29).tube([x,.835,-.139],[x,.865,.073],.028,7);
    }
    box(0,.096,-.23,.64,.032,.132,STEEL,F.metal,.09);
    box(0,.145,-.24,.591,.013,.106,navy,F.tread);
  });
}
function lane(k,i){
  const x=(i-4.5)*2.5;
  const {box,draw,solid}=k;
  if(i){
    const tint=i===1||i===9?red:i>=4&&i<=6?yellow:blue;
    const u=x-1.25;
    // Alternating sleeves, small white buoys and the five-metre red ends.
    for(let j=-5;j<5;j++){
      const a=j*5,b=a+5,edge=j===-5||j===4;
      draw(edge?red:tint,F.lane).tube([u,y+.021,a],[u,y+.021,b],.058,6);
      for(let t=0;t<5;t++){
        const lo=a+t+.085,hi=lo+.558;
        draw(edge?red:t===0?WHITE:tint,F.lane,-.138).tube([u,y+.031,lo],[u,y+.031,hi],.069,6);
      }
      draw(Math.abs(a)>=20?red:WHITE,F.lane,.087).tube([u,y+.034,a],[u,y+.034,a+.099],.087,7);
    }
  }
  box(x,.122,Z+.53,.293,.546,.496,WHITE,F.cement,.166);
  box(x,.135,Z+.53,.501,.035,.671,STEEL,F.enamel);
  box(x,.659,Z+.43,.596,.08,.792,blue,F.tread);
  box(x,.697,Z+.731,.551,.077,.097,WHITE);
  for(const s of both){
    draw(STEEL,F.metal,.22).tube([x+s*.205,.419,Z+.047],[x+s*.205,.611,Z+.405],.018,5);
    box(x+s*.204,.623,Z+.521,.089,.042,.507,STEEL,F.enamel);
  }
  draw(STEEL,F.enamel).tube([x-.205,.418,Z+.047],[x+.205,.418,Z+.047],.018);
  k.sign('lane'+i,x,.281,Z+.785,.242,.25);
  k.at(x,Z+.275,Math.PI,()=>k.sign('lane'+i,0,.293,.006,.245,.25));
  solid(x,Z+.471,.548,.729,.737);
}
function flags(k,z){
  const {draw,post}=k;
  const x1=X+2.029;
  for(const s of both){
    draw(STEEL,F.metal,.216).post(s*x1,z,.041,.041,.085,2.557,8);
    draw(blue,F.enamel).post(s*x1,z,.081,.064,.089,.332,7);
    post(s*x1,z,.077,2.543);
  }
  const cord=x=>[x,2.49-.338*(1-(x/x1)**2),z];
  for(let i=-10;i<10;i++)draw(WHITE,F.enamel).tube(cord(i*x1/10),cord((i+1)*x1/10),.008,3);
  for(let i=-22;i<=22;i++){
    const x=i*.577,[,h]=cord(x);
    draw(i%2?blue:WHITE,F.plaster,.064).quad(cord(x-.226),cord(x+.226),[x+.023,h-.33,z+.038],[x-.02,h-.329,z+.038]);
  }
}
function gallery(k){
  const {draw,box,solid,post}=k;
  for(const side of both) {
    const x=side*17.9;
    for (const z of [-13.7,-7.7,-1.7,4.3,10.3,16.3]) {
      box(x,.5,z,.64,.1,5.7,WHITE,F.tread);
      box(x+side*.31,.5,z,.11,.42,5.7,blue,F.enamel);
      for(const d of [-2.25,2.25])box(x,.08,z+d,.51,.428,.24,STONE,F.cement,.36);
      solid(x,z,.61,5.7,.85);
      for(let i=-3;i<=3;i++)k.seat(x-side*.047,.6,z+i*.78,side*Math.PI/2);
      for(let i=-3;i<=3;i++)box(x+side*.313,.561,z+i*.78,.119,.331,.706,i%2?blue:teal,F.enamel);
    }
  }
  for(let i=0;i<5;i++) {
    const z=i*10-21;
    draw(STEEL,F.metal,.16).post(19.2,z,.086,.086,.094,3.4,7);
    post(19.2,z,.11,3.3);
    if(i<4){
      draw(blue,F.net,.112).quad([19.2,1.089,z],[19.2,1.089,z+10],[19.2,3.109,z+10],[19.2,3.109,z]);
      for(const h of [1.087,3.11])draw(STEEL,F.enamel).tube([19.2,h,z],[19.2,h,z+10],.022,5);
    }
  }
  // Amber enclosure on the west edge, with a generous open gate.
  for(const [a,b] of [[-33.681,22.128],[25.468,29.008]]){
    const x=-19.14;
    box(x,.02,(a+b)/2,.184,2.221,b-a,tile,F.plaster,.61);
    box(x,2.224,(a+b)/2,.237,.084,b-a,WHITE,F.cement,.218);
    box(x+.051,.03,(a+b)/2,.131,.287,b-a,red,F.cement,.385);
    solid(x,(a+b)/2,.19,b-a,2.31);
    const n=Math.ceil((b-a)/4);
    for(let j=0;j<=n;j++)box(x,0,a+j*(b-a)/n,.321,2.379,.277,red,F.brick);
  }
  for(const x of [-15.263,15.411])for(const z of [-22.794,22.44]){
    draw(WHITE,F.metal,.287).post(x,z,.101,.054,.087,8.831,8);
    box(x,8.618,z,.996,.119,.116,STEEL,F.metal,.32);
    for(const s of both){
      box(x+s*.267,8.69,z,.446,.177,.534,INK,F.enamel);
      k.downlight(x+s*.267,8.651,z,.353,s<0?.941:0,16.251,[.782,.867,1]);
    }
    post(x,z,.128,8.827);
  }
  k.at(-16.633,22.796,0,()=>{
    for(const s of both){
      draw(navy,F.enamel).post(s*.741,0,.043,.044,.08,1.939,7);
      post(s*.741,0,.046,1.91);
    }
    plaques(k,0,1.173,0,1.955,.696,'swimBoard',deep,true);
  });
}
export function swimmingPool(k) {
  const {draw,box}=k;
  // A negative finish parameter picks out the splash zone, keeping the
  // other footpaths and polished stone elsewhere on campus dry.
  draw(tile,F.footpath,-1).flat(rect(1,-2.5,40.5,63.5),.088,[rect(0,0,X*2,Z*2)]);
  k.solid(0,0,2*X-.05,2*Z-.05,1.4);
  for(const i of both){
    box(i*(X+.19),.066,0,.38,.105,2*Z+.76,WHITE,F.granite,-1);
    box(i*(X+.51),.061,0,.25,.064,2*Z+1.26,STONE,F.rails,.2);
    box(0,.066,i*(Z+.19),2*X,.105,.38,WHITE,F.granite,-1);
    box(0,.061,i*(Z+.51),2*X+.58,.063,.25,STONE,F.rails,.2);
    for(const z of [-20,-4,17])ladder(k,i,z);
    for(let j=-24;j<=24;j++){
      box(i*(X+.188),.1713,j,.371,.005,.008,STONE,F.tread);
      box(i*(X+.681),.088,j,.073,.008,.982,teal,F.enamel);
    }
    flags(k,i*(Z-5));
  }
  for(let i=0;i<10;i++)lane(k,i);
  gallery(k);
  tower(k);
}
