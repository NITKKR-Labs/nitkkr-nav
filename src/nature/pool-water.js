// Included in the pool surface material, whose coordinates are in
// metres along and across the lanes. The reflection pass is shared with
// the lake. Only one of the two venues can be near a walking camera.
import { rippleProjection } from './water-view.js';
import { waterContacts } from './water-contact.js';

export const poolUniforms=/* glsl */ `
${rippleProjection}
${waterContacts}
uniform mat4 uPoolProjection;
uniform sampler2D tPoolReflection;
uniform float uPoolReflect,uPoolBody;
uniform vec4 uSwimmer;
uniform mat4 uPoolInverse,uPoolCamera;
uniform sampler2D tPoolBody;
uniform highp sampler2D tPoolZ;
`;

export const poolWater=/* glsl */ `
    vec2 current=uWindScroll;
    vec2 longWave=texture(tNoise,a*.084-current*.011).rg-.5;
    vec2 shortWave=texture(tNoise,a.yx*.406+current.yx*.021).ba-.5;
    vec2 dart=texture(tNoise,a*vec2(.84,1.32)-current*.032+longWave*.032).gb-.5;
    vec2 tilt=(.097*longWave+.139*shortWave+.107*dart)*(.72+.56*uWet);
    tilt+=sin(p.yx*vec2(7.1,11.2)+uTime*vec2(2.,-1.36))*.008;
    float footprint=max(length(dFdx(a)),length(dFdy(a)));
    tilt*=.32+.44*(1.-smoothstep(.045,.48,footprint));
    tilt+=vec2(.005,.007)*sin(dot(a,vec2(5.44,7.28))-uTime*1.64+longWave.x*2.7);
    tilt*=1.-.45*uCastInk;
    vec2 axis=vec2(sin(uSwimmer.z),cos(uSwimmer.z));
    vec2 lateral=vec2(axis.y,-axis.x);
    vec2 trailing=a-uSwimmer.xy;
    float through=dot(trailing,axis);
    float across=dot(trailing,lateral);
    float pathLength=abs(across)-.22*clamp(through,0.,5.);
    float reach=length(vec2(pathLength,through*.358));
    float stroke=exp(-2.67*reach*reach)*uSwimmer.w;
    float swell=sin(24.*reach-uTime*8.7+dart.y*7.);
    float wake=smoothstep(-1.41,-.58,through)*exp(-1.12*abs(through-.8)-abs(pathLength)*3.)*uSwimmer.w;
    tilt+=lateral*(sign(across)*(.18*stroke+.217*wake)*swell)+axis*stroke*dart.x*.55;
    vec3 disturbance=waterContact(vWorld.xz);
    tilt+=disturbance.xy;
    N=normalize(vec3(tilt.x,1.,tilt.y));
    vec3 ray=reflect(-eye,N);
    float shallow=smoothstep(-17.,13.,p.y);
    vec2 wet=p+mix(.99,.59,shallow)*tilt;
    vec2 seam=abs((fract(wet*4.)-.5)*.25);
    float keys=stripe(wet.x+1.25,2.5);
    float turns=max(mark(keys,.092)*inside(abs(wet.y)-23.),mark(abs(wet.y)-23.,.102)*inside(abs(keys)-.54));
    float light=sunAt(vWorld);
    // Fine, moving caustics where two small waves converge on the tiles.
    vec2 lens=wet*5.+shortWave*4.1+longWave*1.87;
    vec2 fringe=sin(lens.yx+uTime*vec2(.51,-.76))+sin(lens*1.23+uTime*.61);
    float net=pow(max(.0,1.-abs(fringe.x+fringe.y)*.29),11.);
    float edge=exp(min(0.,boxD(p,vec2(12.5,25.))));
    vec3 tile=vec3(0.),illumination=vec3(0.);
    if(uCastInk<1.){
      tile=mix(vec3(.008,.076,.122),vec3(.027,.286,.302),shallow);
      tile*=1.-.16*mark(min(seam.x,seam.y),.012);
      tile*=1.+(.48*net+dot(dart,vec2(.32)))*light*uRealism;
      tile=mix(tile,vec3(.003,.026,.041),turns*.9);
      tile*=1.-.36*edge;
      illumination=meadowLight(light);
    }
    vec2 ripples=vec2(0.);
    if(uCastInk>0.){
      ripples=inkRipples(p,.32*longWave+.08*shortWave-current*.022,1.,footprint);
      // The painted bands follow depth, with breaks at the caustic net.
      float depth=shallow+.31*longWave.y+.095*ripples.x;
      vec3 body=mix(vec3(.009,.111,.209),vec3(.019,.289,.372),smoothstep(.28,.38,depth));
      body=mix(body,vec3(.038,.431,.416),smoothstep(.707,.806,depth));
      body*=1.+.54*ripples.x-.097*mark(min(seam.x,seam.y),.011);
      body=mix(body,vec3(.004,.049,.097),.98*turns);
      float lace=smoothstep(.48,.81,net)*smoothstep(-.14,.16,shortWave.x);
      body+=vec3(.154,.27,.203)*lace*light*(1.-turns*.85);
      body*=1.-.39*edge;
      body+=vec3(.19,.39,.335)*edge*smoothstep(.08,.25,ripples.x);
      tile=mix(tile,body,uCastInk);
      illumination=mix(illumination,paintedDaylight(light),uCastInk);
    }
    illumination+=lampsAt(a,vWorld.y);
    vec3 reflected=mix(uFogColor,uSkyColor,smoothstep(.02,.87,ray.y));
    if(uPoolReflect>.0) {
      vec4 clip=uPoolProjection*vec4(vWorld,1.);
      vec3 uv=rippleUV(clip,uPoolProjection,uCamPos-vWorld,ray,.237);
      reflected=mix(reflected,texture(tPoolReflection,uv.xy).rgb,uv.z*uPoolReflect);
    }
    vec3 backing=tile*illumination;
    if(uPoolBody>.0) {
      vec4 bodyUV=uPoolCamera*vec4(vWorld,1.);
      vec2 q=bodyUV.xy/max(bodyUV.w,.001)*.5+.5;
      q+=tilt*clamp(.065/max(length(uCamPos-vWorld),.95),.001,.025);
      float zBody=texture(tPoolZ,q).r;
      if(zBody<.999999){
        vec4 world=uPoolInverse*vec4(q*2.-1.,zBody*2.-1.,1.);
        vec3 place=world.xyz/max(world.w,.00001);
        float below=vWorld.y-place.y;
        if(below>-.012&&below<2.42&&distance(place.xz,vWorld.xz)<4.77) {
          vec4 body=texture(tPoolBody,q);
          vec3 under=body.rgb*vec3(.62,.95,1.05)*(.95+.24*net*light);
          float viz=clamp(body.a*3.,.0,1.)*.93*exp(-max(.0,below)*.84);
          backing=mix(backing,under+.019*vec3(.04,.8,1.),viz);
        }
      }
    }
    float fresnel=.086+.781*pow(1.-clamp(dot(N,eye),0.,1.),3.85);
    vec3 pool=mix(backing,reflected*vec3(.81,.944,.99),fresnel);
    float foam=clamp(.43*wake+.34*stroke,0.,.52)*smoothstep(.12,.29,dart.y+.16*swell+.41*shortWave.r);
    pool=mix(pool,vec3(.74,.931,.96)*illumination,foam);
    float spark=max(.0,dot(ray,uSunDir));
    float sunspot=uCastInk<1.?.17*pow(spark,136.)+1.8*pow(spark,1800.):0.;
    if(uCastInk>0.){
      float glitter=ripples.y*(.13+.87*smoothstep(-.137,.27,shortWave.r));
      vec3 surface=vec3(.48,.956,1.)*illumination;
      pool+=surface*glitter*(.21+.26*fresnel)*uCastInk;
      pool+=surface*(wake+stroke)*smoothstep(.37,.73,swell)*.224*uCastInk;
      sunspot=mix(sunspot,pow(spark,108.)*(.143+.76*glitter),uCastInk);
    }
    pool+=light*uSunColor*sunspot;
    pool+=waterLight(disturbance,ray);
    outC=vec4(applyFog(pool,vWorld),.4);
    return;
`;
