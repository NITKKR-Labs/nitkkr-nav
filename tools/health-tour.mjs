import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
const mobile=!!process.env.MOBILE,out=process.env.SHOTS;
if(out)mkdirSync(out,{recursive:true});
const {page,browser,errors}=await start({mobile,width:mobile?390:1152,height:mobile?844:648,query:'step&dpr=1&nopad&quality='+(mobile?'low':'high')});
try{
  for(const third of [false,true]){
    const test=await page.evaluate(({third,photos})=>{
      const a=window.__tg,i=a.indoor,p=a.player;
      a.setThird(third);a.climate.hour(14.5);
      const shots={},report=[],dt=1/30;
      const test=(ok,msg)=>{if(!ok)throw Error(msg+' at '+[p.x,p.y,p.z].join(' '));};
      const sim=n=>{for(let j=0;j<n;j++)i.update(dt);};
      let count=0;
      function go(x,z){
        const gap=()=>Math.hypot(p.x-x,p.z-z);
        a.input.keys.add('KeyW');
        for(let j=0;gap()>.14&&j<225;j++){
          p.yaw=Math.atan2(p.x-x,p.z-z);sim(1);count++;
          test(i.free(p.x,p.z),'Player in a wall');
        }
        a.input.release();sim(6);
        test(gap()<.21,'Blocked walking to '+[x,z]);
      }
      function checkDesks(){
        // Inspect the matrices actually sent to the renderer. A paper
        // stack, a screen foot and a keyboard must all touch each desk.
        const boxes=[],m=new a.THREE.Matrix4(),v=new a.THREE.Vector3();
        for(const mesh of i.kit.group.children){
          if(!mesh.isInstancedMesh||mesh.geometry.type!=='BoxGeometry')continue;
          for(let j=0;j<mesh.count;j++){
            mesh.getMatrixAt(j,m);
            const e=m.elements;
            test(e.every(Number.isFinite),'Invalid furniture transform');
            v.setFromMatrixScale(m);
            boxes.push({x:e[12],y:e[13],z:e[14],w:v.x,h:v.y,d:v.z});
          }
        }
        for(const [x,z] of [[-5.424,6.842],[5.401,.824],[5.377,6.934]]){
          const slab=boxes.find(b=>Math.hypot(b.x-x,b.z-z)<.01&&b.w>2&&b.h<.06&&b.d>.81);
          test(slab,'Missing desk '+x);
          const y=slab.y+slab.h/2;
          const onDesk=boxes.filter(b=>Math.abs(b.x-x)<slab.w/2&&Math.abs(b.z-z)<slab.d/2&&b.y>y);
          const foot=onDesk.find(b=>b.w>.21&&b.w<.31&&b.h<.035&&b.d>.16&&b.d<.2);
          const file=onDesk.find(b=>b.w>.23&&b.w<.29&&b.h<.012&&b.d>.3);
          const keys=onDesk.find(b=>b.w>.38&&b.w<.45&&b.h<.03&&b.d>.11);
          const screen=onDesk.find(b=>b.w>.4&&b.h>.21&&b.d<.015);
          for(const item of [foot,file,keys]){
            test(item&&Math.abs(item.y-item.h/2-y)<.001,'Ungrounded desk prop '+x);
          }
          test(screen&&screen.z<foot.z&&keys.z<screen.z,'Display or keys face the wrong side '+x);
        }
      }

      const order=['office','dispensary','dental','pathology','ward','ward2','clinic'];
      for(const space of order){
        test(i.enter('health-centre',{space}),'Missing '+space);
        test(i.key==='B31-clinic:0','Wrong shared room');
        test(i.current.space===space,'Wrong space');
        test(i.free(p.x,p.z),'Blocked entrance');
        sim(12);a.tick(dt);a.tick(dt);
        report.push([space,a.frame.stats.calls,Math.round(a.frame.stats.triangles)]);
        const shoot=key=>{shots[key]=a.canvas.toDataURL('image/jpeg',.92).split(',')[1];};
        if(photos)shoot(space);
        if(space==='office')checkDesks();
        if(photos&&!third){
          const detail=(key,x,z,yaw,pitch)=>{
            test(i.free(x,z),'Blocked '+key+' viewpoint');
            Object.assign(p,{x,z,yaw,pitch});
            sim(2);a.tick(dt);shoot(key);
          };
          if(space==='office'){
            detail('desk',-4.092,7.669,.902,-.474);
            detail('operator',-5.237,5.364,-2.972,-.445);
          }
          if(space==='dental')detail('supplies',-4.229,-1.207,.229,-.238);
        }
      }
      for(const [z,left,right] of [[6.88,-3.112,2.524],[0,-3.79,3.259],[-6.88,-4.876,4.856]]){
        go(0,z);go(left,z);go(0,z);go(right,z);go(0,z);
      }
      test(i.kit.seats.length>=14,'Missing seats');
      const seats=i.kit.seats.length;
      for(let j=0;j<4;j++)go(0,-3.21+j*4.1);
      go(0,9.31);
      test(i.prompt()?.title?.includes('Leave'),'Exit prompt missing');
      test(i.interact(),'Could not leave');
      a.tick(.032);
      test(!i.key,'Stuck indoors');
      return {shots,report,count,seats};
    },{third,photos:!!out});
    for(const [k,data] of Object.entries(test.shots))writeFileSync(out+'/'+k+(third?'-third':'')+'.jpg',Buffer.from(data,'base64'));
    delete test.shots;console.log(third? 'Third':'First',test);
    await checkContext(page,third?'Third':'First');
  }
  assert.deepEqual(errors,[]);
} finally{await browser.close();}

