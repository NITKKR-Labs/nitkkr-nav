// Inspect the geometry in the production renderer. Reports occupancy from
// actual loaded paving and tree lists, as well as the animation state.
import {start} from './browser.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createCampusServer} from '../server/index.mjs';

const root=process.env.BUILD;
const host=root?createCampusServer(root):null;
if(host)await new Promise(resolve=>host.server.listen(0,'127.0.0.1',resolve));
const dir=process.env.OUT||'/tmp/nit-fauna/check';
mkdirSync(dir,{recursive:true});
const phone=!!process.env.MOBILE;
try{
  const {browser,page,errors}=await start({
    url:host?'http://127.0.0.1:'+host.server.address().port+'/':process.env.URL,
    width:phone?390:1040,height:phone?844:636,mobile:phone,
    query:'step&nopad&dpr=1&quality='+(phone?'low':(process.env.QUALITY||'high'))
  });
  try{
    const survey=await page.evaluate(()=>{
      const a=window.__tg,f=a.nature.fauna;
      const results=[];
      for(const animal of f.animals){
        const {s,route,centre,radius}=animal;
        const near=(x,z)=>Math.hypot(x-centre.x,z-centre.z);
        const trees=a.trees.trees.filter(([x,z])=>near(x,z)<radius+1);
        const solids=a.things.solids.filter(o=>o.high>.16&&near(o.x,o.z)<radius+1+(o.radius??o.wide+o.deep));
        const state={id:s.id,x:s.x,z:s.z,cast:0,wood:100,fixture:100,road:100,stand:0,paved:0,growth:0,
          forbidden:0,samples:0,first:{}};
        const q={};
        for(let d=0;d<route.length;d+=.0375){
          route.sample(d,q);
          const c=Math.cos(q.yaw)*s.size,r=Math.sin(q.yaw)*s.size;
          if(!a.canStand(q.x,q.z))state.stand++;
          state.cast++;
          const record=(reason,x,z)=>{state.first[reason]??=[+x.toFixed(3),+z.toFixed(3)]};
          for(let u=s.coat===6?-1.54:s.bird?-.59:-.48;u<.59;u+=.094){
            for(const w of [-.14,0,.14]){
              const x=q.x+c*u-r*w,z=q.z+r*u+c*w;
              const t=a.landAt(x,z),road=a.roadEdge(x,z);
              state.road=Math.min(road,state.road);
              if([1,3,4].includes(t)){state.forbidden++;record('ground',x,z);}
              if(road<0)record('road',x,z);
              if(a.paving.covered(x,z))state.paved++;
              if(a.field.growthAt(x,z)>.11)state.growth++;
              if(s.y>0&&!a.paving.covered(x,z))record('offTile',x,z);
              if(!s.y&&a.paving.covered(x,z))record('onTile',x,z);
              state.samples++;
              for(const [tx,tz] of trees){
                const wd=Math.hypot(tx-x,tz-z);
                state.wood=Math.min(wd,state.wood);
                if(wd<.51)record('tree',x,z);
              }
              for(const o of solids){
                const dx=x-o.x,dz=z-o.z;
                let away;
                if(o.radius!==undefined)away=Math.hypot(dx,dz)-o.radius;
                else{
                  const co=Math.cos(o.turn),si=Math.sin(o.turn);
                  away=Math.max(Math.abs(dx*co-dz*si)-o.wide/2,Math.abs(dx*si+dz*co)-o.deep/2);
                }
                state.fixture=Math.min(away,state.fixture);
                if(away<.042)record('solid',x,z);
              }
            }
          }
        }
        if(s.coat===6){
          const fan=route.sample(0,{});
          let conflicts=0;
          for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++){
            if(i*i+j*j>256)continue;
            const x=fan.x+i*.113,z=fan.z+j*.113;
            if(!a.canStand(x,z)||a.roadEdge(x,z)<0||a.paving.covered(x,z)||
              [1,3,4].includes(a.landAt(x,z))||trees.some(([u,v])=>Math.hypot(u-x,v-z)<.51))conflicts++;
          }
          state.displayConflicts=conflicts;
        }
        results.push(state);
      }
      return results;
    });
    writeFileSync(dir+'/report.json',JSON.stringify(survey,null,2));
    for (const p of survey)console.log(p.id,'solid',p.fixture.toFixed(3),'tree',p.wood.toFixed(2),'road',p.road.toFixed(3),
      'paved',Math.round(100*p.paved/p.samples),'person clearance exclusions',p.stand,'conflicts',p.first);

    const views=[
      // [filename, animal, gait, camera side, distance, height, target height, fov, theme, style]
      ['bench','bench','stand',1.1,1.16,.49,.32,46],
      ['parking','bench','stand',1.8,3.91,1.58,.46,61],
      ['nose','bench','stand',.23,.822,.627,.456,32],
      ['shelter','shelter','stand',-1.3,1.66,.755,.36,39],
      ['walk','h1','walk',1.53,1.45,.56,.33,51],
      ['profile','h1','stand',-1.34,1.16,.415,.341,51],
      ['face','h1','stand',.34,.81,.679,.586,36],
      ['nap','h1','lie',.93,1.123,.357,.12,45],
      ['sniff','h1','sniff',1.38,1.382,.559,.24,47],
      ['standing','h3','stand',-1.32,1.64,.667,.30,42],
      ['alert','h3','alert',.4,1.25,.822,.446,39],
      ['gait','h3','walk',-1.87,1.29,.535,.334,46],
      ['h8','h8','stand',-1.05,1.34,.774,.36,48],
      ['h11','h11','stand',1.08,1.4,.726,.351,39],
      ['gh1','gh1','lie',1.25,1.22,.5,.21,41],
      ['park','peacock','stand',-1.39,2.27,.86,.313,47],
      ['winter','peacock','stand',-1.39,1.874,.772,.374,45],
      ['spring','peacock','stand',-1.39,1.874,.772,.374,45],
      ['crest','peacock','stand',.83,1.08,.76,.693,35],
      ['bird','peacock','walk',1.8,2.61,.435,.402,41],
      ['train','peacock','stand',2.672,1.81,.918,.29,52],
      ['hen','peahen','stand',1.3,1.367,.512,.376,55],
      ['forage','peahen','sniff',-1.27,1.416,.427,.247,53],
      ['fan','peacock','display',.032,3.18,1.13,.97,49],
      ['fanopen','peacock','half',-.553,3.12,1.024,.82,46],
      ['faneye','peacock','display',-.31,1.84,1.24,1.29,40],
      ['side','peacock','display',-1.1,3.46,.89,.97,42],
      ['ridge','peacock','display',-1.62,2.86,.872,.84,47],
      ['quills','peacock','display',2.86,3.14,.82,.947,49],
      ['back','peacock','display',-3.073,1.635,.544,.63,42],
      ['lawn','peacock','stand',2.15,5.96,1.59,.57,57],
      ['gold','h1','walk',1.36,1.6,.39,.34,42,'gold'],
      ['goldface','h3','alert',.516,.939,.733,.495,38,'gold'],
      ['parked','shelter','stand',1.53,2.2,.819,.344,43,'gold'],
      ['wet','h1','stand',-.822,1.148,.508,.331,49,'monsoon'],
      ['night','bench','alert',.39,1.136,.714,.403,42,'night'],
      ['anime','h3','stand',-.87,1.417,.566,.326,44,'native','anime'],
      ['far','h1','stand',1.26,18.2,1.65,.604,46],
    ];
    if(process.env.GAIT)for(let i=0;i<10;i++)
      views.unshift(['phase-'+i,'h1',i,1.58,1.36,.43,.34,47]);
    const selected=process.env.SHOTS?.split(',');
    for(const spec of views){
      const [name,id]=spec;
      if(!survey.some(p=>p.id===id)||selected&&!selected.includes(name))continue;
      const result=await page.evaluate(([name,id,gait,yaw,d,h,look,fov,theme,art])=>{
        const a=window.__tg,f=a.nature.fauna;
        a.setReduced(true);
        if(theme)a.climate.theme(theme);
        if(art)a.climate.art(art);
        const o=f.animals.find(o=>o.id===id),s=o.s;
        if(s.bird)a.climate.calendar(name==='winter'?'2026-12-12':name==='spring'?'2026-03-19':'2026-06-12');
        s.clock=0;s.time=.539;
        o.locate();
        s.yaw=0;s.pitch=0;s.walk=0;s.lie=0;s.sniff=0;s.alert=0;s.pant=.25;s.blink=0;s.display=0;s.call=0;
        if(gait==='display')s.display=1;
        if(gait==='half')s.display=.62;
        if(typeof gait==='number'){
          s.clock=.93+gait*.077;s.time=s.clock;o.locate();s.pant=.54;
        }
        if(gait==='walk'){
          s.clock=o.cycle*.0712;o.locate();s.pant=.68;
        }
        if(gait==='lie')s.lie=1;
        if(gait==='alert'){s.alert=.96;s.yaw=.31;s.pitch=.199;s.pant=.85;}
        if(gait==='sniff')s.sniff=1;
        const q=s.heading+yaw;
        const aim=name==='face'||name==='nose'?.283:name==='train'?-.71:name==='crest'?.246:s.display>0?-.112:s.coat===6?-.421:0;
        const x=s.x+Math.cos(s.heading)*aim*s.size,z=s.z+Math.sin(s.heading)*aim*s.size;
        const turn=Math.atan2(-Math.cos(q),Math.sin(q))*180/Math.PI;
        if(innerHeight>innerWidth){
          d*=name==='crest'||name==='face'||name==='nose'?1.62:2.12;
          fov=Math.min(82,fov*1.56);
        }
        a.view={x:x+d*Math.cos(q),z:z+d*Math.sin(q),y:h+s.y,turn,pitch:Math.atan2(look-h,d)*180/Math.PI,fov};
        for(let i=0;i<3;i++)a.tick(.032);
        const shot=a.renderer.domElement.toDataURL('image/jpeg',.963).split(',')[1];
        return {shot,stats:f.stats,error:a.renderer.getContext().getError()};
      },spec);
      writeFileSync(dir+'/'+name+'.jpg',Buffer.from(result.shot,'base64'));
      console.log(name,result.stats.visible,result.stats.near,result.stats.triangles,result.error);
      assert.equal(result.error,0);
      assert(result.stats.visible>0);
      if(process.env.SHADOWS&&['bench','profile','fan'].includes(name)){
        const probe=await page.evaluate(()=>{
          const a=window.__tg,f=a.nature.fauna;
          const shadow=f.group.getObjectByName('Wildlife shadows').material;
          const screen=a.renderer.domElement;
          const n=document.createElement('canvas');
          n.width=screen.width;n.height=screen.height;
          const context=n.getContext('2d',{willReadFrequently:true});
          function capture(visible){
            shadow.visible=visible;
            a.tick(0);
            context.drawImage(screen,0,0);
            return context.getImageData(0,0,n.width,n.height).data;
          }
          const first=capture(true),bare=capture(false),second=capture(true);
          let darker=0,peak=0,bright=0;
          for(let i=1;i<first.length;i+=4){
            const d=bare[i]-Math.max(first[i],second[i]);
            if(d>4)darker++;
            if(d< -4)bright++;
            peak=Math.max(peak,d);
          }
          return {darker,peak,bright};
        });
        console.log(name,'shadow',probe);
        // On a touch viewport the animal subtends far fewer pixels. A
        // shaded bench may have only the contact component after scaling.
        assert(probe.darker>9&&probe.peak>=(phone?5:7),name+' animal shadow absent');
      }
    }
    if(process.env.SURVEY){
      const flight=await page.evaluate(()=>{
        const a=window.__tg,f=a.nature.fauna,drone=a.ui.drone;
        a.view=null;a.setReduced(false);a.climate.theme('native');
        drone.play(1,128);
        drone.toggle();
        const samples=[];
        for(const time of [128,136,144,141,144]){
          drone.seek(time);
          for(let j=0;j<3;j++)a.tick(.032);
          const dog=f.animals[0].s;
          const p=new a.THREE.Vector3(dog.x,.42,dog.z).project(a.camera);
          samples.push({time,x:dog.x,z:dog.z,ndc:p.toArray(),sniff:dog.sniff,
            shot:a.renderer.domElement.toDataURL('image/jpeg',.957).split(',')[1]});
        }
        drone.stop();
        return samples;
      });
      for(const {shot,...p} of flight){
        writeFileSync(dir+'/flight-'+p.time+'.jpg',Buffer.from(shot,'base64'));
        console.log('Survey',p.time,'NDC',p.ndc.map(v=>v.toFixed(3)).join(' '));
      }
      assert(flight[0].x-flight[2].x>3&&flight[2].sniff>.9);
      assert.equal(flight[2].x,flight[4].x);
      assert.equal(flight[2].z,flight[4].z);
    }
    if(process.env.AUDIO){
      const audio=await page.evaluate(async()=>{
        const a=window.__tg,f=a.nature.fauna,sound=a.ui.sound;
        if(!sound.enabled)sound.toggle();
        else sound.resume();
        await new Promise(resolve=>setTimeout(resolve,115));
        const male=f.animals.find(o=>o.s.coat===6);
        a.climate.theme('native');a.climate.calendar('2026-06-12');a.climate.hour(7.22);
        a.setReduced(false);
        a.view={x:-354.24,y:1.32,z:-62.71,turn:-62,pitch:-5,fov:58};
        a.tick(.02);
        male.s.clock=male.cycle-13.73;
        for(let j=0;j<230;j++)f.update(.022,false,sound);
        const display=male.s.display;
        const out=sound.bus;
        if(out){
          const s=f.animals[0].s;
          s.sniff=.62;s.time+=8;
          a.camera.position.set(s.x+1,s.y+1,s.z-.55);
          f.audio.listen(s,a.camera,out);
          s.walk=.86;s.phase=.251;s.lastPaw=.99;
          f.audio.listen(s,a.camera,out);
        }
        const counts={...f.audio.events};
        sound.toggle();
        const muted=!sound.bus;
        a.climate.calendar('2026-12-12');a.climate.hour(7.46);
        a.tick(.02);
        for(let j=0;j<110;j++)f.update(.022,false,sound);
        return {enabled:!!out,muted,display,winter:male.s.display,counts};
      });
      console.log('Audio',audio);
      assert(audio.enabled&&audio.muted&&audio.counts.pad&&audio.counts.inhale&&audio.counts.train&&audio.counts.keow);
      assert.equal(audio.display,1);
      assert.equal(audio.winter,0);
    }
    const metrics=await page.evaluate(()=>{
      const a=window.__tg,f=a.nature.fauna;
      a.setReduced(false);
      const o=f.animals[0];
      const s=o.s;
      a.view={x:531,z:-.5,y:1.4,turn:-45,pitch:-10,fov:70};
      const listener={x:s.x+1.29,z:s.z+.62,y:0};
      const prev=s.clock;
      for(let i=0;i<51;i++)o.update(.017,listener);
      const alert=s.alert;
      const changed=s.clock!==prev;
      a.setReduced(true);
      const before=s.clock;
      a.tick(.03);
      const held=s.clock===before;
      a.view={x:68,y:145,z:208,turn:0,pitch:-82,fov:69};a.tick(.02);
      return {changed,held,alert,draws:f.stats.draws,error:a.renderer.getContext().getError()};
    });
    console.log('Motion',metrics);
    assert(metrics.changed&&metrics.held&&metrics.alert>.76);
    assert.equal(metrics.draws,0);
    assert.equal(metrics.error,0);
    assert.deepEqual(errors,[]);
    for (const p of survey){
      assert.equal(p.forbidden,0,p.id+' on built, sports or water');
      assert.equal(p.displayConflicts??0,0,p.id+' clearance with train open');
      assert(p.road>0,p.id+' enters a road');
      assert(p.fixture>.035,p.id+' close to a solid');
      assert(p.wood>.51,p.id+' close to a tree');
      assert(!p.first.onTile&&!p.first.offTile,p.id+' crosses a paving change');
    }
  }finally{await browser.close()}
}finally{host?.close()}
