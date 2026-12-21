// Open food counters. Width of the bay, the materials, the menu sign and
// the seating arrangement vary. A visitor can stand underneath each canopy.
import { FINISH as F } from '../things/paint.js';
import { kit, rect, ring, rad, sRGB, tone, WHITE, STEEL, INK, STONE, CREAM } from './kit.js';
import { both, TIMBER, KOTA, CEMENT, bench, plaques, table, festival } from './parts.js';

const alum=sRGB(0xaab0ae), counter=sRGB(0xa77751), black=sRGB(0x292528);
const red=sRGB(0xb1292a), aqua=sRGB(0x246469), blue=sRGB(0x24588d);

export function canopy(k,x,z,w,d,h,colour,slope=.187) {
  const {draw,box,post}=k;
  k.at(x,z,0,()=>{
    for(const s of both){
      for (const u of both) {
        const x=(w*.5-.265)*s,z=(d*.5-.241)*u;
        draw(STEEL,F.metal,.26).post(x,z,.051,.043,.022,h+slope*(.49-u*.47),6);
        draw(INK,F.enamel).tube([x,h-.61,z],[x-s*.469,h-.078,z],.035,5);
        post(x,z,.068,h+.061);
      }
      box(0,h+slope*(.5-s*.49)-.111,s*(d*.5-.237),w-.352,.106,.088,INK,F.metal,.312);
    }
    const p=(u,v,y=0)=>[u,h+slope*(.5-v/d)+y,v];
    draw(colour,F.metal,.139).quad(p(-w/2,d/2),p(w/2,d/2),p(w/2,-d/2),p(-w/2,-d/2));
    const steps=Math.max(8,Math.round(w/.26));
    for (let i=0;i<=steps;i++) {
      const u=w*(i/steps-.5);
      draw(tone(colour,1.25),F.enamel).tube(p(u,-d/2,.02),p(u,d/2,.02),.038,4);
    }
    box(0,h-.104,d/2,w+.045,.121,.067,colour,F.shutter);
    for(const x of [-w*.234,w*.234]) k.downlight(x,h-.163,.109,1.136,.481,5.656);
  });
}

function machine(k,x,z,y) {
  const {box,draw}=k;
  box(x,y,z,.62,.646,.46,black,F.enamel);
  box(x,y+.32,z+.079,.646,.302,.48,alum,F.enamel);
  box(x,y+.431,z+.329,.429,.127,.023,INK,F.metal,.21);
  for(const s of both){
    const u=x+s*.135;
    draw(STEEL,F.metal,.52).post(u,z+.252,.039,.041,y+.247,y+.323,6);
    draw(WHITE,F.enamel).post(u,z+.241,.048,.062,y+.055,y+.169,7);
    draw(sRGB(0x623b23)).post(u,z+.243,.054,.056,y+.166,y+.171,7);
    box(u,y+.465,z+.353,.063,.046,.026,red,F.lamp,1.563);
  }
  box(x,y+.036,z+.22,.622,.041,.278,STEEL,F.enamel);
  draw(sRGB(0x543627),F.timber).post(x+.139,z,.101,.134,y+.647,y+.82,9);
  draw(INK,F.enamel).post(x+.139,z,.139,.145,y+.82,y+.844,9);
}

function water(k,x,z,y) {
  const {draw}=k;
  draw(sRGB(0x74acc0),F.enamel).post(x,z,.041,.042,y,y+.169,6);
  draw(sRGB(0x74acc0),F.enamel).post(x,z,.041,.018,y+.169,y+.207,6);
  draw(blue,F.enamel).post(x,z,.019,.018,y+.207,y+.227,6);
}


// Small unbranded items shared by the rebuilt kiosks. Keep handles,
// cups and taps in the same material batch as the stall.
function steelCaddy(k,x,y,z,w=.124){
  const {draw,box}=k;
  draw(alum,F.metal,.319).post(x,z,w*.862,w,y,y+w*1.341,9);
  draw(STEEL,F.metal,.217).post(x,z,w*1.013,w,y+w*1.311,y+w*1.416,9);
  draw(INK,F.enamel).post(x,z,w*.907,w*.878,y+w*1.416,y+w*1.431,8);
  for(let j=0;j<5;j++){
    const t=j*.919,u=x+.051*Math.cos(t),v=z+.046*Math.sin(t);
    draw(j%2?alum:CREAM,j%2?F.metal:F.enamel,.481).tube(
      [u,y+w,v],[u+Math.cos(t)*.062,y+w*(2.07+.17*(j%3)),v+Math.sin(t)*.061],.009,4);
  }
  box(x,y+.055,z+w-.003,w*.84,.04,.009,CREAM,F.enamel,.184);
}

function dispenser(k,x,y,z){
  const {draw,box}=k;
  const steel=sRGB(0xa6b5bc);
  box(x,y,z,.429,.064,.382,INK,F.enamel);
  for(const s of both)box(x+s*.14,y+.059,z,.045,.086,.309,frameSteel,F.metal,.448);
  draw(steel,F.metal,.24).post(x,z,.205,.205,y+.127,y+.616,14);
  for(const h of [.152,.548,.606])draw(alum,F.metal,.38).post(x,z,.218,.215,y+h,y+h+.02,14,false);
  draw(INK,F.enamel).post(x,z,.223,.201,y+.633,y+.667,14);
  draw(steel,F.metal,.24).post(x,z,.201,.122,y+.666,y+.711,14);
  draw(INK,F.enamel).post(x,z,.031,.044,y+.707,y+.749,7);
  for(const s of both){
    const u=x+s*.222;
    box(u,y+.476,z,.091,.053,.197,INK,F.enamel);
    box(u+s*.046,y+.391,z,.033,.109,.142,INK,F.enamel);
  }
  draw(INK,F.enamel).tube([x,y+.26,z+.147],[x,y+.26,z+.305],.029,7);
  box(x,y+.226,z+.308,.039,.108,.044,INK,F.enamel);
  box(x,y+.333,z+.324,.046,.029,.084,red,F.enamel);
  box(x,y+.023,z+.255,.222,.023,.287,STEEL,F.metal,.24);
  for(let j=0;j<4;j++)box(x,y+.044,z+.208+j*.03,.152,.005,.008,INK);
}
const frameSteel=sRGB(0x848e90);

function crockery(k,x,y,z,colour=CREAM){
  for(let j=0;j<5;j++){
    const u=x+.006*Math.cos(j*8.62);
    k.draw(j===0?WHITE:colour,F.enamel,.116).post(u,z,.079,.12,y+j*.033,y+j*.033+.058,9);
    k.draw(tone(colour,.67),F.enamel,.111).post(u,z,.119,.117,y+j*.033+.054,y+j*.033+.063,9,false);
  }
}

function serviceShelf(k,x,y,z,w){
  const {box,draw}=k;
  box(x,y,z,w,.041,.269,STEEL,F.metal,.481);
  box(x,y-.027,z+.118,w,.062,.024,frameSteel,F.enamel);
  for(const s of both){
    const u=x+s*(w/2-.149);
    box(u,y-.264,z-.11,.028,.292,.04,frameSteel,F.metal,.448);
    draw(INK,F.metal,.248).tube([u,y-.245,z-.11],[u,y,z+.091],.017,4);
  }
  const colours=[0x994832,0x788765,0xbda75c,0xe5d8ba,0x926540,0x874c38];
  const count=Math.max(1,Math.floor(w/.203));
  for(let j=0;j<count;j++){
    const u=x+w*((j+.5)/count-.5), h=.202+.036*(j%3);
    draw(alum,F.metal,.48).post(u,z,.076,.079,y+.042,y+h+.044,8);
    draw(sRGB(colours[j%6]),F.enamel).post(u,z,.08,.08,y+.089,y+h-.011,8,false);
    draw(INK,F.enamel).post(u,z,.084,.086,y+h+.04,y+h+.07,8);
    box(u,y+.114,z+.081,.076,.048,.01,CREAM,F.enamel);
  }
}

// A folded sheet-metal canopy with rainwater collected at the back.
// Side battens and the work light define the otherwise blank return walls.
function foldedCanopy(k,w,d,colour){
  const {box,draw}=k;
  const x=w*.5+.162,z=d*.5+.23;
  const p=(u,v,r=0)=>[u,2.595+.047*(z-v)+r,v+.143];
  // Corrugated grey sheet over a steel frame. The 2025 shop tender
  // supplies a material reference, not the measured pitch or finish.
  const sheet=sRGB(0x9d998c);
  for(let i=0;i<22;i++){
    const at=(j,v)=>p(-x+2*x*(i+j/4)/22,v,[0,.021,.039,.021,0][j]);
    for(let j=0;j<4;j++)
      draw(tone(sheet,.932+.064*Math.sin(8.31*i)),F.cement,.187).quad(at(j,z),at(j+1,z),at(j+1,-z),at(j,-z));
    if(i%3===1)for(const v of [-z+.177,z-.173]){
      const [rx,ry,rz]=at(2,v);
      draw(colour,F.metal,.263).post(rx,rz,.014,.013,ry-.003,ry+.018,6);
    }
  }
  for(const s of both){
    const u=s*x;
    draw(colour,F.enamel,.363).quad(p(u,-z,-.134),p(u,z,-.134),p(u,z),p(u,-z));
    for(const t of [-.91,-.449,.018,.469,.92]){
      box(s*1.584,.169,t,.025,2.278,.027,tone(colour,1.393),F.enamel);
      for(const y of [.257,2.284])box(s*1.601,y,t,.018,.031,.041,STEEL,F.metal,.377);
    }
    const v=1.092*s;
    box(0,2.382,v,w-.181,.069,.095,colour,F.enamel);
    box(0,2.522,s*z+.134,w+.363,s===1?.066:.182,.062,colour,F.enamel);
  }
  draw(sRGB(0x8a8980),F.enamel,.277).post(1.631,-1.131,.055,.055,.128,2.666,9);
  for(const h of [.22,1.916])box(1.623,h,-1.126,.116,.032,.111,INK,F.enamel);
  draw(frameSteel,F.metal,.48).tube([1.631,.208,-1.133],[1.716,.044,-1.199],.047,7);
  // Feed, clips and a short bib tap on the service side.
  const metal=(a,b,r=.014)=>draw(alum,F.metal,.236).tube(a,b,r,7);
  metal([-1.297,.034,-1.204],[-1.297,1.343,-1.204]);
  metal([-1.297,1.343,-1.204],[.829,1.343,-1.204]);
  for(const u of [-1.243,-.194,.734])box(u,1.316,-1.201,.035,.055,.063,frameSteel,F.metal,.35);
  metal([.822,1.343,-1.204],[.822,1.033,-1.204]);
  metal([.822,1.033,-1.204],[.822,1.033,-1.346],.021);
  draw(STEEL,F.metal).post(.822,-1.339,.019,.022,.976,1.03,7);
  draw(STEEL,F.metal).post(.822,-1.273,.014,.017,1.047,1.109,7);
  metal([.772,1.108,-1.273],[.872,1.108,-1.273],.01);
}

function worktop(k,trim){
  const {box,draw,face}=k;
  // Tiled splashback, prep shelf, louvred return and a short work light.
  face(0,.972,-1.036,2.912,.836,sRGB(0xc8d2c3),F.tile,.49);
  box(0,1.029,-.754,2.864,.067,.638,STEEL,F.metal,.241);
  box(0,1.092,-.993,2.837,.097,.027,alum,F.enamel);
  serviceShelf(k,.743,1.731,-.886,1.21);
  box(-.676,1.994,-.784,1.323,.188,.483,frameSteel,F.metal,.236);
  draw(alum,F.metal,.226).quad([ -1.341,2.171,-.53],[-.011,2.171,-.53],[-.114,2.394,-.828],[-1.242,2.394,-.828]);
  box(-.673,2.361,-.913,1.155,.09,.218,frameSteel,F.enamel);
  for(const s of both)for(const y of [1.531,1.707]){
    box(1.397*s,y,-.052,.079,.116,.778,frameSteel,F.enamel);
    box(1.356*s,y+.031,-.052,.023,.033,.761,INK,F.enamel);
  }
  k.downlight(-.657,1.933,-.703,.873,.197,2.977,[1,.854,.679]);
  dispenser(k,-1.031,1.104,-.772);
  crockery(k,.806,1.108,-.744);
  steelCaddy(k,.272,1.108,-.687,.099);
  // The front lip projects beyond the sheet seams without blocking
  // the marked tasting point or the neighbouring path.
  box(0,.96,1.344,3.236,.041,.039,trim,F.enamel);
  for(let i=0;i<6;i++)box((i-2.5)*.473,.21,1.154,.029,.693,.038,frameSteel,F.enamel);
  for(const y of [.178,.898])box(0,y,1.16,3.029,.048,.053,frameSteel,F.metal,.167);
  for(const x of [-1.253,-.392,.452,1.26])box(x,.491,1.173,.026,.051,.027,STEEL,F.metal);
  for(const s of both){
    box(s*1.391,.286,1.169,.042,.544,.044,trim,F.enamel);
    draw(alum,F.metal,.397).tube([s*1.399,1.982,.971],[s*1.399,2.364,.567],.024,6);
  }
  k.at(.251,.84,-.161,()=>{
    box(0,1.045,0,.364,.023,.349,trim,F.timber);
    for(const s of both)box(.166*s,1.056,0,.019,.056,.332,frameSteel,F.metal);
    crockery(k,0,1.069,0,WHITE);
  });
}

function fruits(k,w) {
  const {draw,box}=k;
  for(let i=0;i<3;i++){
    const x=(i-1)*.718,z=.166;
    box(x,1.029,z,.687,.126,.471,sRGB(0x725139),F.timber);
    for(let j=0;j<16;j++){
      const c=sRGB([0xd08b24,0x86a536,0xaf3328][i]);
      const u=x+(j%4-1.5)*.136, v=z+(Math.floor(j/4)-1.5)*.111;
      const y=1.139+.027*Math.sin(x+j);
      draw(tone(c,1+.19*Math.sin(j)),F.enamel).post(u,v,.028,.082,y,y+.065,6,false);
      draw(c,F.enamel).post(u,v,.082,.032,y+.065,y+.147,6);
    }
  }
  for(const s of both) {
    for(let n=0;n<3;n++) {
      box(s*(w/2+.168),.039+n*.291,.475,.616,.282,.512,n%2?blue:red,F.shutter);
      box(s*(w/2+.168),.21+n*.291,.738,.193,.051,.014,INK);
    }
  }
}

export function counterBay(k,w,d,kind) {
  const {box,draw,face,solid,sign}=k;
  const juice=kind==='juice', foodPoint=kind==='foodPoint';
  const shell=juice?sRGB(0x9f5241):foodPoint?sRGB(0x243970):kind==='coffee'?red:aqua;
  const body=juice?F.brick:F.plaster;
  // Dark interior shelves, turned coffee machine, foil face and chilled stock.
  box(0,.012,-d+.112,w,3.361,.246,shell,body,.413);
  box(0,.027,-d/2,w,.082,d,STONE,F.slab,-.611);
  box(0,3.142,-d/2,w+.124,.241,d+.182,shell,F.plaster,.245);
  for(const s of both) {
    box(s*(w/2-.103),.016,-d/2,.207,3.229,d,shell,body,.321);
    box(s*(w/2-.176),.047,.043,.328,3.161,.291,shell,body,.419);
  }
  solid(0,-d/2,w,d,3.415);
  box(0,.052,.044,w-.462,.891,.431,juice?STEEL:foodPoint?shell:counter,juice?F.shutter:foodPoint?F.plaster:F.timber);
  box(0,.938,.052,w-.325,.094,.792,juice?INK:KOTA,F.granite);
  solid(0,.211,w-.391,.446,1.039);
  box(0,foodPoint?2.111:2.371,.036,w-.583,foodPoint?.697:.437,.107,juice?alum:CREAM,F.shutter);
  box(0,foodPoint?2.086:2.346,.052,w-.547,.059,.136,INK,F.metal,.183);
  box(0,.124,-d+.485,w-.446,2.736,.598,tone(TIMBER,.39),F.timber);
  face(0,.226,-d+.796,w-.569,2.537,TIMBER,F.shelves,1,1.211);
  for(let j=0;j<4;j++)box(0,.292+.614*j,-d+.816,w-.541,.04,.147,steelColor,F.enamel);
  const a=w/2-.81;
  box(a,.118,-1.319,.931,2.47,.817,alum,F.enamel);
  face(a,.278,-.89,.854,1.928,blue,F.shelves,1,.936);
  sign(kind,a,2.222,-.878,.876,.295,true);
  if(juice)fruits(k,w);
  else{
    machine(k,-w*.269,.016,1.031);
    for(let i=0;i<6;i++)water(k,.79+i*.099,.04,1.033);
    for(let i=0;i<4;i++)draw(i%2?WHITE:CREAM,F.enamel).post(-.223,.083,.072,.077,1.041+i*.052,1.149+i*.052,8);
    if(foodPoint)sign('counterPalms',0,.079,.277,w-.47,.827);
    else sign('cups',0,.209,.281,2.114,.521);
  }
  const menu=kind==='coffee'?'coffeeMenu':kind==='walk'?'walkMenu':kind;
  plaques(k,0,2.711,.233,w-.166,.779,menu,INK,true);
  k.downlight(0,3.063,-.462,1.374,.856,5.836);
  // Visible under the raised shutter from the public side of the counter.
  k.downlight(0,2.313,-.274,w*.61,.592,4.157);
}


// The long side and paving below survive from the earlier reference.
// Hardware and loose counter items are illustrative and have no branding.
function oldBayDetails(k){
  const {box,draw}=k;
  const post=sRGB(0x46544d);
  for(const s of both){
    const x=1.939*s;
    box(x,.044,1.342,.256,.074,.239,frameSteel,F.metal,.492);
    for(const v of both)box(x+.084*v,.109,1.401,.024,.023,.028,alum,F.metal);
    for(const h of [.192,2.983])draw(frameSteel,F.metal,.454).post(x,1.345,.061,.062,h,h+.058,7,false);
    box(1.531*s,.986,.163,.068,1.676,.046,STEEL,F.metal,.493);
    box(1.483*s,2.746,.319,.013,.611,.018,INK,F.enamel);
    draw(post,F.metal,.381).tube([x,2.977,1.347],[x,3.389,.657],.023,6);
    draw(INK,F.metal,.116).tube([1.485*s,3.539,.638],[1.488*s,2.971,.344],.011,5);
    box(1.489*s,2.752,.323,.081,.071,.053,frameSteel,F.metal);
  }
  // Folded drip channel and fasteners along the dark sheet fascia.
  box(0,3.349,1.597,4.514,.056,.156,frameSteel,F.metal,.224);
  box(0,3.309,1.669,4.477,.081,.024,post,F.enamel);
  for(let j=0;j<12;j++)box(-2.106+.382*j,3.333,1.688,.02,.018,.017,alum,F.metal);
  for(let j=0;j<4;j++)box(.312,1.031+j*.019,-.061,.251,.017,.19,j%2?CREAM:WHITE,F.enamel);
  steelCaddy(k,.541,1.034,.085,.085);
  for(const x of [-1.432,1.427]){
    box(x,1.053,.051,.047,1.036,.058,STEEL,F.metal);
    box(x,.96,.352,.057,.086,.192,frameSteel,F.metal);
  }
  // A latch at the lower edge of the rolled shutter.
  box(.133,2.044,.136,.198,.07,.061,STEEL,F.metal);
  draw(INK,F.metal,.328).tube([.074,2.066,.188],[.198,2.066,.188],.011,5);
}


const steelColor=sRGB(0x95949a);
export function foodPoint(field) {
  const k=kit(field), {draw,box,at,sign}=k;
  // A new food counter now occupies the same site, per a December 2026
  // campus update. Retain the measured 200 sq ft bay and painted wall,
  // with a neutral pictogram until the current fascia can be verified.
  counterBay(k,3.814,4.873,'foodPoint');
  at(-1.928,-2.448,-Math.PI/2,()=>sign('muralLeaves',0,.131,.008,4.813,2.963));
  canopy(k,0,-1.8,4.41,6.78,3.501,sRGB(0x435348),.17);
  oldBayDetails(k);
  // Low blue-green neighbour, unlettered in the tour. Milk is nearby
  // according to the tender but the operator of this counter is unknown.
  at(3.979,-.62,0,()=>{
    box(0,.042,-3.71,3.477,2.682,.224,aqua,F.plaster);
    for(const s of both)box(s*1.629,.04,-1.915,.218,2.623,3.826,aqua,F.plaster);
    box(0,.043,-1.88,3.388,.092,3.886,STONE,F.slab);
    box(0,.127,-.11,3.266,.839,.551,sRGB(0xac572d),F.plaster);
    box(0,.953,-.075,3.19,.084,.761,STEEL,F.metal);
    for(const x of [-1.455,-.291,1.438])box(x,.127,.181,.043,.798,.049,steelColor,F.metal);
    box(0,.135,-3.285,3.026,2.144,.61,INK,F.timber);
    k.face(0,.254,-2.965,2.943,1.91,WHITE,F.shelves,1,.3);
    for(let i=0;i<8;i++)water(k,.536+i*.107,-.132,1.039);
    dispenser(k,-1.036,1.039,-.158);
    steelCaddy(k,-.292,1.041,-.042,.106);
    for(const s of both){
      box(1.399*s,.983,-.027,.084,1.673,.096,frameSteel,F.metal,.642);
      box(1.411*s,.132,.201,.173,.044,.071,frameSteel,F.metal,.442);
    }
    box(0,2.378,-.045,2.953,.263,.141,STEEL,F.shutter,.476);
    box(0,2.344,-.024,3.033,.042,.186,frameSteel,F.enamel);
    k.solid(0,-1.8,3.479,4.11,2.737);
    k.downlight(0,2.547,-.331,1.829,.42,3.671);
  });
  canopy(k,4.026,-1.744,3.909,4.923,2.873,INK,.201);
  draw(sRGB(0xab8860),F.slab,17.446).flat([[-2.73,-5.328],[6.572,-5.079],[10.654,-4.825],[13.418,-3.53],[14.237,-1.906],[14.279,.647],[12.628,2.915],[11.449,3.297],[4.368,3.469],[1.942,3.862],[-2.871,3.197]],.034);
  at(1.512,2.538,-.42,()=>{
    for(const s of both)box(s*.614,.025,0,.098,.497,.444,CREAM,F.cement);
    box(0,.429,0,1.472,.076,.445,CREAM,F.cement);
    box(0,.473,-.193,1.429,.587,.098,WHITE,F.enamel);
    sign('benchNotice',0,.548,-.138,1.299,.461);
    for(const a of both){
      box(.614*a,.411,0,.137,.041,.491,CEMENT,F.tread,.583);
      for(const h of [.583,.967])box(.608*a,h,-.129,.032,.037,.02,frameSteel,F.metal);
    }
    k.solid(0,0,1.427,.447,.99);
    k.seat(0,.505,0,Math.PI);
  });
  // Six low tubular benches around the existing large tree crown.
  const tx=10.946,tz=-.597;
  for(let i=0;i<6;i++){
    const a=Math.PI*i/3;
    at(tx+2.94*Math.sin(a),tz+2.94*Math.cos(a),a,()=>{
      const pipe=draw(INK,F.metal);
      for(const s of both){
        const x=s*.587;
        for(const z of [-.154,.154])pipe.tube([x,.028,z],[x,.408,z],.024,6);
        pipe.tube([x,.393,-.209],[x,.393,.209],.025,6);
        k.seat(s*.39,.451,0,0);
      }
      for(const z of [-.143,0,.143])box(0,.405,z,1.55,.046,.126,sRGB(0x374f4b),F.enamel);
      k.solid(0,0,1.55,.42,.454);
    });
  }
  for(let i=1;i<=86;i++){
    const a=i*2.39996,r=.93+(i*29%89)*.034;
    at(tx+r*Math.sin(a),tz+r*Math.cos(a),a*4.63,()=>{
      draw(i%2?sRGB(0x87552c):sRGB(0xaf803c),F.plaster).flat([[-.045,0],[.015,.026],[.072,0],[.008,-.023]],.048+(i%3)*.003);
    });
  }
  for(let i=0;i<34;i++){
    const x=-2.096+.227*i,z=2.981+.117*Math.sin(i*21.147);
    const h=.043+(i%3)*.003;
    draw(i%2?sRGB(0x906d41):sRGB(0xaf8c64),F.plaster,.4).flat(
      [[x-.034,h+z],[x+.054,z+.039],[x+.096,z-.044],[x-.092,z-.073]],h);
  }
  return k.asThing();
}

export function juice(field) {
  const k=kit(field),{draw,box,at}=k;
  at(-65.251,95.554,rad(-98.4),()=>{
    counterBay(k,4.036,4.789,'juice');
    box(0,0,-8.961,3.997,2.758,8.337,sRGB(0xa05343),F.brick);
    box(0,2.724,-8.982,4.246,.211,8.428,blue,F.shutter);
    canopy(k,0,-1.364,4.743,6.952,3.564,blue,.263);
    draw(CEMENT,F.slab,2.019).flat(rect(0,2.476,7.217,4.765),.038);
    bench(k,1.973,3.615,.041,1.562);
    k.AC(1.482,1.81,.078,.854);
    k.pot(-2.441,2.127,.039,.293,.669);
  });
  return k.build();
}

// A85, clip 0019 at 01:40. The blue roof sits inside a wide pale rim.
// The small dark tables, chairs and blue bin stand on the southern apron.
function kioskApron(k,w) {
  const {box,draw,solid,at}=k;
  const apron=sRGB(0xd2ccc0),lip=sRGB(0xe9dec5);
  box(0,3.472,2.066,w+.82,.327,.231,lip,F.plaster,.303);
  box(0,3.865,-6.255,w+.82,.343,.269,lip,F.plaster,.263);
  for(const s of both){
    const x=s*(w*.5+.326);
    const h=z=>3.611+.411*(.5-(z+2.114)/8.457);
    const a=-6.371,b=2.186;
    for(const r of both){
      const u=x+.156*r;
      draw(lip,F.plaster,.24).quad([u,h(a)-.267,a],[u,h(b)-.267,b],[u,h(b),b],[u,h(a),a]);
    }
    draw(lip,F.tread).quad([x-.157,h(b),b],[x+.157,h(b),b],[x+.157,h(a),a],[x-.157,h(a),a]);
  }
  const dark=sRGB(0x403533),maroon=sRGB(0x863144),cobalt=sRGB(0x206098);
  draw(apron,F.slab,1.442).flat(rect(w*.5+2.013,-1.334,4.107,8.686),.048);
  for(const [i,z] of [-4.164,-2.239,-.284,1.642].entries()){
    const x=w*.5+1.999+(i%2?.072:-.065);
    at(x,z,(i-1)*.054,()=>{
      box(0,.766,0,.871,.055,1.039,dark,F.timber);
      for(const s of both){
        for(const t of both)box(s*.344,.047,t*.439,.044,.729,.043,INK,F.metal);
        at(s*(.743+.064*(i%2)),s*(i-2)*.073,s*Math.PI*.5+i*.039,()=>{
          for(const a of both)for(const b of both)
            draw(maroon,F.enamel,.387).tube([a*.173,.485,b*.184],[a*.213,.047,b*.201],.024,5);
          box(0,.469,0,.466,.057,.468,maroon,F.enamel);
          for(const a of both)box(a*.192,.497,.205,.044,.413,.049,maroon,F.enamel);
          box(0,.712,.216,.427,.209,.051,maroon,F.enamel);
          k.seat(0,.526,-.024,0);
        });
      }
      solid(0,0,1.948,1.063,.789);
    });
  }
  draw(cobalt,F.enamel,.36).post(w*.5+.376,-5.252,.226,.283,.058,.931,10);
  draw(INK,F.metal).post(w*.5+.376,-5.252,.298,.3,.928,.973,10);
  k.post(w*.5+.376,-5.252,.285,.964);
}

export function cafe(field,entry) {
  const isNescafe=entry.label==='A85', angle=isNescafe?-98.4:-95.7, w=isNescafe?10.401:7.586;
  const [x,z]=isNescafe?[164.986,536.7]:[251.607,76.132];
  const k=kit(field),{box,draw,solid,at}=k;
  at(x,z,rad(angle),()=>{
    const deep=isNescafe?6.13:6.526;
    const run=w-1.452;
    k.pass(0,-deep/2,w+.751,deep+.652);
    at(0,-2.131,0,()=>counterBay(k,run,deep-2.129,isNescafe?'coffee':'walk'));
    for(const s of both) {
      box(s*(w/2-.322),0,-deep/2,.638,3.403,deep,isNescafe?red:aqua,F.plaster,.301);
      solid(s*(w/2-.323),-deep/2,.639,deep,3.49);
      box(s*(w/2-.332),0,.087,.735,.497,.614,stoneTiles,F.masonry);
      k.pot(s*(w/2-.338),.562,.034,.227,.37);
      k.AC(s*(w*.5-.342),2.075,.029,.914);
    }
    draw(stoneTiles,F.paver).flat(rect(0,.352,w+1.583,5.91),.043);
    canopy(k,0,-2.114,w+.64,8.457,3.514,isNescafe?sRGB(0x80aacc):aqua,.411);
    if(isNescafe)kioskApron(k,w);
    k.sign(isNescafe?'coffee':'walk',0,2.827,2.184,isNescafe?4.318:4.217,.721,true);
    box(0,2.809,2.073,4.687,.791,.179,isNescafe?red:aqua,F.enamel);
    k.sign('snackBoard',-w*.384,.771,.18,.812,1.114);
    for(const s of both) {
      if(!isNescafe)at(s*(w/2+1.347),-.279,-s*Math.PI/2,()=>table(k,0,0,1.437));
    }
    festival(k,0,2.653,2.227,w-.347,.678);
  });
  return k.build();
}

const stoneTiles=sRGB(0xbe9581);

// December campus report. This little stand is indicative. The fascia
// carries only its reported name and the footprint stays off both paths.
export function sharmaFoodSpot(field) {
  const k=kit(field), {box,solid,draw}=k;
  const skin=sRGB(0xd7cab2), trim=sRGB(0x575448), width=3.166, depth=2.352; // 7.45 m², analogous to the 80 sq ft tender
  box(0,.036,0,width,.125,depth,STONE,F.granite);
  box(0,.135,-1.109,width,2.361,.127,skin,F.enamel);
  for(const side of both){
    box(1.513*side,.135,-.141,.138,2.341,2.077,skin,F.enamel);
    for(const z of [-1.036,1.006])box(1.476*side,.136,z,.088,2.387,.086,trim,F.metal);
    box(side*1.456,1.068,.626,.075,1.248,.627,trim,F.metal);
  }
  box(0,2.451,.151,width+.362,.136,depth+.519,trim,F.metal);
  foldedCanopy(k,width,depth,trim);
  box(0,.118,.921,3.023,.824,.44,skin,F.shutter);
  box(0,.951,.956,3.301,.09,.761,STEEL,F.metal);
  box(0,.15,-.799,2.839,.896,.498,trim,F.enamel);
  for(const i of [0,1,2,3]){
    const x=-.547+i*.179;
    draw(alum,F.metal).post(x,-.76,.073,.076,1.104,1.302,8);
    draw(INK,F.enamel).post(x,-.76,.083,.085,1.303,1.325,8);
  }
  for(let j=0;j<5;j++)water(k, .611+.109*j,1.006,1.045);
  for(const x of [-.855,-.552]){
    draw(alum,F.metal).post(x,.886,.116,.123,1.041,1.249,10);
    draw(STEEL,F.metal).post(x,.886,.131,.082,1.25,1.287,10);
    draw(INK,F.enamel).post(x,.886,.027,.026,1.286,1.32,8);
  }
  worktop(k,trim);
  plaques(k,0,2.084,1.171,3.146,.472,'sharmaFoodSpot',trim);
  k.downlight(0,2.397,.669,1.019,.329,3.028);
  solid(0,.014,width,depth,2.592);
  return k.asThing();
}
