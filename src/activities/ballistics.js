// Integrate shots in the court's local axes with the target at x=z=0. Geometry,
// collision distances and the visual target share the same surveyed layout.
import {Vector3} from 'three';
import {COURTS} from '../campus/architecture/sports-layout.js';

const hoop=COURTS.basketball;
const goal=COURTS.football;
const G=9.81;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const forgiving=(x,band)=>Math.sign(x)*Math.max(0,Math.abs(x)-band);
const basketRadius=0.119, footballRadius=0.11;
export {STATIONS,PENALTY} from '../social/protocol.js';
export const ballSize=id=>id==='basketball'?basketRadius:footballRadius;
export const targetPower=(id,spot)=>id==='basketball' ? 0.47+0.105*(Math.hypot(spot.x,spot.z)-4) : 0.72;
export const points=spot=>Math.hypot(spot.x,spot.z)>6.75?3:2;

export function planShot(id,spot,aim,power) {
  const p=new Vector3(),v=new Vector3();
  const error=power-targetPower(id,spot);
  if(id==='basketball'){
    const length=Math.hypot(spot.x,spot.z);
    const dx=-spot.x/length,dz=-spot.z/length;
    p.set(spot.x+dx*0.43,1.99,spot.z+dz*0.43);
    // Solve for the ascending and descending legs around a chosen apex. The
    // release window is intentionally forgiving on small touch displays.
    const x=forgiving(clamp(aim.x,-6,6),0.055);
    const y=hoop.rimY+forgiving(clamp(aim.y-hoop.rimY,-1.5,1.8),0.09)*0.67;
    const apex=Math.max(hoop.rimY+0.27*length,y+0.69);
    const rise=Math.sqrt(2*(apex-p.y)/G), fall=Math.sqrt(2*(apex-y)/G);
    const multiplier=1+0.55*forgiving(error,0.038);
    v.set((-p.x-dz*x)/(rise+fall),rise*G,(-p.z+dx*x)/(rise+fall)).multiplyScalar(multiplier);
  } else {
    p.set(0,goal.surfaceY+footballRadius,11);
    const speed=10.5+17.8*power;
    const time=p.z/speed;
    const y=clamp(aim.y,-0.38,4.9)+5.4*forgiving(error,0.074);
    v.set(clamp(aim.x,-7.4,7.4)/time,(y-p.y)/time+0.5*G*time,-speed);
  }
  return {p,v};
}

export function prediction(plan,t,out) {
  out.copy(plan.p).addScaledVector(plan.v,t);
  out.y-=0.5*G*t*t;
  return out;
}

export function readyKeeper(clock,attempt,out={}) {
  out.x=0.85*Math.sin(clock*2.06+attempt*3.78);
  out.y=0;out.z=0.74;
  out.dive=0;out.side=1;out.high=0;out.phase=clock*0.48;
  return out;
}

// Local effects sample contacts inside the 300 Hz solve. A spectator needs
// only the shot, so no observations or extra simulation steps are required.
export function createShot(id,plan,startX=0,contact) {
  const basket=id==='basketball';
  const radius=ballSize(id);
  const p=plan.p.clone(), v=plan.v.clone(), normal=new Vector3();
  const ground=(basket?hoop:goal).surfaceY;
  const keeper=readyKeeper(0,0);
  const shot={p,v,radius,ground,keeper,age:0,made:false,miss:false,saved:false,
    bounce:0,rim:false,board:false,frame:false,finished:false};
  const meet=(p.z-0.74)/Math.max(0.1,-v.z);
  const targetX=p.x+v.x*meet;
  const targetY=p.y+v.y*meet-0.5*G*meet*meet;
  const side=targetX>=startX?1:-1;
  let impulse=0,netted=false;

  // Resolve contact against the closest point of a static bar (or moving glove).
  function hit(x,y,z,r,restitution){
    normal.set(p.x-x,p.y-y,p.z-z);
    const d=normal.length();
    if(d>radius+r || d<1e-6)return false;
    normal.multiplyScalar(1/d);
    p.addScaledVector(normal,radius+r-d+1e-5);
    const depth=v.dot(normal);
    if(depth>=0)return false;
    impulse=-(1+restitution)*depth;
    v.addScaledVector(normal,impulse);
    return true;
  }
  function basketball(lastY){
    const h=hoop.rimY;
    if(!shot.made){
      const d=Math.max(1e-5,Math.hypot(p.x,p.z));
      if(hit(p.x*hoop.rimR/d,h,p.z*hoop.rimR/d,0.011,0.55)){
        shot.rim=true;
        contact?.('rim',shot,impulse,normal);
      }
      if(hit(clamp(p.x,-0.9,0.9),clamp(p.y,h-0.15,h+0.9),-0.421,0.021,0.68)){
        shot.board=true;
        contact?.('board',shot,impulse,normal);
      }
      if(lastY>h && p.y<=h && v.y<0 && d<hoop.rimR && !shot.bounce){
        shot.made=true;
        contact?.('net',shot,-v.y);
      }
    }
    if(shot.made && p.y>h-0.44){
      // A swish loses lateral momentum as the net tapers to a ball-width opening.
      v.x*=0.88;v.z*=0.88;
      p.x*=0.92;p.z*=0.92;
    }
  }
  function goalie(){
    const reach=ease((shot.age-0.105)/0.39);
    const distance=clamp(targetX-startX,-1.72,1.72);
    keeper.side=side;
    keeper.dive=reach*clamp(Math.abs(distance)/0.86,0,1);
    keeper.x=startX+distance*reach;
    keeper.high=clamp((targetY-1.29)/0.8,-1,1);
    keeper.y=Math.max(0,keeper.high)*0.315*reach;
    keeper.phase=shot.age;
    if(shot.saved || shot.made || Math.abs(p.z-keeper.z)>0.42)return;
    const hip=keeper.x, lean=side*keeper.dive;
    const y=keeper.y, head=hip+0.45*lean;
    let touched=hit(hip+0.18*lean,clamp(p.y,0.91+y,1.45+y),keeper.z,0.214,0.34)
      || hit(head,y+1.71-0.15*keeper.dive,keeper.z,0.144,0.43);
    for(const s of [-1,1]){
      if(touched)break;
      touched=hit(hip+s*0.127,clamp(p.y,y+0.1,y+0.86),keeper.z,0.102,0.36)
        || hit(hip+s*0.703+0.23*lean,y+1.32+keeper.dive*keeper.high*0.43,keeper.z+0.13,0.145,0.28)
        || hit(hip+s*0.416+0.20*lean,y+1.392+keeper.dive*keeper.high*0.22,keeper.z+0.08,0.115,0.29);
    }
    if(touched){
      shot.saved=true;
      v.z=Math.max(2.1,Math.abs(v.z)*0.7);
      v.x+=side*1.87;
      contact?.('save',shot,impulse,normal);
    }
  }
  function football(){
    const w=goal.goalWidth/2,h=goal.goalY;
    goalie();
    if(!shot.made){
      if(hit(p.x>0?w:-w,clamp(p.y,0,h),0,0.06,0.65) ||
        hit(clamp(p.x,-w,w),h,0,0.06,0.65)){
        shot.frame=true;
        contact?.('post',shot,impulse,normal);
      }
      if(p.z<-radius) {
        if(!shot.miss && !shot.saved && Math.abs(p.x)+radius<w && p.y+radius<h){
          shot.made=true;
          contact?.('goal',shot,v.length());
        }
        else shot.miss=true;
      }
    }
    if(shot.made){
      // Back and side netting, including the goal's sloped rear panel.
      const net=-2.03+1.1*clamp(p.y/h,0,1)+radius;
      // The sloping net can keep touching the same ball for several
      // substeps. Only its first compression should shake the net.
      let loss=0;
      if(p.z<net){loss=1.17*Math.abs(v.z);p.z=net;v.multiplyScalar(0.17);v.z=Math.abs(v.z);}
      if(Math.abs(p.x)>w-radius){loss=Math.max(loss,1.34*Math.abs(v.x));p.x=Math.sign(p.x)*(w-radius);v.x*=-0.34;}
      if(p.y>h-radius){loss=Math.max(loss,1.3*Math.abs(v.y));p.y=h-radius;v.y=-Math.abs(v.y)*0.3;}
      if(loss>0&&!netted){
        netted=true;
        contact?.('net',shot,loss);
      }
    }
  }
  let residue=0;
  function advance(dt){
    // A fixed simulation clock makes the same release rebound identically on
    // spectators' devices. The fastest kick moves less than a radius per step.
    const h=1/300;
    residue+=dt*300;
    const n=Math.floor(residue+1e-8);
    residue-=n;
    for(let i=0;i<n;i++){
      shot.age+=h;
      const previous=p.y;
      p.addScaledVector(v,h);
      p.y-=0.5*G*h*h;
      v.y-=G*h;
      if(basket)basketball(previous);else football();
      if(p.y<=ground+radius && v.y<0){
        p.y=ground+radius;
        const down=-v.y;
        if(down>0.34)shot.bounce++;
        v.y=Math.abs(v.y)*(basket?0.69:0.45);
        v.x*=0.82;v.z*=0.82;
        if(basket && !shot.made)shot.miss=true;
        if(down>0.34)contact?.('floor',shot,down+v.y);
      }
    }
    shot.finished=basket?shot.age>3.45 || (shot.age>2.15 && shot.bounce>0):shot.age>1.61;
  }
  shot.advance=advance;
  return shot;
}
