// Presentation layer in camera space. Every frame begins with the exact
// collision-tested, unmodified view, even across zooms and match replays.
import {MathUtils,Quaternion,Euler} from 'three';
const {clamp,smoothstep,damp}=MathUtils;
export function createInertia(camera,frame,{phone=false,quality='medium'}={}){
  const clear=new Quaternion(),shown=new Quaternion(),spin=new Quaternion(),angles=new Euler();
  const stats={fov:0,roll:0,pitch:0,shutter:0,impulse:0};
  let applied=false,base=0,wide=0,lean=0,previous=0;
  let bump=0,age=1,sign=1,pulse=1,shake=0,seed=461;
  function restore(){
    if(!applied)return;
    applied=false;
    if(camera.quaternion.equals(shown))camera.quaternion.copy(clear);
    if(stats.fov&&camera.fov===base+stats.fov){
      camera.fov=base;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
  function reset(){
    restore();
    wide=lean=bump=shake=previous=frame.shutter=0;
    age=1;
    stats.fov=stats.roll=stats.pitch=stats.shutter=stats.impulse=0;
  }
  function impulse(force,axis=0,direction=-1){
    if(!(force>.04))return;
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const a=seed/4294967296;
    pulse=.91+.18*a;
    sign=clamp(axis*.82+(a-.5)*.58,-1,1);
    bump=clamp(bump*Math.exp(-age*13)+direction*force,-1.18,1.18);
    shake=clamp(shake*Math.exp(-age*17)+force*force,0,1.2);
    age=0;
  }
  function apply(dt,{enabled=true,speed=0,turn=0,third=true,cycle=false,inside=false,sport=false,travel=true,zoom=1}={}){
    restore();
    if(!enabled||!(dt>0)||!Number.isFinite(speed)){reset();return;}
    const pace=travel?smoothstep(Math.min(7,speed),1.95,7):0;
    const high=cycle?smoothstep(speed,6.8,11):0;
    const steady=1/Math.max(1,zoom);
    const amount=(third?1:.61)*(phone?.85:1)*(inside?.53:1)*(sport?.54:1)*steady*steady;
    const target=(4.9*pace+1.6*high)*amount;
    wide=damp(wide,target,wide<target?6.3:8.4,dt);
    if(target===0&&wide<.002)wide=0;
    // Lateral acceleration gives the horizon a small weight through the
    // turn. Do not bank twice on the cycle's existing first person roll.
    const bank=cycle&&!third?0:clamp(turn*speed*.00069,-.013,.013)*amount*pace;
    lean=damp(lean,bank,9.3,dt);
    if(Math.abs(lean)<.00001&&!bank)lean=0;
    const decel=clamp((previous-speed)/dt,0,18);
    previous=speed;
    const t=pulse*(age+Math.min(.008,dt*.5));
    const ring=t<.6?Math.sin(t*30)*Math.exp(-t*11.7):0;
    const rattle=t<.36?Math.sin(t*78)*Math.exp(-t*19)*shake:0;
    const gain=(third?1:.54)*(phone?.83:1)*(sport?.7:1)*steady;
    const pitch=gain*(bump*ring*.022+rattle*.0034)-decel*pace*.00008*amount;
    const roll=lean+gain*sign*(Math.abs(bump)*ring*.009+rattle*.0049);
    const yaw=gain*sign*rattle*.0036;
    age+=dt;
    // Shutter duration in seconds. The shader takes care of framerate
    // and projects every surface independently through the prior lens.
    frame.shutter=phone||quality==='low'||inside||!travel?0:
      (.0094*pace+.002*high)*(third?1:.62)*(sport?.5:1)*steady/Math.max(1/160,dt);
    Object.assign(stats,{fov:wide,roll,pitch,shutter:frame.shutter,impulse:Math.abs(bump)*Math.exp(-age*11.7)});
    if(!wide&&!roll&&!pitch&&!yaw)return;
    base=camera.fov;
    clear.copy(camera.quaternion);
    if(wide){camera.fov+=wide;camera.updateProjectionMatrix();}
    camera.quaternion.multiply(spin.setFromEuler(angles.set(pitch,yaw,roll,'YXZ')));
    shown.copy(camera.quaternion);
    camera.updateMatrixWorld();
    applied=true;
  }
  return {restore,reset,apply,impulse,stats};
}
