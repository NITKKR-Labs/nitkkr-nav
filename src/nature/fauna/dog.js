// Native dogs. Long wedge from brow to nose, erect shell ears, short
// double coat, tucked flank and a loose sickle-shaped tail. Body length
// from the point of shoulder to pin bone is about one withers height.
import {skin} from './skin.js';
import {rig,hinge} from './pose.js';
import {TAU,clamp,mix,moved,vector} from './math.js';

const chest=vector(.168,.436),hip=vector(-.18,.443);
const root=vector(.148,.436),poll=vector(.277,.589);
const jaw=vector(.326,.544),tip=vector(.420,.533);
const spine=0,neck=1,head=2,lip=3,tail=22;
const fur=[1,1,1],pale=[.9,.87,.79],leather=[.014,.011,.012],pupil=[.003,.002,.003];
const mouth=[.085,.032,.034],inner=[.29,.122,.096],wet=[.32,.095,.076];
const flanks=[-1,1];
const rear=(i)=>i>1;
const pawID=i=>6+4*i;

function earPoints(s) {
  return [vector(.254,.632,s*.044),vector(.242,.735,s*.069)];
}
function legs(i){
  const s=i%2?1:-1;
  return rear(i)?[
    vector(-.167,.429,s*.066),vector(-.114,.277,s*.079),
    vector(-.243,.151,s*.078),vector(-.228,.034,s*.079),vector(-.16,.031,s*.078)
  ]:[
    vector(.181,.424,s*.068),vector(.132,.277,s*.073),
    vector(.184,.081,s*.073),vector(.198,.036,s*.073),vector(.267,.031,s*.073)
  ];
}
const trailing=[-.16,-.54,-.91,-1.08,-1.05,-.76,-.53];
const angles=[.18,.77,1.30,1.76,2.31,2.92,3.69];
const segments=[.064,.068,.065,.062,.058,.054,.047];
const widths=[.028,.026,.025,.025,.024,.022,.017,.003];
const bindTail=[vector(-.201,.474)];
for(let j=0;j<segments.length;j++)
  bindTail.push(moved(bindTail[j],-segments[j]*Math.cos(angles[j]),segments[j]*Math.sin(angles[j])));

function torso(b) {
  b.loft([
    [-.246,.441,0,.025,.034],[-.233,.434,0,.056,.063],
    [-.201,.435,0,.080,.082],[-.162,.440,0,.090,.083],
    [-.122,.437,0,.096,.078],[-.077,.437,0,.096,.074],
    [-.033,.43,0,.102,.079],[.018,.417,0,.115,.087],
    [.081,.410,0,.133,.094],[.134,.412,0,.138,.094],
    [.181,.417,0,.13,.088],[.223,.427,0,.111,.079],
    [.252,.433,0,.077,.055],[.266,.439,0,.021,.023]
  ],fur,spine,0,18);
  b.loft([
    [.105,.398,0,.070,.061,spine],[.135,.434,0,.108,.085,[spine,neck,.32]],
    [.168,.471,0,.105,.083,[spine,neck,.52]],[.19,.506,0,.093,.078,[spine,neck,.72]],
    [.22,.539,0,.081,.072],[.251,.565,0,.073,.066],
    [.269,.586,0,.068,.06,[neck,head,.28]],[.291,.604,0,.046,.048,head]
  ],fur,neck,0,16);
  const tailRows=bindTail.map((p,j)=>[p.x,p.y,p.z,widths[j],widths[j]*.97,
    j>0&&j<7?[tail+j-1,tail+j,.5]:tail+(j===0?0:6)]);
  b.loft(tailRows,fur,tail,1,10);
  if(b.coarse)return;
  // A few bundles break the edge of the chest and back of the neck.
  for(let i=0;i<22;i++){
    const t=b.rng(),s=i%2?1:-1;
    const x=.202+.061*t,y=.303+.119*t,z=s*(.003+.025*b.rng());
    b.strand([[x-.023,y+.018,z],[x-.009,y+.005,z],[x-.002,y-.015,z-.005*s]],
      [.012,.008,.001],fur,spine,0,5);
  }
}
function leg(b,i) {
  const s=i%2?1:-1,back=rear(i),u=pawID(i),l=u+1,m=u+2,p=u+3;
  const x=back?-.228:.198,z=back?.079:.073;
  const rows=back?[
    [-.181,.504,.046,.024,.017,spine],[-.184,.461,.058,.061,.038,[spine,u,.35]],
    [-.175,.423,.061,.083,.047,[spine,u,.67]],[-.165,.378,.066,.083,.047,u],
    [-.146,.335,.072,.073,.042,u],[-.127,.303,.076,.059,.037,u],
    [-.118,.279,.079,.049,.033,[u,l,.53]],[-.146,.247,.079,.046,.030,l],
    [-.181,.217,.079,.037,.027,l],[-.221,.176,.078,.023,.020,l],
    [-.246,.155,.078,.021,.016,[l,m,.61]],[-.246,.137,.078,.018,.015,m],
    [-.238,.104,.079,.0144,.013,m],[-.234,.064,.079,.014,.0135,m],
    [-.228,.037,.079,.017,.016,[m,p,.67]],[-.221,.028,.079,.015,.013,p]
  ]:[
    [.131,.525,.049,.027,.014,spine],[.158,.48,.061,.05,.031,[spine,u,.4]],
    [.183,.436,.068,.058,.039,[spine,u,.65]],[.182,.401,.068,.059,.04,u],
    [.166,.364,.07,.052,.036,u],[.142,.321,.071,.043,.03,u],
    [.132,.279,.073,.033,.024,[u,l,.52]],[.139,.252,.073,.032,.024,l],
    [.154,.211,.073,.026,.019,l],[.166,.163,.073,.020,.015,l],
    [.178,.109,.073,.015,.013,l],[.184,.081,.073,.018,.015,[l,m,.5]],
    [.191,.059,.073,.016,.014,m],[.199,.035,.073,.018,.017,[m,p,.54]],
    [.204,.027,.073,.013,.016,p]
  ];
  b.loft(rows.map(([x,y,z,...r])=>[x,y,s*z,...r]),fur,u,0,13);
  b.ellipsoid([x+.021,.026,s*z],[.047,.026,.030],fur,p,0,10,-.156);
  if(b.coarse)return;
  b.ellipsoid([x+.025,.008,s*z],[.032,.007,.025],leather,p,2,8);
  for(let k=0;k<4;k++){
    const v=k-1.5,a=x+.061-.008*Math.abs(v);
    const t=s*z+.014*v;
    b.ellipsoid([a,.017,t],[.021,.016,.0098],fur,p,0,7,-.16);
    b.ellipsoid([a+.018,.010,t],[.0085,.0053,.0037],[.09,.071,.061],p,2,6,-.39);
  }
  if(!back)b.ellipsoid([.192,.063,s*.058],[.006,.004,.004],leather,m,2,6,-.75);
}

function face(b){
  // A single silhouette from occiput to nasal bridge. The cheeks, brows
  // and lower jaw move with the skull or the hinge just below the ear.
  b.loft([
    [.215,.58,0,.016,.022],[.229,.586,0,.045,.047],
    [.256,.589,0,.066,.059],[.283,.591,0,.07,.064],
    [.307,.588,0,.065,.060],[.328,.582,0,.055,.056],
    [.343,.574,0,.042,.048],[.356,.563,0,.034,.043],
    [.378,.558,0,.030,.038],[.399,.556,0,.028,.033],
    [.415,.558,0,.023,.030],[.423,.56,0,.018,.022],
  ],fur,head,0,18);
  b.loft([
    [.289,.546,0,.023,.04],[.316,.537,0,.025,.044],
    [.349,.528,0,.019,.038],[.384,.524,0,.016,.03],
    [.402,.523,0,.012,.025],[.412,.524,0,.008,.016]
  ],fur,lip,0,12);
  b.ellipsoid([.361,.531,0],[.061,.0125,.036],mouth,head,2,10,-.07);
  b.ellipsoid([.362,.535,0],[.052,.009,.032],mouth,lip,2,10,-.063);
  b.ellipsoid([.384,.533,0],[.050,.006,.017],wet,29,2,10,-.14);
  b.loft([
    [.406,.564,0,.009,.023],[.411,.562,0,.017,.027],
    [.422,.562,0,.016,.025],[.431,.563,0,.011,.022],[.435,.563,0,.006,.017]
  ],leather,head,4,14);
  for(const s of flanks){
    const ear=s===-1?4:5;
    b.loft([
      [.261,.615,s*.043,.019,.018],[.260,.638,s*.046,.028,.029],
      [.256,.658,s*.053,.022,.028],[.251,.686,s*.063,.014,.021],
      [.244,.706,s*.069,.009,.015],[.242,.729,s*.07,.004,.005],
      [.242,.735,s*.069,.001,.001],
    ],fur,ear,0,11);
    b.loft([
      [.283,.644,s*.051,.005,.013],[.279,.658,s*.054,.009,.020],
      [.270,.68,s*.061,.006,.016],[.260,.697,s*.067,.003,.011],
      [.251,.716,s*.070,.001,.002],
    ],inner,ear,5,8);
    b.ellipsoid([.302,.559,s*.043],[.042,.032,.022],fur,head,0,10,-.18);
    // Almond eye, raised brow, wet lower edge, amber iris and catchlight.
    b.ellipsoid([.316,.606,s*.046],[.027,.012,.013],fur,head,0,10,-.294,-s*.394);
    b.ellipsoid([.331,.59,s*.052],[.013,.0076,.0047],leather,head,3,11,-.113,-s*.591);
    b.ellipsoid([.3327,.59,s*.0544],[.0062,.0062,.003],[.204,.078,.019],head,3,11,0,-s*.596);
    b.ellipsoid([.3336,.5908,s*.0554],[.0039,.0043,.0027],pupil,head,3,11,0,-s*.596);
    if(b.coarse)continue;
    b.ellipsoid([.335,.5928,s*.0574],[.0012,.00116,.00116],pale,head,3,6);
    b.ellipsoid([.434,.565,s*.014],[.004,.006,.007],pupil,head,2,8,0,s*.37);
    b.strand([[.425,.552,s*.011],[.412,.537,s*.022],
      [.39,.534,s*.033],[.362,.535,s*.038],[.333,.542,s*.047],
      [.322,.543,s*.046]], [.0015,.0022,.002,.0024,.0019,.0002],leather,head,2,6);
    b.strand([[.404,.53,s*.023],[.374,.53,s*.033],[.337,.535,s*.041]],
      [.002,.003,.001],mouth,lip,2,6);
    // Guard whiskers lie nearly flat against the cheek.
    for(let j=0;j<8;j++){
      const x=.367+.035*b.rng(),y=.543+.013*b.rng(),z=s*(.038-(x-.367)*.17);
      b.ellipsoid([x,y,z],[.0013,.0011,.0013],leather,head,2,5);
      b.strand([[x,y,z],[x-.024,y+.002,z+s*.017],[x-.044,y-.006,z+s*.024]],
        [.00032,.00019,.00005],[.17,.139,.11],head,2,4);
    }
    b.strand([[.264,.633,s*.058],[.28,.647,s*.047],[.273,.674,s*.044],[.251,.712,s*.062]],
      [.007,.006,.003,.001],fur,ear,0,6);
  }
}
export function dogSkin(coarse=false){
  const b=skin(coarse);
  torso(b);face(b);
  for(let i=0;i<4;i++)leg(b,i);
  return b.geometry();
}


const rest=Array.from({length:4},(_,i)=>legs(i));
const diameters=rest.map(([a,b,c])=>[a.distanceTo(b),b.distanceTo(c)]);

// A single gait phase is distance, never elapsed time. During each
// stance the foot target is fixed in the world, even on a bend.
function legPose(r,i,s,paw,bend,{shoulder,toe,end,fold}){
  const back=rear(i),u=pawID(i),k=i%2?1:-1;
  const [bindShoulder,,,bindFoot]=rest[i];
  shoulder.copy(bindShoulder).applyMatrix4(r.m[spine]);
  const {walk,lie}=s;
  const {dx,dz,lift,rock}=s.feet[i];
  shoulder.x+=dx*(back?.14:.25)*walk;
  shoulder.y-=Math.abs(dx)*walk*(back?.134:.09);
  const px=bindFoot.x+dx+rock*.008,z=bindFoot.z+dz;
  const tx=back?-.112:.403+(i===0?.018:0);
  const tz=k*(back?.141:.072);
  const foot=paw.set(mix(px,tx,lie),(back?.0338:.0357)+lift,mix(z,tz,lie));
  toe.set(.069*Math.cos(rock),.069*Math.sin(rock)-(back?.003:.005),-lie*k*.007).add(foot);
  const tilt=back?mix(clamp(-.128-3.01*dx,-.88,.5),-1.398,lie):
    mix(clamp(-.301-3.36*dx,-1.02,.34),-1.44,lie);
  const length=back?.118:.047;
  end.set(length*Math.sin(tilt),length*Math.cos(tilt),back?-.008*k*lie:0).add(foot);
  const [a,b]=diameters[i];
  const knee=hinge(shoulder,end,a,b,back?1:-1,bend);
  if(back){
    knee.lerp(fold.set(-.046,.09,k*.111),lie);
  } else {
    knee.lerp(fold.set(.154,.044,k*.084),lie);
    knee.y=Math.max(.039,knee.y);
  }
  r.bone(u,shoulder,knee);
  r.bone(u+1,knee,end);
  r.bone(u+2,end,foot);
  r.bone(u+3,foot,toe);
}

export function dogPose() {
  const r=rig();
  r.bind(spine,hip,chest);
  r.bind(neck,root,poll);
  r.bind(head,poll,moved(poll,.1));
  r.bind(lip,jaw,tip);
  r.bind(29,jaw,tip);
  for(const s of flanks)r.bind(s===-1?4:5,...earPoints(s));
  for(let i=0;i<4;i++)
    for(let j=0;j<4;j++)r.bind(pawID(i)+j,rest[i][j],rest[i][j+1]);
  for(let j=0;j<7;j++)r.bind(tail+j,bindTail[j],bindTail[j+1]);
  const knees=Array.from({length:4},()=>vector());
  const paws=Array.from({length:4},()=>vector());
  const links=bindTail.map(p=>p.clone());
  const anchors=[hip.clone(),chest.clone(),poll.clone(),tip.clone(),...paws,...links];
  // The pose is written into the palette before another animal borrows
  // these vectors. Avoid generating garbage for every joint and paw.
  const base=vector(),sideNow=vector(),axis=vector(),forward=vector();
  const mouthBase=vector(),mouthTip=vector(),tongueTip=vector(),from=vector(),to=vector();
  const ears=flanks.map(earPoints);
  const footSolve={shoulder:vector(),toe:vector(),end:vector(),fold:vector()};
  function move(s){
    const {time:t,phase,walk,lie,alert,yaw,pitch,sniff}=s;
    const travel=phase*TAU;
    const bob=-Math.cos(2*travel)*.009*walk;
    const breath=Math.sin(t*1.93+.09*Math.sin(t*1.36));
    const rear=anchors[0].set(-.18-.009*lie,mix(.443+bob*.76,.131,lie)+breath*.0014,.009*Math.sin(travel)*walk);
    const front=anchors[1].set(.168+.006*sniff,mix(.436-bob-.064*sniff,.1685,lie)+.0041*breath,-rear.z*.54);
    r.bone(spine,rear,front);
    base.copy(root).applyMatrix4(r.m[spine]);
    const lift=lie*(1-alert);
    const pitchHead=mix(-.018+.03*Math.sin(t*1.55)+pitch,-.27,lift)-sniff*(.69+.047*Math.sin(t*4));
    const turn=yaw+.026*Math.sin(travel)*walk;
    sideNow.set(-Math.sin(turn),0,Math.cos(turn));
    const p=anchors[2].copy(base);
    const extend=mix(.133,.192,lift)+sniff*.054;
    p.x+=extend*Math.cos(turn*.42);p.z+=extend*Math.sin(turn*.42);
    p.y+=mix(.152,-.053,lift)-sniff*(.338+.008*Math.sin(t*8))+.003*Math.sin(t*1.88);
    forward.set(.1*Math.cos(pitchHead)*Math.cos(turn),.1*Math.sin(pitchHead), .1*Math.cos(pitchHead)*Math.sin(turn)).add(p);
    r.bone(neck,base,p,axis.set(-Math.sin(turn*.48),0,Math.cos(turn*.48)));
    const listen=.167*alert*(1-sniff)*Math.sin(.92*t+TAU*s.energy);
    sideNow.applyAxisAngle(axis.subVectors(forward,p).normalize(),listen);
    r.bone(head,p,forward,sideNow);
    mouthBase.copy(jaw).applyMatrix4(r.m[head]);
    const gape=.031*s.pant*(.78+.2*Math.sin(12*t))*(1-lift)*(1-sniff);
    mouthTip.set(0,-gape,0).add(tip).applyMatrix4(r.m[head]);
    r.bone(lip,mouthBase,mouthTip,sideNow);
    const loll=clamp(gape/.021);
    tongueTip.copy(mouthTip).lerp(mouthBase,.268*(1-loll));
    tongueTip.y-=.006*loll;
    r.bone(29,mouthBase,tongueTip,sideNow);
    anchors[3].copy(tip).applyMatrix4(r.m[head]);
    for(const k of flanks){
      const ear=ears[k<0?0:1];
      from.copy(ear[0]);to.copy(ear[1]);
      const flick=Math.pow(Math.max(0,Math.cos(.98*t+k)),60)*Math.sin(18*t);
      to.x+=.021*alert-.046*lift+.008*Math.cos(travel)*walk+.029*flick;
      to.z+=k*(.015*lift+.011*flick);
      to.y-=lift*.022;
      r.bone(k<0?4:5,from.applyMatrix4(r.m[head]),to.applyMatrix4(r.m[head]),sideNow);
    }
    for(let i=0;i<4;i++)legPose(r,i,s,paws[i],knees[i],footSolve);
    const raised=clamp(.106+.163*s.energy+.408*walk+.476*alert+.091*Math.sin(.65*t));
    const wag=(.23*walk+.68*alert+.07)*Math.sin(t*(5.4+s.energy*.8));
    links[0].copy(bindTail[0]).applyMatrix4(r.m[spine]);
    for(let j=0;j<7;j++){
      const a=mix(trailing[j],angles[j],raised);
      const theta=mix(a,-.613+.087*j,lie);
      const az=mix(wag*(.45+j*.112),.36+j*.47+.136*wag,lie);
      const d=segments[j],h=d*Math.cos(theta),k=links[j+1].copy(links[j]);
      k.x-=h*Math.cos(az);k.y=Math.max(widths[j+1]+.007,k.y+d*Math.sin(theta));k.z+=h*Math.sin(az);
      r.bone(tail+j,links[j],k,axis.set(Math.sin(az),0,Math.cos(az)));
    }
  }
  return {r,move,anchors,paws,knees,links};
}
