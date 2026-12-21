// The photographed tiers remain as historical context. The December
// 2026 campus update closes the entire area. A temporary barrier surrounds
// the old surveyed envelope without assuming the final shape of the work.
import features from '../data/things.json';
import { kit, WHITE, INK, STEEL, STONE, rad, sRGB, tone } from '../architecture/kit.js';
import { FINISH as F } from '../things/paint.js';
import { CEMENT, TIMBER, both, railing, plaques } from '../architecture/parts.js';

const plan=features.things.find(t=>t.kind==='theatrePlan');
const sand=sRGB(0xc4ab89);
const pink=sRGB(0xc98571), plaster=sRGB(0xe0dcd0);
const coord=(angle,r)=>[plan.centre[0]+Math.sin(rad(angle))*r,plan.centre[1]-Math.cos(rad(angle))*r];
const atY=([x,z],y)=>[x,y,z];

// The old concrete platform remains underneath the works. No event
// lighting or performance rig is installed in this construction scene.
function platform(k) {
  const [a,b]=plan.truss;
  k.draw(CEMENT,F.cement,.49).prism(plan.stage,.012,.573);
  k.draw(STONE,F.slab,-2.64).flat(plan.stage,.583);
  k.at((a[0]+b[0])*.5,(a[1]+b[1])*.5,Math.atan2(b[1]-a[1],a[0]-b[0]),()=>{
    approach(k);
    scaffold(k,-2.177,-1.281,.589,6);
    scaffold(k,4.774,-15.53,.589,3);
    for(let i=0;i<4;i++){
      for(let j=0;j<4;j++){
        k.box(3.249,.586+i*.111,-8.294+.381*j,3.843,.102,.352,
          tone(sRGB(0x998465),.77+.063*((i+3*j)%4)),F.timber);
      }
    }
    for(let j=0;j<7;j++){
      const z=-12.179+j*.084;
      k.draw(j%2?STEEL:INK,F.metal).tube([-6.168,.669,z],[-.741-j*.104,.669,z],.038,6);
    }
  });
}

// A low ramp with three silver rails is visible on the old platform in
// both local theatre panoramas. It stays behind the works perimeter.
function approach(k) {
  const {draw,box}=k;
  const back=.436,front=5.51,width=2.912;
  const y=t=>.589-t*.546;
  const p=(sign,t,h=0)=>[sign*width*.5,y(t)+h,back+(front-back)*t];
  draw(STONE,F.slab,-1.727).quad(p(-1,0),p(1,0),p(1,1),p(-1,1));
  for(const s of both){
    const u=s*width*.5;
    draw(CEMENT,F.cement,.638).quad([u,.03,back],[u,.03,front],p(s,1),p(s,0));
    for(let j=0;j<5;j++){
      const t=j/4,v=back+t*(front-back);
      box(u,y(t)-.015,v,.112,.044,.143,STEEL,F.metal,.422);
      draw(STEEL,F.metal,.272).post(u,v,.024,.025,y(t),y(t)+.881,6);
    }
    for(const h of [.288,.568,.881])draw(STEEL,F.metal,.332).tube(p(s,0,h),p(s,1,h),h>.8?.037:.021,6);
    draw(STEEL,F.metal,.344).tube(p(s,0,.881),[u,1.47,back-.321],.037,6);
  }
  box(0,.572,.389,width,.029,.125,TIMBER,F.tread);
}

// Movable materials give scale to the work in progress. They occupy only
// the fenced apron, away from the public approach and neighbouring paths.
function deliveries(k){
  const {box,draw,at}=k;
  at(134.18,115.012,.097,()=>{
    for(const x of [-1.149,0,1.124])box(x,.044,0,.128,.132,1.214,TIMBER,F.timber);
    for(let j=0;j<5;j++)box(0,.173,.222*(j-2),3.193,.04,.197,TIMBER,F.timber);
    for(let i=0;i<7;i++){
      const w=3.01-.032*Math.sin(i*27.1),h=.212+.086*i;
      box(0,h,0,w,.077,1.027,tone(plaster,.937+.053*Math.sin(i)),F.cement,.227);
      box(0,h+.071,0,w+.01,.012,1.036,STONE,F.cement,.583);
    }
    for(const x of [-1.069,1.069]){
      for(const z of [-.526,.526])box(x,.153,z,.052,.657,.023,INK,F.enamel);
      box(x,.812,0,.052,.025,1.083,INK,F.enamel);
      box(x,.468,-.546,.071,.091,.03,STEEL,F.metal,.385);
    }
    for(const u of [-1.536,1.582])box(u,.048,1.368,.142,.197,.714,TIMBER,F.timber);
    for(let j=0;j<9;j++){
      const z=1.368+.114*((j%5)-2)+(j<5?0:.057);
      const y=j<5?.296:.394;
      const x=2.328+.119*Math.sin(j*6.664);
      draw(j%3===1?STEEL:INK,F.metal,.482).tube([-x,y,z],[x,y,z],.052,6);
    }
  });
}

// Two steel-framed leaves behind a continuous barrier collider. Hinges,
// base plates and the paint stop short of the bilingual works notice.
function worksEntrance(k,span){
  const {box,draw}=k;
  const iron=sRGB(0x454749), caution=sRGB(0xd6a42b);
  for(const s of both){
    const edge=span*s;
    box(edge,.119,.056,.091,2.018,.115,iron,F.metal,.418);
    box(.038*s,.135,.062,.067,1.936,.106,iron,F.metal,.36);
    for(const y of [.314,1.658]){
      box(edge-s*.111,y,.135,.337,.119,.027,iron,F.metal,.543);
      draw(STEEL,F.metal,.353).post(edge,.154,.035,.036,y-.032,y+.157,7);
      for(const u of [-.218,-.161])box(edge+s*u,y+.043,.161,.026,.035,.023,STONE,F.metal);
    }
    const x=edge*.5,w=span-.172;
    box(x,.163,.082,w,.208,.037,INK,F.enamel);
    for(let j=0;j<8;j++){
      const u=x-w*.5+.164+j*(w-.218)/8;
      draw(caution,F.enamel,.516).quad([u-.135,.168,.106],[u-.014,.168,.106],[u+.099,.364,.106],[u-.018,.364,.106]);
    }
    for(const y of [.731,1.421])for(let i=1;i<6;i++){
      const v=span*s*i/6;
      box(v,y,.046,.029,.028,.029,STEEL,F.metal,.25);
    }
    box(s*.131,.917,.132,.151,.134,.046,iron,F.enamel);
  }
  box(.043,.963,.178,.661,.048,.061,STEEL,F.metal,.232);
  box(.115,.862,.197,.086,.086,.063,STONE,F.enamel);
  draw(steelLock,F.metal).tube([.094,.923,.182],[.094,.988,.182],.008,5);
  draw(steelLock,F.metal).tube([.14,.923,.182],[.14,.988,.182],.008,5);
}
const steelLock=sRGB(0xae9d81);

function scaffold(k,x,z,y,n) {
  const section=2.163, w=section*n, steel=sRGB(0x81776d);
  k.at(x,z,0,()=>{
    for(const side of both){
      const at=side*.554;
      for(let i=0;i<=n;i++){
        const u=-w*.5+section*i, h=(i%2?4.631:4.892);
        k.box(u,y,at,.313,.076,.249,STONE,F.cement);
        k.draw(steel,F.metal).post(u,at,.035,.035,y+.049,y+h,7);
        for(const level of [.353,2.089,3.955]){
          k.draw(INK,F.metal).post(u,at,.055,.055,y+level-.059,y+level+.061,6);
          if(side===1)k.draw(STEEL,F.metal).tube([u,y+level,-.656],[u,y+level,.65],.028,5);
        }
        if(i<n)for(const a of both)k.draw(steel,F.metal).tube(
          [u,y+(i%2?.333:2.119)+.896*(1-a),at+.045*side],
          [u+section,y+(i%2?.333:2.119)+.896*(1+a),at+.045*side],.023,5);
      }
      for(const h of [.353,2.089,3.955,4.462])
        k.draw(STEEL,F.metal).tube([-w*.5-.125,y+h,at],[w*.5+.124,y+h,at],.034,6);
    }
    for(const level of [2.121,3.986])for(let i=0;i<3;i++)
      k.box(0,y+level,(i-1)*.288,w-.161,.081,.277,sRGB(0xb99368),F.timber);
  });
}

function worksFence(k) {
  const fence=plan.fence;
  const blue=sRGB(0x426875), steel=sRGB(0x6b7375);
  for(let i=0;i<fence.length;i++){
    const [ax,az]=fence[i],[bx,bz]=fence[(i+1)%fence.length];
    const length=Math.hypot(bx-ax,bz-az), count=Math.ceil(length/2.757), span=length/count;
    k.at((ax+bx)/2,(az+bz)/2,Math.PI-Math.atan2(bz-az,bx-ax),()=>{
      k.solid(0,0,length+.096,.198,2.297);
      k.box(0,.078,0,length,.047,.075,steel,F.metal);
      k.box(0,2.021,0,length,.047,.075,steel,F.metal);
      for(let j=0;j<count;j++){
        const edge=-length*.5+span*j, x=edge+span*.5;
        k.box(edge,.042,0,.212,.166,.561,STONE,F.granite);
        k.draw(steel,F.metal).post(edge,0,.039,.039,.19,2.127,6);
        const panel=i===1||i===8||(i+j)%4===0;
        if(panel){
          k.box(x,.102,0,span-.05,1.923,.039,tone(blue,.89+.062*((j+i)%4)),F.metal,.522);
          for(let m=1;m<9;m++)k.box(edge+span*m/9,.103,.022,.036,1.921,.033,blue,F.metal);
          k.box(x,.483,.048,span-.046,.073,.015,WHITE,F.enamel);
        } else {
          k.face(x,.114,.002,span-.061,1.917,steel,F.net,.069);
          k.box(x,.987,.017,span-.051,.066,.069,sRGB(0xcc9731),F.enamel);
        }
      }
      if(i===1)worksEntrance(k,span);
      if(i===1||i===5||i===8||i===15){
        const x=i===1?-1.233:0;
        plaques(k,x,.889,.133,2.194,.973,'oatWorks',INK,i===1);
        if(i===1){
          k.box(x,1.98,.163,1.478,.077,.332,INK,F.metal,.217);
          k.downlight(x,1.934,.268,1.404,.184,2.962,[1,.938,.788]);
        }
        for(const side of both)for(const v of [.932,1.817])
          k.box(x+side*1.051,v,.226,.025,.026,.019,steel,F.metal);
      }
    });
  }
}

function booth(k,bearing) {
  const [x,z]=coord(bearing,43.2);
  const {at,box,draw,solid} = k;
  at(x,z,-rad(bearing),()=>{
    const y=7.35;
    // Pink masonry surrounds the two entry tunnels. Slats above, pipe
    // rails folded around the top. Keep the steps through the middle open.
    for(const s of both) {
      box(2.051*s,y,0,.389,3.076,8.282,pink,F.plaster,.434);
      box(2.051*s,y+3.063,0,.477,.129,8.51,plaster,F.tread);
      solid(2.051*s,0,.377,8.145,9.562);
      railing(k,s*2.06,-4.13,s*2.06,4.142,y+3.177,.723,STEEL);
      for(const t of both) draw(STEEL,F.enamel).post(2.06*s,3.918*t,.045,.045,y+3.159,y+4.391,7);
    }
    box(0,y+2.688,3.524,4.423,.423,1.119,pink,F.plaster,.268);
    box(0,y+2.699,-3.628,4.506,.412,1.008,pink,F.plaster,.25);
    for(let j=0;j<14;j++)box(0,y+4.217,-4.001+j*.626,4.791,.087,.244,STEEL,F.enamel);
    for(const side of both)box(2.068*side,y+4.132,0,.114,.101,8.819,STEEL,F.metal,.078);

  });
}

function tiers(k) {
  const { inner,outer,from,to,rows,rise }=plan;
  const { draw, solid }=k;
  const step=(outer-inner)/rows;
  // Preserve the stepped profile of the two historical aisles.
  const edges=[54,58,62,66,70,73,75,78,80,83,87,91,95,99,103,107,111,115,118,120,123,125,128,132,136,140,144];
  const aisle=a=>a===75 || a===120;
  const arcStep=(a,b,r0,r1,y0,y1,shade)=>{
    const p=coord(a,r0), q=coord(b,r0), r=coord(b,r1), s=coord(a,r1);
    const phase=r0*rad(a-from);
    draw(tone(shade,.78),F.tread).quad(atY(q,y0),atY(p,y0),atY(p,y1),atY(q,y1),phase,0);
    draw(shade,F.tread).quad(atY(p,y1),atY(q,y1),atY(r,y1),atY(s,y1),phase,0);
    draw(tone(shade,1.235),F.tread).quad(atY(p,y1-.042),atY(q,y1-.042),atY(q,y1-.002),atY(p,y1-.002),phase,.17);
  };
  for(let i=0;i<edges.length-1;i++){
    const a=edges[i], b=edges[i+1];
    // Construction closes all the treads. Enclose the wedge between
    // adjacent chords with one oriented volume. The exterior boundaries
    // and railings still have their own colliders, including the aisles.
    const angle=(a+b)*.5, half=rad(b-a)*.5, back=outer*Math.cos(half);
    const front=inner*Math.cos(half), centre=coord(angle,(front+back)*.5);
    solid(...centre,2*outer*Math.sin(half)+.016,back-front+.012,rows*rise,-rad(angle));
    for(let j=0;j<rows;j++){
      const r0=inner+step*j, r1=r0+step;
      const p=.814+.112*Math.sin(j*7.22)+.034*Math.cos(a*4.445);
      const shade=tone(CEMENT,p);
      if(aisle(a)) {
        arcStep(a,b,r0,(r0+r1)/2,j*rise,(j+.5)*rise,tone(shade,1.102));
        arcStep(a,b,(r0+r1)/2,r1,(j+.5)*rise,(j+1)*rise,tone(shade,1.132));
      }else arcStep(a,b,r0,r1,j*rise,(j+1)*rise,shade);
    }
    const [p,q]=[coord(a,outer),coord(b,outer)];
    draw(sand,F.cement,.684).quad(atY(p,.013),atY(q,.013),atY(q,8.),atY(p,8.));
    draw(plaster,F.tread).wall(...p,...q,7.879,8.055,.241);
    draw(tone(sand,.685),F.cement,.673).wall(...p,...q,.061,.382,.139);
    const u=rad(a);
    k.at(...p,-u,()=>{
      k.box(0,.068,-.036,.069,7.858,.126,tone(sand,.742),F.cement,.513);
      if(i%5===2){
        draw(STONE,F.metal,.579).post(.184,-.127,.072,.072,.226,8.011,6);
        for(const y of [.856,3.412,6.992])k.box(.184,y,-.125,.184,.04,.208,STEEL,F.metal);
      }
    });
    railing(k,...p,...q,8.049,.923,STEEL);
    // Guard across the pit. Handrails stop short of each stair entrance.
    if(!aisle(a)) {
      const [x,z]=coord((a+b)/2,inner-.765);
      const u=coord(a,inner-.765),v=coord(b,inner-.765);
      railing(k,...u,...v,.075,.961,WHITE,true);
      solid(x,z,Math.hypot(u[0]-v[0],u[1]-v[1]),.044,1.04,-rad((a+b)/2));
    }
    const [x,z]=coord((a+b)/2,outer-.042);
    solid(x,z,Math.hypot(p[0]-q[0],p[1]-q[1])+.042,.137,8.91,-rad((a+b)/2));
  }
  // No seat anchors while the OAT is a work site.
  for(const a of [from,to]){
    const p=coord(a,inner),q=coord(a,outer), direction=a===from?-1:1;
    const offset=(v,n)=>[v[0]+Math.cos(rad(a))*n*direction,v[1]+Math.sin(rad(a))*n*direction];
    const lo=.857,hi=8.614;
    for(const n of [0,.404])draw(plaster,F.cement,.538).quad(atY(offset(p,n),.018),atY(offset(q,n),.018),atY(offset(q,n),hi),atY(offset(p,n),lo));
    draw(WHITE,F.tread).quad(atY(p,lo),atY(q,hi),atY(offset(q,.404),hi),atY(offset(p,.404),lo));
    const [x,z]=offset(coord(a,(inner+outer)/2),.202);
    solid(x,z,.388,outer-inner,8.615,-rad(a));
  }
  for (const a of [76.5,121.5])booth(k,a);
}

export function theatre(field) {
  const k=kit(field);
  k.draw(sRGB(0xb6ad97),F.footpath,.057).flat(plan.clear,.032);
  tiers(k);
  platform(k);
  deliveries(k);
  worksFence(k);
  return k.build();
}
