// Exercise the actual movement/collision and action code. Only turn and
// hold W between waypoints. No position writes or flying between floors.
import {mkdirSync,writeFileSync} from 'node:fs';
import {start} from './browser.mjs';
const out=process.env.SHOTS,mobile=!!process.env.MOBILE;
const only=process.env.ONLY;
if(out)mkdirSync(out,{recursive:true});
const {browser,page,errors}=await start({width:mobile?390:1140,height:mobile?844:656,mobile,
  query:'step&nopad&quality='+(mobile?'low':'high')});
let passed=0;
try{
  const plans=[
    ['B21','library'],['B21','study'],['B21','computing'],
    ['B16','lodge'],['B16','guest'],['B16','mess']
  ].filter(([where])=>!only||only===where);
  for(const [where,space] of plans)for(const third of [false,true]){
    const value=await page.evaluate(async({where,space,third,shots})=>{
      const a=window.__tg,{indoor:i,social:s,player:p}=a;
      await a.field.materialsReady;
      a.setThird(third);
      if(!i.enter(where,{space}))throw Error('cannot enter '+where+' '+space);
      const k=i.kit,dt=1/30,frames={},key=i.key,marks=[];
      const stats={key,seats:k.seats.length,passed:0,stairs:0,steps:0};
      const assert=(v,label)=>{
        if(!v)throw Error(label+' at '+[p.x,p.y,p.z].map(n=>n.toFixed(3)).join(',')+
          ' prompt='+String(i.prompt()?.title)+' after '+marks.slice(-3).join(' / '));
        stats.passed++;
      };
      const sim=n=>{for(let j=0;j<n;j++)i.update(dt);};
      const snap=(name,yaw=p.yaw,pitch=p.pitch,hour=15.7)=>{
        if(!shots)return;
        p.yaw=yaw;p.pitch=pitch;
        a.climate.hour(hour);
        sim(27);a.tick(.042);a.tick(.042);
        frames[name]=a.canvas.toDataURL('image/jpeg',.913).split(',')[1];
      };
      function go(x,z){
        const start={x:p.x,z:p.z};
        const gap=()=>Math.hypot(x-p.x,z-p.z);
        const distance=gap();
        p.pitch=-.087;
        p.yaw=Math.atan2(p.x-x,p.z-z);
        a.input.keys.add('KeyW');
        const limit=Math.ceil((distance/1.41+.48)/dt);
        let rest=0;
        for(let j=0;j<limit&&gap()>.145;j++){
          const from={x:p.x,z:p.z,y:p.y};
          p.yaw=Math.atan2(p.x-x,p.z-z);
          sim(1);stats.steps++;
          if(!i.free(p.x,p.z))throw Error('collision while walking to '+[x,z]);
          if(Math.abs(p.y-from.y)>.0002){
            stats.stairs++;assert(Math.abs(p.y-from.y)<=.211,'discontinuous step');
          }
          if(Math.hypot(p.x-from.x,p.z-from.z)<.001)rest++;else rest=0;
          if(rest>6)break;
        }
        a.input.release();sim(12);
        assert(gap()<.204,'blocked walking from '+[start.x,start.z]+' to '+[x,z]);
        assert(i.free(p.x,p.z),'in solid');
        marks.push('walk '+x+' '+z);
      }
      const prompt=(label,act=true)=>{
        const actual=i.prompt()?.title||'';
        assert(actual.toLowerCase().includes(label.toLowerCase()),'expected '+label);
        if(act){assert(i.interact(),'action not dispatched');sim(14);}
        marks.push(label);
      };
      try{
        a.tick(.037);a.tick(.037);
        assert(i.free(p.x,p.z),'blocked arrival');
        stats.triangles=a.frame.stats.triangles;stats.calls=a.frame.stats.calls;
        snap('entrance');
        if(space==='library'){
          go(0,-10.265);
          snap('red-grid',Math.PI,.173);
          for(const d of [1,-1]){
            const xx=d*6.623;
            go(xx,-10.265);
            go(xx,-7.474);
            p.yaw=-d*Math.PI/2;p.pitch=-.017;
            prompt('Read ');snap(d>0?'book':'shelves');prompt('Return ');
            go(xx,-2.012);
            p.yaw=-d*Math.PI/2;p.pitch=-.017;
            prompt('Read ');prompt('Return ');
            go(xx,.725);
            if(d>0){
              snap('reading',.765,.092);
              go(0,.725);go(0,-10.265);
              go(-5.014,-10.265);p.yaw=0;
              prompt('catalogue');
            }
          }
          go(-8.827,.725);
          snap('stair-foot',Math.PI,.285);
          go(-8.827,9.435);
          assert(Math.abs(p.y-3.293)<.01,'missed top floor');
          go(-4.75,9.435);go(.013,9.435);
          snap('gallery',.128,-.269);
          p.yaw=Math.PI;assert(i.prompt()?.title!=='Leave building','ground exit reached through ceiling');
          go(-8.827,9.435);go(-8.827,.725);
          assert(p.y===0&&stats.stairs===40,'wrong tread count');
          go(0,.725);go(0,6.071);
          snap('benches',-1.457,.065);
          go(0,10.97);snap('study',0,.117,20.73);
          go(0,11.687);prompt('Leave building',false);
        }
        if(space==='study'){
          go(0,9.16);
          go(1.781,9.16);
          assert(p.y===0,'teleported to the deck from below');
          go(0,9.16);go(0,6.092);
          go(3.008,6.092);snap('board',-1.858,.032);
          go(0,6.092);go(0,-11.512);
          prompt('Visit the e-resource lab');
          assert(i.current.space==='computing'&&i.current.level===1,'wrong computer room');
        }
        if(space==='computing'){
          go(0,-3.325);snap('terminals',-2.157,-.212);
          go(0,-6.977);prompt('Return to the reading hall');
          assert(i.current.level===0&&i.current.space==='library','returned to wrong space');
        }
        if(space==='lodge'||space==='guest'){
          const upper=space==='guest',rooms=k.guestRooms;
          assert(rooms.length===(upper?14:13),'wrong guest room count');
          assert(i.current.level===(upper?1:0),'wrong level');
          const byType=grade=>rooms.filter(r=>r.grade===grade).length;
          assert(byType('VVIP')===(upper?2:0)&&byType('VIP')===(upper?4:1),'wrong room categories');
          const z=rooms[0].z;
          if(upper){
            go(3.319,z+.081);p.yaw=Math.PI;p.pitch=-.41;
            prompt('Take a seat');assert(s.getState().seat,'cannot use desk');
            snap('desk',Math.PI,-.235);
            prompt('Stand up');assert(!s.getState().seat,'cannot leave desk');
            go(3.921,z+.089);go(3.963,z+.798);
            go(6.798,z+.798);go(6.734,z-.943);
            p.yaw=.133;prompt('Turn on bedside lamp');
            assert(rooms[0].lamp.on&&k.uniforms.fixture.value.w>0,'bedside lamp off');
            snap('lamp',1.133,-.357,20.601);
            prompt('Turn off bedside lamp');
            go(6.78,z+.812);go(3.957,z+.812);go(3.957,z+.042);
            go(2.327,z+.083);go(2.075,z+.836);p.yaw=1.925;
            prompt('ceiling fan');prompt('ceiling fan');
            go(2.519,z);go(.043,z);p.yaw=-Math.PI/2;
            assert(rooms[0].open,'stick did not open door');
            prompt('Close '+rooms[0].id);
            assert(!rooms[0].open,'cannot close room');
            go(0,z);
          }else{
            go(0,13.749);go(-2.993,13.739);go(-4.384,13.168);p.yaw=0;
            prompt('guest guide');snap('book',.052,-.314);
            go(-2.753,13.743);go(0,13.761);
            go(3.601,13.761);go(3.573,12.035);p.yaw=0;
            prompt('dining halls',false);
            go(3.599,13.761);go(0,13.761);
          }
          snap('passage',0,-.051);
          for(const r of rooms){
            go(0,r.z);p.yaw=-r.side*Math.PI/2;
            prompt('Open '+r.id);
            assert(r.open,'door closed');
            go(3.318*r.side,r.z);
            if(r.id==='G04'||r.id==='F14'||r.id==='F09'){
              snap('room-'+r.id,(r.side<0?Math.PI:0)-1.352,-.133,r.id==='F09'?21.05:15.7);
            }
            go(0,r.z);
            p.yaw=-r.side*Math.PI/2;prompt('Close '+r.id);
            assert(!r.open,'door remained open');
          }
          const landingZ=k.bounds.z0+1.6525;
          go(0,landingZ);snap('stairs',1.58,upper?-.37:.051);
          go(-5.252,landingZ);
          assert(Math.abs(p.y-(upper?-1.328:1.328))<.001&&stats.stairs===8,'missed stair landing');
          go(0,landingZ);
          assert(p.y===0&&stats.stairs===16,'did not return to corridor');
          go(-5.252,landingZ);p.yaw=Math.PI/2;
          prompt(upper?'down to reception':'upstairs');
          assert(i.current.space===(upper?'lodge':'guest'),'wrong floor transition');
          assert(i.free(p.x,p.z),'blocked after changing floor');
        }
        if(space==='mess'){
          assert(i.current.level===0,'dining upstairs');
          for(const side of [1,-1]){
            go(side*5.338,1.761);
            snap(side>0?'hall-II':'hall-I',side*.408,-.119);
            go(side*3.916,1.489);p.yaw=0;p.pitch=-.373;
            prompt('Take a seat');assert(s.getState().seat,'chair not seated');
            prompt('Stand up');
            go(0,1.761);
          }
          go(0,-3.557);snap('vip',.098,-.159,18.879);
          go(4.675,-3.932);go(4.679,-6.729);
          snap('vip-table',1.585,-.104,19.784);
          go(4.675,-3.932);go(0,-3.557);go(0,8.732);
          go(-.803,8.723);p.yaw=Math.PI/2;
          prompt('Return to reception');
          assert(i.current.space==='lodge','reception transition');
          go(0,20.573);p.yaw=Math.PI;prompt('Leave building',false);
        }
        i.leave();a.tick(.05);
        assert(!i.key&&a.canStand(p.x,p.z),'blocked outside');
        return {stats,frames};
      }catch(e){
        snap('error');
        if(i.key)i.leave();
        return {why:e.message,stats,frames};
      }
    },{where,space,third,shots:!!out});
    const tag=where+'-'+space+'-'+(third?'third':'first');
    if(out)for(const [name,data] of Object.entries(value.frames)){
      writeFileSync(out+'/'+tag+'-'+name+'.jpg',Buffer.from(data,'base64'));
    }
    if(value.why){console.error('FAIL',tag,value.why);process.exitCode=1;}
    else{console.log('OK',tag,JSON.stringify(value.stats));passed++;}
  }
  if(errors.length)process.exitCode=1;
  console.log({passed,total:plans.length*2});
}finally{await browser.close();}
