// The long path. Walking east it steps toward
// the flag, crosses the entrance path and steps back beside the palms.
// Coordinates use the survey frame of the Main Building and AE gardens.
import {FINISH as F} from '../things/paint.js';
import {sRGB,tone,rect,STEEL,WHITE} from '../architecture/kit.js';
import {shoot,foldedLeaf} from '../architecture/sprig.js';
import {mulberry} from '../../lib/noise.js';
import {inset} from './plain.js';

const mouthNorth=[[-54.76,-25.68],[-54.52,-24.03],[-53.83,-22.96],
  [-52.89,-22.17],[-51.55,-21.73],[-50.04,-21.63]];
const mouthSouth=[[-54.76,-10.47],[-54.52,-12.12],[-53.83,-13.19],
  [-52.89,-13.98],[-51.55,-14.42],[-50.04,-14.51]];
const grass=sRGB(0x789147), tile=sRGB(0xbcb9af), red=sRGB(0xb96650);
const cement=sRGB(0xc88363), iron=sRGB(0x262829), leaf=sRGB(0x527540);
const mast=49.4, line=-30.08;
const stone=sRGB(0xaaa79d), concrete=sRGB(0x9f9f9b);
export const flagLoop=[
  [-43.76,-54.56],[104.55,-54.18],[107.2,-52.21],[107.52,-39.02],
  [98.51,-31.41],[78.21,-31.5],[77.59,-35.16],
  [23.46,-35.21],[23.36,-31.86],[-43.76,-31.93]
];

// Raised strips in the older ground trace cut diagonally through the
// lawn. All walking surfaces here sit flush, with cut grass to the edge.
function footways(k){
  const {draw}=k;
  const outline=[[-54.29,-56.21],[104.92,-56.21],[109.34,-53.52],[109.49,-37.009],
    [100.16,-21.63],[67.3,-21.63],[64.48,-26.4],[34.72,-26.4],[32.24,-21.63],...mouthNorth.slice().reverse()];
  draw(grass,F.lawn,.174).flat(outline,.017);
  draw(tone(tile,.827),F.slab,1.287).flat(inset(flagLoop,-.704),.036,[inset(flagLoop,.704)]);
  draw(tile,F.slab,1.306).flat(inset(flagLoop,-.628),.043,[inset(flagLoop,.628)]);
  // A wide landing below the pole, narrowing to the two open gate leaves.
  // Stop at the circular footing. A decal extending all the way under
  // the granite steps would show through from a distant viewpoint.
  const landing=r=>{
    const edge=Array.from({length:9},(_,i)=>{
      const x=r*(i*.25-1);
      return [mast+x,-46.69+Math.sqrt(2.83*2.83-x*x)];
    });
    return [...edge,[mast+r,-35.764],[mast-r,-35.764]];
  };
  draw(red,F.paver).flat(landing(1.862),.052);
  draw(sRGB(0xc5bfb5),F.paver).flat(landing(1.702),.057);
  draw(red,F.paver).flat(rect(mast,-30.568,3.34,8.72),.048);
  draw(tile,F.paver).flat(rect(mast,-30.588,2.955,8.68),.057);
}

// The curb-to-curb width along most of this run is 7.12 m. Keep the
// surveyed junctions, including the flare where it meets Library Road.
// The entrance apron opens out to the gate. There is no curb across it.
function drive(k){
  const {draw,box}=k;
  const north=[...mouthNorth,[32.24,-21.63],[34.72,-26.4],[64.48,-26.4],
    [67.3,-21.63],[100.16,-21.63],[107.05,-19.17]];
  const apron=[...north,[110.62,-19.52],
    [108.421,-16.12],[106.332,-14.87],[104.32,-14.51],...mouthSouth.slice().reverse()];
  draw(concrete,F.slab,3.32).flat(apron,.032);
  for(let i=1;i<north.length;i++){
    const [x,z]=north[i-1],[u,v]=north[i];
    if(z===-26.4&&v===-26.4)continue;
    k.at((x+u)*.5,(z+v)*.5,Math.atan2(z-v,u-x),()=>{
      const w=Math.hypot(u-x,v-z);
      box(0,.004,0,w+.025,.116,.119,stone,F.cement,.34);
      if(w>10)border(k,0,-.239,w);
    });
  }
  for(const [a,b] of [[-49.77,32.21],[67.39,100.13]]){
    draw(tone(concrete,.89),F.slab,3.32).flat(rect((a+b)/2,-21.455,b-a,.207),.037);
  }
  // Low grass strip and separate walk between the drive and the pools.
  draw(grass,F.lawn,.159).flat([...mouthSouth,[16.6,-14.51],[16.6,-9.14],[-54.76,-9.14]],.026);
  const stripe=k.draw(sRGB(0xe4e1d6),F.blocks,1.553);
  let run=0;
  const lip=[...mouthSouth,[16.6,-14.51]];
  // Share each mitred corner between adjoining sections of painted curb.
  const back=inset([[-54.76,-9.14],...lip,[17,-14.51]],.14);
  for(let j=1;j<lip.length;j++){
    const [x,z]=lip[j-1],[u,v]=lip[j];
    const [a,b]=back[j],[c,d]=back[j+1];
    stripe.quad([x,0,z],[u,0,v],[u,.142,v],[x,.142,z],run);
    stripe.quad([x,.142,z],[u,.142,v],[c,.142,d],[a,.142,b],run);
    stripe.quad([c,.019,d],[a,.019,b],[a,.142,b],[c,.142,d],run);
    run+=Math.hypot(v-z,u-x);
  }
  border(k,-16.72,-14.158,66.56);
  draw(sRGB(0xbebbb0),F.slab,1.575).flat(rect(-16.72,-13.083,66.56,1.52),.053);
  // Lateral access beside the two beds is left open.
  draw(sRGB(0xbebbb0),F.slab,1.575).flat([[-53.96,-9.141],[-53.96,-11.175],
    [-53.52,-12.438],[-52.622,-13.262],[-51.48,-13.791],[-49.99,-13.843],
    [-49.99,-12.323],[-51.36,-12.26],[-52.01,-11.907],[-52.44,-11.018],[-52.44,-9.141]],.053);
  k.at(-1.97,-25.443,0,()=>{
    box(0,.014,0,.631,.139,.613,stone,F.cement,.342);
    draw(STEEL,F.alloy,.32).post(0,0,.084,.041,.142,6.686,8);
    draw(STEEL,F.alloy,.28).tube([0,6.658,0],[0,7.005,1.307],.042,6);
    box(0,6.937,1.301,.286,.112,.482,iron,F.enamel);
    box(0,6.924,1.336,.239,.018,.391,WHITE,F.lamp,1.66);
    k.m.light([0,6.924,1.34],{colour:[1,.935,.812],power:.891,reach:10.42,bare:false});
    k.post(0,0,.139,6.69);
  });
}

// Just a hand above grade. Broken lobes leave the whitewashed stems
// and thin metal fence visible even from the far side of the road.
function border(k,x,z,length){
  k.m.planting(x,.017,z,length,.224,.189,'hedge');
  const span=length/Math.ceil(length/.602);
  const point=(i,side)=>{
    const u=x-length*.5+i*span,t=Math.sin(4.15*u+z);
    return [u,.169+.039*t,z+side*(.11+.024*Math.cos(5.19*u))];
  };
  for(let i=0;i<length/span-.1;i++){
    const a=point(i,-1),b=point(i,1),c=point(i+1,1),d=point(i+1,-1);
    const m=k.draw(tone(leaf,.701+.142*Math.cos(3.11*i)),F.leaf,0,-24.017);
    m.quad(a,b,c,d);
    const near=([u,,v])=>[u,.017,v];
    m.quad(near(a),a,d,near(d));m.quad(near(b),b,c,near(c));
  }
}

function gate(k,centre=mast,at=line,gap=1.715,scale=1){
  for(const s of [-1,1]){
    const p=centre+s*gap;
    k.box(p,0,at,.518*scale,1.61*scale,.465,cement,F.plaster,.517);
    k.box(p,.012,at,.543*scale,.324,.492,tone(cement,.816),F.cement,.27);
    k.box(p,1.607*scale,at,.538*scale,.038,.511,tone(cement,.67),F.granite);
    k.solid(p,at,.506*scale,.469,1.657*scale);
    // Two hinged iron leaves stand open. Each swings just outside the
    // clear path, so a rider has the same through route as a pedestrian.
    k.at(p-s*.238*scale,at+.147,s*.064,()=>{
      const w=gap-.267*scale,z=w*.5,bars=Math.ceil(w/.21);
      for(const v of [.041,w-.041])k.box(0,.062,v,.062,1.489*scale,.064,iron,F.enamel);
      for(const y of [.101,1.484])k.box(0,y*scale,z,.059,.049,w,iron,F.enamel);
      for(let j=1;j<bars;j++)k.box(0,.146*scale,w*j/bars,.022,1.349*scale,.025,iron,F.enamel);
      for(const y of [.218,1.208])k.draw(STEEL,F.alloy,.47).post(s*.042,.026,.029,.029,y*scale,y*scale+.119,6);
      k.box(-s*.043,.826*scale,w-.179,.031,.034,.229,iron,F.enamel);
      k.solid(0,z,.075,w,1.53*scale);
    });
  }
}

// The gaps between rooted sprays are deliberate. In the ground view,
// the diamond mesh, red flowers and the footpath beyond are all visible.
function hibiscus(k,x,z,rand){
  const {draw}=k;
  k.m.planting(x,.04,z,1.151,.412,1.293,'flower');
  for(let i=0;i<3;i++){
    const s=(i-1)*(.4+.34*rand()),y=.872+rand()*.573;
    draw(sRGB(0x624629),F.timber,.41,-24.04).tube([x,.04,z],[x+s,y,z+.061],.016,4);
    const m=draw(leaf,F.leaf,0,-24.04);
    for(let j=0;j<15;j++){
      const t=.22+rand()*.78;
      const root=[x+s*t,t*y,z+.052];
      const a=j*2.4+i*.631;
      shoot(m,root,a,.12+rand()*.61,.277+.197*rand(),tone(leaf,.61+.55*t+.12*rand()),rand);
      if(t<.67||rand()>.333)continue;
      const end=[root[0]+.081*Math.cos(a),root[1]+.036,z+.247];
      for(let p=0;p<4;p++)foldedLeaf(m,end,p*1.571+a,.44+.21*rand(),.068,.037,.009,[.721,.062,.057],true);
    }
  }
}

function fence(k){
  const rand=mulberry(7601);
  const sides=[
    [[-48.43,-26.69],[27.18,-26.69],[27.18,line],[mast-1.699,line]],
    [[-49.88,-9.345],[16.596,-9.345]],
    [[mast+1.699,line],[73.61,line],[73.61,-26.68],[99.42,-26.68],[109.98,-35.19],[109.98,-44.096]],
    [[109.98,-46.224],[109.98,-53.63],[108.09,-56.39],[100.865,-56.39]],
    [[136.71,-29.71],[125.89,-29.71],[124.28,-29.95],[123.31,-30.88],
      [122.73,-32.44],[122.845,-36.26],[123.628,-48.063]],
  ];
  for(const path of sides)for(let j=1;j<path.length;j++){
    const [x,z]=path[j-1],[u,v]=path[j];
    const length=Math.hypot(u-x,v-z);
    k.at(x,z,Math.atan2(z-v,u-x),()=>{
      const half=length*.5;
      k.box(half,0,0,length,.445,.229,cement,F.plaster,.52);
      k.box(half,.443,0,length,.053,.268,tone(cement,1.07),F.cement,.31);
      k.solid(half,0,length,.236,1.452);
      k.face(half,.49,0,length,.922,iron,F.net,-.078);
      for(const y of [.538,1.391])k.box(half,y,0,length,.031,.034,iron,F.enamel);
      const sections=Math.round(length/2.735);
      for(let i=j>1?1:0;i<=sections;i++)k.box(i*length/sections,.488,0,.039,.98,.044,iron,F.enamel);
      const flowers=Math.floor(length/9.66);
      for(let i=0;i<flowers;i++){
        const a=length*(i+.42+.23*rand())/flowers;
        hibiscus(k,a,-.243,rand);
      }
    });
  }
}

export function flagLawn(k){
  footways(k);
  drive(k);
  fence(k);
  gate(k);
  // Side gate to Senate Hall just south of the last whitewashed palm.
  k.at(109.98,-45.16,Math.PI*.5,()=>gate(k,0,0,1.064,.907));
  k.draw(tile,F.slab,1.38).flat(rect(111.63,-45.16,7.57,1.628),.054);
  k.draw(grass,F.lawn,.232).flat([[108.04,-56.453],[116.96,-56.453],
    [115.22,-35.71],[112.956,-27.102],[108.22,-22.311],[99.54,-26.783],
    [107.738,-34.229]],.019);
  k.draw(tile,F.slab,1.51).flat([[115.013,-56.409],[116.417,-56.409],
    [114.831,-35.921],[113.692,-31.31],[112.226,-31.532],[113.424,-36.108]],.049);
  sideKerb(k,[[133.31,-26.004],[130.026,-27.642],[126.767,-27.857],
    [123.919,-28.145],[122.368,-28.797],[121.39,-29.78],[121.025,-31.12],
    [121.049,-32.938],[121.611,-35.301],[123.414,-58.58]],true);
  sideKerb(k,[[116.983,-58.58],[115.232,-36.172],[113.321,-28.286],
    [112.12,-25.776],[109.146,-22.737],[107.13,-21.624],[105.377,-21.366]],false);
}

function sideKerb(k,points,stripe){
  // The concrete bed continues just beneath the road surface. Its
  // triangles keep the grass trim flush even round the tight bend.
  const extend=([u,v],[x,z])=>[2*u-x,2*v-z];
  const extended=[extend(points[0],points[1]),...points,extend(points.at(-1),points.at(-2))];
  const edge=width=>inset(extended,width).slice(1,-1);
  const foot=edge(-.917),back=edge(.152);
  if(stripe){
    // The flared opening straddles the straight roadway and the Senate
    // forecourt. Extend the sub-base there, leaving only a narrow gutter.
    const channel=edge(-.83);
    k.draw(sRGB(0xaaa79c),F.slab,1.869).flat([...channel.slice(0,9),
      ...points.slice(0,9).reverse()],.022);
    foot.splice(5,3,...edge(-2.423).slice(5,8));
  }
  k.draw(stone,F.cement,.533).flat([...foot,...back.slice().reverse()],-.008);
  const m=stripe?k.draw(sRGB(0xe6e1d6),F.blocks,1.437):k.draw(stone,F.cement,.396);
  let run=0;
  for(let j=1;j<points.length;j++){
    const [x,z]=points[j-1],[u,v]=points[j];
    const [a,b]=back[j-1],[c,d]=back[j];
    m.quad([x,.004,z],[u,.004,v],[u,.13,v],[x,.13,z],run);
    m.quad([x,.13,z],[u,.13,v],[c,.13,d],[a,.13,b],run);
    m.quad([c,0,d],[a,0,b],[a,.13,b],[c,.13,d],run);
    run+=Math.hypot(u-x,v-z);
  }
}
