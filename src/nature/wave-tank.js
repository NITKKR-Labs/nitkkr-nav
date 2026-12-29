// One patch of shallow water follows the last contact, on a lattice fixed
// in campus metres. Two signed height fields carry velocity without any
// readback. No work while the patch is asleep or on another part of campus.
export function waveTank(lite=false){
  const n=lite?94:152, dx=lite?.119:.081, dt=1/(lite?30:40);
  const count=n*n, reach=n*dx, edge=reach*.5;
  let live=new Float32Array(count), past=new Float32Array(count);
  const temp=new Float32Array(count), wet=new Float32Array(count);
  const pixels=new Uint8Array(count*4);
  const stats={ticks:0,strikes:0,moves:0,uploads:0};
  let originX=0,originZ=0,site=null,acc=0,life=0,dirty=false;
  const clamp=t=>Math.min(1,Math.max(0,t));
  const index=(x,z)=>Math.round((x-originX)/dx)+n*Math.round((z-originZ)/dx);
  function shift(arr,u,v){
    temp.fill(0);
    const i0=Math.max(0,-u),i1=Math.min(n,n-u);
    if(i1>i0)for(let z=Math.max(0,-v);z<Math.min(n,n-v);z++){
      const j=z*n+i0,k=(z+v)*n+u;
      temp.set(arr.subarray(k+i0,k+i1),j);
    }
    arr.set(temp);
  }
  function move(x,z,body){
    const ax=(Math.round(x/dx)-n/2)*dx,az=(Math.round(z/dx)-n/2)*dx;
    const u=Math.round((ax-originX)/dx),v=Math.round((az-originZ)/dx);
    if(site===body&&life>0&&Math.abs(u)<n-4&&Math.abs(v)<n-4){
      shift(live,u,v);shift(past,u,v);
    }else{
      live.fill(0);past.fill(0);acc=0;
    }
    site=body;originX=ax;originZ=az;stats.moves++;
    for(let j=0,i=0;j<n;j++)for(let k=0;k<n;k++,i++){
      const margin=Math.min(k,j,n-1-k,n-1-j);
      const hit=margin>0&&body.contains(ax+k*dx,az+j*dx);
      // No flux through tiles. Incoming waves fade at the far edge of
      // the finite patch so that they cannot reflect off the camera.
      const t=clamp((14-margin)/14);
      wet[i]=hit?.981-.565*t*t:0;
      if(!hit)live[i]=past[i]=0;
    }
  }
  function strike(body,x,z,weight=.7){
    if(!body||!(weight>0)||!Number.isFinite(x+z+weight)||!body.contains(x,z))return false;
    if(!life||site!==body||Math.max(Math.abs(x-originX-edge),Math.abs(z-originZ-edge))>reach*.267)
      move(x,z,body);
    // Area-balanced initial depression and an outer displaced rim. Splitting
    // the load over several cells avoids a cross-shaped single-pixel source.
    const X=(x-originX)/dx,Z=(z-originZ)/dx;
    const h=clamp(weight)*.031,r=1/(.085+.038*clamp(weight)+dx*.292);
    const k=Math.ceil(3.4/dx/r);
    for(let j=Math.round(Z)-k;j<=Math.round(Z)+k;j++){
      for(let c=Math.round(X)-k;c<=Math.round(X)+k;c++){
        const i=c+n*j;
        if(!wet[i])continue;
        const a=((c-X)**2+(j-Z)**2)*(dx*dx*r*r);
        const lift=h*(.302*Math.exp(-a*.341)-Math.exp(-a));
        live[i]=Math.max(-.052,Math.min(.052,live[i]+lift));
        past[i]=Math.max(-.052,Math.min(.052,past[i]+.49*lift));
      }
    }
    life=4.68;dirty=true;stats.strikes++;
    return true;
  }
  function tick(){
    const k=(Math.min(1.99,site.speed||1.78)*dt/dx)**2/6;
    for(let i=n+1;i<count-n-1;i++){
      if(!wet[i])continue;
      const y=live[i];
      const plus=(wet[i+1]?live[i+1]:y)+(wet[i-1]?live[i-1]:y)
        +(wet[i+n]?live[i+n]:y)+(wet[i-n]?live[i-n]:y);
      const cross=(wet[i+n+1]?live[i+n+1]:y)+(wet[i+n-1]?live[i+n-1]:y)
        +(wet[i-n+1]?live[i-n+1]:y)+(wet[i-n-1]?live[i-n-1]:y);
      past[i]=y+(y-past[i])*wet[i]+(4*plus+cross-20*y)*k;
    }
    const old=live;live=past;past=old;stats.ticks++;
  }
  function update(delta){
    if(!life)return false;
    if(!Number.isFinite(delta)||delta>=life){reset();return false;}
    delta=Math.max(0,delta);life-=delta;
    acc+=Math.min(delta,.168);
    while(acc>=dt-1e-8){acc-=dt;tick();dirty=true;}
    if(!dirty&&!delta)return false;
    // Interpolate before differencing, so a 144 Hz camera still sees a
    // smooth travelling front. RGB stores the two slopes and a signed rise.
    const t=clamp(acc/dt);
    const gain=127*clamp(life/.76);
    const grad=gain/(2*dx*.216),rise=gain/.03;
    for(let i=0;i<count;i++)temp[i]=past[i]+t*(live[i]-past[i]);
    for(let i=0,j=0;i<count;i++,j+=4){
      const y=temp[i];
      const left=wet[i-1]?temp[i-1]:y,right=wet[i+1]?temp[i+1]:y;
      const far=wet[i-n]?temp[i-n]:y,near=wet[i+n]?temp[i+n]:y;
      pixels[j]=Math.min(255,Math.max(1,128.5+(left-right)*grad));
      pixels[j+1]=Math.min(255,Math.max(1,128.5+(far-near)*grad));
      pixels[j+2]=Math.min(255,Math.max(1,128.5+y*rise));
      pixels[j+3]=wet[i]?255:0;
    }
    dirty=false;stats.uploads++;return true;
  }
  function reset(){life=0;site=null;dirty=false;acc=0;}
  return {n,dx,reach,stats,pixels,update,strike,reset,
    get active(){return life>0;},get x(){return originX;},get z(){return originZ;},
    height(x,z){
      if(!life||x<originX||x>=originX+reach||z<originZ||z>=originZ+reach)return 0;
      return live[index(x,z)]||0;
    }};
}
