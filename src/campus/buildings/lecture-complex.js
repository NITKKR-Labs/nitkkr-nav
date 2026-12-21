// Clip 0021, 01:52 to 03:20. Image up is west. The two rectangular courts,
// open bridge, stair runs, roof equipment and blank end walls are visible
// from the air. Public entrances and the exact gallery dimensions are inferred.
import { FINISH as F } from '../things/paint.js';
import { kit, rad, rect, sRGB, WHITE, STEEL, STONE, INK, tone } from '../architecture/kit.js';
import { both, CEMENT, KOTA, plaques, railing, roofTank } from '../architecture/parts.js';
import { walls } from '../architecture/mapped-walls.js';

const ox=28.991, oz=315.855, turn=-rad(8.765);
const c=Math.cos(turn),s=Math.sin(turn);
const campus=(x,z)=>[ox+c*x+s*z,oz-s*x+c*z];
const floor=.053, rise=3.621, top=floor+rise*3;
const red=sRGB(0xab4032), brick=sRGB(0x923f34), ivory=sRGB(0xf0e5d6);
const aluminium=sRGB(0xa3a8a7), stone=sRGB(0x687378), warm=sRGB(0xf1ddd1);
const window=sRGB(0x38494d), light=[.974,.955,.912];

// Plain gable faces have three broad cream panels between red piers. The
// long sides have deeply outlined pairs of windows and a boxed return.
function elevation(k,width,edge,blank=false,fins=false) {
  const {box,face}=k;
  const count=blank?3:Math.max(1,Math.round(width/3.867));
  const span=width/count;
  box(0,0,-.148,width+.117,top,.316,ivory,F.plaster,.684);
  box(0,.012,-.027,width+.042,.218,.254,STONE,F.granite);
  for(let j=0;j<=count;j++){
    const x=span*j-width*.5;
    box(x,.104,.081,.303,top-.09,.284,red,F.brick);
    if(fins&&j<count)for(const n of [.25,.75])box(x+n*span,.116,.071,.127,top-.21,.321,red,F.plaster,.495);
  }
  for(let i=0;i<3;i++) {
    const y=floor+rise*i;
    box(0,y+rise-.354,.077,width+.251,.316,.247,red,F.brick);
    if(blank||fins||span<2.17)continue;
    for(let j=0;j<count;j++) {
      const x=(j+.5)*span-width*.5, w=Math.min(span*.797,3.614);
      box(x,y+.718,.176,w,2.302,.337,red,F.brick);
      face(x,y+.801,.353,w-.202,2.085,tone(red,.65),F.plaster,.57);
      const pane=(w-.431)*.5;
      for(const side of both) {
        const centre=x+side*(pane*.5+.071);
        face(centre,y+.949,.366,pane,1.825,ivory,F.plaster,.314);
        face(centre,y+1.047,.374,pane-.171,1.619,window,F.panes,.43,.16);
      }
      box(x,y+2.968,.277,w+.099,.085,.521,red,F.cement,.613);
      if((i*7+edge+j*13)%11===4) k.AC(x+w*.211,y+.213,.068,.913);
    }
  }
}

function envelope(k,entry) {
  // The east notch is missing in the simplified outline. Leave the base
  // map intact and supply its visible return and collision faces together.
  const wall=entry.footprint;
  const cut=[[22.789,-2.72],[14.81,-2.72],[14.8,2.136],[22.781,2.136]].map(p=>campus(...p));
  const shape={...entry,footprint:[...wall.slice(0,20),...cut,...wall.slice(20)]};
  const apertures=new Map([[3,.31],[33,-.289],[26,.002]]);
  const plain=new Set([1,5,19,35]),fins=new Set([9,15,23,29]);
  walls(k,shape,top,WHITE,(w,j)=>{
    const i=j<=19?j:j<=23?j+12:j-4;
    const gate=apertures.get(i);
    const east=i>=32||i===19;
    if(gate===undefined){
      elevation(k,w,i,plain.has(i),fins.has(i));
      if(east)k.solid(0,-.087,w,.297,top);
      return;
    }
    const half=i===26?1.899:1.763;
    for(const d of both) {
      const a=d*w*.5,b=gate+d*half;
      const width=Math.abs(a-b), x=(a+b)*.5;
      k.at(x,0,0,()=>elevation(k,width,i));
      k.solid(x,-.063,width,.301,top);
    }
    k.box(gate,3.198,-.041,half*2+.122,top-3.191,.268,ivory,F.plaster,.344);
    for(const j of [1,2]){
      k.windowBay(gate,j*rise+.968,.135,half*1.516,1.92,{colour:red,hood:.315,lit:.244});
      k.box(gate,j*rise-.271,.116,half*2,.314,.295,red,F.brick);
    }
    if(i===26){
      k.box(gate,3.058,1.322,7.081,.233,3.147,ivory,F.plaster,.348);
      plaques(k,gate,3.089,2.966,6.833,.742,'lectureComplex',brick,true);
      for(const d of both){
        k.box(gate+d*2.889,.028,2.181,.342,3.073,.342,red,F.brick);
        k.solid(gate+d*2.889,2.181,.355,.351,3.073);
        k.pot(gate+d*2.336,2.142,.053,.218,.461);
      }
      k.downlight(gate,2.978,1.696,1.413,.577,6.3,light);
      k.draw(CEMENT,F.slab,1.071).flat(rect(gate,5.51,6.859,11.4),.042);
    } else {
      plaques(k,gate,2.783,.166,3.271,.493,'lectureComplex',brick,true);
      k.downlight(gate,3.148,.312,1.259,.557,5.22,light);
    }
  });
}

function equipment(k) {
  const y=top+.281;
  // First the pair in each of the four notches, then the two individual
  // tanks in line with the stair wings. Cold water pipes return to this loop.
  const pipe=(a,b)=>k.draw(aluminium,F.metal,.208).tube([a[0],y+.198,a[1]],[b[0],y+.198,b[1]],.055,5);
  for(const d of both) {
    const z=d<0?-20.651:21.447;
    for(const t of both){
      const x=t<0?-10.815:d<0?13.125:10.416;
      for(const m of both)roofTank(k,x+m*.942,y,z,.746);
      pipe([x+.786,z],[x+.786,d*15.861]);
      pipe([x-.783,z],[x+.821,z]);
      for(let i=0;i<5;i++){
        const p=i*3.77+.73;
        k.box(t*7.27,y,d*p,.493,.671,.453,WHITE,F.plaster,.622);
      }
    }
    roofTank(k,0,y,d*15.762,.765);
    k.AC(5.873,y+.083,d*24.489,1.424);
    k.box(5.873,y+.067,d*24.49,1.723,.232,.782,STONE,F.cement,.426);
    pipe([-10.96,d*15.86],[11.141,d*15.86]);
    pipe([5.61,d*15.86],[5.61,d*24.487]);
    pipe([d*9.164,-15.86],[d*9.164,15.86]);
    for(const t of both){
      k.at(d*12.491,t*1.146,d*Math.PI/2,()=>{
        k.AC(0,y+.166,0,1.803);
        k.box(0,y+.09,0,1.93,.21,1.58,aluminium,F.metal);
        k.box(0,y+.74,-.374,1.796,.172,1.131,WHITE,F.cement,.23);
        k.box(0,y+.918,-.374,1.683,.052,1.051,INK,F.net,.062);
      });
    }
  }
  pipe([-12.661,1.17],[13.181,1.17]);
  for(let i=-4;i<=4;i++)for(const d of both)k.box(i*1.571,y,15.861*d,.225,.117,.158,CEMENT);
}

// Retain the original courtyard ring. Two small return walls in its centre
// support the crossing on each floor and split the visible roof aperture.
function decks(k,solids) {
  const {box,draw}=k;
  function raised(x,z,w,d,y,h,colour=ivory,finish=F.plaster,param=.461) {
    box(x,y,z,w,h,d,colour,finish,param);
    solids.push({box:[x-w*.5,y,z-d*.5,x+w*.5,y+h,z+d*.5]});
  }
  function deck(x,z,w,d,y) {
    raised(x,z,w,d,y-.233,.234);
    draw(stone,F.kota,.608).flat(rect(x,z,w,d),y+.004);
  }
  const area=rect(0,0,15.021,29.664);
  draw(stone,F.kota,.608).flat(area,floor);
  draw(WHITE,F.plaster,.374).flat(area,top-.052,[rect(0,0,10.042,20.583)]);
  for(const d of both) {
    const z=d*5.887;
    draw(sRGB(0x542e20),F.slab,-.184).flat(rect(0,z,5.629,5.23),floor+.007);
    draw(sRGB(0x2f3438),F.granite).flat(rect(0,z,5.921,5.544),floor+.009,[rect(0,z,5.653,5.293)]);
    box(0,floor+.006,z,.421,.015,.421,STEEL,F.metal,.144);
    for(let i=-2;i<=2;i++)box(i*.073,floor+.022,z,.019,.006,.324,INK,F.enamel);
    box(0,top-.133,d*10.356,10.94,.847,.259,WHITE,F.cement,.682);
    box(d*5.083,top-.08,0,.259,.815,20.734,WHITE,F.cement,.538);
    box(d*5.083,top+.714,0,.334,.089,20.854,CEMENT,F.tread);
    for(const x of [-5,5]){
      // Cream square piers carrying the gallery fronts.
      for(const a of [1.443,4.471,7.391,10.282]){
        box(x,floor,d*a,.235,top+.28,.264,warm,F.plaster,.464);
        k.solid(x,d*a,.262,.282,top);
      }
      for(const i of [0,1,2]){
        const y=i*rise+floor;
        box(x,y+rise-.344,z,.283,.314,9.068,ivory,F.plaster,.384);
      }
    }
    // A pair of exposed high struts over the staircases is visible in
    // the drone's close overhead frame at 02:43.
    for(const x of both) {
      box(0,top-.381,d*(10.281+x*.031),10.257,.201,.175,ivory,F.plaster,.526);
      box(0,top-.258,d*(10.246-x*.417),10.257,.115,.154,WHITE,F.plaster,.66);
    }
    for(const i of both) {
      box(i*.941,.061,d*10.184,.186,top,.201,ivory,F.plaster,.356);
      k.solid(i*.941,d*10.184,.186,.201,top);
    }
    for(const i of [1,2]) {
      const y=floor+rise*i;
      deck(d*6.252,0,2.534,29.65,y);
      deck(0,d*13.584,10.026,2.478,y);
      for(const t of both) {
        deck(t*4.393,d*11.332,1.237,2.071,y);
        const x=t*5.034,z0=d*1.526,z1=d*10.243;
        railing(k,x,z0,x,z1,y,.953,STEEL);
        solids.push({box:[x-.064,y,Math.min(z0,z1),x+.064,y+.94,Math.max(z0,z1)]});
      }
      railing(k,-4.955,d*1.506,4.955,d*1.506,y,.973,STEEL);
      solids.push({box:[-5,y,d*1.506-.076,5,y+.941,d*1.506+.076]});
      railing(k,-3.787,12.339*d,3.787,12.339*d,y,.975,STEEL);
      for(const z of [10.326,12.322]){
        solids.push({box:[-3.805,y-rise,z*d-.052,3.805,y+1.024,z*d+.052]});
      }
    }
    for(const x of both) {
      for(const i of [0,1,2]){
        const y=floor+i*rise;
        box(x*6.116,y+3.334,d*5.837,1.282,.068,.131,aluminium,F.metal);
        k.downlight(x*6.116,y+3.298,d*5.837,1.196,.186,4.481,light);
      }
    }
  }
  for(const i of [1,2,3]){
    const y=floor+rise*i;
    deck(0,0,10.141,3.094,y);
    if(i===3){
      for(const d of both)box(0,y-.127,d*1.551,10.195,.753,.253,WHITE,F.cement,.39);
      draw(STONE,F.roof,.692).flat(rect(0,0,9.987,2.847),y+.026);
      for(const d of both)box(d*2.551,y+.023,0,.119,.187,2.897,CEMENT,F.cement,.591);
    }
    k.downlight(0,y-.302,0,1.457,.482,6.315,light);
  }
}

function stairways(k,solids) {
  // Opposed runs on either side of the two courts, with three metres of
  // clear landing at both ends. Physics follows the top edges of the stairs.
  const span=7.576,n=21;
  for(const d of both){
    for(const j of [0,1]){
      const y0=floor+j*rise, z=d*11.325, sign=-d;
      const point=t=>[sign*span*(t-.5),y0+t*rise];
      for(let i=0;i<n;i++) {
        const [x]=point((i+.5)/n),[,y]=point((i+1)/n);
        k.box(x,y-.256,z,span/n+.01,.251,1.838,stone,F.granite);
        k.box(x-sign*span/(2*n),y-.051,z,.052,.046,1.856,KOTA,F.tread);
      }
      const [a,b]=point(0),[u,v]=point(1);
      solids.push({ramp:[a,b,u,v,z-.941,z+.941]});
      for(const side of both) {
        const lane=z+side*.907;
        for(const y of [.186,.471,.724,.934]) k.draw(STEEL,F.metal,.28).tube([a,b+y,lane],[u,v+y,lane],y>.9?.037:.018,5);
        for(let i=0;i<=7;i++){
          const [x,y]=point(i/7);
          k.draw(STEEL,F.metal,.178).post(x,lane,.026,.026,y-.067,y+.952,5);
        }
      }
    }
  }
}

function rooms(k) {
  const {box,solid,at}=k;
  for(const s of both){
    // Interior walls end at the crossing. Every upper face can be seen
    // through the atria, even though room scenes load separately.
    for(const d of both){
      const x=s*7.614,z=d*8.277;
      at(x,z,-s*Math.PI/2,()=>{
        box(0,0,0,13.092,top,.237,warm,F.plaster,.571);
        solid(0,0,13.092,.23,top);
        for(let j=0;j<3;j++) {
          const y=floor+j*rise;
          box(0,y,.103,13.035,.216,.146,stone,F.granite);
          for(const t of both) {
            k.door(t*4.253,y,.14,1.665,2.605,WHITE,.19);
            k.windowBay(t*1.745,y+1.016,.181,2.229,1.578,{colour:ivory,pane:window,hood:.15,lit:.231});
          }
        }
      });
    }
    box(s*7.612,3.139,0,.287,top-3.139,3.578,warm,F.plaster,.287);
    for(const d of both){
      box(s*11.195,0,d*1.757,7.339,3.488,.142,ivory,F.plaster,.491);
      solid(s*11.195,d*1.757,7.34,.152,3.487);
    }
    box(s*11.224,3.299,0,7.401,.224,3.56,WHITE,F.plaster,.462);
    k.draw(stone,F.kota,.608).flat(rect(s*11.22,0,7.39,3.614),.051);
    k.downlight(s*11.543,3.202,0,1.383,.429,5.581,light);
  }
  // The covered passage to the southern porch has a clear turn behind
  // the bottom stair and joins the east and west galleries.
  box(0,0,-14.827,15.189,top,.226,ivory,F.plaster,.522);
  solid(0,-14.827,15.16,.231,top);
  box(0,3.199,14.827,15.212,top-3.192,.249,ivory,F.plaster,.522);
  for(const d of both){
    const x=.682+d*1.843;
    box(x,.008,23.498,.196,3.466,17.638,warm,F.plaster,.382);
    solid(x,23.498,.201,17.641,3.481);
    const w=7.579-d*x;
    box(x+d*w*.5,0,14.852,w,3.235,.207,warm,F.plaster,.279);
    solid(x+d*w*.5,14.852,w,.212,3.251);
    for(let i=0;i<3;i++)k.at(x-d*.141,17.584+i*5.692,-d*Math.PI/2,()=>{
      k.door(0,.051,.019,1.494,2.673,STEEL,.239);
      k.windowBay(1.591,1.026,.061,1.379,1.592,{colour:ivory,hood:.108,lit:.231});
    });
  }
  box(.685,3.172,23.499,3.975,.238,17.652,WHITE,F.plaster,.411);
  k.draw(stone,F.kota,.608).flat(rect(.681,23.558,3.779,17.623),.051);
  for(let i=0;i<4;i++) k.downlight(.682,3.101,16.823+i*4.622,1.441,.446,5.721,light);
}

function connector(k) {
  const {box,solid,draw}=k;
  // Western junction from t=116 s. The southern end joins the long
  // academic walkway and meets the crossing toward the MCA block.
  draw(KOTA,F.kota,.701).flat(rect(-26.188,0,22.938,3.43),.047);
  draw(KOTA,F.kota,.701).flat(rect(-34.821,1.89,3.514,55.777),.042);
  draw(CEMENT,F.slab,.911).flat(rect(20.697,0,12.012,4.032),.041);
  box(-26.33,3.11,0,23.16,.31,3.687,ivory,F.plaster,.438);
  box(-34.821,3.127,1.906,3.706,.284,55.996,ivory,F.plaster,.553);
  draw(STONE,F.roof,.79).flat(rect(-26.337,0,23.119,3.617),3.436);
  draw(STONE,F.roof,.79).flat(rect(-34.828,1.907,3.576,55.918),3.441);
  for(const d of both) {
    for(let i=-6;i<=7;i++){
      if(!i)continue;
      const x=-34.821+d*1.52,z=i*3.941;
      box(x,.044,z,.476,3.102,.786,brick,F.brick);
      solid(x,z,.476,.78,3.121);
      box(x,3.016,z,.498,.102,.966,WHITE,F.plaster,.379);
    }
    for(let i=0;i<4;i++){
      const x=-19.68-i*3.927,z=d*1.507;
      box(x,0,z,.67,3.172,.441,brick,F.brick);
      solid(x,z,.669,.448,3.167);
      box(x,3.024,z,.792,.117,.47,ivory,F.plaster,.448);
    }
  }
  for(let i=-6;i<=6;i+=2)k.downlight(-34.821,3.084,i*3.941,.318,.273,5.724,light);
  for(const x of [-18.821,-23.713,-28.61])k.downlight(x,3.031,0,.387,.257,5.762,light);
}
export function lectureComplex(field,entry) {
  const k=kit(field),solids=[];
  envelope(k,entry);
  k.at(ox,oz,turn,()=>{
    k.pass(0,0,15.274,29.873);
    k.pass(0,0,45.884,3.861);
    k.pass(.682,23.397,3.763,19.776);
    equipment(k);
    decks(k,solids);
    stairways(k,solids);
    rooms(k);
    connector(k);
  });
  const g=k.build();
  g.userData.elevated={turn,campus,solids};
  return g;
}
