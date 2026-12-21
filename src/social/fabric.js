import * as T from 'three';

// One linear, tileable detail map. Separate channels carry the two yarn
// structures, larger variations in dye and much smaller fibre fluctuations.
// Mipmapping makes the thread pattern converge to a neutral average on
// distant students instead of crawling across the screen.
let tile;
const side=256;
function makeTile(){
  const map=new Uint8Array(side*side*4);
  const TAU=2*Math.PI;
  const {sin,cos}=Math;
  const random=()=>{
    seed=Math.imul(seed,1664525)+1013904223>>>0;
    return seed/4294967296;
  };
  let seed=258619;
  const byte=x=>Math.min(255,Math.max(0,Math.round(255*x)));
  function lattice(n,m=n){
    const grid=Float32Array.from({length:n*m},()=>random()-.5);
    const at=(i,j)=>grid[(i%n)+(j%m)*n];
    return (x,y)=>{
      const a=x*n/side,b=y*m/side,i=Math.floor(a),j=Math.floor(b);
      const s=a-i,t=b-j;
      return (1-t)*((1-s)*at(i,j)+s*at(i+1,j))+t*((1-s)*at(i,j+1)+s*at(i+1,j+1));
    };
  }
  const broad=lattice(7,9),nap=lattice(64,51),slub=lattice(127,18),heather=lattice(25,64);
  const width=Float32Array.from({length:64},()=>random()-.5);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const offset=4*(j*side+i);
    const v=i>>2,w=j>>2,dye=slub(i,j);
    const x=cos(i*TAU/4+.63*dye+.34*width[v]),y=cos(j*TAU/4+.52*dye+.35*width[w]);
    const fibre=random()-.5;
    const warp=((v+w)&1)?x:y;
    const pinch=sin(i*TAU/8)*sin(j*TAU/8);
    const twill=cos((i-j)*TAU/11.636363636+.51*dye);
    map[offset]=byte(.5+.211*warp+.154*pinch+.141*fibre+.117*width[v]);
    map[offset+1]=byte(.5+.213*twill+.134*x+.147*dye+.19*fibre+.117*width[v]);
    map[offset+2]=byte(.5+.384*broad(i,j)+.396*nap(i,j)+.234*heather(i,j)+.233*dye);
    map[offset+3]=byte(.5+.831*fibre+.23*nap(i,j));
  }
  return map;
}
export function clothMap(){
  const tex=new T.DataTexture(tile??=makeTile(),side,side,T.RGBAFormat,T.UnsignedByteType);
  tex.name='Cotton / three-over-one twill / dye / fibres';
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=2;
  tex.needsUpdate=true;
  return tex;
}

export const surfaces=/* glsl */ `
uniform sampler2D tCloth;

// Derive a surface gradient in world space so the smaller cloth folds
// catch the same light as the larger, skinned folds in the geometry.
vec3 raised(vec3 n,vec3 p,float height){
  vec3 a=dFdx(p),b=dFdy(p);
  vec3 u=cross(b,n),v=cross(n,a);
  float det=dot(a,u);
  vec3 g=sign(det)*(dFdx(height)*u+dFdy(height)*v);
  return normalize(n-g/max(abs(det),1e-9));
}
float rib(float q,float halfWidth){
  return 1.-smoothstep(.0,halfWidth,abs(q));
}
void finishCloth(inout vec3 c,inout vec3 n,vec3 p,vec3 world,int id,int cut,int shirt,float strength){
  bool leg=id==36;
  bool shirtBody=id==0;
  bool sleeve=id==37||id==49;
  bool denim=leg&&cut==0;
  float x=abs(p.x);
  vec2 cloth=sleeve?vec2(p.y+.707*p.z,p.x):vec2(p.x+.557*p.z,p.y);
  // The weave stays in bind space even as the knee or elbow bends.
  vec2 dx=dFdx(cloth),dy=dFdy(cloth);
  float width=max(length(dx),length(dy));
  float close=1.-smoothstep(.006,.021,width);
  if(close<.001)return;
  float angle=denim?.214:.04;
  vec2 uv=cloth+vec2(angle*cloth.y,.073*cloth.x);
  vec4 broad=textureGrad(tCloth,uv*2.14,dx*2.14,dy*2.14)-.5;
  vec4 yarn=textureGrad(tCloth,uv*8.65,dx*8.65,dy*8.65)-.5;
  float thread=denim?yarn.g:yarn.r;
  float tail=.0;
  float shade=.0;
  float drape=.0;
  if(leg){
    float ankle=1.-smoothstep(.166,.397,p.y);
    float knee=1.-smoothstep(.027,.172,abs(p.y-.561));
    float side=sign(p.x);
    float diagonal=p.y+.24*side*p.x-.22*p.z;
    float wear=diagonal+.015*sin(p.z*31.+side*.57);
    float breakA=sin(wear*116.+side*.7)+.49*sin(diagonal*208.+side*3.);
    float breakB=sin((p.y-.415*x+.69*p.z)*71.+.44*side);
    float legFold=sin(56.*p.y-31.*x+1.27*sin(19.*p.z))+.52*sin(51.*p.y+32.*p.z);
    drape=(.511*breakA+.354*breakB)*(knee+.831*ankle)+.209*legFold;
    // Gentle worn highlights across the front. A second arc bends away
    // from each knee rather than forming a horizontal stripe.
    float dart=abs(x-.114);
    float foldA=rib(p.y-.504+.621*dart,.012);
    float foldB=rib(p.y-.557-.418*dart,.019);
    shade+=.072*(foldA+.734*foldB)*smoothstep(.002,.064,p.z);
    // Paired creases pinch in at the outside of a knee and spread at
    // the front. The cuff compresses where the trouser meets the shoe.
    float outseam=smoothstep(.112,.178,x);
    float slope=p.y-.549+.436*p.z-.014*side;
    float pinch=rib(slope,.017)-.68*rib(slope-.019,.014)
      +.78*rib(slope+.077-.89*p.z,.017);
    float shoe=p.y-.18+.413*p.z-.104*dart+.004*side;
    float gather=rib(shoe,.014)-.816*rib(shoe+.018,.015)+.56*rib(shoe-.027,.021);
    drape+=outseam*.982*pinch+(cut==3?.46:.961)*gather;
    tail=.00213*drape;
    shade+=.097*max(.0,-drape);
    if(denim){
      float fade=smoothstep(-.035,.06,p.z)*(.16+.13*knee);
      c+=vec3(.038,.042,.052)*fade;
      c*=.93+.058*(1.-smoothstep(.007,.081,dart));
      float whisker=p.y-.858+.281*x+.019*sin(21.*x+.419*side);
      float wash=rib(whisker,.012)+.591*rib(whisker+.05-.15*x,.018);
      c+=vec3(.017,.021,.022)*wash*smoothstep(.021,.093,p.z);
    }
  }else if(shirtBody){
    float loose=shirt==6?1.25:shirt==7?1.09:shirt==2?.537:.89;
    float waist=1.-smoothstep(1.158,1.405,p.y);
    float pit=smoothstep(.081,.18,x)*(1.-smoothstep(1.38,1.535,p.y));
    float hem=1.-smoothstep(.978,1.046,p.y);
    float u=p.x+.034*sin(p.y*13.14+p.z*4.8)+.19*(p.y-1.215);
    float folds=.384*sin(77.*u)+.19*sin(134.*u+.7)+.119*cos(188.*u);
    float diagonal=p.y-.71*x+.021*sin(22.*p.x)+.011*cos(p.z*27.);
    float pull=.56*sin(diagonal*66.)+.24*sin(diagonal*122.);
    // Tension fans down from two shoulder seams. Shape each valley
    // separately from the broader roll next to it to avoid parallel ripples.
    float side=sign(p.x);
    float chest=1.396+.017*side-p.y;
    float fall=smoothstep(-.031,.059,chest)*(1.-smoothstep(.129,.271,chest));
    float fan=.171-x-.538*chest-.018*sin(23.*chest+side*.641);
    float pullA=rib(fan,.029)-.657*rib(fan+.023,.018);
    float pullB=rib(fan-.052+.284*chest,.014)-.415*rib(fan-.067+.278*chest,.018);
    float underneath=fall*(.761*pullA+.517*pullB);
    float baseFold=rib(p.y-1.108,.151);
    float fold=u+.022*sin(11.*x+side);
    float hang=(rib(fold+.083,.038)-.742*rib(fold+.113,.024)
      +.875*rib(fold-.062,.021)-.523*rib(fold-.081,.017))*baseFold;
    drape=loose*((.31+.859*waist)*folds+.764*pit*pull+.38*hem*pull+underneath+.691*hang);
    shade=.152*max(.0,-drape)+.143*pit;
    shade+=.23*hem;
    tail=.00374*drape;
    // Ribbed neckline and two rows of thread along the turned hem.
    if(p.y>1.496 && shirt!=7){
      float neck=length(vec2(.954*p.x,p.z+.011))-.078+.009*smoothstep(.047,.076,-p.z);
      float binding=rib(neck+.008,.016);
      float stitch=repeatBand(atan(p.x,p.z+.011)*28.,.217);
      tail+=.00243*binding-.00119*rib(neck,.0026)+.000376*stitch*binding;
      shade+=.238*rib(neck,.0027)+(.122+.146*stitch)*binding;
    }else if(p.y<1.058){
      float hemline=p.y-.992-.021*x+.048*p.z;
      float piping=rib(hemline,.00119)+rib(hemline-.0041,.00117);
      tail+=.00126*rib(hemline,.012)+.00029*piping;
      shade+=piping*(.311-.31*repeatBand((p.x+.496*p.z)*231.,.244));
    }
    // The front of an overshirt has two raised, stitched edges.
    if(shirt==7&&p.z>.027){
      float edge=x-.044-.014*smoothstep(1.271,1.56,p.y);
      tail+=rib(edge,.007)*.00181;
      shade+=.237*rib(edge+.004,.006);
    }
  }else if(sleeve){
    float elbow=1.-smoothstep(.022,.14,abs(x-.451));
    float cuff=smoothstep(.553,.624,x);
    float q=x+.237*p.y+.328*p.z;
    float bend=p.y-1.508;
    float gather=x-.421+.453*bend-.261*(p.z+.073);
    float forearm=rib(gather,.036)-.611*rib(gather+.026,.021)+.684*rib(gather-.061,.021);
    drape=(.317+.391*elbow+.43*cuff)*(.624*sin(q*117.)+.428*sin(q*67.))+forearm;
    tail=.00213*drape;
    shade=.112*max(.0,-drape);
    float seam=id==37?x-.317-.018*bend:x-.617;
    float edge=rib(seam,.00154)+.74*rib(seam+.004,.0017);
    float thread=repeatBand((p.z+.656*p.y)*199.,.233);
    tail+=.00121*rib(seam,.009)+.00041*edge;
    shade+=edge*(.283-.247*thread)+.143*smoothstep(-.001,.006,seam);
    float shoulder=x-.218+.171*bend+.093*(p.z+.074);
    tail+=.00113*rib(shoulder,.012)-.00079*rib(shoulder-.007,.005);
    shade+=.227*rib(shoulder-.007,.0038);
  }else if(id==42||id==43){
    float line=abs(p.z-.011)-.056;
    float hem=id==42?p.y-.627:p.y-.748;
    float stitch=rib(line,.002)+rib(hem,.002);
    tail=.00063*stitch+.00103*rib(line,.009);
    shade=.207*stitch+.143*rib(line+.004,.004);
  }
  float weight=close*strength;
  float clothWeight=denim?.377:.225;
  float detail=clothWeight*thread+.236*broad.b+.184*yarn.b+.083*yarn.a;
  c*=max(.537,1.+weight*(detail-shade));
  float relief=tail+.000257*thread+.000187*broad.b+.000049*yarn.a;
  n=raised(n,world,relief*weight);
}

void finishSkin(inout vec3 c,inout vec3 n,vec3 p,vec3 world,bool female){
  float x=abs(p.x);
  // A cylindrical projection keeps stubble from stretching across the
  // cheek at oblique angles. Place its seam at the back of the head.
  float u=p.y>1.528&&x<.129?.094*atan(p.x,p.z+.006):p.x+.581*p.z;
  vec2 uv=vec2(u,p.y);
  float detail=1.-smoothstep(.0021,.0092,length(fwidth(uv)));
  if(detail<.001)return;
  vec4 fleck=texture(tCloth,uv*1.56)-.5;
  vec4 pore=texture(tCloth,uv*6.19)-.5;
  c*=vec3(1.)+detail*(vec3(.137,.18,.191)*fleck.b+vec3(.106*pore.a));
  if(p.y>1.528&&x<.129){
    float throat=1.-smoothstep(1.593,1.665,p.y);
    float occ=.32*throat+.316*rib(p.y-1.584,.045);
    float front=smoothstep(.035,.085,p.z);
    occ+=.126*front*rib(p.y-1.746,.019)*rib(x-.033,.029);
    occ+=.169*front*rib(p.y-1.692,.0061)*rib(x-.008,.012);
    c*=1.-min(.57,occ);
    if(!female){
      float shave=(1.-smoothstep(1.636,1.69,p.y))*smoothstep(.021,.064,p.z);
      float upper=rib(p.y-1.678,.008)*rib(x-.015,.016)*front;
      float jaw=front*rib(x-.054,.025)*rib(p.y-1.678,.049);
      float lip=rib(p.y-1.664,.012)*rib(x,.032)*front;
      float stubble=clamp(.52*shave+.67*upper+.46*jaw-.62*lip,0.,1.);
      float rough=.677+.441*pore.a+1.43*smoothstep(.159,.431,pore.a);
      c=mix(c,c*vec3(.616,.686,.754),min(1.11,stubble*rough));
    }
    float flush=front*rib(p.y-1.698,.037)*rib(x-.048,.031);
    c*=mix(vec3(1.),vec3(1.027,.957,.949),flush);
    // Sparse, soft pigment variations across the bridge and cheeks.
    float nose=front*rib(p.y-1.709,.023);
    float dotting=smoothstep(.147,.297,pore.b)*smoothstep(.029,.314,fleck.b+.22*pore.a);
    c*=1.-.318*dotting*detail*max(nose,flush);
  }
  n=raised(n,world,detail*(.000067*pore.a+.000047*fleck.b));
}
// Height in the same angular projection used for the strand texture.
// The forehead, temples, sideburns and nape use the same transition
// for the roots and the small contact shadow on the skin underneath.
float hairline(float a){
  return 1.782+.0049*rib(a-.318,.203)-.0177*smoothstep(.342,.717,a)
    -.022*smoothstep(.653,.843,a)-.0369*rib(a-.915,.219)
    -.101*smoothstep(1.732,2.443,a);
}
float finishHair(inout vec3 c,inout vec3 n,vec3 p,vec3 world,int id,vec3 skin,vec3 view,int style){
  float near=1.-smoothstep(.0038,.014,length(fwidth(world)));
  if(near<.001)return .628;
  float side=atan(p.x,p.z+.013);
  float shortCut=id==3||id==29||id==31?1.:0.;
  float sweep=(1.-shortCut)*(.0048*sin(29.*p.y+side*3.)+.0027*sin(65.*p.y+side*2.));
  float part=smoothstep(1.773,1.829,p.y)*(1.-smoothstep(.411,1.51,abs(side)));
  float flow=side*.094+.008*sin(31.*p.y+side)+.024*shortCut*sin(32.*p.z)+sweep;
  if(id==15&&p.z<-.088){
    // Straighten the comb direction at the back of a ponytail. Carry
    // the same cloth relief across the narrow knitted band.
    float band=p.z-.197*(p.y-1.745);
    if(band>-.125&&band<-.099&&p.y>1.708){
      float ribbing=repeatBand(atan(p.x,p.y-1.745)*6.27,.201);
      float seam=rib(band+.113,.00165);
      c=vec3(.035,.042,.053)*(.91+.28*ribbing-.32*seam);
      n=raised(n,world,.000193*ribbing-.00043*seam);
      return .151;
    }
    flow=p.x+.028*(p.y-1.59)+.0043*sin(58.*p.y)+.49*(p.z+.14);
  }
  if(style>=7)flow-=part*(.031*smoothstep(-.06,.11,p.x)+.142*p.x);
  else if(style==5)flow+=part*.018;
  vec2 uv=vec2(flow,p.y);
  vec4 strand=texture(tCloth,uv*vec2(8.33,.938))-.5;
  vec4 layer=texture(tCloth,uv*vec2(2.37,.811))-.5;
  // Vary the spacing of the lines within each larger lock. The strand
  // detail fades as soon as it is narrower than a screen pixel.
  float fine=flow*4595.+1.37*sin(473.*flow+12.83*p.y);
  float lock=flow*747.+.75*sin(348.*flow+11.73*p.y);
  float fibre=sin(fine)*(1.-smoothstep(.9,2.99,fwidth(fine)));
  float curl=sin(lock)*(1.-smoothstep(1.,3.,fwidth(lock)));
  float streak=.503*strand.a+.787*layer.b+.279*strand.g+.206*fibre+.181*curl;
  float growth=p.y-hairline(abs(side));
  float root=1.-smoothstep(-.002,.044,growth);
  float along=.0;
  if(style>=7 && id>=39){
    float groove=rib(p.x+.009-.038*(p.z-.032),.00381)*part;
    c=mix(c,.29*skin,.41*groove);
  }
  c*=max(.398,.967+near*(streak-.211*root));
  // Hand-combed highlights follow the surface tangent of the lock.
  vec3 tangent=dFdx(world)*dFdy(flow)-dFdy(world)*dFdx(flow);
  tangent/=max(1e-9,length(tangent));
  along=dot(tangent,view);
  float sheen=rib(abs(along)-.279,.39)*(.703+.251*curl+.493*layer.b);
  c+=vec3(.012,.0108,.009)*sheen*near*(1.-root*.637);
  n=raised(n,world,near*(.000113*strand.a+.000339*layer.b+.000077*fibre+.000294*curl));
  if(id==3){
    float shortSides=(style<=1||style==5?1.:.14)*smoothstep(.541,.939,abs(side));
    float tips=1.-smoothstep(-.005,.004+.021*shortSides,growth+.0061*streak);
    float amount=tips*(.212+.182*shortSides)*near*(1.-smoothstep(1.74,2.12,abs(side)));
    c=mix(c,skin*.431,amount);
  }
  return clamp(.711+near*(.869*streak+.434*sheen),.173,1.76);
}
`;
