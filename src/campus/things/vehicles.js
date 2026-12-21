// Low polygon street vehicles made from lofted profiles. Four mesh rings form
// the painted sides, the next three carry the glazing and roof. Wheel treads
// are geometry, spoke and rotor detail use local coordinates on the cap.
import { FINISH as F } from './paint.js';
import { kit, WHITE, STEEL, INK, tone, sRGB } from '../architecture/kit.js';
import { both } from '../architecture/parts.js';

const rubber=sRGB(0x202224), black=sRGB(0x151820), chrome=sRGB(0xbec4c7);
const glass=sRGB(0x131f29), red=sRGB(0xa30d13), amber=sRGB(0xd9741e);
const paints=[0xe7e5dd,0xc2c6cb,0xf0ede5,0x737879,0xdfe3e5,0x405667,0x872925,0x31363f,0x45658c,0x927f72,0xe1e2e4].map(sRGB);

function wheel(k, x, y, z, r, width, side, sides) {
  const {draw}=k;
  const p=(i,s)=>{
    const a=i*2*Math.PI/sides;
    return [x+s*width/2,y+r*Math.sin(a),z+r*Math.cos(a),Math.cos(a),Math.sin(a)];
  };
  for (let j=0;j<sides;j++) {
    const front=p(j,1), next=p(j+1,1), back=p(j,-1), end=p(j+1,-1);
    draw(rubber,F.metal,.02).quad(back,front,next,end);
    if(side>=0) draw(rubber,F.hub,side===0?.42:.63).face([[x+width/2,y,z,0,0],front,next],[1,0,0]);
    if(side<=0) draw(rubber,F.hub,side===0?.42:.63).face([[x-width/2,y,z,0,0],end,back],[-1,0,0]);
  }
}

const profile=(y,x,rear,nose,bevel=.21)=>[
  [-x+bevel,y,nose], [x-bevel,y,nose],
  [x-.047,y,nose-bevel*.33], [x,y,nose-bevel],
  [x,y,rear+bevel], [x-.05,y,rear+bevel*.34],
  [x-bevel,y,rear],[-x+bevel,y,rear],
  [-x+.049,y,rear+bevel*.34],[-x,y,rear+bevel],
  [-x,y,nose-bevel],[-x+.047,y,nose-bevel*.33],
];

function loft(k,profiles) {
  let prev=null;
  for (const [ring,c,f=F.enamel] of profiles) {
    if(prev) for(let i=0;i<ring.length;i++) {
      const next=(i+1)%ring.length;
      k.draw(c,f).quad(prev[i],prev[next],ring[next],ring[i]);
    }
    prev=ring;
  }
  k.draw(profiles.at(-1)[1],F.enamel).flat(prev.map(([x,,z])=>[x,z]),prev[0][1]);
}

export function car(field,entry) {
  const k = kit(field), { box, draw, m } = k;
  const seed = Math.abs(Math.round(entry.x*876+entry.z*1217));
  const model=seed%3, hatch=model===0, suv=model===1;
  const body=entry.colour??paints[(seed*19+5)%paints.length];
  const cap=suv&&seed%5===0?black:body;
  const half=suv?.901:hatch?.804:.855;
  const head=suv?2.158:hatch?1.884:2.146;
  const back=-head;
  const high=suv?1.725:hatch?1.531:1.43;
  const belt=suv?.99:hatch?.899:.857;
  const rear=back+(suv||hatch?.17:.45);
  const roofRear=rear+(suv?.221:hatch?.3:.57), front=head-1.056;
  const nose=front-(suv?.597:.695);
  const r=suv?.352:.308;
  const width=suv?.236:.195;
  loft(k,[
    [profile(.194,half-.14,back+.137,head-.144),rubber],
    [profile(.289,half-.044,back+.035,head-.046),suv?black:tone(body,.72)],
    [profile(.455,half-.014,back,head),body],
    [profile(belt-.141,half,back+.039,head-.054),body],
    [profile(belt-.084,half-.019,back+.094,head-.117),body],
    [profile(belt,half-.047,rear,front),body],
    [profile(belt+.045,half-.051,rear+.018,front-.04,.174),black],
    [profile(high-.102,half-.182,roofRear,nose,.16),glass,F.windshield],
    [profile(high-.048,half-.24,roofRear+.087,nose-.069,.12),cap],
    [profile(high,half-.416,roofRear+.23,nose-.182,.08),cap]
  ]);
  const sideX=half-.036;
  for(const side of both) {
    const x=sideX*side;
    for(const dir of both){
      const z=dir*(head-.782);
      // Shield over the upper wheel. The lip overlaps the body side.
      for(let j=0;j<9;j++) {
        const arc=(i,radius)=>[side*(half+.027),r+Math.sin(i*Math.PI/9)*radius,z+Math.cos(i*Math.PI/9)*radius];
        draw(suv?black:tone(body,.41),F.enamel).quad(arc(j,r*.91),arc(j+1,r*.91),arc(j+1,r*1.162),arc(j,r*1.162));
      }
      wheel(k,side*(half-width*.31),r+.014,z,r,width,side,12);
    }
    // Pillars note the actual slope of each windscreen. B pillar and
    // windscreen rubber are separate from the painted corner pillars.
    for(const [z0,z1,w,c] of [[rear+.2,roofRear+.139,.105,body],[-.297,-.369,.096,black],[front-.18,nose-.135,.073,body]]) {
      const bx=side*(half-.04), tx=side*(half-.17);
      draw(c,F.enamel).quad([bx,belt,z0-w*.5],[bx,belt,z0+w*.5],[tx,high-.071,z1+w*.5],[tx,high-.071,z1-w*.5]);
    }
    draw(chrome,F.enamel).tube([x,belt+.013,rear+.182],[x,belt+.013,front-.192],.014,4);
    box(side*(half+.018),.24,0,.047,.094,(head-.79)*2-r*2.3,suv?rubber:body,F.enamel);
    for (const z of [-.151,-1.067]) box(side*(half+.017),belt-.192,z,.039,.037,.169,chrome,F.enamel);
    for (const z of [-.323,.755]) box(side*(half+.002),.375,z,.008,belt-.49,.009,black);
    box(side*(half+.073),belt+.037,front-.329,.216,.049,.069,black);
    box(side*(half+.171),belt+.072,front-.36,.172,.107,.106,cap,F.enamel);
    box(side*(half+.174),belt+.083,front-.418,.141,.078,.013,chrome,F.windshield);
    if(suv)draw(STEEL,F.enamel).tube([side*.61,high+.011,roofRear+.29],[side*.61,high+.011,nose-.22],.029);
    // Head lamps have slanted housings, white daytime strips, indicators
    // and a tucked-away fog lamp. Rear lamps wrap onto the quarter panel.
    const x0=.332*side,x1=(half-.06)*side;
    draw(chrome,F.enamel).quad([x0,belt-.342,head+.006],[x1,belt-.303,head-.052],[x1,belt-.112,head-.046],[x0,belt-.203,head+.014]);
    draw(WHITE,F.enamel).tube([x0,belt-.332,head+.016],[x1,belt-.29,head-.038],.018,5);
    box(side*(half-.14),belt-.274,head-.016,.086,.089,.09,amber,F.enamel);
    box(side*(half-.245),.31,head-.042,.182,.081,.075,black);
    box(side*(half-.254),.322,head-.006,.128,.049,.026,chrome,F.enamel);
    box(side*(half-.283),belt-.238,back+.014,.39,.142,.107,red,F.enamel);
    box(side*(half-.043),belt-.236,back+.205,.126,.131,.273,red,F.enamel);
    box(side*(half-.285),belt-.179,back-.044,.303,.033,.027,WHITE,F.enamel);
    box(side*(half-.292),.284,back+.018,.17,.038,.031,red,F.enamel);
  }
  box(0,belt-.392,head,.672,.236,.029,black);
  for(let i=0;i<3;i++)box(0,belt-.344+i*.071,head+.019,.648,.016,.016,STEEL,F.enamel);
  box(0,belt-.308,head+.034,.124,.068,.025,chrome,F.enamel);
  box(0,.226,head-.012,.787,.135,.041,black);
  for (const side of both){
    const z=side*head;
    box(0,.382,z,.457,.129,.06,WHITE,F.enamel);
    // Blue edge and anonymous marks, never a personal registration.
    box(side*.204,.389,z+side*.032,.036,.111,.008,sRGB(0x164b83));
    for (let j=-3;j<=3;j++)box(j*.043,.417,z+side*.034,.021,.057,.009,INK);
  }
  draw(black,F.enamel).tube([.0,high-.034,roofRear+.34],[0,high+.112,roofRear+.257],.015);
  m.solids.push({box:[0,0,2*half,2*head,high,0]});
  return m.build();
}

export function scooter(field,entry) {
  const k=kit(field), { m, draw, box }=k;
  const seed=Math.abs(Math.round(entry.x*451+entry.z*163));
  const c=entry.colour??paints[seed%paints.length];
  for(const z of [-.606,.594]) wheel(k,0,.241,z,.229,.124,0,10);
  box(0,.201,.124,.31,.103,.849,rubber);
  loft(k,[
    [profile(.307,.146,-.791,.142,.069),c],
    [profile(.511,.208,-.831,.173,.089),c],
    [profile(.698,.182,-.77,.101,.065),c],
    [profile(.747,.207,-.742,.097,.06),black],
    [profile(.827,.148,-.649,.033,.052),rubber]
  ]);
  loft(k,[
    [profile(.295,.142,.256,.547,.064),c],
    [profile(.573,.218,.262,.698,.081),c],
    [profile(.816,.177,.359,.666,.082),c],
    [profile(.944,.102,.433,.606,.065),c]
  ]);
  box(0,.478,.668,.16,.08,.217,c,F.enamel);
  box(0,.88,.518,.314,.192,.174,c,F.enamel);
  box(0,.93,.617,.224,.089,.032,WHITE,F.windshield);
  box(0,.556,-.82,.261,.094,.061,red,F.enamel);
  box(0,.427,-.827,.16,.103,.024,WHITE);
  for(const s of both){
    draw(STEEL,F.metal,.3).tube([s*.094,.249,.591],[s*.094,.967,.529],.021);
    draw(black,F.enamel).tube([s*.08,.972,.521],[s*.324,1.008,.444],.028);
    draw(STEEL,F.enamel).tube([s*.178,1.01,.484],[s*.283,1.218,.504],.009,4);
    box(s*.299,1.202,.507,.102,.081,.038,black,F.enamel);
    box(s*.299,1.21,.481,.089,.066,.008,chrome,F.windshield);
    draw(STEEL,F.metal,.52).tube([s*.096,.292,-.258],[s*.196,.012,-.325],.014);
  }
  draw(STEEL,F.enamel).tube([.154,.26,-.202],[.154,.251,-.775],.044,7);
  m.solids.push({box:[0,0,.565,1.733,1.1,0]});
  return m.build();
}
