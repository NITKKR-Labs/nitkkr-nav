import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {start} from './browser.mjs';
import {checkContext} from './arch-context.mjs';
import {weatherUrl} from '../src/experience/seasons.js';
import {campusDate,daylight} from '../src/experience/ephemeris.js';
import campus from '../src/campus/data/campus.json' with {type:'json'};
const {frame}=campus;
const dir=process.env.SHOTS,mobile=process.env.MOBILE!=='0';
if(dir)mkdirSync(dir,{recursive:true});
const {browser,page,errors}=await start({width:mobile?390:1112,height:mobile?844:667,mobile,query:'step&hud&nopad&dpr=1&quality='+(mobile?'low':'medium')});
const run=(fn,arg)=>page.evaluate(fn,arg);
const tick=()=>run(()=>{const a=window.__tg;for(let n=0;n<4;n++)a.tick(.05);});
const btn=k=>page.locator('[data-act="'+k+'"]:visible').first().click({timeout:3700});
const wait=fn=>page.waitForFunction(fn,null,{timeout:6500});
const snap=async id=>{
  await tick();await checkContext(page,id);
  if(dir)await page.screenshot({type:'jpeg',quality:91,path:dir+'/'+id+'.jpg'});
};
const geo=({x,z},accuracy=4)=>({latitude:frame.origin.lat-z/frame.metres_per_degree_lat,
  longitude:frame.origin.lon+x/frame.metres_per_degree_lon,accuracy});
try{
  const requests=[],events=[],frames=[];
  page.on('websocket',ws=>ws.on('framesent',e=>frames.push(e.payload)));
  page.on('request',r=>requests.push(r.url()));
  const current={time:campusDate()+'T18:00',weather_code:95,temperature_2m:24.7,cloud_cover:96,
    precipitation:4.7,wind_speed_10m:6.3,wind_direction_10m:123,relative_humidity_2m:87,is_day:0};
  const daily={sunrise:[campusDate()+'T07:10'],sunset:[campusDate()+'T17:24']};
  let slow=false,valid=false;
  await page.route('https://api.open-meteo.com/**',async route=>{
    const req=route.request();
    events.push({url:req.url(),headers:req.headers()});
    if(slow)await page.waitForTimeout(295);
    return route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*'},json:valid?{current,daily}:{current:{},daily:{}}});
  });
  const points=await run(()=>{
    const a=window.__tg;a.climate.weather('clear');a.ui.travel('h6');a.setThird(false);
    const p=id=>a.ui.selectPlace(id).arrive;
    return [p('football-ground'),p('sharma-food-spot'),p('nit-post')];
  });
  await tick();
  const date=await run(()=>{
    const a=window.__tg,c=a.climate;c.calendar('2026-12-13');
    const day=c.state().daylight;
    const samples=[day.rise-.132,day.noon,day.set+.132].map(h=>{
      c.hour(h);a.tick(.033);return a.sky.sunDir.toArray();
    });
    c.hour(23.999);c.pass(24);c.update(.1);c.pass(0);
    return {samples,date:c.state().date,day};
  });
  assert.equal(date.date,'2026-12-14');assert(Math.abs(date.day.set-daylight('2026-12-13').set)<.01);
  assert(date.samples[0][0]>0&&date.samples[1][1]>.47&&date.samples[2][0]<0);
  console.log('Date rollover and sun directions',date.date,date.samples);
  await run(()=>window.__tg.social.join({name:'Campus walk'}));
  await wait(()=>window.__tg.social.getState().status==='online');
  const location=()=>run(()=>{
    const a=window.__tg,l=a.locate;
    return {on:l.on,private:a.privateMode(),invalid:l.invalid,status:l.status,third:a.isThird(),visits:[...a.ui.visited],
      spot:[a.player.x,a.player.z],room:a.social.getState().status};
  });
  const prior=await location();
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation(geo(points[0],147));
  await run(()=>window.__tg.ui.open('gps'));await snap('01-consent');await btn('confirmGPS');
  await wait(()=>window.__tg.locate.invalid);
  await snap('02-weak');
  const weak=await location();
  assert(weak.on&&weak.private&&weak.third&&weak.room==='offline');assert(Math.hypot(weak.spot[0]-prior.spot[0],weak.spot[1]-prior.spot[1])<.001);
  const count=frames.length;
  for(const [j,spot] of points.entries()){
    await page.context().setGeolocation(geo(spot,j+3));
    await page.waitForFunction(n=>window.__tg.locate.fix?.sure===n,j+3,{timeout:6100});
    await tick();await snap('03-fix'+j);
    const now=await location();
    assert(now.on&&now.private);
    assert(Math.hypot(spot.x-now.spot[0],spot.z-now.spot[1])<2);
    assert.deepEqual(now.visits,prior.visits);
  }
  assert.equal(await run(()=>window.__tg.social.join({name:'Blocked'})),false);
  await run(()=>window.__tg.ui.open('social'));await snap('04-private');
  assert.equal(await page.locator('#join-form:visible').count(),0);
  await run(()=>window.__tg.ui.close());
  const weather=()=>run(()=>window.__tg.climate.state());
  await run(()=>window.__tg.climate.live());
  assert((await weather()).stale);assert.equal((await weather()).weather.id,'clear');
  valid=true;slow=true;
  await run(()=>{const c=window.__tg.climate;c.live();c.weather('mist');});
  await page.waitForTimeout(440);
  const canceled=await weather();
  assert.equal(canceled.live,false);assert.equal(canceled.weather.id,'mist');
  slow=false;
  await run(()=>window.__tg.climate.live());
  const w=await weather();
  assert(w.live&&w.sync&&!w.stale&&w.date===campusDate());assert.equal(w.weather.id,'storm');assert.equal(w.weather.temp,current.temperature_2m);
  assert.equal(events.length,3);
  for(const {url,headers} of events){
    assert.equal(url,weatherUrl);
    assert(!headers.cookie&&!headers.referer);
  }
  await run(()=>window.__tg.ui.open('weather','time'));await snap('05-live');
  await run(()=>{const a=window.__tg;a.ui.close();a.climate.live(false);a.climate.weather('clear')});
  assert.equal(frames.length,count);
  for(const point of points){
    const decimal=geo(point);
    assert(!requests.some(u=>u.includes(decimal.latitude.toFixed(6))||u.includes(decimal.longitude.toFixed(6))));
  }
  await page.context().setGeolocation({latitude:29.801,longitude:76.965,accuracy:4});
  await wait(()=>!window.__tg.locate.on);
  const after=await location();
  assert(!after.third&&!after.private&&after.invalid);assert.match(after.status,/Outside campus/);
  assert(Math.hypot(after.spot[0]-prior.spot[0],after.spot[1]-prior.spot[1])<.45);
  await snap('06-return');
  console.log('Fixes',points.length,'GPS mode WS updates',frames.length-count,'fixed campus weather requests',events.length,after.status);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
