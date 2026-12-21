// The peacock and peahen share the same landing points and articulated
// neck. A separate layer of elongated coverts trails over the cock's true
// tail. Distances along each vane are carried into the feather shader.
import {skin} from './skin.js';
import {rig,hinge} from './pose.js';
import {TAU,clamp,mix,moved,vector} from './math.js';

const spine=0,head=5,jaw=6,train=15,legID=i=>7+4*i;
const blue=[.013,.107,.386],teal=[.008,.198,.159],brown=[.272,.107,.033];
const throat=[.013,.036,.068],buff=[.853,.811,.723],ink=[.008,.007,.008];
const bone=[.476,.389,.273],shank=[.168,.139,.091];
const pin=vector(-.161,.443),bow=vector(.151,.448);
const nape=[[.12,.47],[.205,.54],[.212,.654],[.195,.741],[.219,.814]].map(([x,y])=>vector(x,y));
const hingeP=vector(.275,.803),mandible=vector(.344,.791);
const leg=i=>{
  const z=(i?.054:-.054);
  return [vector(-.047,.418,z),vector(.047,.293,z),vector(-.043,.18,z),vector(.023,.017,z),vector(.12,.01,z)];
};
const rachis=[
  [-.089,.569],[-.286,.565],[-.513,.493],[-.751,.397],[-.962,.291],
  [-1.181,.193],[-1.403,.108],[-1.598,.059]
].map(([x,y])=>vector(x,y));
// The short rectrices on the reverse form a much narrower supporting
// fan. The distant mesh keeps every other shaft and the same joints.
const rectrices=Array.from({length:11},(_,i)=>{
  const u=i*.2-1,r=.235-.05*Math.abs(u),angle=.245+u*u*.038,twist=-u*.13;
  const centre=vector(-.386,.443,u*.075);
  const along=vector(Math.cos(angle)*Math.cos(twist),Math.sin(angle),Math.cos(angle)*Math.sin(twist));
  const base=centre.clone().addScaledVector(along,r),end=centre.clone().addScaledVector(along,-r);
  return {id:22+i,u,r,centre,angle,twist,base,end};
});

function breast(b){
  b.loft([
    [-.314,.451,0,.017,.030],[-.26,.448,0,.061,.083],
    [-.193,.442,0,.101,.114],[-.106,.44,0,.137,.136],
    [-.038,.433,0,.147,.139],[.051,.43,0,.147,.135],
    [.126,.435,0,.134,.115],[.178,.448,0,.113,.092],
    [.215,.464,0,.083,.067],[.234,.471,0,.043,.031]
  ],throat,spine,14,16);
  b.loft([
    [.082,.435,0,.067,.066,spine],[.124,.452,0,.109,.101,[0,1,.51]],
    [.159,.495,0,.105,.092,1],[.188,.519,0,.092,.082,1],
    [.205,.54,0,.082,.073,[1,2,.52]],[.216,.585,0,.062,.061,2],
    [.216,.627,0,.053,.054,2],[.212,.654,0,.049,.048,[2,3,.45]],
    [.203,.699,0,.044,.046,3],[.195,.741,0,.041,.04,[3,4,.52]],
    [.196,.776,0,.037,.038,4],[.205,.799,0,.033,.036,[4,5,.43]],
    [.219,.814,0,.03,.032,head]
  ],blue,2,6,14);
  for(const k of [-1,1]){
    // Rust-coloured primaries disappear under broad barred coverts.
    b.ellipsoid([-.088,.468,k*.104],[.213,.089,.059],brown,spine,9,11,.14,-k*.06);
    for(let i=0;i<(b.coarse?4:8);i++){
      const q=i/(b.coarse?3:7);
      b.ellipsoid([-.214+.064*q,.419+.018*q,k*(.080+.069*q)],
        [.186-.067*q,.034+.012*q,.029],brown,spine,9,7,.086+q*.29,k*.16);
    }
    b.ellipsoid([-.064,.496,k*.108],[.189,.078,.064],buff,spine,8,13,.129,k*.024);
    for(let i=0;i<(b.coarse?4:8);i++){
      const t=i/(b.coarse?3:7);
      b.ellipsoid([-.16+.219*t,.48+.012*Math.sin(Math.PI*t),k*(.148+.008*Math.sin(4*t))],
        [.057,.028,.021],buff,spine,8,7,.45-.19*t,k*.114);
    }
    if(!b.coarse)for(let row=0;row<2;row++)
      for(let i=0;i<9;i++){
        const x=-.214+i*.033+row*.011;
        const u=x+.045;
        const z=.07+row*.038-.69*u*u;
        const y=.568+.063*x-.024*row-.46*u*u;
        b.ellipsoid([x,y,k*z],[.046,.019,.025],teal,spine,7,6,.18,-k*.17);
      }
  }
  // True tail feathers support the train. The hen ends here.
  for(const {id,r,centre,angle,twist} of rectrices){
    if(b.coarse&&id%2)continue;
    b.ellipsoid(centre.toArray(),[r,.017,b.coarse?.057:.037],
      [.087,.061,.033],id,16,8,angle,twist);
  }
}

function crown(b){
  b.loft([
    [.162,.815,0,.011,.017],[.183,.816,0,.037,.037],
    [.214,.819,0,.042,.043],[.243,.817,0,.039,.044],
    [.263,.813,0,.033,.038],[.281,.811,0,.029,.032],
    [.3,.807,0,.018,.022]
  ],blue,head,6,13);
  b.loft([
    [.273,.808,0,.019,.026],[.302,.811,0,.016,.020],
    [.328,.806,0,.011,.014],[.346,.798,0,.006,.006],[.35,.793,0,.002,.003]
  ],bone,head,2,10);
  b.ellipsoid([.31,.797,0],[.035,.004,.014],ink,head,2,8,-.086);
  b.ellipsoid([.305,.793,0],[.039,.007,.017],bone,jaw,2,8,-.109);
  for(const s of [-1,1]){
    b.ellipsoid([.234,.834,s*.034],[.044,.0059,.007],buff,head,13,10,-.072,-s*.094);
    b.ellipsoid([.246,.802,s*.036],[.032,.007,.006],buff,head,13,10,.118,-s*.089);
    b.ellipsoid([.249,.819,s*.041],[.013,.009,.005],ink,head,2,9,-.08,-s*.21);
    b.ellipsoid([.253,.82,s*.044],[.0069,.0073,.004],[.084,.047,.017],head,2,9);
    b.ellipsoid([.254,.82,s*.0467],[.0048,.0054,.0027],ink,head,2,8);
    if(!b.coarse){
      b.ellipsoid([.256,.822,s*.049],[.00145,.00145,.0012],buff,head,2,6);
      b.ellipsoid([.307,.814,s*.017],[.0065,.0021,.0013],ink,head,2,6,-.168,-s*.25);
    }
  }
  // The fine rachides of the crest fan backwards with tiny terminal flags.
  const n=b.coarse?6:18;
  for(let i=0;i<n;i++){
    const v=2*i/(n-1)-1;
    const tip=[.16+.016*v+b.rng()*.009,.918-.016*v*v+.009*b.rng(),v*.045];
    const start=[.204,.853,v*.009];
    b.strand([start,tip],[.0012,.001],ink,head,2,4);
    b.ellipsoid(tip,[.005,.012,.0058],blue,head,6,6,.456,-v*.373);
  }
}

function legSkin(b,i){
  const k=legID(i),z=i?.054:-.054;
  b.loft([
    [-.047,.41,z,.034,.031,k],[.014,.352,z,.049,.04,k],
    [.044,.296,z,.034,.039,[k,k+1,.5]],
    [.022,.271,z,.029,.031,k+1],[-.002,.248,z,.019,.022,k+1]
  ],throat,k,14,9);
  b.loft([
    [.017,.272,z,.016,.014],[-.039,.195,z,.012,.01],
    [-.043,.18,z,.014,.011,[k+1,k+2,.5]],[-.037,.163,z,.01,.01,k+2],
    [.017,.04,z,.009,.009,k+2],[.023,.017,z,.012,.012,k+3]
  ],shank,k+1,15,8);
  for(const dx of [-1,0,1,2]){
    const rear=dx===2,z2=rear?z:z+dx*.042;
    const x=rear?-.029:.132-.031*Math.abs(dx);
    b.strand([[.023,.017,z],[x*.79+.006,.009,z2],[x,.008,z2],[x+(rear?-.008:.008),.003,z2]],
      [.007,.0052,.003,.00095],shank,k+3,15,6);
  }
  if(b.coarse)return;
  for(let j=0;j<10;j++)b.ellipsoid([-.028+.005*j,.14-j*.012,z],
    [.0104,.0031,.010],bone,k+2,15,5,.39);
}

function coverts(b){
  // The patterned vanes use curved strips. Each vertex sits on two
  // adjacent segments of the same flexible spine as the feather tips.
  const layers=b.coarse?5:8;
  for(let row=0;row<layers;row++){
    const m=row/(layers-1),intervals=b.coarse?3:5+row%2;
    const skip=Math.max(2,Math.round((b.coarse?6:7)-m*5));
    const n=intervals*skip+1;
    for(let j=0;j<n;j++){
      const u=j*2/(n-1)-1,jitter=b.rng();
      const extra=j%skip!==0;
      const extent=Math.max(.22,1-m*.79-.041*u*u-.054*jitter);
      const spread=u*(.102+.055*Math.sin(Math.PI*extent))+.009*(jitter-.5);
      let last;
      const add=(p,w)=>{
        const at=p*(rachis.length-1),k=Math.min(Math.floor(at),6);
        const a=rachis[k],f=at-k,y=mix(a.y,rachis[k+1].y,f);
        const x=mix(a.x,rachis[k+1].x,f),z=spread*(.48+.52*p/extent);
        const left=(extent-p)*1.52,half=w*(.037+.011*m+.005*jitter);
        const base=vector(x,y-.058*u*u+.027*m+.0041*jitter,z);
        base.y=Math.max(base.y,.022);
        const id=train+k,weights=k===6?id:[id,id+1,f];
        const band=b.coarse||extra?2:3;
        let previous;
        for(let k=0;k<band;k++){
          const across=k*2/(band-1)-1;
          const pt=moved(base,0,-.0074*across*across-.019*u*across,half*across);
          const fanAngle=u*(1.657+.116*m)+.047*(jitter-.5);
          const fanWidth=half*(b.coarse?2.11:1.462)*(1-.237*m);
          const i=b.vertex(pt,[fanAngle,fanWidth,m+(extra?2:0)],weights,10,left,across,jitter);
          if(last!==undefined&&k)b.quad(i-band-1,i-1,i,i-band);
          previous=i;
        }
        last=previous;
      };
      const pieces=b.coarse||extra?3:Math.max(3,Math.round(extent*8));
      for(let t=0;t<=pieces;t++)add((extent-.073)*t/pieces,.56+.44*t/pieces);
      add(extent-.041,1);add(extent-.018,.858);add(extent-.005,.508);add(extent,.02);
    }
  }
}
export function peafowlSkin(coarse=false){
  const b=skin(coarse);
  breast(b);crown(b);legSkin(b,0);legSkin(b,1);coverts(b);
  return b.geometry();
}

const skel=[leg(0),leg(1)];
const bones=skel.map(([hip,knee,hock,heel])=>[
  hip.distanceTo(knee),knee.distanceTo(hock),hock.distanceTo(heel)]);
const neckLengths=nape.slice(1).map((p,i)=>p.distanceTo(nape[i]));
const neckAngles=nape.slice(1).map((p,i)=>Math.atan2(p.y-nape[i].y,p.x-nape[i].x));
const peckAngles=[-.44,-.83,-1.19,-1.31];

export function peafowlPose(){
  const r=rig();
  r.bind(spine,pin,bow);
  for(let i=0;i<4;i++)r.bind(1+i,nape[i],nape[i+1]);
  r.bind(head,nape[4],moved(nape[4],.1));
  r.bind(jaw,hingeP,mandible);
  for(let i=0;i<2;i++)for(let j=0;j<4;j++)r.bind(legID(i)+j,skel[i][j],skel[i][j+1]);
  for(let i=0;i<7;i++)r.bind(train+i,rachis[i],rachis[i+1]);
  for(const q of rectrices)r.bind(q.id,q.base,q.end);
  const quill=vector(),socket=vector();
  const knees=[vector(),vector()],paws=[vector(),vector()];
  const links=rachis.map(p=>p.clone());
  const anchors=[pin.clone(),bow.clone(),nape[4].clone(),mandible.clone(),...paws];
  const arc=nape.map(p=>p.clone());
  const shadowLinks=[vector(),vector(),vector(),vector(),vector(),vector(),vector(),vector()];
  const axis=vector(),front=vector(),jawBase=vector();
  const start=vector(),ankle=vector(),knee=vector(),toe=vector();
  function move(s,coverts=1){
    const {walk,phase,alert,sniff,time:t}=s;
    const hen=s.coat===7,up=s.display||0;
    const stride=phase*TAU,step=walk*Math.sin(stride);
    const heave=walk*(.014*Math.cos(2*stride)+.003*Math.sin(stride));
    const rump=anchors[0].set(-.161,.443+heave+.009*sniff+.012*up,.016*step);
    const chest=anchors[1].set(.151,.448+heave-.051*sniff-.012*up,-.014*step);
    r.bone(spine,rump,chest);

    // The neck straightens and holds its gaze for the weight transfer,
    // then the beak darts forward over the next foot.
    arc[0].copy(nape[0]).applyMatrix4(r.m[spine]);
    const gaze=s.yaw+.181*Math.sin(1.33*t)*(1-alert);
    const dart=.145*walk*Math.sin(stride*2+.61)+.06*Math.sin(t*1.841);
    for(let i=0;i<4;i++){
      const a=mix(neckAngles[i]+dart+.08*alert,peckAngles[i],sniff);
      const length=neckLengths[i],along=length*Math.cos(a);
      const twist=.14*gaze*(i+1);
      arc[i+1].copy(arc[i]);
      arc[i+1].x+=along*Math.cos(twist);
      arc[i+1].z+=along*Math.sin(twist);
      arc[i+1].y+=length*Math.sin(a);
      if(i===3)arc[i+1].y=Math.max(.111,arc[i+1].y);
      r.bone(i+1,arc[i],arc[i+1],axis.set(-Math.sin(twist),0,Math.cos(twist)));
    }
    const nod=.05*Math.sin(t*3.56)+.32*s.pitch+.18*s.call-.796*sniff;
    const turn=gaze*(1-.57*sniff);
    axis.set(-Math.sin(turn),0,Math.cos(turn));
    const tip=anchors[2].copy(arc[4]);
    front.set(.1*Math.cos(turn)*Math.cos(nod),.1*Math.sin(nod),.1*Math.sin(turn)*Math.cos(nod)).add(tip);
    r.bone(head,tip,front,axis);
    const gape=.003*sniff+.021*s.call;
    const bill=anchors[3].copy(mandible).applyMatrix4(r.m[head]);
    bill.y=Math.max(.009,bill.y-gape);
    r.bone(jaw,jawBase.copy(hingeP).applyMatrix4(r.m[head]),bill,axis);

    for(let i=0;i<2;i++){
      const id=legID(i);
      const {dx,dz,lift,rock}=s.feet[i];
      const [hip,,,foot]=skel[i];
      start.copy(hip).applyMatrix4(r.m[spine]);
      const end=paws[i].set(foot.x+dx,foot.y+lift,foot.z+dz);
      const [femur,tibia,tarso]=bones[i];
      const back=clamp(.066+dx*.42-lift*.26,.018,.131);
      ankle.set(-back,Math.sqrt(tarso*tarso-back*back),-.44*dz).add(end);
      hinge(start,ankle,femur,tibia,1,knee);
      r.bone(id,start,knee);
      r.bone(id+1,knee,ankle);
      r.bone(id+2,ankle,end);
      // Let the claws roll back only as far as the lifted foot allows.
      const roll=clamp(rock,-Math.asin(clamp(lift/.119)),Math.asin(clamp(lift/.064)));
      r.bone(id+3,end,toe.set(.097*Math.cos(roll),.097*Math.sin(roll)-.007,0).add(end));
      knees[i].copy(ankle);
    }
    for(const q of rectrices){
      if(up===0){
        r.m[q.id].copy(r.m[spine]);
        continue;
      }
      const phi=mix(-q.angle,1.205+.03*q.u*q.u,up);
      const spread=mix(-q.twist,q.u*.851,up);
      const a=Math.cos(phi),b=Math.sin(phi),c=Math.cos(spread),d=Math.sin(spread);
      socket.copy(q.base).applyMatrix4(r.m[spine]).lerp(quill.set(-.171,.491,q.u*.031),up);
      quill.set(-a*c,b*c,d).multiplyScalar(2*q.r).add(socket);
      r.bone(q.id,socket,quill,axis.set(a*d,-b*d,c));
    }
    links[0].copy(rachis[0]).applyMatrix4(r.m[spine]);
    for(let i=0;i<7;i++){
      const f=(i+1)/7,k=links[i+1];
      const last=rachis[i],current=rachis[i+1];
      const bend=(s.curve||0)*Math.min(1,f*1.23)*(1-up);
      const length=last.x-current.x;
      k.x=links[i].x-length*Math.cos(bend);
      k.z=links[i].z+length*Math.sin(bend)+.003*walk*Math.sin(stride-f);
      k.y=current.y+(.014*Math.sin(stride*2-f*3.4)*walk+.041*sniff)*(1-f)+.006*f*Math.sin(2.39*t-i*.495);
      r.bone(train+i,links[i],k,axis.set(Math.sin(bend),0,Math.cos(bend)));
    }
    for(let i=0;i<8;i++){
      const f=i/7;
      shadowLinks[i].set(-.176-.4*f,.512-.118*f,0);
      if(!hen)shadowLinks[i].lerp(links[i],coverts).lerp(axis.set(-.123-.26*f,.517+1.31*f,0),up);
    }
  }
  return {r,move,anchors,paws,knees,links:shadowLinks};
}
