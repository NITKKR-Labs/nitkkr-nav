// The close-up finishes use wall coordinates, so scale is stable when
// switching views. The sky in the glass tracks direction, hour and rain.
export const surfaceFunctions = /* glsl */ `
uniform sampler2D tTurf,tTurfN;
vec3 surfaceProfile(int finish) {
  if(finish==0||finish==15||finish==20||finish==34||finish==35) return PBR_CAST_PLASTER;
  if(finish==2||finish==37) return PBR_FIRED_BRICK;
  if(finish==6||finish==41) return vec3(.69,0.,.68);
  if(finish==3||finish==28||finish==31||finish==39) return PBR_CUT_STONE;
  if(finish==17||finish==18||finish==21||finish==22||finish==26) return PBR_ENAMEL;
  if(finish==27||finish==40) return PBR_GLASS;
  return vec3(0.);
}
float hatch(float centre, float width, float px) {
  return 1.0 - smoothstep(max(0.0, width - px * .52), width + px * .52 + .0001, abs(centre));
}
vec3 glint(vec3 N, vec3 eye, vec3 p) {
  vec3 R = reflect(-eye, N);
  vec2 horizon = R.xz / max(length(R.xz), .2) + p.xz * .003;
  float a = texture(tNoise, horizon * .73).g;
  float b = texture(tNoise, horizon * 2.31).r;
  float tree = a * .28 + b * .17 - .16;
  float top = smoothstep(tree - .04, tree + .04, R.y);
  vec3 green = mix(vec3(.029, .049, .024), vec3(.15, .18, .08), b);
  vec3 sky = mix(uFogColor * .82, uSkyColor * .89, smoothstep(-.03,.42,R.y));
  float sun = pow(max(dot(uSunDir, R), 0.0), 290.0) * (1.0 - uCloudiness);
  return mix(green * (.57 + .18 * a) * uSkyColor, sky, top) + sun * uSunColor * 2.1;
}
`;

export const extraFinishes = /* glsl */ `
  } else if (finish == 21) {
    // Shop roller shutter, folded metal section with a dark return.
    float phase = fract(at.y / .082), show = 1.0 - smoothstep(.01,.065,px);
    paint *= 1.0 + show * (.14 * sin(phase * TAU) - .32 * step(phase, .16));
    paint *= .94 + .06 * smoothstep(.16, .5, at.y);
    dirt = .83;
  } else if (finish == 22) {
    // Pearl paint. Reflections become stronger where paint turns away.
    vec3 V = normalize(uCamPos - vWorld);
    float grazing = pow(1.0 - clamp(dot(V,N),0.,1.), 3.);
    paint = vPaint * (1.0 + .04 * fine);
    paint += glint(N,V,vWorld) * (.095 + grazing * .42);
    dirt = .09;
  } else if (finish == 23) {
    // Window styles: fine mesh, steel mullions, feature glazing, entrance doors.
    vec2 p = at / (param > 1.5 ? vec2(1.08,1.2) : param > .5 ? vec2(.72,.71) : vec2(.52,.57));
    vec2 j = abs(fract(p + .5) - .5);
    float on = 1. - smoothstep(.04,.4,px);
    float gridPx=max(px * (param>1.5 ? 1. : 1.69),.001);
    float thick = max(hatch(j.x,.031,gridPx), hatch(j.y,.024,gridPx)) * on;
    vec2 roomId = floor(vWorld.xz / 3.85) + floor(vWorld.y / 3.4) * vec2(17.,31.);
    float warm = hash12(roomId + .37);
    float blind = (1. - smoothstep(0.,.05,fract(at.y/3.42)-warm)) * step(.72, warm);
    vec3 V = normalize(uCamPos - vWorld);
    float fresnel = pow(1.0 - clamp(dot(V,N),0.,1.), 3.);
    vec3 reflected = glint(N,V,vWorld);
    vec3 shade = mix(vPaint * (.32 + .58 * warm), vec3(.31,.25,.19), blind * .5);
    paint = mix(shade, reflected, clamp(.21 + .37 * fresnel + .085 * warm, .0, .66));
    paint = mix(paint, param>1.5 ? vec3(.07,.08,.08) : vec3(.34,.36,.34), thick);
    response=mix(PBR_GLASS,PBR_ENAMEL,thick);
    vec4 room = roomLight(roomId, vMark.z, vMark.z * .25);
    if (vMark.z >= .99) room = vec4(vec3(.86,.92,.98)*.77/uEye, lampsOn());
    shine = vec4(room.rgb * (1.-.83*thick) * (.55 + .27*fract(at.y/2.9)),room.a * step(.001, vMark.z));
    if (param < 0.) {
      vec2 f = abs(fract(at * vec2(9.5, 7.8)) - .5);
      float grill = max(hatch(f.x,.071,px * 9.5), hatch(f.y,.046,px * 7.8));
      paint = mix(paint, vec3(.45,.44,.39), grill * (1.0 - smoothstep(.012,.09,px)));
    }
    dirt = .1;
  } else if (finish == 24) {
    // Free hanging lights. One rectangle is a curtain of dozens of strings.
    if (uFestival < .01) discard;
    vec2 grid = at / vec2(.47,.29);
    float phase = hash12(vec2(floor(grid.x),17.));
    grid.y += phase * 1.3;
    vec2 delta = (fract(grid) - .5) * vec2(1.62,1.);
    float d = length(delta);
    float dot_ = 1. - smoothstep(.085, .17 + min(.3,px), d);
    float halo = exp(-d*d*15.);
    if (halo < .01 && dot_ < .05) discard;
    float pulse = .75 + .25 * sin(uTime * 2.8 + phase * 5. + floor(grid.y)*.47);
    float bright = (dot_ * 3.0 + halo * .56) * pulse;
    outC = vec4(applyFog((vPaint * (bright + .045)) * uFestival / uEye, vWorld),.4);
    return;
  } else if (finish == 25) {
    // Integrate each periodic strand over the footprint of the pixel.
    // Thin diagonals converge to the mean wire area, with no screen-space
    // dither or opaque silhouettes at the edge of a sports enclosure.
    float area = max(abs(param), .01);
    vec2 wire=(param<0.?vec2(at.x+at.y,at.x-at.y)*.70710678:at)/area;
    vec2 width=clamp(fwidth(wire),.003,16.);
    float strand=clamp(.0042/area,.034,.073);
    vec2 centre=wire+(.5*strand-.5);
    vec2 lo=centre-width*.5,hi=centre+width*.5;
    vec2 threads=((floor(hi)-floor(lo))*strand+min(fract(hi),strand)-min(fract(lo),strand))/width;
    threads=mix(threads,vec2(strand),smoothstep(vec2(.44),vec2(1.96),width));
    coverage=clamp(threads.x+threads.y-threads.x*threads.y,0.,1.);
    if(coverage<.002)discard;
    paint = vPaint; dirt = .08;
  } else if (finish == 26) {
    paint=condenser(vPaint,at,px);
    dirt = .35;
  } else if (finish == 27) {
    vec3 V = normalize(uCamPos - vWorld);
    vec3 R = glint(N,V,vWorld);
    float grazing = pow(1.-clamp(dot(N,V),0.,1.),2.8);
    paint = vPaint + R * (.22 + .55 * grazing);
    dirt = .016;
  } else if (finish == 28) {
    // Stone treads with stained joints and dark rain bleed at the lip.
    float stain = texture(tNoise, vec2(vWorld.x*.13 + vWorld.z*.21, vWorld.y*.047)).r;
    float slope = smoothstep(.35,.87, N.y);
    paint *= (1. - .43 * smoothstep(.55,.75,stain) * (1. - slope*.44)) * (.82 + .18*slope);
    paint *= .88 + .12 * smoothstep(.025,.16, at.y);
    paint *= 1. - .17*hatch(fract(at.x/3.)-.5,.004,px/3.);
    dirt = 1.1;
  } else if (finish == 29) {
    // Stone water basin.
    vec2 a = vWorld.xz;
    vec2 ripple = vec2(texture(tNoise, a*.15+uTime*vec2(.04,.01)).r,
                       texture(tNoise, a*.37+uTime*vec2(-.022,.036)).g)-.5;
    vec3 V = normalize(uCamPos-vWorld);
    vec3 R = glint(normalize(N+vec3(ripple.x,0.,ripple.y)*.18), V,vWorld);
    paint = mix(vPaint*(1.+ripple.x*.2),R, .25 + .48*pow(1.-clamp(N.y*V.y,0.,1.),3.));
    dirt = 0.;
  } else if (finish == 30) {
    // The festival rigs belong only to the festival setting.
    if (uFestival < .01) discard;
    outC = vec4(applyFog(vPaint * param * uFestival / uEye, vWorld),.4);
    return;
  } else if (finish == 31) {
    // Cast paving with expansion joints, aggregate and patches left after
    // water recedes. Negative sizes put the same finish on raised platforms.
    float pitch = max(abs(param),.25);
    vec2 t = at / pitch + .014;
    vec2 joint = abs(fract(t+.5)-.5);
    float depth = min(joint.x,joint.y)*pitch;
    float seam = hatch(depth,.008,px);
    float crack = hatch(depth,.022,px);
    float mix_ = hash12(floor(t)+15.);
    float patch_ = texture(tNoise, at * vec2(.095,.13)).a;
    float chip_ = texture(tNoise, at * 2.8).a;
    paint = vPaint * (.842 + .134*mix_ + .163*patch_ + fine*.11);
    paint *= 1. - .31*seam - .14*crack;
    paint = mix(paint, vec3(.105,.084,.063),smoothstep(.65,.88,patch_+.31*chip_)*.35);
    paint *= 1. - uWet*smoothstep(.46,.70,patch_+chip_*.13)*.28;
  } else if (finish == 32) {
    // Varnished timber with a sun-bleached top and dark end grain.
    float ring = texture(tNoise, at * vec2(.104,1.1)).g;
    float line_ = texture(tNoise, vec2(at.x*.36,at.y*6.9+ring*.48)).b;
    paint = vPaint*(.74 + .31*ring + .29*line_ + .13*fine);
    paint *= 1. + max(N.y,0.)*.147;
    dirt=.67;
  } else if (finish == 33) {
    // Library stacks and stocked shop shelves. Individual bindings are
    // shaded in-place to avoid thousands of boxes and mobile draw calls.
    vec2 size = param>.5 ? vec2(.103,.365) : vec2(.052,.366);
    vec2 unit_ = at/size;
    unit_.x += floor(unit_.y)*.326;
    float id_ = hash12(floor(unit_));
    float swatch = hash12(floor(unit_)+vec2(138.2,97.));
    vec3 tint = swatch<.22?vec3(.32,.087,.043):swatch<.41?vec3(.083,.214,.28):swatch<.61?vec3(.43,.285,.091):swatch<.82?vec3(.48,.41,.3):vec3(.083,.177,.118);
    vec2 d = fract(unit_);
    float cover = step(d.y,.58+.31*id_)*step(.06,d.x);
    float label_ = step(abs(d.y-.23),.046) + step(abs(d.y-.154),.011);
    if(param>.5) label_ = step(abs(d.y-.41),.146);
    paint = mix(vec3(.045,.026,.014),mix(tint*(.63+.58*id_),vec3(.67,.58,.38),label_*.68),cover);
    paint *= .648+.35*smoothstep(.0,.16,d.y);
    paint = mix(paint,vPaint,step(.926,d.y));
    paint = mix(paint,vPaint*.7,smoothstep(.03,.16,px));
    dirt=.01;
  } else if (finish == 34 || finish == 35) {
    // Mineral plaster and the weathered screed of a flat roof.
    float lime = texture(tNoise, at * vec2(.043,.091)).g;
    float stains = texture(tNoise, at * vec2(.119,.086)).r;
    float coating = 1.0-smoothstep(.6,.8,.64*lime+.36*stains+fine*.25);
    paint = vPaint * (.875 + .14*lime + .18*stains + fine*.06);
    paint = mix(paint,vec3(.32,.277,.22),param*.44*(1.-coating));
    if (finish==35) {
      float moss = smoothstep(.49,.78,stains*.64 + lime*.36 + fine*.15);
      paint = mix(paint, paint*vec3(.43,.48,.36),moss*.84);
      paint *= 1.0 - .12*hatch(fract(at.x / 1.4)-.5,.004,px/1.4);
    } else {
      float streak = smoothstep(.58,.78,runs+fine*.28);
      paint *= 1. - .31*streak*param;
    }
    dirt = .73 + param*.53;

  } else if (finish == 36) {
    float r = length(at);
    float spoke = abs(cos(atan(at.y,at.x)*3.));
    float near_ = 1.-smoothstep(.035,.32,px);
    vec3 alloy = mix(vec3(.11,.12,.13),vec3(.52,.556,.588),smoothstep(.732,.82,spoke));
    alloy = mix(alloy,vec3(.43,.44,.43),step(param-.08,r));
    alloy = mix(alloy,vec3(.31,.36,.41),step(r,.221));
    alloy = mix(alloy,vec3(.152,.16,.17),step(r,.102));
    alloy = mix(vec3(.32,.34,.35),alloy,near_);
    paint = mix(alloy,vPaint*(1.27-.36*smoothstep(.91,.961,r)),smoothstep(param-.024,param+.015,r));
    dirt=.23;

  } else if (finish == 37) {
    // Random stone facing. Adjacent rows use independent joint offsets.
    vec2 p = at/vec2(.226,.11);
    p.x+=hash12(vec2(floor(p.y),.119));
    p+=vec2(fine,wash)*.15;
    vec2 edge=abs(fract(p)-.5);
    float joint=smoothstep(.448,.49,max(edge.x,edge.y));
    float tone=hash12(floor(p));
    paint=mix(vPaint*(.54+tone*.97),vec3(.53,.45,.39),joint*.61);
    dirt=.57;
  } else if (finish == 43) {
    // A bare root well within a lawn. The paint coordinates follow
    // the ground and vAt measures the radius in the planting's frame.
    float r=length(vAt)/param;
    vec3 crumbs=texture(tNoiseHi,at*1.73).rgb-.5;
    vec2 litter=texture(tShrub,at*.941).rg;
    float wear=smoothstep(.607,.958,r+.204*fine+.30*crumbs.r+.092*(litter.x-.34));
    vec3 earth=vPaint*(1.03+.73*crumbs.b+.57*wash+.48*crumbs.g);
    // Dry scraps settle along the outside of the well, away from the stem.
    float flecks=smoothstep(.57,.71,litter.g+.22*litter.r);
    earth=mix(earth,vec3(.296,.186,.057)*(.53+1.41*litter.x),flecks*min(1.,r*1.78));
    vec3 turf=mix(vec3(.087,.132,.026),vec3(.144,.232,.039),uCastInk);
    paint=mix(earth,turf*(.61+.77*litter.r+.29*crumbs.r),wear);
    paint*=.61+.39*smoothstep(.08,.61,r+.042*crumbs.g);
    dirt=.93;
  } else if (finish == 38) {
    // Close-cut lawns under the hostel galleries and central park.
    float tufts = texture(tNoiseHi,at*vec2(1.5,2.31)).r-.5;
    float broad = texture(tNoise,at*.075).g;
    float worn = smoothstep(.64,.83,broad+tufts*.24+wash*.42);
    float stripe = smoothstep(-.19,.19,sin(at.x*.91+at.y*.42));
    paint = mix(vPaint,vec3(.31,.24,.114),worn*param);
    paint *= .81 + .061*stripe + .28*wash + .21*tufts + .21*fine;
    if(uRealism>.0 && uCastInk<1.) {
      // Vary orientation and scale over the lawn. The normal and albedo
      // use the same coordinates, including through each patch boundary.
      float weight=smoothstep(.24,.75,broad+.4*wash);
      vec2 ua=at/1.84,ub=vec2(at.y,-at.x)*.247+vec2(.61,.19);
      vec3 luma=mix(texture(tTurf,ua).rgb,texture(tTurf,ub).rgb,weight*.76);
      vec2 na=texture(tTurfN,ua).rg-.5;
      vec2 nb=texture(tTurfN,ub).rg-.5;
      vec2 slope=mix(na,vec2(-nb.y,nb.x),weight*.76);
      N=normalize(N+vec3(slope.x,.0,slope.y)*.65*uRealism*(1.-uCastInk));
      paint*=mix(vec3(1.),vec3(.46,.52,.43)+luma*vec3(1.76,1.42,1.16),uRealism);
    }
    if(uCastInk>.0){
      vec2 p=vWorld.xz;
      vec3 stroke=pigment(mat2(.731,.682,-.682,.731)*p*1.23);
      vec3 bed=lawnShape(p);
      vec3 grass=lawnInk(bed,windFace(gustAt(p)),.134,.113*stroke.y-.047);
      grass=mix(grass,vec3(.328,.24,.118),worn*param);
      grass=mix(grass,turfBrush(grass,p,stroke,1.,1.-smoothstep(.014,.079,px)),.381);
      paint=mix(paint,grass,uCastInk);
    }
    paint*=lawnContact(vWorld.xz)*branchContact(vWorld.xz);
    dirt=.7;
  } else if (finish == 39) {
    // Polished blue-grey Kota stone broken up by dark square inserts. At
    // grazing angles the skylight picks out a faint, broken specular sheen.
    // Copings and staircase nosings use the default half-metre module.
    // An omitted pitch must never feed a division by zero into HDR bloom.
    float size=param>.01?param:.5;
    vec2 t = at/size;
    vec2 cell = abs(fract(t)-.5);
    float seam = hatch(.5-max(cell.x,cell.y),.005,px/size);
    vec2 offset = abs(fract(t*.5+.5)-.5);
    float inset = 1.-smoothstep(.057,.063,max(offset.x,offset.y));
    float stone = texture(tNoise,at*.48).a;
    float streak = texture(tNoiseHi,vec2(at.x*.29,at.y*.94)+fine*.15).r;
    float haze = .68+.19*stone+.1*streak+.13*hash12(floor(t));
    float wear = uWet*.31+.016*fine;
    vec3 V=normalize(uCamPos-vWorld);
    vec3 refl=glint(N,V,vWorld);
    float grazing = pow(1.-clamp(dot(N,V),0.,1.),3.);
    paint = vPaint*haze*(1.-.73*inset)*(1.-.388*seam)*(1.-wear);
    paint += refl*(.043+.126*grazing)*(.58+.522*streak);
    dirt=.097;
  } else if (finish == 40) {
    // Frosted, ribbed skylight. A pale sheet scatters the light reaching
    // its underside and picks up a soft sky reflection on each curved bay.
    vec3 V=normalize(uCamPos-vWorld);
    float view=clamp(dot(N,V),0.,1.);
    float sheen=pow(1.-view,3.);
    float scatter=pow(max(0.,dot(V,reflect(-uSunDir,N))),27.);
    paint = mix(vPaint*vec3(.56,.641,.69),glint(N,V,vWorld),.177+sheen*.54);
    paint += .17*scatter*uSunColor*(1.-uCloudiness);
    paint *= 1.+wash*.12+fine*.059;
    shine=vec4(vec3(.71,.629,.466)*param/uEye,lampsOn()*.823);
    dirt=.052;
  } else if (finish == 41) {
    // A pale staggered pavement with narrow pink diagonal courses. Per-
    // brick wear, mortar, bevels and silt stay on the curved path UVs.
    float rim=abs(at.y);
    vec2 uv=at*vec2(1./.276,1./.138);
    bool outer=rim>.837;
    if(outer)uv=vec2(at.x/.138,(rim-.837)/.133);
    else uv.x+=.5*mod(floor(uv.y),2.);
    vec2 cell=floor(uv);
    vec2 q=fract(uv)-.5;
    float aa=clamp(px*5.,.001,.31);
    float chamfer=max(max(abs(q.x),abs(q.y)),abs(q.x)*.74+abs(q.y)*.35-.022);
    float grout=smoothstep(.474-aa,.493+aa,chamfer+.014*fine);
    float show=1.-smoothstep(.046,.146,px);
    float red=abs(mod(at.x+at.y*.90+2.,4.6)-2.3);
    float redBand=1.-smoothstep(.125-px,.149+px,red);
    vec3 slab=mix(vPaint,vec3(.451,.193,.135),redBand*.87);
    if(outer)slab=mix(vec3(.367,.339,.291),slab,.18);
    float id=hash12(cell+83.11);
    float eff=texture(tNoise,at*vec2(.48,1.8)).r;
    float soil=smoothstep(.56,.98,rim+fine*.155+wash*.254);
    float pits=smoothstep(.59,.77,texture(tNoise,at*4.12+id).b);
    float lift=show*exp(-abs(chamfer-.445)*74.)*(q.x*.071-q.y*.121);
    paint=slab*(.999+wash*.29+dabs*.154+fine*.149+show*((id-.5)*.225-.127*pits)+lift);
    paint=mix(paint,vec3(.112,.094,.071),grout*show*.53+.034);
    paint=mix(paint,paint*vec3(.766,.694,.573),soil*(.533+.48*eff));
    if(uCastInk>.0){
      float nearEdge=max(abs(q.x),abs(q.y));
      float bevel=smoothstep(.378,.452,nearEdge)*(1.-grout)*show;
      float stroke=texture(tStrokes,at*vec2(.34,.581)).g-.5;
      float sunward=abs(q.y)>.386?-q.y:q.x;
      vec3 block=slab*vec3(1.114,1.044,.886)*(.95+.11*id+.18*wash+.29*stroke);
      block*=1.-.172*soil+.32*sunward*bevel;
      block=mix(block,vec3(.102,.087,.091),grout*show*(.274+.265*soil));
      paint=mix(paint,block,uCastInk);
    }
    paint*=1.-uWet*(.159+.093*eff);
    dirt=.12;

`;

// Macroscopic contact, weather and snow precede the reflected light.
export const contactDetail = /* glsl */ `
  {
    vec2 grainUv=vec2(vWorld.x+vWorld.z*.707,vWorld.y+(vWorld.x-vWorld.z)*.477);
    float age_=texture(tNoise,grainUv*.49).g-.5;
    float wet_=uWet*(.34+.66*max(N.y,0.));
    float snow_=uSnow*smoothstep(.54,.92,N.y)*smoothstep(.08,.35,uSnow+age_*.6);
    if(finish==5&&snow_>0.){
      // Retain a green underside. Soil height and the pigment along a
      // whorl distinguish an exposed tip from another leaf below it.
      float soil=vMark.z< -23.?0.:max(0.,-1.-vMark.z);
      float cover=vWorld.y-soil+.19*at.y+.344*age_;
      float fresh=smoothstep(.083,.313,paint.g);
      snow_*=smoothstep(.147,.93,cover)*(.312+.676*fresh);
      if(vMark.z< -23.)snow_*=1.-.94*clamp(-24.-vMark.z,0.,1.);
    }
    // Keep covered steps and entrance tiles dry. The sparse shelter map
    // includes the awning above the floor, and fades out at roof height.
    if((snow_>0.||wet_>0.)&&N.y>.54&&vWorld.y<6.75){
      float exposed=1.-smoothstep(.11,.345,shelterAt(vWorld).a+.045*age_);
      snow_*=exposed;
      wet_*=mix(.26,1.,exposed);
    }
    paint*=1.-wet_*(.22-.16*response.z);
    paint*=1.-uRealism*(.26-.21*max(N.y,0.))*exp(-max(.0,vWorld.y)*2.10);
    paint=mix(paint,vec3(.84,.88,.94),snow_);
  }
`;
