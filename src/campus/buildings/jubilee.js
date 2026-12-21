import survey from '../data/things.json';
import {jubileeTruss,roofOrigin} from './jubilee-truss.js';
import { shrub, shoots } from '../architecture/shrubs.js';
// Golden Jubilee Administrative Building. The view at 106 s in clip 0004
// resolves two small doors at the rear corners of the court, the pair of
// portholes, six half-hexagonal hoods and the break in the barrel vault.
// Metres along and out of the south face, relative to the survey frame.
import { kit, rad, rect, sRGB, tone, STEEL, CREAM, STONE, WHITE, INK, GLASS } from '../architecture/kit.js';
import { both, CEMENT, KOTA, GREEN, bench, drain, festival, plaques, railing, roofTank } from '../architecture/parts.js';
import { FINISH as F } from '../things/paint.js';

const peach=sRGB(0xe5c6b9), pink=sRGB(0xd4af9f), steel=sRGB(0x75807f);
const mid=-2.05, storey=4.2;

// Plain slab behind the bays, returned parapets and coping. The blanched
// roofing and equipment are conspicuous from the flying camera.
function block(k,x0,z0,x1,z1,height,parapet=1.12,base=0) {
  const {box,draw}=k, x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
  box(x,base,z,w,height-base,d,peach,F.plaster,.38);
  draw(sRGB(0x97938b),F.roof,.96).flat(rect(x,z,w,d),height+.017);
  for(const s of both){
    box(x+s*(w/2-.113),height,z,.227,parapet,d,peach,F.plaster,.73);
    box(x,height,z+s*(d/2-.113),w-.454,parapet,.227,peach,F.plaster,.72);
    box(x+s*(w/2-.112),height+parapet,z,.288,.055,d+.055,CEMENT,F.tread);
    box(x,height+parapet,z+s*(d/2-.11),w-.289,.055,.288,CEMENT,F.tread);
  }
}

// Exterior offices. Window depth, AC brackets, shaded louvers, downpipes.
function offices(k,x,z,turn,width,bays,levels,height,stepsBack=0) {
  k.at(x,z,turn,()=>{
    for(let i=0;i<bays;i++){
      const u=((i+.5)/bays-.5)*width;
      for(let n=0;n<levels;n++){
        if(n===2&&stepsBack&&Math.sign(stepsBack)*u>Math.abs(stepsBack))continue;
        const y=n*storey+.976, seed=(i*43+n*13+Math.floor(x+40))%19;
        k.windowBay(u,y,.025,1.53+(i%3)*.17,1.965,{pane:GLASS,hood:.274,colour:steel,lit:seed<4?.56:.082});
        if(seed<3)k.AC(u+.324,y-.692,.142,.913);
      }
    }
    if(width>9){
      drain(k,width/2-.476,stepsBack>0?9.82:height,.069,peach);
      drain(k,-width/2+.472,stepsBack<0?9.82:height,.074,pink);
    }
    k.box(0,.023,.056,width,.203,.183,KOTA,F.tread);
  });
}

// The reverse view from the pitch has a broad, three-bay centre with
// paired condensers on each shelf. The narrow bays are set farther back.
function rearOffices(k){
  const {at,box}=k;
  const width=13.62;
  at(-2.69,-21,Math.PI,()=>{
    box(0,.02,.138,width,14.006,.283,peach,F.plaster,.31);
    box(0,13.964,.139,width+.073,.105,.368,CEMENT,F.tread);
    box(0,.025,.32,width,.32,.249,KOTA,F.tread);
    for(const s of both){
      const slot=s*8.121;
      box(slot,.19,.026,1.92,13.01,.056,tone(pink,.656),F.cement,.44);
      drain(k,slot+s*.86,13.316,.065,pink);
      drain(k,s*5.966,12.912,.284,pink);
      for(let i=0;i<3;i++){
        k.windowBay(slot,1.128+4.118*i,.073,1.201,2.143,{pane:GLASS,hood:.099,lit:.142,colour:steel});
        k.AC(slot,.466+4.118*i,.128,.943);
      }
    }
    for(const x of [-4.431,0,4.431]){
      box(x,.208,.292,2.221,12.288,.067,tone(pink,.733),F.plaster,.479);
      for(let n=0;n<3;n++){
        const floor=.142+n*3.983;
        k.windowBay(x,floor+1.151,.336,2.043,1.927,{pane:GLASS,hood:.118,lit:.234,colour:steel,pattern:1});
        box(x,floor+.181,.54,2.16,.109,.585,tone(peach,.872),F.cement,.554);
        for(const s of both){
          k.AC(x+s*.509,floor+.322,.376,.914);
          box(x+s*.719,floor+.044,.538,.088,.156,.457,steel,F.metal,.379);
        }
      }
    }
    k.solid(0,.448,width,.866,.985);
  });
}

// In 0012 at 01:12 an alternating line of round and low panels separates
// the palms from the grass. Leave the ends open under the sloping beams.
function northWall(k){
  const {at,box,draw}=k;
  at(-4.27,-34.13,Math.PI,()=>{
    const count=17,width=60.74,interval=width/count;
    const trim=tone(peach,1.1), shadow=tone(pink,.641);
    box(0,.018,0,width,.474,.262,pink,F.plaster,.754);
    box(0,.035,0,width,.121,.387,STONE,F.tread);
    box(0,.459,0,width,.072,.336,trim,F.tread);
    for(let i=0;i<=count;i++){
      const x=i*interval-width/2;
      box(x,.016,0,.571,2.072,.51,peach,F.plaster,.511);
      box(x,2.069,0,.658,.081,.62,trim,F.tread);
      for(const s of both)box(x,.513,s*.259,.213,1.169,.026,shadow,F.cement,.37);
      if(i===count)break;
      const a=x+.285,b=x+interval-.285;
      draw(INK,F.rails,1.267).quad([a,.522,0],[b,.522,0],[b,1.789,0],[a,1.789,0]);
      box((a+b)/2,1.761,0,b-a,.048,.061,steel,F.metal,.21);
      if(i%2)continue;
      const point=(t,z)=>[a+t*(b-a),.907+.638*Math.sin(t*Math.PI),z];
      for(let j=0;j<10;j++){
        for(const s of both){
          const p=point(j/10,.123*s),q=point((j+1)/10,.123*s);
          draw(peach,F.plaster,.417).quad([p[0],.497,p[2]],[q[0],.497,q[2]],q,p);
          draw(trim,F.tread).tube(p,q,.046,4);
        }
        draw(trim,F.tread).quad(point(j/10,.123),point((j+1)/10,.123),point((j+1)/10,-.123),point(j/10,-.123));
      }
    }
    k.solid(0,0,width+.589,.557,1.923);
  });
}


function wings(k){
  const {at,box,draw}=k;
  // The arms clear low front parapets. On the north side they pass
  // over two recessed service terraces, visible in 0009 at 03:40.
  block(k,-27.1,8,-12.41,24.9,8.12,.46);
  block(k,8.501,8,23.30,25.3,8.12,.46);
  block(k,-28.3,-23.7,-12.399,-18.26,8.9,.87);
  block(k,-28.3,-18.26,-12.399,8,13.2);
  block(k,8.49,-22.4,24,-18.26,8.9,.87);
  block(k,8.49,-18.26,24,8,13.2);
  block(k,-12.38,-21,8.483,9,13.2,.758);
  block(k,24.7,-4.3,36.9,7.5,4.81);
  offices(k,-28.301,-7.85,-Math.PI/2,31.7,8,3,14.29,-10.41);
  offices(k,24.007,-7.2,Math.PI/2,30.4,7,3,14.29,11.06);
  offices(k,-20.35,-23.715,Math.PI,15.82,4,2,9.77);
  rearOffices(k);
  offices(k,16.23,-22.413,Math.PI,15.42,4,2,9.77);
  offices(k,30.8,7.511,0,12.01,3,1,5.83);
  offices(k,36.909,1.6,Math.PI/2,11.77,3,1,5.83);
  offices(k,30.8,-4.313,Math.PI,12.01,3,1,5.83);
  for(const side of both){
    const left=side===-1,x=left?-19.755:15.903,z=left?24.907:25.314;
    const rear=left?-20.27:15.75;
    at(rear,-18.27,Math.PI,()=>{
      k.door(-.46,8.96,.058,1.09,2.25,steel,.17);
      box(-.46,11.23,.26,1.47,.143,.75,CEMENT,F.tread);
      k.AC(1.71,9.04,.09,.88);
      k.AC(1.89,11.17,.09,.89);
      drain(k,-4.57,13.4,.064,peach);
    });
    offices(k,x+side*7.382,(z+8)/2,side*Math.PI/2,z-8,4,2,8.56);
    offices(k,x-side*7.397,(z+8)/2,-side*Math.PI/2,z-8,4,2,8.56);
    at(x,z,0,()=>{
      for(const u of [-5.755,-1.618,1.618,5.755]){
        // A short step down at the corners leaves room for the chord.
        box(u,.061,.248,.276,Math.abs(u)>5?8.291:8.558,.552,peach,F.plaster,.326);
        for (const floor of [1.028,5.227]) k.windowBay(u-Math.sign(u)*.871,floor,.046,1.138,2.071,{hood:.157,colour:pink,pane:GLASS});
      }
      for(const i of [0,1])k.AC(4.717,i*storey+.332,.071,.9);
      box(0,.02,.048,14.676,.123,.179,STONE,F.tread);
      box(0,5.441,.056,.862,3.11,.148,sRGB(0xcc9f8a),F.plaster,.308);
      draw(tone(GLASS,.79),F.panes,1,.21).quad([-.48,1.146,.161],[.479,1.146,.161],[.479,5.774,.161],[-.48,5.774,.161]);
      for(let i=-7;i<=7;i++)if(i!==0)k.pot(i*.956,.811,.043,.193,(i%4)*.126+.34);
      festival(k,0,.827,.863,14.441,7.253,sRGB(0xffdca2));
      k.downlight(-2.941,8.013,.396,1.041,.432,8.62);
    });
    // A narrow door onto each terrace. Groups of discarded AC units on
    // the western roof, a pipe run and a small service stand on the east.
    const access=left?-22.216:16.88;
    box(access,8.13,8.083,1.174,2.457,.183,sRGB(0xbab5a9),F.plaster,.538);
    box(access,8.18,8.21,.951,2.269,.11,sRGB(0xaaaead),F.metal,.16);
    box(access,10.581,8.302,1.488,.147,.756,CEMENT,F.tread);
    for (const u of [-.438,.439])box(access+u,8.155,8.27,.053,2.4,.074,steel,F.metal,.12);
    box(access+.299,9.106,8.387,.037,.165,.138,INK,F.metal,.21);
    for(let j=0;j<(left?6:2);j++){
      at(x-side*4.529+(.671*(j%3)),10.553+j*.642,j*.312,()=>k.AC(0,8.195,0,.987));
    }
    for(const u of [x-4.673,x+4.673])draw(WHITE,F.metal,.18).tube([u,8.239,9.467],[u,8.239,23.063],.089,6);
    const end=left?-19.772:16.148;
    for(let i=0;i<4;i++)roofTank(k,end+(i-1.5)*1.438,13.238,5.307,.62,i===3&&left?WHITE:INK);
    for(const z of [5.843,6.22])draw(WHITE,F.metal,.38).tube([end-3.724,13.694,z],[end+3.659,13.694,z],.043,5);
    for(let i=0;i<6;i++)box(end-2.343+i*.939,13.2,-12.315,.241,.348,.286,CEMENT,F.tread);
  }
}

function portHole(k,x) {
  k.at(x,9.267,0,()=>{
    const {draw}=k;
    draw(sRGB(0x183737),F.panes,2,.132).tube([0,2.089,-.191],[0,2.089,-.111],1.257,28);
    const p=(i,r,d)=>[r*Math.sin(i*Math.PI/16),2.116+r*Math.cos(i*Math.PI/16),d];
    for(let i=0;i<32;i++){
      draw(tone(GLASS,.427),F.enamel).face([[0,2.116,-.09,0,0],[...p(i,1.235,-.09),0,1],[...p(i+1,1.235,-.09),1,1]],[0,0,1]);
      draw(pink,F.plaster,.236).tube(p(i,1.29,0),p(i+1,1.29,0),.136,6);
    }
    for(const i of [-1,0,1]) {
      const u=i*.619, h=Math.sqrt(1.49-u*u);
      k.box(u,2.116-h,-.038,.037,2*h,.066,steel,F.metal,.32);
    }
    k.box(0,2.116,-.003,2.473,.041,.082,steel,F.metal,.34);
  });
}

function tower(k,axis){
  const {at,box,draw,solid}=k;
  const centre=axis+.537, half=3.659;
  // Keep the ground floor on the surveyed footprint and the upper
  // gallery aligned with the narrower, elevated sign face.
  box(mid,0,9.1,8.1,4.17,10.2,peach,F.plaster,.38);
  block(k,centre-half,4,centre+half,14.2,16.02,.553,4.17);
  box(centre,12.913,13.951,8.486,3.668,.718,peach,F.plaster,.163);
  // Hooded openings are at the very top, above the red dedication slab.
  for(const s of both){
    const x=centre+s*1.593;
    k.windowBay(x,14.064,14.327,1.281,1.277,{pane:GLASS,hood:0,lit:.153,colour:steel,pattern:1});
    for(const y of [.083,4.131,7.762,10.509,13.406]){
      const rim=[[x-1.466,14.173],[x+1.466,14.173],[x+1.445,14.817],[x+.947,15.229],[x-.94,15.229],[x-1.46,14.821]];
      draw(tone(peach,.968),F.plaster,.218).prism(rim,y,y+.208,false);
      draw(CEMENT,F.roof,.51).flat(rim,y+.208);
    }
    const door=mid+s*9.011;
    portHole(k,mid+s*5.984);
    k.door(door,.283,9.109,2.293,3.142,INK,.32);
    box(door,.001,9.571,2.469,.282,.653,KOTA,F.granite);
    solid(door,9.571,2.469,.653,.282);
    k.steps(door,9.901,2.47,3,.094,.329,KOTA);
    // The long stair galleries are set behind two parallel metal rails.
    const edge=s<0?-12.38:8.48, inner=centre+s*half;
    const span=Math.abs(edge-inner), x0=(edge+inner)/2;
    const post=mid+s*7.686-x0;
    at(x0,9.137,0,()=>{
      for(let i=1;i<=2;i++){
        const h=storey*i;
        k.windowBay(0,h+.057,.017,span-.122,3.437,{pane:sRGB(0x24414a),colour:steel,hood:0,pattern:2,lit:.31});
        box(0,h-.441,.466,span-.047,.492,1.051,peach,F.plaster,.312);
        railing(k,-span/2+.064,.93,span/2-.064,.93,h+.084,.946,steel);
        k.downlight(.716,h+3.484,.698,1.385,.197,5.326);
      }
      box(0,12.204,.414,span-.031,.444,1.071,peach,F.plaster,.248);
      railing(k,-span/2+.06,.91,span/2-.06,.91,12.68,.938,STEEL);
      box(post,.027,.981,.397,13.829,.389,peach,F.plaster,.28);
      solid(post,.967,.385,.398,6.34);
      k.downlight(s*1.725,3.642,.711,1.231,.768,6.492);
      festival(k,0,1.035,1.181,span-.24,12.339,sRGB(0xb0d5ff));
    });
  }
  plaques(k,centre,15.472,14.394,8.257,1.074,'adminTop',WHITE,true);
  plaques(k,centre,11.812,14.283,5.581,.817,'adminPlaque',sRGB(0x662427),true);
  festival(k,centre,.569,15.281,7.129,12.407);
  k.m.light([mid,3.772,16.919],{colour:[1,.721,.392],reach:17,power:1.22,top:21,bare:false});
  // The barrel has a narrow longitudinal break under the truss platform.
  const spring=13.615, r=6.939;
  for(let i=0;i<20;i++){
    if(i===9||i===10)continue;
    const p=(u,v)=>[axis-r*Math.cos(u*Math.PI/20),spring+2.76*Math.sin(u*Math.PI/20),v];
    draw(i%3?sRGB(0xbcb7a0):sRGB(0xb2b3a5),F.metal,.184).quad(p(i,4.397),p(i+1,4.397),p(i+1,-14.49),p(i,-14.49));
    draw(STEEL,F.metal,.42).tube(p(i,4.398),p(i,-14.481),.038,4);
    for (const z of [4.398,-14.48]){
      draw(sRGB(0x5a5b54),F.panes,1,.048).quad([p(i,z)[0],13.232,z],[p(i+1,z)[0],13.232,z],p(i+1,z),p(i,z));
    }
  }
  // The pale metal is open in the middle. A grey gutter deck passes
  // between the two springings and terminates in a small access room.
  box(axis,13.222,-5.193,2.196,2.914,19.09,peach,F.plaster,.653);
  box(axis,16.138,-5.193,2.235,.059,19.09,STONE,F.roof,.97);
  box(axis,13.212,-14.58,4.35,3.171,.338,peach,F.plaster,.485);
  at(axis,-14.752,Math.PI,()=>{
    k.door(.77,13.24,.057,1.11,2.192,steel,.142);
    box(.77,15.467,.293,1.459,.126,.683,CEMENT,F.tread);
  });
  // Dark pole on a small circular base on the front tower, 0004 at 01:44.
  draw(STONE,F.cement,.578).post(centre+.078,12.078,.489,.345,16.035,16.183,14);
  draw(INK,F.metal,.23).post(centre+.078,12.078,.047,.025,16.153,19.681,7);
}

function landscape(k){
  const {draw,box}=k;
  const green=rect(mid,18.854,13.34,9.254);
  draw(sRGB(0x749844),F.lawn,.367).flat(green,.054);
  for(const i of both) {
    const x=mid+i*6.646;
    box(x,.054,18.859,.498,.389,9.192,GREEN,F.leaf,.18);
    shoots(k.m,x,18.859,.443,.498,9.192,GREEN);
    box(mid+i*3.337,.054,23.433,6.695,.398,.516,GREEN,F.leaf,.064);
    for(let j=0;j<2;j++){
      const x=mid+i*(4.679-j*2.173);
      const z=16.318+j*4.119;
      shrub(k.m,x,z,.067,.841,.8,GREEN,.21,89);
      k.post(x,z,.75,.867);
    }
    const p=mid+i*7.115;
    draw(INK,F.enamel).post(p,12.231,.083,.043,.035,3.979,8);
    draw(INK,F.enamel).post(p,12.231,.123,.342,3.947,4.183,9);
    draw(CREAM,F.lamp,1.692).post(p,12.231,.337,.215,4.179,4.281,9);
    k.m.light([p,4.199,12.231],{colour:[1,.831,.52],power:.641,reach:8.153,head:.8});
    k.post(p,12.231,.116,4.056);
  }
  for(const x of [-15.82,11.684])bench(k,x,26.973,.021,1.936);
}

// The row sits in individual soil cut-outs on the paved side of the
// railing. Leave that apron in the pavement mask to suppress stray grass.
// The world plants each trunk and supplies its own contact and collider.
function treeWells(k){
  const soil=sRGB(0x624939),edge=sRGB(0x938779);
  for(const t of survey.things){
    if(!t.adminRow)continue;
    const palm=t.look==='palm';
    k.at(t.x,t.z,-rad(6.8),()=>{
      const r=palm?.585:.463;
      k.box(0,.036,0,r*2,.015,r*2,soil,F.plaster,.16);
      for(const d of both){
        k.box(d*r,.036,0,.081,.059,2*r+.086,edge,F.cement,.33);
        k.box(0,.036,d*r,2*r-.08,.055,.081,edge,F.cement,.33);
      }
      for(let j=0;j<6;j++){
        const a=(j*2.399+t.adminRow)*1.064,l=r*(.52+j*.068);
        k.box(Math.sin(a)*l,.051,Math.cos(a)*l,.063,.019,.049,
          tone(edge,.46+.084*j),F.tread);
      }
    });
  }
}

export function jubilee(field,entry){
  const k=kit(field), frame=entry.frame??{at:entry.centroid,turn:0};
  const axis=entry.trusses?roofOrigin(frame,entry.trusses)[0]:mid;
  k.at(...frame.at,-rad(frame.turn),()=>{
    wings(k);
    tower(k,axis);
    landscape(k);
    northWall(k);
  });
  for(const p of entry.grounds?.paved??[])k.draw(sRGB(0xbeb9b1),F.slab,3.431).flat(p,.034);
  treeWells(k);
  if(entry.trusses)jubileeTruss(k,frame,entry.trusses);
  return k.build();
}
