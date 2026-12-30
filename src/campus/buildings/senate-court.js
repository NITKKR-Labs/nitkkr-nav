// The island and the shallow ochre bowl sit in front of the Senate Hall letters.
import {FINISH as F} from '../things/paint.js';
import {senateBasin,senateOutline} from '../architecture/senate-layout.js';
import {sRGB,tone,INK,STEEL,STONE} from '../architecture/kit.js';
import {shoot} from '../architecture/sprig.js';
import {inset} from './plain.js';
import {mulberry} from '../../lib/noise.js';

const coping=sRGB(0x98cfc7), mint=sRGB(0x6ba99d), old=sRGB(0x537d70);
const hedge=sRGB(0x8b9d37), turf=sRGB(0x658539), cement=sRGB(0xc9a894);
const edge=[
  [118.44,-21.33],[119.05,-22.01],[119.86,-22.43],[120.84,-22.57],
  [122.61,-22.31],[124.26,-21.64],[125.78,-20.49],[127.12,-18.93],
  [128.09,-16.99],[128.42,-14.53],[128.45,-10.11],[128.25,-8.61],
  [127.48,-7.44],[125.82,-6.58],[123.06,-5.92],[120.06,-5.49],
  [119.01,-5.67],[118.86,-6.21],[119.32,-8.44],[119.49,-11.78],
  [119.34,-15.04],[118.91,-18.26],[118.29,-20.43]
];
const point=([x,z],y)=>[x,y,z];
function join(m,a,y,b,h){
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length;
    if(m.finish!==F.leaf){
      m.quad(point(a[i],y),point(a[j],y),point(b[j],h),point(b[i],h));
      continue;
    }
    // Follow the curves of the clipped beds. Use identical stations on
    // each shoulder so the two edges still meet as one is pressed down.
    const n=Math.ceil(Math.hypot(edge[i][0]-edge[j][0],edge[i][1]-edge[j][1])/.328);
    const at=(r,k,t)=>[r[i][0]+t*(r[j][0]-r[i][0]),k,r[i][1]+t*(r[j][1]-r[i][1])];
    for(let s=0;s<n;s++)m.quad(at(a,y,s/n),at(a,y,(s+1)/n),at(b,h,(s+1)/n),at(b,h,s/n));
  }
}

function island(k,lite){
  const {draw}=k,random=mulberry(91713);
  const foot=inset(edge,.161),inner=inset(edge,.537);
  join(draw(cement,F.plaster,.45),edge,.008,edge,.226);
  join(draw(tone(cement,1.14),F.kota,.412),edge,.226,foot,.226);
  draw(turf,F.lawn,.227).flat(foot,.183,[senateOutline(.148)]);
  // Low clipped border. Leaves soften the two shoulders without
  // making the fountain disappear behind an opaque green box.
  const a=inset(edge,.253),b=inset(edge,.458);
  join(draw(tone(hedge,.61),F.leaf,0,-24.177),foot,.215,a,.397);
  join(draw(hedge,F.leaf,0,-24.177),a,.397,b,.397);
  join(draw(tone(hedge,.729),F.leaf,0,-24.177),b,.397,inner,.177);
  const m=draw(hedge,F.leaf,0,-24.177);
  for(let i=0;i<a.length;i++){
    const [x,z]=a[i],[u,v]=a[(i+1)%a.length];
    const length=Math.hypot(u-x,v-z);
    k.at((x+u)*.5,(z+v)*.5,Math.atan2(z-v,u-x),()=>m.planting(0,.177,0,length,.33,.31));
    const n=Math.ceil(length/(lite?.421:.204));
    for(let j=0;j<n;j++){
      const f=(j+random())/n;
      shoot(m,[x+(u-x)*f,.287+.044*random(),z+(v-z)*f],
        random()*6.28,.442+.459*random(),.189+.124*random(),tone(hedge,.59+.72*random()),random);
    }
  }
  for(const [x,z] of [[121.22,-20.26],[121.08,-7.35]]){
    draw(sRGB(0x81633f),F.cement,.38).post(x,z,.359,.374,.174,.19,12);
    const leaves=draw(turf,F.leaf,0,-24.178);
    m.planting(x,.178,z,.952,.952,.612,'shrub');
    for(let i=0;i<(lite?29:72);i++){
      const a=i*2.39996,t=random()*.492,y=.178+.417*random();
      shoot(leaves,[x+t*Math.cos(a),y,z+t*Math.sin(a)],a,.219+.72*random(),
        .426+.28*random(),tone(turf,.392+.36*random()+y*.86),random);
    }
  }
}

function bowl(k){
  const {u,v,wall,lip}=senateBasin;
  const inWall=senateOutline(-.021),outWall=senateOutline(wall);
  const inLip=senateOutline(-.052),outLip=senateOutline(lip);
  // A buried concrete bed excludes grass from partially wet map cells.
  // It stays below the physical floor and adds no raised support.
  k.draw(old,F.cement,.428).flat(outWall,-.006);
  // Only the coping and the fittings stand above the shallow floor.
  // Individual segments keep the curved banks and both necks open.
  const rim=senateOutline((lip-.052)*.5);
  for(let i=0;i<rim.length;i++){
    const [x,z]=rim[i],[a,b]=rim[(i+1)%rim.length];
    k.solid((x+a)*.5,(z+b)*.5,Math.hypot(a-x,b-z)+.018,lip+.049,.741,Math.atan2(z-b,a-x));
  }
  // Slight overhang, darker tide mark and a separate top bevel. Run
  // each strip around the whole outline to avoid overlap on the bends.
  join(k.draw(old,F.cement,.428),inWall,.005,inWall,.208);
  join(k.draw(tone(mint,.784),F.plaster,.41),inWall,.208,inWall,.687);
  join(k.draw(mint,F.plaster,.452),outWall,.123,outWall,.684);
  join(k.draw(old,F.cement,.284),outWall,.644,outLip,.673);
  join(k.draw(mint,F.cement,.386),outLip,.673,outLip,.741);
  join(k.draw(mint,F.cement,.386),inLip,.663,inLip,.741);
  join(k.draw(old,F.cement,.33),inLip,.663,inWall,.636);
  join(k.draw(coping,F.cement,.361),inLip,.741,outLip,.741);
  // A shallow submerged intake and eight radial brass spray heads.
  const pump=sRGB(0x534941),brass=sRGB(0x94714d);
  k.post(u,v,.327,.283);
  k.draw(pump,F.metal,.54).post(u,v,.413,.346,.005,.181,16);
  k.draw(INK,F.metal,.41).post(u,v,.302,.308,.18,.211,16);
  k.draw(brass,F.metal,.55).post(u,v,.067,.049,.19,.293,10);
  k.draw(INK,F.metal).post(u,v,.032,.03,.293,.298,9);
  for(let j=0;j<8;j++){
    const a=j*Math.PI/4,x=u+.223*Math.cos(a),z=v+.223*Math.sin(a);
    k.draw(STEEL,F.alloy,.33).post(x,z,.047,.044,.205,.248,7);
    k.draw(brass,F.metal,.604).post(x,z,.037,.029,.247,.291,8);
    k.draw(INK,F.metal).post(x,z,.019,.019,.29,.294,7);
  }
  for(const s of [-1,1]){
    // Chamfer the leading edge of each drain. A vertical edge here
    // leaves too little room to step up before reaching the end wall.
    const z=v+s*4.176;
    k.at(u,z-s*.222,s*Math.PI*.5,()=>{
      const a=-.239,b=.239,len=.284,top=.179,low=.012;
      k.solid(len*.5,0,len,b-a,top).lowEnd=low;
      const face=k.draw(STONE,F.cement,.412);
      face.quad([0,top,a],[0,top,b],[len,low,b],[len,low,a]);
      face.quad([0,0,b],[len,0,b],[len,low,b],[0,top,b]);
      face.quad([len,0,a],[0,0,a],[0,top,a],[len,low,a]);
    });
    k.solid(u,z,.481,.449,.198);
    k.box(u,.005,z,.481,.17,.449,STONE,F.cement,.412);
    k.box(u,.167,z,.483,.022,.451,INK,F.alloy,.22);
    for(let j=-2;j<=2;j++)k.box(u+j*.085,.187,z,.037,.011,.417,STEEL,F.metal);
  }
}

export function senateCourt(k,lite){
  const paving=[[106.32,-14.57],[110.61,-19.52],[115.9,-25.38],[120.327,-29.66],
    [121.084,-31.14],[121.43,-29.83],[122.4,-28.842],[123.95,-28.19],
    [126.78,-27.917],[130.049,-27.684],[133.346,-26.058],
    [135.71,-20.91],[139.02,-19.37],[139.18,-7.47],
    [136.18,-5.65],[131.57,-2.71],[127.82,4.04],[116.26,4.174],[116.26,-14.47],[106.19,-14.47]];
  k.draw(sRGB(0xb3b0a8),F.slab,3.362).flat(paving,.042,[edge]);
  // The path in front of the red buttresses turns at the last
  // parking bay. Leave an open grass bed between it and the doors.
  k.draw(sRGB(0xb9b3a9),F.slab,1.575).flat([[127.09,2.36],[136.4,-6.261],
    [138.75,-7.06],[138.75,-5.64],[137.26,-5.12],[128.979,2.894],
    [127.971,4.016],[126.24,4.016]],.062);
  k.draw(sRGB(0x718941),F.lawn,.202).flat([[128.006,4.05],[138.002,-5.53],[143.18,-5.219],
    [145.04,-3.894],[147.18,4.285],[142.537,6.161],[131.02,6.06]],.036);
  k.box(135.766,.034,2.613,1.464,.049,1.086,STONE,F.slab,1.142);
  k.box(135.766,.084,2.613,.711,.022,.621,STEEL,F.metal);
  k.draw(sRGB(0x6e7342),F.lawn,.264).post(117.87,2.217,.83,.82,.04,.07,15);
  island(k,lite);
  bowl(k);
}
