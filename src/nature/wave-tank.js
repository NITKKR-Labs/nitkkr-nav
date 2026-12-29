// One patch of shallow water follows the last contact, on a lattice fixed
// in campus metres. Two signed height fields carry velocity without any
// readback. No work while the patch is asleep or on another part of campus.
export function waveTank(lite=false){
  const n=lite?94:152, dx=lite?.119:.081, dt=1/(lite?30:40);
  const count=n*n, reach=n*dx, edge=reach*.5;
  let live=new Float32Array(count), past=new Float32Array(count);
  const temp=new Float32Array(count), wet=new Float32Array(count);
  const cells=new Uint8Array(count),pixels=new Uint8Array(count*4);
  const packed=new Uint8ClampedArray(pixels.buffer);
  // A tick only reads the eight cells next to each point. The disturbed
  // rectangle can therefore grow by at most one row and column per tick.
  let left=n,right=0,top=n,bottom=0;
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
      left=Math.max(1,left-u);right=Math.min(n-2,right-u);
      top=Math.max(1,top-v);bottom=Math.min(n-2,bottom-v);
    }else{
      live.fill(0);past.fill(0);acc=0;
      left=top=n;right=bottom=0;
    }
    temp.fill(0);
    site=body;originX=ax;originZ=az;stats.moves++;
    for(let j=0,i=0;j<n;j++)for(let k=0;k<n;k++,i++){
      const margin=Math.min(k,j,n-1-k,n-1-j);
      const hit=margin>0&&body.contains(ax+k*dx,az+j*dx);
      // No flux through tiles. Incoming waves fade at the far edge of
      // the finite patch so that they cannot reflect off the camera.
      const t=clamp((14-margin)/14);
      wet[i]=hit?.981-.565*t*t:0;
      if(!hit)live[i]=past[i]=0;
      pixels[i*4]=pixels[i*4+1]=pixels[i*4+2]=128;
      pixels[i*4+3]=hit?255:0;
    }
    // Build the boundary mask only when the patch changes. Interior
    // points have eight wet neighbours and need no individual bank tests.
    for(let i=n+1;i<count-n-1;i++){
      cells[i]=!wet[i]?0:wet[i-1]&&wet[i+1]&&wet[i-n]&&wet[i+n]&&
        wet[i-n-1]&&wet[i-n+1]&&wet[i+n-1]&&wet[i+n+1]?2:1;
    }
  }
  function strike(body,x,z,weight=.7,heading=NaN,stretch=1){
    if(!body||!(weight>0)||!Number.isFinite(x+z+weight)||!body.contains(x,z))return false;
    if(!life||site!==body||Math.max(Math.abs(x-originX-edge),Math.abs(z-originZ-edge))>reach*.267)
      move(x,z,body);
    // Area-balanced initial depression and an outer displaced rim. Splitting
    // the load over several cells avoids a cross-shaped single-pixel source.
    const X=(x-originX)/dx,Z=(z-originZ)/dx;
    const h=clamp(weight)*.031,r=1/(.085+.038*clamp(weight)+dx*.292);
    // A shoe presses a longer patch along the toe axis. Keep the area
    // constant so it displaces the same volume at every orientation.
    const skew=Number.isFinite(heading)&&stretch>1?Math.min(1.42,stretch):1;
    const co=skew>1?Math.cos(heading):1,si=skew>1?Math.sin(heading):0;
    const k=Math.ceil(3.4/dx/r*skew);
    left=Math.min(left,Math.round(X)-k);right=Math.max(right,Math.round(X)+k);
    top=Math.min(top,Math.round(Z)-k);bottom=Math.max(bottom,Math.round(Z)+k);
    for(let j=Math.round(Z)-k;j<=Math.round(Z)+k;j++){
      for(let c=Math.round(X)-k;c<=Math.round(X)+k;c++){
        const i=c+n*j;
        if(!wet[i])continue;
        const u=c-X,v=j-Z;
        const a=(((u*co+v*si)/skew)**2+((v*co-u*si)*skew)**2)*(dx*dx*r*r);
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
    const src=live,dst=past;
    left=Math.max(1,left-1);right=Math.min(n-2,right+1);
    top=Math.max(1,top-1);bottom=Math.min(n-2,bottom+1);
    for(let row=top*n;row<=bottom*n;row+=n)for(let i=row+left;i<=row+right;i++){
      const mask=cells[i];
      if(!mask)continue;
      const y=src[i];
      const plus=mask===2?src[i+1]+src[i-1]+src[i+n]+src[i-n]:
        (wet[i+1]?src[i+1]:y)+(wet[i-1]?src[i-1]:y)
        +(wet[i+n]?src[i+n]:y)+(wet[i-n]?src[i-n]:y);
      const cross=mask===2?src[i+n+1]+src[i+n-1]+src[i-n+1]+src[i-n-1]:
        (wet[i+n+1]?src[i+n+1]:y)+(wet[i+n-1]?src[i+n-1]:y)
        +(wet[i-n+1]?src[i-n+1]:y)+(wet[i-n-1]?src[i-n-1]:y);
      dst[i]=y+(y-dst[i])*wet[i]+(4*plus+cross-20*y)*k;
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
    const a=past,b=live;
    const start=top*n,end=bottom*n;
    for(let row=start;row<=end;row+=n){
      for(let i=row+left;i<=row+right;i++)temp[i]=a[i]+t*(b[i]-a[i]);
    }
    for(let row=start-n;row<=end+n;row+=n)for(let i=row+left-1;i<=row+right+1;i++){
      const y=temp[i],j=i*4;
      const l=i&&wet[i-1]?temp[i-1]:y,r=i+1<count&&wet[i+1]?temp[i+1]:y;
      const f=i>=n&&wet[i-n]?temp[i-n]:y,h=i+n<count&&wet[i+n]?temp[i+n]:y;
      packed[j]=Math.max(1,128+(l-r)*grad);
      packed[j+1]=Math.max(1,128+(f-h)*grad);
      packed[j+2]=Math.max(1,128+y*rise);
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
