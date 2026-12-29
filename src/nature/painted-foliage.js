import {CanvasTexture,DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping} from 'three';
import {mulberry} from '../lib/noise.js';

// Rounded heads of leaf, laid over one another like the florets of a
// cauliflower. The nearest wins each texel, so a front head has a complete
// outline and the ones behind it sink into its shade. Every head carries a
// shingle of blunt leaves, the inner ones over the outer. The lobes close by
// and the cutouts far off are both drawn from this one description of form.
export function leafHeads(size,wrap,heads,random) {
  const count=size*size,rise=new Float32Array(count).fill(-1);
  const lean=new Float32Array(count*2),mark=new Float32Array(count);
  const LEAVES=11;
  function put(px,py,level,nx,ny,tone) {
    if(wrap){px=(px%size+size)%size;py=(py%size+size)%size;}
    else if(px<0||py<0||px>=size||py>=size)return;
    const i=py*size+px;
    if(level<=rise[i])return;
    rise[i]=level;lean[i*2]=nx;lean[i*2+1]=ny;mark[i]=tone;
  }
  for(const {x,y,r,level,relief} of heads) {
    const turn=random()*Math.PI*2;
    for(let py=Math.floor(y-r);py<=y+r;py++)for(let px=Math.floor(x-r);px<=x+r;px++){
      const dx=(px+.5-x)/r,dy=(py+.5-y)/r;
      const lip=.89+.11*Math.abs(Math.sin(Math.atan2(dy,dx)*3.5+turn));
      const q=Math.hypot(dx,dy)/lip;
      if(q>=1)continue;
      const z=Math.sqrt(1-q*q);
      put(px,py,level+relief*z,dx*.94,dy*.94,.27+.25*z);
    }
    for(let j=0;j<LEAVES;j++){
      const a=turn+j*2.39996,hold=r*(.16+.48*Math.sqrt((j+.5)/LEAVES));
      const b=a+(random()-.5)*1.1,l=r*(.44+.20*random()),half=l*(.27+.08*random());
      const shade=.44+.46*random(),cb=Math.cos(b),sb=Math.sin(b);
      const ox=x+hold*Math.cos(a),oy=y+hold*Math.sin(a);
      const mx=ox+cb*l*.5,my=oy+sb*l*.5,e=l*.62+1;
      for(let py=Math.floor(my-e);py<=my+e;py++)for(let px=Math.floor(mx-e);px<=mx+e;px++){
        const gx=px+.5-ox,gy=py+.5-oy,s=(gx*cb+gy*sb)/l;
        if(s<=0||s>=1)continue;
        const across=(gy*cb-gx*sb)/(half*Math.pow(Math.sin(Math.PI*Math.pow(s,.8)),.7));
        if(!(Math.abs(across)<1))continue;
        const dx=(px+.5-x)/r,dy=(py+.5-y)/r,q=Math.hypot(dx,dy);
        const z=Math.sqrt(Math.max(0,1-q*q)),k=q>1?.8/q:.8;
        put(px,py,level+relief*(z+.05)+(LEAVES-j)*.002,
          dx*k-sb*across*.32,dy*k+cb*across*.32,shade*(across<0?1:.82)+.10*s);
      }
    }
  }
  return {rise,lean,mark};
}

export const packSigned=v=>Math.round(127.5+127.5*Math.max(-1,Math.min(1,v)));

export function packedTexture(data,size) {
  const texture=new DataTexture(data,size,size);
  texture.magFilter=LinearFilter;
  texture.minFilter=LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

// Two branch silhouettes, each stamped on all its species' existing twig
// cards. The broad one is a round posy of blunt leaves in three rings, dark
// at the rim and light at the heart, with three bites out of its outline.
// Narrow sprays have pairs of alternating blades, leaving wedges of sky.
// Green stores the cutout. Red and blue describe the two sides of a fold.
export function paintedSprays(lite) {
  const canvas=document.createElement('canvas');
  const size=lite?128:256;
  canvas.width=2*size;
  canvas.height=size;
  const g=canvas.getContext('2d'),random=mulberry(54247);
  g.fillStyle='#000';
  g.fillRect(0,0,canvas.width,canvas.height);
  g.scale(size/256,size/256);
  const pigment=(tone,fold)=>'rgb('+Math.floor(tone)+',255,'+Math.floor(fold)+')';
  function leaflet(x,y,angle,length,radius,light,blunt=false) {
    g.save();g.translate(x,y);g.rotate(angle);
    const curve=(random()-.5)*radius*(blunt?.45:1);
    for(const side of [-1,1]){
      const h=radius*side;
      g.beginPath();g.moveTo(0,0);
      // A needle tip breaks into single dark pixels against the sky. The
      // broad leaves end in a shoulder that holds together as it shrinks.
      if(blunt)g.bezierCurveTo(.16*length,h*1.05,.70*length,h*1.32+curve*.5,length,curve);
      else g.bezierCurveTo(.31*length,h*1.58,.61*length,h*.93+curve*.63,length,curve);
      g.quadraticCurveTo(.53*length,curve*.21,0,0);
      g.fillStyle=side>0?pigment(.74*light,49):pigment(light,192);
      g.fill();
    }
    g.restore();
  }
  g.save();g.translate(128,128);
  for(let i=0;i<7;i++){
    const a=i*2.399963,q=i?30+9*random():0;
    g.beginPath();
    g.arc(q*Math.cos(a),q*Math.sin(a),31+8*random(),0,Math.PI*2);
    g.fillStyle=pigment(74+26*random(),80);
    g.fill();
  }
  for(const [count,root,length,light,bite] of [[17,61,50,112,3],[13,41,47,146,0],[8,19,41,176,0]]){
    const start=random()*Math.PI*2;
    for(let j=0;j<count;j++){
      const a=start+(j+.55*(random()-.5))*Math.PI*2/count;
      const hold=root*(.86+.22*random());
      const l=Math.min(length*(.80+.36*random()),115-hold);
      const turn=.62*(random()-.5),wide=.30+.07*random(),tone=light*(.82+.36*random());
      if(bite&&j%6===bite)continue;
      leaflet(hold*Math.cos(a),hold*Math.sin(a),a+turn,l,l*wide,tone,true);
    }
  }
  g.restore();
  g.save();g.translate(384,128);
  // Overlapping fans at unequal radii. Leave two or three deep bites
  // in the outline, including in low mips where single blades vanish.
  for(let i=0;i<8;i++){
    const theta=2.399963*i+.39*random();
    const reach=54+29*random();
    const x=reach*Math.cos(theta),y=reach*Math.sin(theta);
    g.beginPath();
    g.ellipse(x*.48,y*.48,reach*.68,18,theta,0,Math.PI*2);
    g.fillStyle=pigment(70+40*random(),75);
    g.fill();
  }
  for(let i=0;i<8;i++){
    const a=2.399963*i+.31*random();
    const reach=42+random()*31;
    const light=118+74*random();
    for(let j=0;j<9;j++){
      const t=j/8;
      const tilt=(j%2?1:-1)*(.98-.68*t)+.34*(random()-.5);
      const length=(116-reach*t)*(.45+.55*t)*(.69+.31*random());
      const reachAt=t*reach;
      leaflet(reachAt*Math.cos(a),reachAt*Math.sin(a),a+tilt,length,
        length*.198,light*(.57+.51*t+.21*random()));
    }
    // A few clean accent leaves at the outside edge, light along one fold.
    leaflet(.91*reach*Math.cos(a),.91*reach*Math.sin(a),a-.24,113-reach,8,light*1.23);
  }
  for(let i=0;i<7;i++)leaflet(-14,7,i*2.399963,25+random()*35,8,100+random()*85);
  g.restore();
  return new CanvasTexture(canvas);
}

// Tile of leaf heads for the opaque lobes, about two metres across. Red is
// how far a head stands out, green the leaf on it, and blue and alpha the
// way the surface leans. Averaged away with distance it leaves the lobe's
// own rounding, so the marks need no fade of their own.
export function canopyPaint(lite) {
  const size=lite?128:256,random=mulberry(251917),heads=[];
  for(let i=0;i<49;i++)heads.push({
    x:(i%7+.5+.8*(random()-.5))*size/7,
    y:(Math.floor(i/7)+.5+.8*(random()-.5))*size/7,
    r:size*(.098+.056*random()),level:.34*random(),relief:.62+.38*random(),
  });
  const {rise,lean,mark}=leafHeads(size,true,heads,random);
  const data=new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++){
    data[i*4]=255*Math.max(0,Math.min(1,rise[i]/1.4));
    data[i*4+1]=255*Math.min(1,mark[i]);
    data[i*4+2]=packSigned(lean[i*2]);
    data[i*4+3]=packSigned(lean[i*2+1]);
  }
  const texture=packedTexture(data,size);
  texture.wrapS=texture.wrapT=RepeatWrapping;
  return texture;
}

// A common set of five values for the shell, individual sprays and distant
// crowns. The broad value changes follow the lobe's orientation and how
// much sky it sees. Subordinate marks on a spray never flip the whole
// clump from sun to shadow. `rim` is sunlight arriving through the leaves
// from behind: the caller says how thin the crown is there.
export const paintedCanopy=/* glsl */ `
vec3 leafWash(float up,float incidence,float sky,float open,float dye,
              float value,float fold,float rim,float palm,vec3 flower,vec3 lamps){
  float sun=smoothstep(.07,2.1,uSunColor.r);
  float light=clamp(.19+.80*incidence+.16*up,0.,1.)*sky;
  float edge=clamp(rim+.3*max(.0,incidence),0.,1.);
  float through=clamp(rim,0.,1.)*sky*(.35+.65*open);
  float hue=clamp(dye*.86+.16*value,0.,1.);
  float y=.122+.306*open+.132*up+.276*light+.06*edge+.21*through+
          .077*(hue-.5)+.226*(value-.47)+.041*(fold-.5);
  y-=.039*palm;
  // Cold blue-greens under the leaves, yellow-green on their sunward
  // edges. Palm pinnae pick up more cyan along the folded underside.
  vec3 deep=mix(vec3(.013,.050,.069),vec3(.033,.067,.054),hue);
  vec3 mid=mix(vec3(.024,.108,.078),vec3(.082,.150,.050),hue);
  vec3 green=mix(vec3(.066,.226,.100),vec3(.182,.286,.052),hue);
  vec3 gold=mix(vec3(.232,.410,.078),vec3(.47,.492,.078),hue);
  vec3 c=mix(deep,mid,smoothstep(.164,.271,y));
  c=mix(c,green,smoothstep(.382,.475,y));
  c=mix(c,gold,smoothstep(.606,.699,y));
  c=mix(c,vec3(.735,.700,.200),smoothstep(.792,.884,y));
  c*=.952+.088*value;
  c*=mix(vec3(.90,1.,1.07),vec3(1.),hue);
  c*=mix(vec3(1.),vec3(.566,.736,1.11),palm);
  float rare=step(.001,dot(flower,flower));
  vec3 pigment=flower.g>flower.r?vec3(.344,.562,.093):flower;
  c=mix(c,pigment*(.31+.86*y),rare*.89);
  // Keep the mapped gulmohar and amaltas flowers distinct from the
  // optional late-year and spring colour washes.
  if(uSeason>0.){
    // The year turns at three scales: early trees before late ones, the
    // sunlit shoulders of a crown before its heart, tips before the rest.
    float ripe=.40*dye+.27*open+.13*up+.24*value;
    float heat=smoothstep(0.,.40,uSeason*1.22+ripe-.96)*smoothstep(0.,.12,uSeason);
    heat*=(.70+.26*dye)*(1.-.61*palm);
    vec3 turned=mix(vec3(.98,.60,.085),vec3(.86,.205,.055),
      smoothstep(.30,.86,dye+.22*(.5-open)));
    c=mix(c,mix(vec3(.135,.036,.047),turned,smoothstep(.10,.78,y)),heat);
  }else if(uSeason<0.){
    // Blossom gathers on the outer heads; every other tree flushes green.
    float spring=-uSeason*(1.-palm);
    c*=mix(vec3(1.),vec3(1.22,1.12,.74),.55*spring*open);
    float bloom=spring*smoothstep(.55,.80,.80*dye+.22*open+.06*up+.34*(value-.5));
    c=mix(c,mix(vec3(.267,.071,.11),vec3(.94,.674,.617),y),bloom);
  }
  if(uSnow>0.) {
    float cap=up+.52*(value-.47)+.14*(fold-.5)+.18*open;
    vec3 powder=mix(vec3(.38,.536,.736),vec3(.986,.973,.963),smoothstep(.07,.85,cap+.13*light));
    c=mix(c,powder,uSnow*smoothstep(.1,.26,cap));
    c+=uSnow*max(0.,-up)*vec3(.041,.065,.086);
  }
  c*=1.-.16*uWet;
  // Cool light from above, warm light off the road and lawn underneath.
  // The sun does most of its work on the faces it reaches: spread evenly
  // it greys the shaded side and leaves a crown flat.
  float below=max(0.,-up)*(1.-.8*uNight);
  vec3 skylight=uSkyColor*vec3(1.20,1.24,.94)+uBounceColor*(.31+vec3(.46,.34,.14)*below);
  vec3 direct=uSunColor*vec3(1.05,1.,.90)*(.062+.172*light+.052*edge+.16*through);
  vec3 glow=c*vec3(1.50,1.18,.38)*uSunColor*(.20*through);
  vec3 gloss=uSkyColor*(.045*uWet*smoothstep(.62,.93,.6*up+.5*value));
  return c*(skylight+direct+mix(.83,.5,uNight)*lamps)+glow+gloss+vec3(.004,.007,.01)*sun;
}
vec3 canopyDepth(vec3 c,vec3 world){
  // A softer, cooler wash on the far trees, before the ordinary fog. Down
  // an avenue that runs into the sun the same air turns to gold.
  vec3 ray=world-uCamPos;
  float span=length(ray);
  float distanceWash=smoothstep(33.,186.,span);
  float density=1.-smoothstep(.001,.009,uFogDensity);
  float grey=dot(c,vec3(.29,.56,.15));
  float warm=pow(max(dot(ray/max(span,.001),uSunDir),0.),5.)*(1.-uNight);
  vec3 far=vec3(.65,.92,1.22)*grey+uSkyColor*vec3(.204,.149,.136);
  far=mix(far,vec3(1.30,1.06,.66)*grey+uSunColor*vec3(.060,.045,.022),.72*warm);
  return mix(c,far,.45*distanceWash*density*(1.-.74*uNight));
}
`;

// Fibre direction follows the shaft, including its elbows. Use the same
// broad shapes through bark, limewash, wet patches and the red foot band.
export const paintedBark=/* glsl */ `
vec3 barkWash(float incidence,float pale,float age,float grain,float wear,
              float wash,float band,float ring,float moss,float spot,vec3 lamps){
  float extent=1.-smoothstep(9.,39.,length(vWorld-cameraPosition));
  float panel=smoothstep(.42,.592,grain+.19*(wear-.48));
  float stripe=0.,split=0.,bloom=0.,glaze=0.;
  if(extent>0.){
    vec2 uv=vBark+vec2(age,.72*age);
    uv.x+=.023*(grain-.47)+.015*(wear-.5);
    vec4 fleck=texture(tNoise,uv*vec2(8.,.58));
    vec3 fiber=texture(tBark,uv*vec2(1.,.32),1.15).rgb;
    float tooth=clamp(.64*fleck.r+.26*fiber.r+.1*grain,0.,1.);
    split=extent*(1.-smoothstep(.327,.431,tooth));
    stripe=extent*smoothstep(.539,.608,tooth);
    glaze=extent*(fiber.g-.5);
    bloom=extent*smoothstep(.586,.675,.49*fleck.b+.35*wear+.16*fiber.b);
    incidence+=.47*glaze;
    moss*=.74+.56*fleck.g;
  }
  float smoothWood=smoothstep(.38,.79,pale),palm=smoothstep(.8,.9,pale);
  float peel=smoothstep(.407,.562,wear+.12*panel-.072*split);
  vec3 bark=mix(vec3(.122,.082,.073),vec3(.236,.174,.127),panel);
  bark=mix(bark,vec3(.095,.136,.066),moss*.58);
  bark+=vec3(.035,.032,.03)*peel;
  // Peeling smooth surfaces are picked out in silvery grey, interrupted by
  // warm older wood. The palm keeps its narrow horizontal scars.
  vec3 paleWood=mix(vec3(.166,.145,.114),vec3(.377,.354,.287),.56*peel+.26*age+.18*panel);
  paleWood=mix(paleWood,vec3(.452,.412,.337),bloom*.58);
  vec3 slab=mix(paleWood,vec3(.257,.259,.229)*(.71+.34*age+.22*panel),palm);
  bark=mix(bark,slab*(1.-.294*ring),smoothWood);
  bark=mix(bark,vec3(.694,.684,.631)*(.896+.114*panel+.037*peel),wash);
  bark=mix(bark,vec3(.441,.122,.058),band);
  float depth=(1.-.51*wash)*(1.-.39*smoothWood)*(1.-.42*palm);
  depth*=1.-.468*smoothstep(2.61,4.69,vStem.x);
  bark*=1.+depth*(.202*stripe-.426*split+.462*glaze+.168*bloom);
  float foot=1.-smoothstep(.008,.255+.159*wear,vStem.x+.052*glaze);
  bark*=1.-.345*foot-.161*(1.-smoothstep(.0,.42,vBark.y));
  float edge=smoothstep(.095,.23,incidence+.14*(wear-.5));
  vec3 ambient=uSkyColor*vec3(.934,.857,.754)+vec3(.221,.184,.109)*(1.-uNight);
  vec3 sunlight=uSunColor*(.019+edge*(.082+.217*spot));
  float overhang=smoothstep(1.92,4.68,vStem.x)*(1.-.83*palm);
  vec3 canopy=mix(vec3(1.),vec3(.713,.752,.774),overhang);
  float collar=overhang*(1.-smoothWood);
  // Large patches cross the collar without restarting on every branch.
  // Reserve fine ridges for sections at eye height.
  vec3 walnut=mix(vec3(.151,.112,.099),vec3(.192,.193,.138),spot);
  bark=mix(bark,walnut,.62*collar);
  sunlight=mix(sunlight,uSunColor*(.044+.089*spot),.51*collar);
  return bark*(1.-.217*uWet)*(canopy*(ambient+sunlight)+lamps);
}
`;

// The clipped body and the loose shoulder leaves share these inks.
// Bright flower heads keep their position and follow the lamp pools at
// night. Warm light at a leaf tip is limited to the open side of the bed.
export const paintedGarden=/* glsl */ `
vec3 leafBed(float height,float brush,float up,float direct,float bloom,
             vec3 colour,vec3 lamps){
  float bright=.721*brush+.163*up+.132*smoothstep(.113,.602,height)+.091*direct;
  vec3 dark=vec3(.018,.057,.061),mid=vec3(.037,.131,.083);
  vec3 c=mix(dark,mid,smoothstep(.227,.416,bright));
  c=mix(c,vec3(.092,.219,.072),smoothstep(.455,.598,bright));
  c=mix(c,vec3(.216,.339,.071),smoothstep(.649,.783,bright));
  c=mix(c,vec3(.296,.395,.085),smoothstep(.817,.948,bright));
  c=mix(c,colour,bloom);
  c*=1.-.156*uWet;
  c=mix(c,vec3(.78,.83,.92),uSnow*smoothstep(.1,.78,up));
  vec3 sky=uSkyColor*vec3(.84,1.,.77)+uBounceColor;
  c*=sky+uSunColor*(.043+.26*direct)+lamps;
  return c*mix(.71,1.,smoothstep(.013,.31,height));
}
`;
