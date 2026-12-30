// The campus uses metres east (+x), up (+y) and south (+z).
// Approximate positions for lighting, not an observatory ephemeris.
// Sun: USNO https://aa.usno.navy.mil/faq/sun_approx
// Horizon: NOAA https://gml.noaa.gov/grad/solcalc/solareqns.PDF
// Perturbations and parallax: NREL/TP-3B1-47681, §3.2, tables 1 and 2.
// Checked against JPL Horizons observer coordinates at the map origin.
const {sin,cos,asin,acos,atan2,tan,PI,hypot}=Math;
const rad=PI/180,lat=29.9478*rad,lon=76.8165,zone=5.5,sl=sin(lat),cl=cos(lat);
const day=86400000,j2000=Date.UTC(2000,0,1,12);
const dateString=ms=>new Date(ms).toISOString().slice(0,10);
export const campusDate=(ms=Date.now())=>dateString(ms+zone*3600000);
export function validDay(iso){
  if(typeof iso!=='string'||!/^(?:19|20)\d\d-\d\d-\d\d$/.test(iso))return false;
  const ms=Date.parse(iso);
  return Number.isFinite(ms)&&dateString(ms)===iso;
}
export const nextDay=iso=>iso==='2099-12-31'?'1900-01-01':dateString(Date.parse(iso)+day);
const epoch=(iso,hour)=>(Date.parse(iso)-j2000)/day+(hour-zone)/24;
const earthKm=6378.137,au=149597870.7;
// Geodetic observer at 256 m on the oblate Earth, in equatorial radii.
const reduced=Math.atan(.99664719*tan(lat));
const rhoX=cos(reduced)+.256/earthKm*cl;
const rhoZ=.99664719*sin(reduced)+.256/earthKm*sl;
function solar(d){
  // The orbital series use terrestrial time. The meridian still rotates
  // on UT. The modern TT offset is sufficient at the game's precision.
  const t=(d+69.184/86400)/36525;
  const g=rad*(357.52911+t*(35999.05029-.0001537*t));
  const mean=rad*(280.46646+t*(36000.76983+.0003032*t));
  const l0=rad*(218.3164477+t*(481267.88123421+t*(-.0015786+t/538841)));
  const node=rad*(125.04452-1934.136261*t);
  const nutation=rad*(-17.2*sin(node)-1.32*sin(2*mean)-.23*sin(2*l0)+.21*sin(2*node))/3600;
  const eps=rad*(23.43929111-.01300417*t+
    (9.2*cos(node)+.57*cos(2*mean)+.1*cos(2*l0)-.09*cos(2*node))/3600);
  const distance=1.00014-.01671*cos(g)-.00014*cos(2*g);
  const l=mean+nutation+rad*((1.914602-.004817*t)*sin(g)+(.019993-.000101*t)*sin(2*g)
    +.000289*sin(3*g)-20.49/(3600*distance));
  const ra=atan2(cos(eps)*sin(l),cos(l)),dec=asin(sin(eps)*sin(l));
  const sidereal=rad*(280.46061837+.98564736629*d+.000387933*t*t)+nutation*cos(eps);
  const eq=atan2(sin(sidereal-ra),cos(sidereal-ra))/rad/15;
  return {eps,g,l0,ra,dec,eq,t,nutation,distance:au*distance};
}
export function daylight(iso){
  const at=h=>solar(epoch(iso,h));
  const transit=s=>12+zone-lon/15-s.eq;
  const noon=transit(at(transit(at(12))));
  const crossings=sign=>{
    let h=noon+6*sign;
    for(let i=0;i<2;i++){
      const s=at(h);
      const angle=acos((sin(-.833*rad)-sl*sin(s.dec))/(cl*cos(s.dec)));
      h=transit(s)+sign*angle/rad/15;
    }
    return h;
  };
  return {rise:crossings(-1),noon,set:crossings(1)};
}
function horizon(ha,dec,distance,radius){
  const scale=earthKm/distance;
  const x=-cos(dec)*sin(ha);
  const equator=cos(dec)*cos(ha)-rhoX*scale,pole=sin(dec)-rhoZ*scale;
  const y=sl*pole+cl*equator,z=sl*equator-cl*pole;
  const flat=hypot(x,z);
  const norm=hypot(flat,y);
  const elevation=atan2(y,flat)/rad;
  // Standard refraction at low elevations, faded out below the horizon.
  const k=Math.min(1,Math.max(0,(elevation+3)/2));
  const a=Math.max(elevation,-1);
  const alt=elevation+Math.max(0,k*1.02/(60*tan(rad*(a+10.3/(a+5.11)))));
  const f=cos(rad*alt)/(flat||1);
  return {x:x*f,y:sin(rad*alt),z:z*f,alt,az:(atan2(x,-z)/rad+360)%360,
    radius:asin(radius/(distance*norm)),distance:distance*norm,geometric:elevation};
}
// Largest lunar terms only. The four multipliers select elongation,
// solar anomaly, lunar anomaly and argument of latitude. The final
// columns are microdegrees and (for the longitude series) metres.
const longitude=[
  [0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],
  [0,0,2,0,213618,-569925],[0,1,0,0,-185116,48888],[0,0,0,2,-114332,-3149],
  [2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],[2,0,1,0,53322,-170733],
  [2,-1,0,0,45758,-204586],[0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],
  [0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],
  [0,0,1,-2,10980,79661],[4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],
  [4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],[2,1,0,0,-6766,30824],
  [1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],
  [2,0,2,0,3994,-10445],[4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403],
  [0,1,-2,0,-2689,-7003],[2,0,-1,2,-2602,0],[2,-1,-2,0,2390,10056],
  [1,0,1,0,-2348,6322],[2,-2,0,0,2236,-9884],[0,1,2,0,-2120,5751],
  [0,2,0,0,-2069,0],[2,-2,-1,0,2048,-4950],[2,0,1,-2,-1773,4130],
];
const latitude=[
  [0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],
  [2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],
  [2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],
  [2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],
  [2,-1,-1,-1,2065],[0,1,-1,-1,-1870],[4,0,-1,-1,1828],[0,1,0,1,-1794],
  [0,0,0,3,-1749],[0,1,-1,1,-1565],[1,0,0,1,-1491],[0,1,1,1,-1475],
];
function lunar(s,sidereal){
  const {t,g,l0}=s;
  const D=rad*(297.8501921+t*(445267.1114034+t*(-.0018819+t/545868)));
  const M=rad*(134.9633964+t*(477198.8675055+t*(.0087414+t/69699)));
  const F=rad*(93.272095+t*(483202.0175233+t*(-.0036539-t/3526000)));
  const e=1-t*(.002516+.0000074*t);
  const a=rad*(119.75+131.849*t);
  let lon=3958*sin(a)+1962*sin(l0-F)+318*sin(rad*(53.09+479264.29*t));
  let lat=-2235*sin(l0)+382*sin(rad*(313.45+481266.484*t))+175*(sin(a-F)+sin(a+F))
    +127*sin(l0-M)-115*sin(l0+M);
  let r=0;
  for(const [d,m,n,f,k,q] of longitude){
    const arg=d*D+m*g+n*M+f*F,amp=m===0?1:Math.abs(m)===1?e:e*e;
    lon+=k*amp*sin(arg);
    r+=q*amp*cos(arg);
  }
  for(const [d,m,n,f,k] of latitude)lat+=k*(m===0?1:e)*sin(d*D+m*g+n*M+f*F);
  const l=l0+rad*lon*1e-6+s.nutation,b=rad*lat*1e-6;
  const x=cos(l)*cos(b),y=sin(l)*cos(b),z=sin(b);
  const dec=asin(y*sin(s.eps)+z*cos(s.eps));
  const ra=atan2(y*cos(s.eps)-z*sin(s.eps),x);
  return horizon(sidereal-ra,dec,385000.56+.001*r,1737.4);
}
export function campusSky(iso,hour){
  const d=epoch(iso,hour),s=solar(d);
  const ha=((hour-zone+s.eq-12)*15+lon)*rad;
  const sidereal=ha+s.ra;
  const sun=horizon(ha,s.dec,s.distance,695700);
  const moon=lunar(s,sidereal);
  // Atmospheric refraction moves a disc, but does not light its far side.
  const sa=sun.geometric*rad,ma=moon.geometric*rad;
  const dot=sin(sa)*sin(ma)+cos(sa)*cos(ma)*cos((sun.az-moon.az)*rad);
  const q=moon.distance/sun.distance;
  const fraction=Math.max(0,Math.min(1,.5+.5*(q-dot)/Math.sqrt(1+q*q-2*q*dot)));
  return {sun,moon,fraction,sidereal};
}

