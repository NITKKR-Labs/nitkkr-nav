import {start} from './browser.mjs';
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
const out=process.env.SHOTS||'/tmp/nit-recon/walktest';
mkdirSync(out,{recursive:true});
const low=!!process.env.MOBILE;
const {browser,page,errors}=await start({mobile:low,width:low?390:1152,height:low?844:648,query:'step&nopad&dpr=1&quality='+(low?'low':'high')});
try{
  // The old strip returns at the 683 m survey mark. Probe an independent
  // polyline around both corners, not just the new north-side promenade.
  const south=await page.evaluate(()=>{
    const a=window.__tg,points=[[527.31,8.92],[519.8,7.78],[519.06,12.52],[511.8,11.45]];
    let checked=0;
    const failed=[];
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[x2,z2]=points[i],dx=x2-x,dz=z2-z,d=Math.hypot(dx,dz);
      for(let t=0;t<=1;t+=.0125)for(const side of [-.47,0,.47]){
        const px=x+dx*t+side*dz/d,pz=z+dz*t-side*dx/d;
        const grass=a.field.growthAt(px,pz),clear=a.canStand(px,pz);
        checked++;
        if((!clear||grass>.001)&&failed.length<6)failed.push({px,pz,grass,clear});
      }
    }
    return {checked,failed};
  });
  console.log('Older south return',south);
  const report=await page.evaluate(()=>{
    const a=window.__tg,from=a.ui.selectPlace('main-gate').arrive;
    const paths={};
    for(const id of ['nit-post','sports-complex','gh4','golden-jubilee','handball','kho-kho','tennis-court','h3']){
      const dest=a.ui.selectPlace(id);
      const {line,metres}=a.guide.way(from.x,from.z,dest);
      paths[id]={sections:line.length,metres:Math.round(metres)};
      if(['golden-jubilee','handball','kho-kho','tennis-court'].includes(id)){
        const end=line.at(-1);
        paths[id].remaining=Math.hypot(end[0]-dest.arrive.x,end[1]-dest.arrive.z);
        paths[id].approach=line.slice(-12);
      }
      if(id!=='nit-post')continue;
      const points=[],blocked=[],grass=[],crowd=a.social.stats().crowd;
      let count=0;
      for(let k=0;k<line.length-1;k++){
        const [x,z]=line[k],[u,v]=line[k+1],length=Math.hypot(u-x,v-z);
        points.push([x,z]);
        const n=Math.ceil(4*length);
        for(let j=0;j<n;j++){
          const a1=x+(u-x)*j/n,b=z+(v-z)*j/n;
          if(!a.canStand(a1,b)&&blocked.length<24)blocked.push([a1,b]);
          if(x>526||x< -148)continue;
          for(const d of [-.75,0,.75]){
            const px=a1+d*(v-z)/length,pz=b-d*(u-x)/length;
            if(a.field.growthAt(px,pz)>.001&&grass.length<160)grass.push([px,pz,d]);
            count++;
          }
        }
      }
      points.push(line.at(-1));
      paths[id].details={crowd,points,blocked,grass,count};
    }
    return paths;
  });
  writeFileSync(out+'/paths.json',JSON.stringify(report));
  const {details:r}=report['nit-post'];
  delete report['nit-post'].details;
  const approaches=new Map();
  for(const [id,entry] of Object.entries(report))if(entry.approach){
    assert(entry.remaining<.31,id+' route ends before its arrival point');
    approaches.set(id,entry.approach);
    delete entry.approach;
  }
  console.log(report,r.crowd,'probes',r.count,'blocked',r.blocked.length,r.blocked.slice(0,2),'grass',r.grass.length,r.grass.slice(0,2));
  if(!process.env.SKIP_SHOTS)for(const [id,x,turn,pitch,hour] of [
      ['gate',548,280,1,16.52],['bench',536,280,-8,12],['oaks',424,280,-4,15],
      ['market',223,280,-4,15],['admin',61,72,-4,14.1],['path',80,280,-7,14.1],
      ['dusk',79,280,1,17.19],['night',79,280,-8,20.2],['post',-129,281,-5,11.4]]){
    const near=r.points.reduce((p,q)=>Math.abs(p[0]-x)<Math.abs(q[0]-x)?p:q);
    const data=await page.evaluate(({near,turn,pitch,hour})=>{
      const a=window.__tg;
      a.view={x:near[0],z:near[1],y:1.68,turn,pitch,fov:63};
      a.climate.calendar('2026-12-13');a.climate.hour(hour);
      for(let t=0;t<5;t++)a.tick(1/30);
      return a.canvas.toDataURL('image/jpeg',.935).split(',')[1];
    },{near,turn,pitch,hour});
    writeFileSync(out+'/'+id+'.jpg',Buffer.from(data,'base64'));
  }
  if(process.env.WALK||process.env.BRANCHES){
    const walk=points=>page.evaluate(({points,third})=>{
      const a=window.__tg,p=a.player;
      a.renderer.render=()=>{};a.view=null;
      const idle={move:{x:0,y:0},walk:false,sprint:true,strafe:false,jump:false,look:{x:0,y:0},zoom:0,device:'keyboard'};
      a.input.override=()=>idle;
      a.setThird(third);
      a.arriveAt(points[0][0],points[0][1],277);
      for(let t=0;t<10;t++)a.tick(1/30);
      let frames=0,foliage=0,hits=0,firstHit;
      for(const [x,z] of points.slice(1)){
        let last=Infinity,same=0;
        const limit=420+Math.ceil(6*Math.hypot(x-p.x,z-p.z));
        for(let j=0;j<limit;j++){
          const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
          if(d<.29)break;
          if(Math.abs(last-d)<.0005)same++;else same=0;
          if(j===limit-1||same>50)return {status:false,frames,x,z,hits,foliage,firstHit,blocked:a.input.blocked,view:a.ui.view,actual:[p.x,p.y,p.z]};
          last=d;p.yaw=Math.atan2(-dx,-dz);
          if(third)a.follow.yaw=p.yaw+Math.PI;
          a.input.override=()=>({...idle,sprint:d>2.45,strafe:d<=2.45,move:{x:0,y:d>.56?.96:.47}});
          a.tick(1/30);frames++;
          if(third){
            const contact=a.eyeAmong();
            if(contact==='solid'){
              hits++;
              firstHit??=[p.x,p.z,...a.camera.position.toArray()];
            }else if(contact==='leaves')foliage++;
          }
        }
      }
      return {status:!hits,frames,x:p.x,z:p.z,hits,foliage,firstHit};
    },{points,third:!!process.env.THIRD});
    if(process.env.WALK){
      const status=await walk(r.points);
      console.log('Physical crossing',status);
      assert(status.status);
    }
    for(const [id,points] of approaches){
      if(id!=='golden-jubilee'&&!process.env.BRANCHES)continue;
      const status=await walk(points);
      console.log('Approach to '+id,status);
      assert(status.status,id+' approach obstructed');
    }
  }
  assert.equal(errors.length,0);assert(r.crowd.onFootpath>=16);
  assert(r.count>7400);assert.equal(r.grass.length,0);
  assert.deepEqual(r.blocked,[]);
  assert.deepEqual(south.failed,[]);
}finally{await browser.close()}

