// B1 is a single OSM relation. Its narrow branches are covered walks.
// Survey dimensions below are on the relation's 8.8 degree grid. An open
// strip covers the full edge of each path as the collision mesh is built
// from the midpoints of the original, unsplit footprint edges.
import { FINISH as F } from '../things/paint.js';
import { kit, rad, rect, sRGB, tone, WHITE, INK, STEEL, GLASS, STONE } from '../architecture/kit.js';
import { both, KOTA, CEMENT, drain, roofTank } from '../architecture/parts.js';
import { coping } from '../architecture/stonework.js';
import { mainForecourt } from './forecourt.js';
import { academicGarden, gardenWater } from '../architecture/academic-garden.js';

const red=sRGB(0xb64d42), deep=sRGB(0x8f3d39), sand=sRGB(0xe7d6bd);
const lino=sRGB(0xe1d4c2), rust=sRGB(0x694d40), pine=sRGB(0x1e5141);
const cyan=sRGB(0x426982), frame=sRGB(0x94958d), brass=sRGB(0xd2b889);

// Wall or grille entrance. Position the trigger in front of the door
// rather than behind a projecting sunshade or pier.
function entrance(k, portals, space, destination, title, reach=1.7){
  const [x,z]=k.world(0,.31);
  portals.push({x,z,y:0,level:0,space,destination,title,radius:reach});
}
function notice(k,x,y,z,w,h,back=pine){
  const {box,face}=k;
  box(x,y,z,w,h,.077,rust,F.timber);
  face(x,y+.04,z+.044,w-.08,h-.08,back,F.enamel);
  for(let j=0;j<4;j++){
    const a=x+(.195*j-.294)*w,b=y+(.177+(j%3)*.076)*h;
    face(a,b,z+.053,.169*w,h*.53,tone(WHITE,.84+(j%3)*.063),F.plaster,.08);
    for(const n of [1,2,3]) face(a,b+.09*h*n,z+.057,.132*w,h*.014,STEEL);
    box(a,b+.459*h,z+.059,.021,.019,.018,j%2?red:brass,F.enamel);
  }
}
function bracketSign(k,x,z,name,width){
  for(const s of both)k.box(x+s*width*.38,2.847,z,.023,.254,.024,INK,F.metal);
  k.box(x,2.47,z,width,.406,.058,INK,F.enamel);
  k.sign(name,x,2.48,z+.034,width-.02,.387,.14);
}
function vent(k,x,y){
  k.box(x,y,.069,.283,.265,.038,sand,F.cement);
  k.face(x,y+.025,.091,.234,.208,INK,F.jali);
  k.box(x,y-.011,.103,.309,.03,.097,CEMENT,F.cement);
}
function gate(k,wide){
  const {box,draw}=k;
  const h=2.235;
  box(0,.04,.025,wide+.18,h,.159,rust,F.enamel);
  k.face(0,.09,.114,wide,h-.084,tone(GLASS,.23),F.panes,1,.083);
  for(const s of both){
    box(s*(wide*.5+.023),.057,.137,.116,h,.103,frame,F.enamel);
    box(s*.044,.059,.162,.061,h-.02,.082,STEEL,F.metal,.41);
  }
  for(const y of [.072,2.226])box(0,y,.151,wide+.159,.061,.128,STEEL,F.tread);
  const gap=wide/18;
  for(let j=0;j<18;j++){
    const x=gap*(j-8.5);
    // Three sets of crossed flats on a folding channel gate.
    box(x,.124,.15,.024,2.096,.045,frame,F.metal,.42);
    if(j===8||j===17)continue;
    for(const y of [.203,.88,1.56])for(const s of both){
      const u=x+gap*.5;
      draw(s>0?frame:STEEL,F.metal,.392).quad(
        [u-s*gap*.5-.013,y,.178],[u-s*gap*.5+.013,y,.178],
        [u+s*gap*.5+.013,y+.583,.178],[u+s*gap*.5-.013,y+.583,.178]
      );
    }
  }
  box(0,.983,.195,.236,.065,.066,brass,F.metal,.18);
  box(.031,.963,.23,.091,.127,.05,STEEL,F.enamel);
  coping(k,0,.05,.209,wide+.386,.037,.45,KOTA,F.kota);
}
function labWall(k,portals,v,len,x,space,destination,title,mechanical=false){
  k.at(x,v,Math.PI*.5,()=>{
    // The photographed lower brickwork ends at the lintel. Above it a
    // band of plaster carries black mesh vents and the exposed conduit.
    const {box,face}=k;
    box(0,.044,-.178,len,2.255,.403,red,F.brick);
    box(0,2.294,-.17,len,.935,.439,sand,F.plaster,.39);
    box(0,.052,.035,len,.101,.057,tone(deep,.67),F.brick);
    box(0,2.279,.071,len,.068,.146,sand,F.cement,.38);
    box(0,2.972,.069,len,.024,.029,STONE,F.enamel);
    for(let t=3;t<len*.49;t+=3.31)for(const s of both)vent(k,t*s,2.54);
    for(const s of both)notice(k,s*2.774,1.119,.089,1.244,.783,s>0?pine:cyan);
    if(mechanical){
      gate(k,2.736);
      box(0,2.32,.159,3.303,.614,.119,INK,F.enamel);
      k.sign('mechanicalDoor',0,2.334,.225,3.272,.583,.14);
      face(-4.114,.965,.066,.832,1.152,WHITE,F.enamel);
      k.sign('labNotice',-4.114,.969,.071,.82,1.14);
    }else{
      k.door(0,.067,.081,2.852,2.219,frame,.137);
      box(0,2.363,.063,2.993,.298,.106,rust,F.timber);
      for(let i=-5;i<=5;i++)face(i*.258,2.389,.121,.212,.228,tone(GLASS,.46),F.jali);
    }
    k.solid(0,-.06,len,.31,5);
    entrance(k,portals,space,destination,title);
  });
}

// Hand-laid geometry is shared by all walks. The open side has close-set
// brick piers under a deep ivory edge beam. Lamps line up with the bays.
function passage(k,x0,x1,z0,z1,start,end,aisles='both',cuts=[]){
  const w=x1-x0, x=(x0+x1)*.5, l=z1-z0, z=(z0+z1)*.5;
  const {box,draw}=k;
  k.pass(x,z,w+.726,l+.39);
  draw(lino,F.tile).flat(rect(x,z,w,l),.057);
  const west=aisles!=='east', east=aisles!=='west';
  for(const s of both){
    const edge=x+s*(w*.5-.22);
    if(s>0?!east:!west)continue;
    box(edge,2.782,z,.437,.323,l,sand,F.plaster,.37);
    box(edge,.049,z,.382,.023,l,KOTA,F.kota,.49);
    const n=Math.max(1,Math.round((end-start)/3.39));
    for(let j=0;j<=n;j++){
      const t=start+(end-start)*j/n;
      if(cuts.some(([side,low,high])=>s===side&&t>low&&t<high))continue;
      box(edge,.043,t,.389,2.763,.394,j%3?red:tone(red,.901),F.brick);
      box(edge,.056,t,.433,.093,.437,deep,F.brick);
      // Three projecting brick courses carry the continuous lintel.
      box(edge,2.567,t,.405,.073,.481,red,F.brick);
      box(edge,2.640,t,.424,.072,.607,deep,F.brick);
      box(edge,2.712,t,.444,.070,.734,red,F.brick);
      k.solid(edge,t,.397,.407,3.08);
    }
  }
  const lamps=Math.max(1,Math.round(l/6.652));
  for(let i=0;i<lamps;i++){
    const t=z0+l*(i+.5)/lamps;
    const end=west?-1:1;
    box(x+end*w*.25,3.056,t,w*.5,.026,.028,STONE,F.enamel);
    box(x,3.023,t,.456,.062,.443,frame,F.enamel);
    box(x,3.016,t,.39,.012,.381,WHITE);
    k.downlight(x,2.983,t,.332,.503,5.82,[1,.916,.827]);
  }
}

function workshops(k,portals,start,end,connect){
  const x=52.42,z=(start+end)*.5,len=end-start;
  k.pass(x,z,12.33,len+.529);
  k.draw(tone(lino,.936),F.tile).flat(rect(x,z,11.706,len),.062);
  for(const s of both){
    const zp=z+s*(len*.5-.234);
    k.box(x,2.811,zp,11.71,.324,.427,sand,F.plaster,.376);
    for(const xp of [50.73,54.288,57.854]){
      k.box(xp,.043,zp,.381,2.793,.409,red,F.brick);
      k.solid(xp,zp,.382,.409,3.12);
    }
    k.downlight(x+s*2.858,3.032,z,1.038,.378,5.15);
  }
  k.at(58.113,z,-Math.PI*.5,()=>{
    k.solid(0,-.039,len+.39,.18,5.64);
    k.box(0,.036,.011,len+.39,3.149,.117,red,F.brick);
    k.box(0,2.739,.068,len+.401,.411,.139,sand,F.plaster,.42);
    if(connect){
      gate(k,2.871);
      k.face(0,2.338,.156,2.823,.359,INK,F.jali);
      entrance(k,portals,'workshop','workshops','Visit the workshop');
    }else{
      k.windowBay(0,.921,.084,2.942,1.553,{colour:frame,barred:true,lit:.292});
    }
  });
}


// The standing seam sheet starts beyond the narrow west service deck.
// A shallow ridge follows the long axis of the block.
function sheetRoof(k){
  const {draw,box}=k;
  const west=-25.271, east=37.269, mid=(west+east)/2, len=east-west;
  const z=277.793, half=9.854, low=15.013, high=15.426;
  const zinc=sRGB(0xaaa9a5), seam=sRGB(0xd0d1ce);
  for(const s of both){
    const v=z+s*half;
    draw(tone(zinc,s>0?1:.906),F.metal,.474).quad(
      [west,low,v],[east,low,v],[east,high,z],[west,high,z]);
    for(const x of [west,east]){
      draw(frame,F.enamel).quad([x,14.434,v],[x,14.434,z],[x,high,z],[x,low,v]);
      draw(seam,F.metal,.628).tube([x,low,v],[x,high,z],.079,5);
    }
    // Rolled gutters terminate flush with the short parapet.
    box(mid,low-.148,v,len+.137,.151,.168,frame,F.enamel);
    box(mid,low-.059,v+.092*s,len+.179,.076,.058,WHITE,F.enamel);
    for(let j=1;j<62;j++){
      const x=west+j*len/62;
      draw(tone(frame,.801),F.metal,.277).quad(
        [x-.055,low+.013,v],[x-.007,low+.013,v],
        [x-.007,high+.013,z],[x-.055,high+.013,z]);
      draw(seam,F.enamel).quad(
        [x-.009,low+.047,v],[x+.036,low+.047,v],
        [x+.036,high+.047,z],[x-.009,high+.047,z]);
    }
  }
  box(mid,high-.055,z,len+.163,.129,.29,WHITE,F.enamel);
  // Close the end of the tank platform and support the smaller equipment.
  box(-28.373,14.372,274.825,1.386,.139,4.474,KOTA,F.kota,.501);
  for(const v of [278.191,279.972,281.737])roofTank(k,-28.324,14.376,v,.704,WHITE);
  for(const v of [273.421,274.802,276.323])k.at(-28.266,v,-Math.PI*.5,()=>k.AC(0,14.561,0,1.184));
  box(-27.323,14.819,279.98,.094,.096,4.832,frame,F.enamel);
  for(const v of [278.191,279.972,281.737])box(-27.544,14.818,v,.551,.093,.089,frame,F.enamel);
}


// The camera sees the west wall of Siemens at 00:58 of clip 0021. Three
// groups of three paired casements with a narrow transom. The south row's
// ground-level pair is set over the dark doors instead of a sill.
function siemens(k,portals){
  const {at,box,face,draw}=k;
  const ivory=sRGB(0xe8dfd6);
  at(-31.311,277.822,-Math.PI*.5,()=>{
    box(0,.016,-.253,19.734,14.887,.584,ivory,F.plaster,.304);
    box(0,.023,.049,19.772,.413,.095,CEMENT,F.kota,.465);
    coping(k,0,14.849,-.12,19.889,.12,.589,WHITE,F.plaster);
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){
      const x=-3.934+i*2.296,y=j*4.18;
      const door=j===0&&i===2;
      box(x,door?.094:y+1.002,.11,1.482,door?3.548:2.648,.14,WHITE,F.plaster,.228);
      face(x,y+2.811,.189,1.197,.753,tone(GLASS,.523),F.panes,2,.177);
      face(x,y+2.74,.191,1.451,.079,tone(frame,.761));
      if(!door)face(x,y+1.083,.191,1.216,1.601,tone(GLASS,.874),F.panes,1,.257);
      box(x,door?2.786:y+1.059,.194,.073,door?.812:2.506,.06,ivory,F.enamel);
      if(!door)box(x,y+.941,.198,1.616,.075,.264,WHITE,F.cement);
    }
    const sx=6.111;
    box(sx,8.357,.104,6.265,3.736,.152,frame,F.metal);
    k.sign('siemensName',sx,8.377,.188,6.209,3.68);
    box(sx,4.163,.092,6.231,3.768,.157,deep,F.metal);
    k.sign('siemensGraphic',sx,4.197,.179,6.155,3.688);
    for(const x of [3.306,8.938])for(const y of [4.376,7.719,8.528,11.894])box(x,y,.185,.086,.079,.044,STEEL,F.metal);
    at(.631,.097,0,()=>{
      k.door(0,.063,.098,2.154,2.467,INK,.093);
      draw(KOTA,F.kota,.683).flat(rect(0,4.562,2.66,9.052),.042);
      for(const s of both){
        box(s*1.384,.025,4.562,.118,.075,8.995,CEMENT,F.cement);
        for(const z of [1.074,4.627,8.418]){
          draw(INK,F.metal).post(s*1.432,z,.045,.045,.068,.803,6);
          box(s*1.432,.717,z,.106,.031,.117,WHITE,F.lamp,.682);
          k.post(s*1.432,z,.057,.821);
        }
      }
      box(0,2.656,.198,1.258,.077,.334,STEEL,F.metal);
      k.downlight(0,2.609,.301,1.139,.348,3.646);
      entrance(k,portals,'siemens','siemens','Visit the Siemens Centre',2.553);
    });
  });
  // A row of grade-mounted heat exchangers runs along the south side.
  for(let i=0;i<12;i++){
    const x=-25.852+i*3.735;
    if(i===3||i===7)continue;
    for(const s of both){
      box(x+s*.417,.008,288.704,.144,.169,.721,KOTA,F.cement);
      k.AC(x,s>0?.173:.747,288.376,1.071);
    }
    box(x,.126,288.586,1.158,.078,.658,frame,F.metal);
    box(x+.57,.257,288.349,.092,1.064,.087,STEEL,F.metal);
    k.solid(x,288.676,1.155,.696,1.333);
  }
  sheetRoof(k);
  // The light blue link is high enough to leave the grass passage open.
  const x=24.258;
  at(x,288.174,0,()=>{
    box(0,8.838,-.144,2.936,2.992,.329,deep,F.brick);
    k.door(0,8.975,.046,2.257,2.619,frame,.159);
  });
  box(x,8.689,293.312,2.729,.26,11.502,frame,F.metal);
  box(x,8.933,293.312,2.641,.06,11.483,STONE,F.kota,.498);
  for(const s of both){
    box(x+s*1.298,8.936,293.312,.122,1.154,11.499,cyan,F.enamel);
    box(x+s*1.298,10.083,293.31,.158,.066,11.503,STEEL,F.metal);
    for(let j=0;j<7;j++)box(x+s*1.338,8.857,287.742+1.827*j,.12,1.207,.08,tone(cyan,1.19),F.enamel);
  }
}

function pairedLab(k,x,z,width,shift){
  k.at(x,z,-Math.PI*.5,()=>{
    const {box,face}=k;
    // Low west elevations. The run of projecting white sunshades and
    // wire guards is visible looking along the lawn at 06:26 in the tour.
    const bay=width/5;
    for(let i=0;i<5;i++){
      const u=bay*(i-2);
      box(u,.393,.011,bay-.473,3.983,.048,red,F.brick);
      face(u,1.021,.064,bay-.696,1.722,GLASS,F.panes,-1,.146);
      box(u,2.759,.283,bay-.421,.138,.622,sand,F.cement,.436);
      box(u,.923,.124,bay-.641,.109,.335,CEMENT,F.cement,.572);
      box(u,1.023,.076,.047,1.738,.067,frame,F.enamel);
      if((i+shift)%2===0){
        k.AC(u+.218,2.918,.136,1.017);
        box(u+.779,2.921,.142,.059,.873,.061,WHITE,F.enamel);
      }
    }
    drain(k,4.897,4.871,.18,STONE);
    drain(k,-4.937,4.847,.19,frame);
    k.draw(sRGB(0xa19e97),F.kota,.813).flat(rect(0,1.099,width+1.044,1.996),.026);
  });
}

function endDoor(k,portals,x,z,angle,electrical){
  k.at(x,z,angle,()=>{
    k.box(0,.041,-.119,4.071,3.091,.347,red,F.brick);
    k.box(0,2.329,.069,4.073,.82,.172,sand,F.plaster,.42);
    k.door(0,.064,.052,2.12,2.237,frame,.29);
    k.solid(0,-.039,4.017,.167,4.2);
    if(electrical)entrance(k,portals,'electrical','electrical','Visit Electrical Engineering');
  });
}

function sideLink(k,portals,z,x,width,space,dest,title){
  // Two short lateral arms meet AB Block and Siemens where the central
  // covered walk shifts east of their front walls.
  const far=41.927, mid=(far+x)*.5, run=far-x;
  k.pass(mid,z,run+.846,width+.783);
  k.draw(lino,F.tile).flat(rect(mid,z,run+.333,width-.027),.061);
  for(const s of both){
    const v=z+s*(width/2-.189);
    k.box(mid,2.758,v,run+.386,.389,.412,sand,F.plaster,.387);
    k.box(far-.418,.057,v,.426,2.823,.404,red,F.brick);
    k.solid(far-.418,v,.426,.404,3.016);
  }
  k.downlight(mid,3.019,z,.394,.497,6.218);
  k.at(x+.49,z,Math.PI*.5,()=>{
    k.box(0,.043,-.133,width,3.139,.343,red,F.brick);
    k.door(0,.069,.059,2.362,2.412,frame,.152);
    k.solid(0,-.072,width,.259,3.798);
    entrance(k,portals,space,dest,title,2.01);
  });
}

// The main entrance sits behind the tapered crest support. The local
// forecourt panorama shows the glass wall, its unusually high transoms and
// two outer brick piers. Leave a route on either side of the support.
function entranceHall(k,portals){
  mainForecourt(k);
  const {at,box,draw,face}=k;
  at(51.812,4.92,Math.PI,()=>{
    const dark=sRGB(0x3f4243);
    draw(KOTA,F.kota,.512).flat(rect(0,2.391,9.887,5.042),.058);
    box(0,.059,-.035,9.901,3.944,.21,dark,F.enamel);
    face(0,.171,.111,9.592,3.61,tone(GLASS,.744),F.panes,2,.447);
    for(let j=-5;j<=5;j++)box(j*.939,.097,.131,.048,3.771,.079,frame,F.metal);
    for(const y of [.14,.982,2.611,3.278,3.823])box(0,y,.129,9.521,.061,.076,dark,F.enamel);
    for(const s of both){
      box(s*4.689,.063,.227,.48,3.969,.771,deep,F.brick);
      box(s*4.681,.055,.248,.511,.234,.761,KOTA,F.kota,.512);
      box(s*4.663,3.685,.253,.572,.324,.799,sand,F.cement,.452);
      at(s*2.795,.158,0,()=>{
        k.door(0,.105,.011,2.862,2.544,dark,.462);
        coping(k,0,.058,.265,3.121,.054,.54,KOTA,F.tread);
        draw(tone(STONE,.44),F.tread,.36).flat(rect(0,1.154,1.693,.89),.063);
        k.downlight(0,3.924,1.536,1.343,.634,5.802);
        entrance(k,portals,'lobby','main-building','Enter the main building',2.153);
      });
      // Dark bronze ties and the folded return of the large blue board.
      box(s*4.946,3.297,4.874,.074,1.869,.161,STEEL,F.alloy);
      box(s*3.112,4.258,4.693,.166,.877,.149,dark,F.enamel);
      draw(STEEL,F.alloy,.237).tube([s*3.112,4.279,3.674],[s*3.112,5.055,4.658],.034,5);
    }
    box(0,3.287,4.918,9.906,.037,.107,STEEL,F.alloy);
    box(0,5.1,4.918,9.958,.083,.151,frame,F.metal);
  });
}

export function academicLinks(field,condensers=[]){
  const k=kit(field), portals=[];
  let crossing;
  for(const {x,y,z,turn} of condensers)
    k.at(x,z,turn,()=>k.AC(0,y,0,.934));
  k.at(0,0,-rad(8.8),()=>{
    entranceHall(k,portals);
    crossing=academicGarden(k);
    // Main block to Electrical. The shorter covered spur on its east
    // stops in the courtyard. Leave both ends free of surrogate walls.
    passage(k,42.762,47.344,26.25,69.764,28.219,68.161);
    passage(k,83.212,87.649,26.028,43.565,27.136,43.225);
    endDoor(k,portals,45.051,26.975,0,false);
    endDoor(k,portals,45.061,69.114,Math.PI,true);
    endDoor(k,portals,85.432,27.012,0,false);
    endDoor(k,portals,44.993,91.192,0,true);
    bracketSign(k,44.992,93.392,'electricalArrow',2.773);
    k.at(44.992,66.431,Math.PI,()=>bracketSign(k,0,0,'electricalArrow',2.773));
    // South of Electrical, the covered section is one uninterrupted
    // passage all the way to the east doorway of the Siemens block.
    passage(k,42.779,46.986,90.409,109.075,91.994,107.226);
    passage(k,42.414,46.762,108.893,127.316,110.022,126.11,'east',[[1,118.15,123.72]]);
    passage(k,42.451,46.679,127.383,146.862,128.818,145.162);
    passage(k,42.334,46.727,146.861,165.338,147.981,164.558,'east',[[1,155.19,161.46]]);
    passage(k,42.656,46.641,165.398,184.831,166.811,183.211);
    passage(k,42.268,46.522,184.842,203.027,185.915,197.464,'east');
    passage(k,41.69,46.4,203.063,281.366,203.816,281.072,'both',[[-1,231.22,236.034],[-1,276.122,282.014]]);
    labWall(k,portals,118.122,18.424,43.392,'mechanical','mechanical','Visit Mechanical Engineering',true);
    labWall(k,portals,156.083,18.426,43.201,'civil','civil','Visit Civil Engineering');
    labWall(k,portals,193.951,18.115,43.154,'mechanics','applied-mechanics','Visit Applied Mechanics');
    bracketSign(k,44.967,120.878,'mechanicalArrow',2.719);
    workshops(k,portals,118.55,123.316,true);
    workshops(k,portals,155.655,161.097,false);
    // Short blank return in front of the southern workshop wall.
    k.solid(46.412,200.307,.313,4.929,5.333);
    sideLink(k,portals,233.574,36.451,3.914,'energy','energy','Visit Energy Science');
    sideLink(k,portals,278.984,37.196,4.706,'siemens','siemens','Visit the Siemens Centre');
    for(const [x,z,w,i] of [[-40.398,118.155,18.312,0],[-40.167,156.065,18.356,1],[-39.648,193.865,18.13,2],[-23.68,232.386,19.699,3]])pairedLab(k,x,z,w,i);
    siemens(k,portals);
  });
  const g=k.build();
  g.add(gardenWater(field));
  g.userData.elevated=crossing;
  g.userData.entrances=portals;
  return g;
}
