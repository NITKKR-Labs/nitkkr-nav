import test from 'node:test';
import assert from 'node:assert/strict';
import {campusDate,validDay,daylight,nextDay,campusSky} from '../src/experience/ephemeris.js';
import {clockText,indiaHour,readWeather,classify,themeHour} from '../src/experience/seasons.js';
import {atmosphereOf} from '../src/social/protocol.js';
const close=(a,b,within)=>assert(Math.abs(a-b)<within,`${a} is not within ${within} of ${b}`);
test('IST day and hour change together, even on UTC devices',()=>{
  const time=Date.parse('2026-12-12T18:30:00Z');
  assert.equal(campusDate(time-1),'2026-12-12');
  assert.equal(campusDate(time),'2026-12-13');
  assert.equal(clockText(indiaHour(time)),'00:00');
  assert.equal(nextDay('2028-02-28'),'2028-02-29');
  assert.equal(nextDay('2028-12-31'),'2029-01-01');
  assert(validDay('2028-02-29'));assert(!validDay('2026-02-29'));
});
test('December 13 daylight at NIT Kurukshetra, times are local',()=>{
  const day=daylight('2026-12-13');
  close(day.rise,7+9/60,1.5/60);
  close(day.set,17+24/60,1.5/60);
  const sun=campusSky('2026-12-13',day.noon).sun;
  close(sun.alt,36.9,.18);close(sun.az,180,.01);
  assert(sun.z>0);
});
test('Light follows the season. The sun passes south of overhead at solar noon',()=>{
  const a=daylight('2026-06-21'),b=daylight('2026-12-21');
  assert(a.set-a.rise>b.set-b.rise+3);
  assert(campusSky('2026-06-21',a.noon).sun.alt>83.3);
  assert(campusSky('2026-12-21',b.noon).sun.alt<36.8);
  for(let month=1;month<=12;month++){
    const date='2026-'+String(month).padStart(2,'0')+'-15',d=daylight(date);
    const rise=campusSky(date,d.rise).sun,set=campusSky(date,d.set).sun;
    assert(rise.x>0&&set.x<0);close(rise.alt,0,.41);close(set.alt,0,.41);
    const h=themeHour({id:'gold'},d);
    const alt=campusSky(date,h).sun.alt;
    assert(alt>8&&alt<12);
    for(let minute=0;minute<1440;minute+=7){
      const s=campusSky(date,minute/60);
      for(const l of [s.sun,s.moon]){
        close(Math.hypot(l.x,l.y,l.z),1,1e-7);
        assert(l.az>=0&&l.az<360);
      }
      assert(s.fraction>=0&&s.fraction<=1);
    }
  }
});
test('Moon phase and daily continuity',()=>{
  assert(campusSky('2026-12-09',11).fraction<.01);
  assert(campusSky('2026-12-24',9).fraction>.985);
  const a=campusSky('2028-02-29',23.999999),b=campusSky('2028-03-01',0);
  for(const key of ['x','y','z']){
    close(a.sun[key],b.sun[key],.00001);close(a.moon[key],b.moon[key],.00001);
  }
});
test('Observed discs agree with the campus frame at both solstices, twilight and high transit',()=>{
  // JPL Horizons, observer 76.8165 E, 29.9478 N, .256 km, refracted
  // apparent coordinates. IST, azimuth clockwise from north, elevation,
  // angular diameter in degrees and illuminated fraction. The separation
  // of two directions remains well behaved even beside the zenith.
  const samples=[
    ['03-20',9,'sun',111.08890,31.69610,.53517],
    ['06-21',12,'sun',138.52693,81.50133,.52444],
    ['06-21',18,'sun',287.95820,16.52739,.52441],
    ['12-21',9,'sun',132.16896,18.15652,.54170],
    ['06-21',15,'moon',116.08952,37.72238,.52179,.45377],
    ['07-31',21,'moon',106.83690,6.48925,.50693,.95764],
    ['10-16',18,'moon',199.90753,28.54151,.49591,.30136],
    ['12-24',0,'moon',161.93912,87.44520,.56781,.99743],
    ['05-19',15,'moon',200.49027,87.55952,.56128,.09906],
  ];
  const r=Math.PI/180;
  for(const [day,hour,body,az,alt,diameter,fraction] of samples){
    const state=campusSky('2026-'+day,hour),p=state[body];
    const delta=Math.hypot(p.x-Math.sin(az*r)*Math.cos(alt*r),p.y-Math.sin(alt*r),
      p.z+Math.cos(az*r)*Math.cos(alt*r));
    assert.ok(delta<r*.014,body+' direction at '+day+' '+hour);
    close(2*p.radius/r,diameter,.001);
    if(body==='moon')close(state.fraction,fraction,.0003);
  }
});
test('Sky offers accept actual dates only and remain compatible with older rooms',()=>{
  const base={theme:'gold',weather:'clear',hour:16,art:'anime',strength:.8};
  assert.deepEqual(atmosphereOf(base),base);
  assert.deepEqual(atmosphereOf({...base,date:'2026-02-30'}),base);
  assert.deepEqual(atmosphereOf({...base,date:'2084-10-20'}),{...base,date:'2084-10-20'});
});
test('Open-Meteo weather input and failure handling',()=>{
  const w=readWeather({current:{temperature_2m:13,relative_humidity_2m:63,weather_code:63,precipitation:2.4,cloud_cover:96,
    wind_speed_10m:1.5,wind_direction_10m:147,time:'2026-12-13T12:00'},daily:{sunrise:['2026-12-13T07:09'],sunset:['2026-12-13T17:24']}});
  assert.equal(w.id,'rain');assert.equal(w.wind,1.5);assert.equal(w.cloud,.96);
  assert.throws(()=>readWeather({current:{}}));
  assert.equal(classify(96,.8,2),'storm');assert.equal(classify(2,.56,0),'clear');
});

