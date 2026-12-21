// A solo challenge. Timing, scoring and course furniture are local and temporary.
// Only the final best time in seconds is retained on this browser.
import * as T from 'three';
import {AQUA,SUN,VERMILION,WHITE,batch,chevron,celebration} from '../activities/art.js';

const record='nit.slalom.280.v1';
const clamp=t=>Math.max(0,Math.min(1,t));
const width=1.38;
const stations=[23,51.55,78.79,105,130,154,176,199,220,240,260,280];

// Use the actual avenue polyline. The two STOP barricades are on opposite
// shoulders 51.55 and 78.79 metres from START. Keep the gates opposite them.
export function slalomCourse(start){
  const yaw=Math.PI-T.MathUtils.degToRad(start.bearing);
  const forward={dx:Math.sin(yaw),dz:Math.cos(yaw)};
  const points=start.road?.pts??[];
  let error=Infinity, closest=0,step=1;
  for(let k=1;k<points.length;k++){
    const [x,z]=points[k-1], dx=points[k][0]-x, dz=points[k][1]-z;
    const u=clamp(((start.x-x)*dx+(start.z-z)*dz)/(dx*dx+dz*dz||1));
    const d=Math.hypot(start.x-x-dx*u,start.z-z-dz*u);
    if(d>=error)continue;
    error=d;
    step=dx*forward.dx+dz*forward.dz<0?-1:1;
    closest=step>0?k:k-1;
  }
  const segments=[{x:start.x,z:start.z,s:0,...forward}];
  for(let k=closest; k>=0 && k<points.length;k+=step){
    const prev=segments.at(-1);
    const [x,z]=points[k], dx=x-prev.x, dz=z-prev.z, len=Math.hypot(dx,dz);
    if(len<0.01)continue;
    prev.dx=dx/len;prev.dz=dz/len;
    segments.push({x,z,s:prev.s+len,dx:prev.dx,dz:prev.dz});
    if(segments.at(-1).s>=stations.at(-1))break;
  }
  return stations.map((s,i)=>{
    const seg=segments.findLast(p=>p.s<=s);
    const {dx,dz}=seg;
    const offset=i===stations.length-1?0:i%2?-1.62:1.62;
    return {x:seg.x+dx*(s-seg.s)-dz*offset,z:seg.z+dz*(s-seg.s)+dx*offset,
      s,dx,dz,yaw:Math.atan2(dx,dz),offset};
  });
}

function cones(root,field) {
  const profile=[[.209,0],[.209,.052],[.188,.071],[.156,.074],
    [.047,.661],[.04,.67],[.023,.67],[.023,.596],[0,.596]];
  const geometry=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),14);
  const material=new T.ShaderMaterial({
    glslVersion:T.GLSL3,uniforms:{uEye:field.uniforms.uEye},
    vertexShader:`
      out vec3 vTint;
      out float vHeight;
      void main(){
        vec3 N=mat3(instanceMatrix)*normal;
        float light=.78+.24*dot(normalize(N),normalize(vec3(.6,.68,-.31)));
        vTint=instanceColor*light;
        vHeight=position.y;
        gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float uEye;
      in vec3 vTint;
      in float vHeight;
      layout(location=0) out vec4 outC;
      void main(){
        vec3 c=vTint;
        if(vHeight<.073)c=vec3(.034,.046,.055);
        else if(abs(vHeight-.43)<.048 || abs(vHeight-.565)<.036)c=vec3(1.33);
        outC=vec4(c/max(.22,uEye),.39);
      }`,
  });
  const mesh=new T.InstancedMesh(geometry,material,12);
  mesh.name='Slalom cones';
  mesh.frustumCulled=false;
  root.add(mesh);
  const m=new T.Matrix4(),tint=new T.Color();
  return {
    reset(){mesh.count=0;},
    place(x,z,color){
      const i=mesh.count++;
      mesh.setMatrixAt(i,m.makeTranslation(x,.025,z));
      mesh.setColorAt(i,tint.set(color));
    },
    flush(){mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;},
    dispose(){mesh.removeFromParent();mesh.dispose();material.dispose();geometry.dispose();},
  };
}

function readBest(){
  try{
    const old=Number(globalThis.localStorage?.getItem(record));
    if(old>26 && Number.isFinite(old))return old;
  }catch{}
  return 0;
}

export function createSlalom({start,scene,field,player,notify,reduceMotion}){
  const root=new T.Group();
  root.name='Avenue slalom';
  scene.add(root);
  const gates=slalomCourse(start);
  const posts=cones(root,field);
  const arrows=batch(root,field,new T.BoxGeometry(),190,'Slalom lane markers',true);
  const streamers=celebration(root,field);
  const state={phase:'ready',index:0,total:gates.length,elapsed:0,time:0,penalty:0,
    passed:0,missed:0,best:readBest(),next:gates[0].s,newBest:false,last:0,progress:0};
  let prevX=player.x,prevZ=player.z;
  function draw(){
    posts.reset();arrows.reset();
    const i=state.index;
    for(let n=Math.max(0,i-1);n<Math.min(gates.length,i+4);n++){
      const g=gates[n],done=n<i,finish=n===gates.length-1,live=n===i;
      const tint=done?(state.last>0?AQUA:VERMILION):finish?SUN:live?AQUA:0xff7427;
      const at=(side,along,y,w,h,d,color)=>arrows.place(
        g.x+side*g.dz+along*g.dx,y,g.z-side*g.dx+along*g.dz,w,h,d,g.yaw,color);
      for(const s of [-1,1]){
        const side=s*width;
        posts.place(g.x+side*g.dz,g.z-side*g.dx,tint);
        // Flexible outward pennants leave sightlines between the two cones.
        at(side,0,1.03,.031,1.23,.031,WHITE);
        at(side+s*.22,0,1.433,.443,.341,.024,tint);
        at(side+s*.41,-.016,1.433,.041,.341,.012,WHITE);
        at(side,0,.038,.46,.017,.46,0x344549);
      }
      if(finish){
        for(let j=0;j<14;j++)for(let k=0;k<2;k++)
          at((j-6.5)*width/7,(k-.5)*.198,.042,.201,.014,.201,(j+k)%2?WHITE:0x192731);
      }else for(let j=-4;j<=4;j++)at(j*.279,0,.042,.213,.014,.121,tint);
      if(done)continue;
      const p=gates[n-1]??start;
      // A cubic lateral transition prevents the diagonal guides cutting
      // through either STOP sign. Taper the arrows at the gate line.
      const lat=(g.x-p.x)*g.dz-(g.z-p.z)*g.dx;
      const line=(g.x-p.x)*g.dx+(g.z-p.z)*g.dz;
      for(let k=1;k<=6;k++){
        const t=k/7, v=t*t*(3-2*t);
        const x=p.x+t*line*g.dx+v*lat*g.dz,z=p.z+t*line*g.dz-v*lat*g.dx;
        const yaw=g.yaw+Math.atan2(6*lat*t*(1-t),line);
        chevron(arrows,x,.049,z,yaw,live?1.14:.84,live?tint:WHITE);
      }
    }
    posts.flush();arrows.flush();
  }
  draw();
  function update(dt,pedalling){
    const s=state;
    streamers.update(dt);
    if(s.phase==='result')return false;
    const begin=s.phase==='ready'&&pedalling;
    if(begin)s.phase='riding';
    const g=gates[s.index];
    const distance=(x,z)=>(g.x-x)*g.dx+(g.z-z)*g.dz;
    const before=distance(prevX,prevZ),now=distance(player.x,player.z);
    const alpha=clamp(before/(before-now||1));
    const x=prevX+(player.x-prevX)*alpha,z=prevZ+(player.z-prevZ)*alpha;
    prevX=player.x;prevZ=player.z;
    s.next=Math.max(0,now);
    s.progress=clamp((g.s-s.next)/gates.at(-1).s);
    if(s.phase==='ready')return false;
    const crossed=before>0&&now<=0;
    const finish=crossed&&s.index===s.total-1;
    s.elapsed+=finish?alpha*dt:dt;
    s.time=s.elapsed+s.penalty;
    if(!crossed)return begin;
    const hit=Math.abs((x-g.x)*g.dz-(z-g.z)*g.dx)<=width;
    s.last=hit?1:-1;
    if(hit)s.passed++;
    else {
      s.missed++;
      s.penalty+=3;
      s.time+=3;
      if(!finish)notify('Missed gate '+(s.index+1)+' · +3 s');
    }
    s.index++;
    if(finish){
      s.phase='result';
      s.progress=1;
      s.newBest=!s.best||s.time<s.best;
      if(s.newBest){
        s.best=s.time;
        try{globalThis.localStorage?.setItem(record,String(s.best));}catch{}
      }
      if(!reduceMotion())streamers.start(g.x+g.dx,1.62,g.z+g.dz);
    } else {
      const target=gates[s.index];
      s.next=(target.x-player.x)*target.dx+(target.z-player.z)*target.dz;
    }
    draw();
    return true;
  }
  function dispose(){
    posts.dispose();arrows.dispose();streamers.dispose();root.removeFromParent();
  }
  return {state,update,dispose};
}
