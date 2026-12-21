// The campus uses metres east (+x), up (+y) and south (+z).
// Approximate positions for lighting, not an observatory ephemeris.
// Sun: USNO https://aa.usno.navy.mil/faq/sun_approx
// Horizon: NOAA https://gml.noaa.gov/grad/solcalc/solareqns.PDF
// Lunar elements: P. Schlyter https://www.stjarnhimlen.se/comp/ppcomp.html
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
function solar(d){
  const g=rad*(357.529+.98560028*d),mean=rad*(280.459+.98564736*d);
  const l=mean+rad*(1.915*sin(g)+.020*sin(2*g));
  const eps=rad*(23.439-.00000036*d);
  const ra=atan2(cos(eps)*sin(l),cos(l)),dec=asin(sin(eps)*sin(l));
  const eq=atan2(sin(mean-ra),cos(mean-ra))/rad/15;
  return {eps,g,mean,ra,dec,eq};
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
function horizon(ha,dec,parallax=0){
  const x=-cos(dec)*sin(ha);
  const y=sl*sin(dec)+cl*cos(dec)*cos(ha)-parallax;
  const z=sl*cos(dec)*cos(ha)-cl*sin(dec);
  const flat=hypot(x,z);
  const elevation=atan2(y,flat)/rad;
  // Standard refraction at low elevations, faded out below the horizon.
  const k=Math.min(1,Math.max(0,(elevation+3)/2));
  const a=Math.max(elevation,-1);
  const alt=elevation+Math.max(0,k*1.02/(60*tan(rad*(a+10.3/(a+5.11)))));
  const f=cos(rad*alt)/(flat||1);
  return {x:x*f,y:sin(rad*alt),z:z*f,alt,az:(atan2(x,-z)/rad+360)%360};
}
function lunar(d,s,sidereal){
  const n=d+1.5,inc=5.1454*rad,ec=.054900;
  const node=(125.1228-.0529538083*n)*rad;
  const w=(318.0634+.1643573223*n)*rad;
  const m=(115.3654+13.0649929509*n)*rad;
  const D=m+w+node-s.mean,F=m+w;
  let E=m;
  for(let i=0;i<4;i++)E-=(E-ec*sin(E)-m)/(1-ec*cos(E));
  const v=atan2(Math.sqrt(1-ec*ec)*sin(E),cos(E)-ec)+w;
  const l=node+atan2(sin(v)*cos(inc),cos(v))+rad*(
    -1.274*sin(m-2*D)+.658*sin(2*D)-.186*sin(s.g)-.059*sin(2*m-2*D)
    -.057*sin(m-2*D+s.g)+.053*sin(m+2*D)+.046*sin(2*D-s.g)
    +.041*sin(m-s.g)-.035*sin(D)-.031*sin(m+s.g)-.015*sin(2*F-2*D)+.011*sin(m-4*D));
  const b=asin(sin(v)*sin(inc))+rad*(-.173*sin(F-2*D)-.055*sin(m-F-2*D)
    -.046*sin(m+F-2*D)+.033*sin(F+2*D)+.017*sin(2*m+F));
  const range=60.2666*(1-ec*cos(E))-.58*cos(m-2*D)-.46*cos(2*D);
  const x=cos(l)*cos(b),y=sin(l)*cos(b),z=sin(b);
  const dec=asin(y*sin(s.eps)+z*cos(s.eps));
  const ra=atan2(y*cos(s.eps)-z*sin(s.eps),x);
  return horizon(sidereal-ra,dec,1/range);
}
export function campusSky(iso,hour){
  const d=epoch(iso,hour),s=solar(d);
  const ha=((hour-zone+s.eq-12)*15+lon)*rad;
  const sidereal=ha+s.ra;
  const sun=horizon(ha,s.dec);
  const moon=lunar(d,s,sidereal);
  const fraction=(1-sun.x*moon.x-sun.y*moon.y-sun.z*moon.z)/2;
  return {sun,moon,fraction,sidereal};
}

