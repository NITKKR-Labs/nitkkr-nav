import {mulberry} from '../lib/noise.js';
import {gustAt} from '../lib/gust.js';
import {growPoint} from './tree-growth.js';

const TAU=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const fade=x=>{const t=clamp(x);return t*t*(3-2*t);};

// Pink petals only come from flowering trees and the brightest dry
// leaves only from trees that turn. Use the same flush as leafColour.
export function sheds(tree,mode){
  if(!tree.traits)return true;
  if(mode===4)return tree.traits[tree.offset/2+6]>178;
  if(mode===3)return tree.traits[tree.offset/2+5]>56;
  return true;
}

// Read the same instanced transform as the tree renderer, including
// leaning stems. Emit from the underside of real sprays. A frond is not
// a broadleaf branch, and grass and open pavement have no emitters.
export function budAt(out,tree,index) {
  const {m,offset:o,buds}=tree;
  const [px,py,pz,narrow,phase=0,open=.57]=buds[index];
  const {x,y,z}=growPoint(out,px,py,pz,tree.traits,o/2);
  out.x=m[o+12]+x*m[o]+y*m[o+4]+z*m[o+8];
  out.y=m[o+13]+y*m[o+5];
  out.z=m[o+14]+x*m[o+2]+y*m[o+6]+z*m[o+10];
  out.narrow=narrow;
  out.phase=phase;
  const a=tree.traits,k=o/2;
  if(a){
    const timing=.36*(phase-.5)+.31*(open-.57)+.21*(a[k+7]/255-.5);
    const autumn=a[k+5]/255;
    out.blossom=a[k+6]/255+.56*timing;
    out.ripe=autumn+timing*Math.min(.98,2*autumn);
  }else out.ripe=out.blossom=undefined;
  return out;
}

function inColour(bud,mode){
  if(mode===4)return bud.blossom==null||bud.blossom>=.818;
  if(mode===3)return bud.ripe==null||bud.ripe>=.32;
  return true;
}

// Three modes share a drag model. A gliding blade changes pitch on
// each turn, a rolling one exposes its edge and loses lift, and a
// curved blade can spiral. Contact with a soft or wet surface arrests
// it earlier. The unit of length is a metre.
export function release(leaf,bud,r,petal,autumn,gust,wind) {
  leaf.x=bud.x;
  leaf.y=bud.y;
  leaf.z=bud.z;
  leaf.age=0;
  leaf.down=0;
  leaf.bounce=0;
  leaf.kick=0;
  leaf.spin=r()<.5?-1:1;
  const variety=r();
  leaf.curve=r()*TAU;
  leaf.rate=2.7+r()*2.9;
  leaf.turn=r()*TAU;
  leaf.slip=.39+r()*.64;
  leaf.yaw=leaf.turn;
  leaf.bank=leaf.tilt=0;
  leaf.flat=null;
  leaf.heavy=petal?.36+r()*.31:.66+r()*.62;
  leaf.length=petal?.05+.053*r():.115+r()*.107;
  leaf.width=petal?.37:bud.narrow?.12+.038*r():.19+.086*r();
  // Long, slender blades favour a side-to-side glide. A short, broad
  // leaf more often rolls. Keep overlap so no species falls in lockstep.
  const glide=petal?.46:.35+.21*clamp((leaf.length-.115)/.107)+.21*clamp((.275-leaf.width)/.15);
  leaf.mode=variety<glide?0:variety<.79?1:2;
  leaf.hue=r();
  if(autumn&&bud.ripe!=null)leaf.hue=.58*(1-fade((bud.ripe-.36)/.57))+.42*leaf.hue;
  if(petal)leaf.hue=.35*(bud.phase??.5)+.65*leaf.hue;
  leaf.kind=petal?7:autumn?6:5;
  leaf.vy=-.137;
  leaf.vx=wind.x*(.15+.29*gust)+Math.cos(leaf.turn)*.21;
  leaf.vz=wind.y*(.15+.29*gust)+Math.sin(leaf.turn)*.21;
  leaf.rest=2.7+3.4*r();
  return leaf;
}

// Integrate a bounded local pool. Decay is exponential and motion is
// substepped by the caller, including on a slow frame after a map jump.
export function drift(p,dt,wind,speed,gust,wet,floor,body,walk) {
  p.age+=dt;
  p.kick=Math.max(0,p.kick-dt);
  const dx=p.x-body.x,dz=p.z-body.z,d2=dx*dx+dz*dz;
  const air=speed*(.132+.287*gust);
  if(walk>.34&&body.w>0&&p.kick===0&&d2<(p.down ? .39 : .67)&&Math.abs(body.y-p.y)<1.41){
    // A foot or a passing wheel can lift dry litter, but a standing
    // player cannot keep it suspended, and rain pins it to the path.
    // An approaching shoe enters the outer wake before it reaches a
    // grounded blade. Spend the cooldown only on actual contact.
    const push=clamp(walk*.51)*(1-.58*d2)*(1-.89*wet);
    if(!p.down||push>.16){
      const k=push/Math.sqrt(.03+d2);
      p.vx+=dx*k*2.1;
      p.vz+=dz*k*2.1;
      p.vy+=push*1.77;
      p.kick=.76;
      if(p.down){p.down=0;p.bounce=0;p.flat=null;}
    }
  }
  if(p.down){
    p.down+=dt;
    if(p.down>p.rest||p.age>25)return false;
    const slide=Math.exp(-dt*(3.2+9.*wet));
    p.vx*=slide;p.vz*=slide;
    p.x+=dt*p.vx;p.z+=dt*p.vz;
    p.y=floor+.005;
    p.bank*=Math.exp(-dt*17);
    p.tilt*=Math.exp(-dt*19);
    p.yaw+=p.spin*dt*1.7*slide*Math.exp(-p.down*5);
    return true;
  }
  const t=p.age;
  const phase=p.rate*t+p.curve+.38*Math.sin(t*1.9+p.turn);
  const wave=Math.sin(phase),over=Math.cos(phase);
  const roll=p.mode===1,spiral=p.mode===2;
  const angle=p.turn+(spiral?p.spin*phase:.36*over);
  const lateral=p.slip*(spiral?1.31:roll?.57*over:1.21*wave);
  const signal=roll?Math.sin(phase*1.35):over;
  const lift=roll?.49:.31;
  const terminal=p.heavy*(1.02+lift*signal*signal+.12*wave);
  const drag=1-Math.exp(-dt*5.17);
  p.vx+=(wind.x*air+Math.cos(angle)*lateral-p.vx)*drag;
  p.vz+=(wind.y*air+Math.sin(angle)*lateral-p.vz)*drag;
  p.vy+=(-terminal+.24*gust*wave-p.vy)*(1-Math.exp(-dt*4.61));
  p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
  const above=p.y-floor;
  // Ease into a flat landing even when the leaf is upside down.
  const free=fade((above-.009)/(.69*p.length));
  p.yaw=angle+(spiral?.41:roll?.29:.92)*wave+t*.36*p.spin;
  p.tilt=(.31+.43*wave)*free;
  const bank=roll?p.spin*phase*1.4:spiral?.59+.42*wave:1.15*over;
  // Fix a landing face once. Wrapping an angle during that last
  // quarter turn can otherwise cause a one-frame reversal.
  if(free<1&&p.flat===null)p.flat=Math.round(bank/TAU)*TAU;
  p.bank=(bank-(p.flat??Math.round(bank/TAU)*TAU))*free;
  if(above<=.005){
    p.y=floor+.005;
    const energy=-p.vy*(1-.89*wet);
    // After a light skip, drag turns the last translation into a slide.
    if(!p.bounce&&energy>.38){
      p.vy=Math.min(1.24,energy*.65);
      p.vx+=wind.x*air*.27;p.vz+=wind.y*air*.27;
      p.bounce=1;
    }else{
      p.down=.001;
      p.vy=0;
      p.vx*=.55;p.vz*=.55;
    }
  }
  return p.age<25;
}

// The two scaled axes and centre are sufficient to draw the existing
// folded leaf, including its veins, during flight and after it lands.
export function writePose(out,i,p,scale) {
  const a=Math.cos(p.yaw),b=Math.sin(p.yaw);
  const c=Math.cos(p.tilt),d=Math.sin(p.tilt);
  const e=Math.cos(p.bank),f=Math.sin(p.bank);
  const length=p.length*scale,width=p.width*length;
  out[i]=p.x;out[i+1]=p.y;out[i+2]=p.z;out[i+3]=length;
  out[i+4]=a*c;out[i+5]=d;out[i+6]=b*c;out[i+7]=p.hue;
  out[i+8]=(-b*e-a*d*f)*width;out[i+9]=c*f*width;
  out[i+10]=(a*e-b*d*f)*width;out[i+11]=p.kind;
}

// Make space in the ground draw once per cell. Reuse the invisible outer
// ring first, then the faintest pieces. Keep at least half of a sparse
// patch for static detail. Never change the triangle or instance count.
export function reserveDrops(data,count,limit,x,z,reach){
  const slots=Math.min(limit,Math.floor(count/2));
  let slot=0;
  for(const fraction of [1,.81,.58,0]){
    if(slot===slots)break;
    const edge=(reach*fraction)**2;
    for(let i=slot;i<count&&slot<slots;i++){
      const a=i*8,dx=data[a]-x,dz=data[a+1]-z;
      if(dx*dx+dz*dz<edge)continue;
      // Move the displaced entry into the vacated outer slot.
      if(i!==slot)data.copyWithin(a,slot*8,slot*8+8);
      slot++;
    }
  }
  data.fill(0,0,slots*8);
  return slots;
}

// A local pool borrows instances from the litter batch. No scan of the
// campus or update to the static patch is needed on a stationary frame.
export function leafFall(field,small,surface,blocked) {
  const u=field.uniforms,wind=u.uWind.value,flow=u.uCanopyFlow.value;
  const body=u.uPushers.value[0],noise=u.tNoise.value.image;
  const limit=small?26:50;
  const pool=Array.from({length:limit},()=>({}));
  const r=mulberry(719611^Math.floor(flow.z*1e6));
  const bud={},support={};
  const radius=18;
  const sources=[];
  let total=0,weight=0,clock=.13,credit=0,pending=null,wait=0,previous=0;
  let px=Infinity,pz=Infinity,bx=Infinity,bz=Infinity;
  let rustle=0,previousSeason=0,travelX=0,travelZ=0;
  function setTrees(trees) {
    sources.length=0;weight=0;
    for(const tree of trees){
      if(!tree.buds.length||tree.distance>(radius+4)**2)continue;
      weight+=1/(1+.017*tree.distance);
      tree.threshold=weight;
      sources.push(tree);
    }
  }
  function choose(){
    const k=r()*weight;
    for(const tree of sources)if(k<=tree.threshold)return tree;
  }
  const candidate={};
  function emit(tree,camera,mode,gust,burst=false){
    if(!tree)return;
    const eye=camera.position,view=camera.matrixWorld.elements;
    const lens=camera.projectionMatrix.elements[0];
    const narrow=clamp((lens-.99)*.86);
    let best=-Infinity,chosen;
    const speed=Math.hypot(travelX,travelZ);
    // Spend most of the pool on exposed buds ahead of the walker.
    // Choose once at release. Turning around never moves a live leaf.
    // Prefer real boughs the walker will pass under as the blade reaches
    // eye level. A gust may strip several buds from the same tree.
    const trials=(burst?10:speed>1?28:18)+Math.round(14*narrow);
    for(let i=0;i<trials;i++){
      const source=burst||i<7?tree:choose();
      if(!sheds(source,mode))continue;
      budAt(candidate,source,Math.floor(r()*source.buds.length));
      if(!inColour(candidate,mode))continue;
      const {x,y,z}=candidate;
      if(y<1.26||y>13||blocked(x,z))continue;
      const d2=(x-eye.x)**2+(z-eye.z)**2;
      if(d2>radius*radius)continue;
      const time=Math.max(.17,(y-eye.y)*(mode===4?1.43:.82));
      const ahead=Math.min(time,2.6,10/Math.max(.1,speed));
      const drift=flow.w*time*(.136+.23*gust);
      const dx=x+wind.x*drift-eye.x-travelX*ahead;
      const dz=z+wind.y*drift-eye.z-travelZ*ahead;
      const d=Math.sqrt(dx*dx+dz*dz+.05);
      const depth=-(dx*view[8]+dz*view[10]);
      const angle=depth/d;
      // Portrait screens can see only a narrow wedge of the same grove.
      // Favour tips inside that wedge without following the camera in flight.
      const lateral=Math.abs(dx*view[0]+dz*view[2])*lens;
      const inFrame=fade((depth-lateral)/(.15+.43*d));
      const score=angle+.6*r()-.076*Math.abs(d-5)-.047*y+(i<7?.23:0)+
        narrow*(1.36*inFrame-.16*Math.abs(lateral-.53*depth));
      if(score<=best)continue;
      best=score;
      chosen=source;
      Object.assign(bud,candidate);
    }
    if(best===-Infinity)return;
    const local=gustAt(noise,flow,chosen.x,chosen.z);
    // Follow the dominant stem and bough displacement at release. The
    // centimetre-scale twist of the outer leaf corners stays on the GPU.
    const group=33.4*bud.phase+.71*chosen.x+.43*chosen.z;
    const {traits,m,offset}=chosen;
    const rate=traits?.length ? .47+Math.sqrt(Math.min(1,traits[offset/2+3]/255/m[offset+5])) : 1;
    const give=traits?.length ? 1.19-.35*traits[offset/2+2]/255 : 1;
    const beat=flow.z*(2.15+1.73*bud.phase)*(.74+.26*rate)+group;
    const sway=Math.sin(beat+local*1.44);
    const lift=fade((bud.y-.19)/5.81);
    const load=.28*u.uWet.value+.61*u.uSnow.value;
    const push=Math.min(8,flow.w)*(.25+.75*lift);
    const flex=fade((bud.y-.48)/13.22);
    const mass=.437*chosen.x+.283*chosen.z;
    const phase=mass-Math.floor(mass);
    const t=phase*6.28+flow.z*(1.37+.64*phase)*rate-.55*flex;
    const trunk=flex*Math.min(9,flow.w)*(.87+.26*phase)*give;
    const reach=trunk*(.005+.054*local+(.009+.012*local)*Math.sin(t+.69*local))
      +push*(.004+.034*local+(.006+.010*local)*sway);
    const across=trunk*(.005+.008*local)*Math.sin(t*1.73+3.14*phase)
      +push*(.006+.011*local)*Math.sin(beat*1.57+.88*group-.94*local);
    bud.x+=wind.x*reach-wind.y*across;
    bud.z+=wind.y*reach+wind.x*across;
    bud.y+=push*(.007+.013*local)*sway*(1-load)-.117*load*lift;
    pending=chosen;
    return release(pool[total++],bud,r,mode===4,mode===3,local,wind);
  }
  function update(camera,dt,reduced,mode,buffer,instances){
    const eye=camera.position;
    const cap=Math.min(limit,instances);
    const array=buffer.array;
    const season=mode===3||mode===4?mode:0;
    const seasonal=season!==0;
    const far=(eye.x-px)**2+(eye.z-pz)**2>12**2||previousSeason!==season;
    previousSeason=season;
    const calm=reduced||u.uSnow.value>.48||(u.uSnowFall?.value??0)>.01;
    if(far||calm||dt>.26){
      total=credit=0;pending=null;
      clock=.12;rustle=0;
    }
    if(far||calm||dt<=0||dt>.26){
      travelX=travelZ=0;
    }else{
      const k=-Math.expm1(-dt*5.4);
      travelX+=k*(Math.max(-9,Math.min(9,(eye.x-px)/dt))-travelX);
      travelZ+=k*(Math.max(-9,Math.min(9,(eye.z-pz)/dt))-travelZ);
    }
    px=eye.x;pz=eye.z;
    const distance=Math.hypot(bx-body.x,bz-body.z);
    const walk=distance<2.5&&dt>.00001?Math.min(9,distance/dt):0;
    bx=body.x;bz=body.z;
    const amount=gustAt(noise,flow,px,pz);
    const speed=flow.w,wet=u.uWet.value;
    if(!calm&&dt>0&&dt<=.26){
      const density=Math.min(1,weight*.63);
      rustle+=(density*(.14+amount*.86)-rustle)*-Math.expm1(-dt*6.1);
      if(far&&weight&&speed>.1){
        // A teleport can arrive in mid-gust. Integrate a few older
        // releases from the local trees before showing the first frame.
        const n=Math.min(cap,Math.ceil((seasonal?9:3)*density));
        for(let i=0;i<n;i++){
          const p=emit(choose(),camera,mode,amount);
          if(!p)continue;
          const age=Math.max(0,(p.y-.34)*(.2+.63*r())/p.heavy);
          for(let j=0;j<Math.min(144,Math.floor(age*24));j++)
            drift(p,1/24,wind,speed,amount,wet,0,body,0);
        }
      }
      if(weight&&total<cap&&(speed>.1||seasonal)){
        clock-=dt;wait-=dt;
        const next=clock<=0&&credit===0;
        if(next){
          pending=choose();
          const gust=gustAt(noise,flow,pending.x,pending.z);
          // A quiet period, the first loose leaf, then a short shower
          // from the same crown. The next group can skip a gust.
          const force=clamp(.185*speed+.68*gust);
          const moving=fade((Math.hypot(travelX,travelZ)-.43)/4.5);
          const rate=(seasonal?4.2:.52+1.16*force)*(.73+.27*density)*(1+.84*moving);
          clock=(.36-Math.log(.05+.95*r()))/rate;
          credit=1+Math.floor(r()*(seasonal?5:3.7)*force*gust);
          wait=0;
        }
        if(credit>0&&wait<=0){
          emit(pending,camera,mode,amount,!next);
          wait=.055+.216*r();
          credit--;
        }
      }
      const steps=Math.max(1,Math.ceil(dt*48));
      for(let i=0;i<total;){
        const leaf=pool[i];
        let keep=(leaf.x-px)**2+(leaf.z-pz)**2<(radius+3)**2&&!blocked(leaf.x,leaf.z);
        if(keep){
          const gust=leaf.down?0:gustAt(noise,flow,leaf.x,leaf.z);
          const floor=leaf.y<.85?(surface(leaf.x,leaf.z,support)||0):0;
          const drag=leaf.y>=.85?wet:support.water?1:
            Math.max(wet,support.sand ? .58 : support.turf ? .52 : 0);
          for(let j=0;j<steps&&keep;j++)
            keep=drift(leaf,dt/steps,wind,speed,gust,drag,floor,body,walk);
        }
        if(!keep){pool[i]=pool[--total];pool[total]=leaf;continue;}
        i++;
      }
    }
    const count=Math.min(cap,total);
    for(let i=0;i<count;i++){
      const p=pool[i];
      const d=Math.hypot(p.x-px,p.y-eye.y,p.z-pz);
      const f=fade((d-.49)/1.04)*fade((radius+2-d)/4)*fade(p.age/.177)*fade((p.rest-p.down)/1.23);
      writePose(array,i*12,p,f);
    }
    if(count<previous)array.fill(0,count*12,previous*12);
    if(count||previous) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0,Math.max(count,previous)*12);
      buffer.needsUpdate=true;
    }
    previous=count;
  }
  return {update,setTrees,limit,get rustle(){return rustle;}};
}

// The seasonal particle pass sees a larger ring than the close mesh.
// Slot a 5 × 5 window of tree cells by world address. Replacing an
// outer row leaves every overlapping branch at exactly the same index.
export function seasonalBuds(grid) {
  let oldX=Infinity,oldZ=Infinity,oldCount=0,oldMode=0;
  const bud={};
  return function fill(camera,attribute,count,mode=0){
    const x=Math.floor(camera.x/12),z=Math.floor(camera.z/12);
    if(oldX===x&&oldZ===z&&oldCount===count&&oldMode===mode)return;
    oldX=x;oldZ=z;oldCount=count;oldMode=mode;
    const cells=25;
    const slots=Math.ceil(count/attribute.meshPerAttribute);
    const a=attribute.array;
    a.fill(0,0,slots*4);
    for(let i=x-2;i<=x+2;i++)for(let j=z-2;j<=z+2;j++){
      const key=i+2048*j;
      const cell=grid.get(key);
      if(!cell)continue;
      const first=(i%5+5)%5+5*((j%5+5)%5);
      const r=mulberry(Math.imul(key,981871)+9169);
      for(let k=first;k<slots;k+=cells){
        const firstTree=Math.floor(r()*cell.length);
        for(let n=0;n<cell.length;n++){
          const tree=cell[(firstTree+n)%cell.length];
          if(!tree.buds.length||!sheds(tree,mode))continue;
          budAt(bud,tree,Math.floor(r()*tree.buds.length));
          if(bud.y<1.32||bud.y>15.||!inColour(bud,mode))continue;
          attribute.setXYZW(k,bud.x,bud.y,bud.z,r());
          break;
        }
      }
    }
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0,slots*4);
    attribute.needsUpdate=true;
  };
}
