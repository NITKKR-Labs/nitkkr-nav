// Included in the pool surface material, whose coordinates are in
// metres along and across the lanes. The reflection pass is shared with
// the lake. Only one of the two venues can be near a walking camera.
import { rippleProjection } from './water-view.js';
import { waterContacts } from './water-contact.js';
import { waterLenses } from './water-detail.js';

export const poolUniforms=/* glsl */ `
${rippleProjection}
${waterContacts}
${waterLenses}
uniform mat4 uPoolProjection;
uniform sampler2D tPoolReflection;
uniform float uPoolReflect,uPoolBody;
uniform vec4 uSwimmer;
uniform mat4 uPoolInverse,uPoolCamera;
uniform sampler2D tPoolBody;
uniform highp sampler2D tPoolZ;
vec2 poolRain(vec2 p){
  vec4 seed=hash42(floor(p));
  vec2 d=fract(p)-.5-(seed.xy-.5)*.16;
  float age=fract(uTime*(1.03+.71*seed.z)+seed.w);
  float r=length(d),edge=r-.38*age;
  float crest=sin(edge*76.)*(1.-smoothstep(.038,.093,abs(edge)));
  return d/max(.006,r)*crest*(1.-age)*smoothstep(.0,.062,age);
}
`;

export const poolWater=/* glsl */ `
    vec2 current=uWindScroll;
    vec2 longWave=texture(tNoise,a*.084-current*.011).rg-.5;
    vec2 shortWave=texture(tNoise,a.yx*.406+current.yx*.021).ba-.5;
    vec2 dart=texture(tNoise,a*vec2(.84,1.32)-current*.032+longWave*.032).gb-.5;
    vec2 tilt=(.091*longWave+.123*shortWave+.139*dart)*(.72+.56*uRain);
    tilt+=sin(p.yx*vec2(7.1,11.2)+uTime*vec2(2.,-1.36))*.008;
    float footprint=max(length(dFdx(a)),length(dFdy(a)));
    if(uRain>.01&&footprint<.117){
      float amount=uRain*(1.-smoothstep(.031,.117,footprint));
      tilt+=amount*(poolRain(a*2.)+poolRain(a*1.24+17.1))*.139;
    }
    tilt*=.32+.44*(1.-smoothstep(.045,.48,footprint));
    tilt+=vec2(.005,.007)*sin(dot(a,vec2(5.44,7.28))-uTime*1.64+longWave.x*2.7);
    tilt*=(1.-.45*uCastInk)*(.62+.38*smoothstep(.08,2.22,uCanopyFlow.w));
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
    vec2 wet=p+mix(1.19,.86,shallow)*tilt;
    vec2 seam=abs((fract(wet*4.)-.5)*.25);
    float keys=stripe(wet.x+1.25,2.5);
    float turns=max(mark(keys,.092)*inside(abs(wet.y)-23.),mark(abs(wet.y)-23.,.102)*inside(abs(keys)-.54));
    float light=sunAt(vWorld);
    // Fine, moving caustics where two small waves converge on the tiles.
    float net=lightNet(wet*.872,.58*longWave+.135*shortWave,footprint);
    float focus=light*(1.-uRain)*(.4+.6*shallow)*(.85+shortWave.y*.69);
    float edge=exp(min(0.,boxD(p,vec2(12.5,25.))));
    vec3 tile=vec3(0.),illumination=vec3(0.);
    if(uCastInk<1.){
      tile=mix(vec3(.001,.019,.107),vec3(.002,.118,.283),shallow);
      tile*=1.+.27*mark(min(seam.x,seam.y),.005);
      tile*=1.+dot(dart,vec2(.32))*light*uRealism;
      tile=mix(tile,vec3(.001,.009,.031),turns*.953);
      tile*=1.-.48*edge;
      illumination=meadowLight(light);
    }
    vec2 ripples=vec2(0.);
    if(uCastInk>0.){
      ripples=inkRipples(p,.32*longWave+.08*shortWave-current*.022,1.,footprint);
      // The painted bands follow depth, with breaks at the caustic net.
      float depth=shallow+.31*longWave.y+.095*ripples.x;
      vec3 body=mix(vec3(.001,.032,.147),vec3(.001,.127,.286),smoothstep(.28,.38,depth));
      body=mix(body,vec3(.002,.167,.329),smoothstep(.683,.822,depth));
      body*=1.+.54*ripples.x-.097*mark(min(seam.x,seam.y),.011);
      body=mix(body,vec3(.002,.019,.064),.98*turns);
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
    vec3 lace=mix(vec3(.061,.247,.299),vec3(.119,.379,.372),uCastInk);
    vec3 backing=tile*illumination+lace*net*focus*(1.-.916*turns)*uSunColor;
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
    float fresnel=.049+.775*pow(1.-clamp(dot(N,eye),0.,1.),4.36);
    vec3 pool=mix(backing,reflected*vec3(.502,.853,1.),fresnel);
    float foam=clamp(.43*wake+.34*stroke,0.,.52)*smoothstep(.12,.29,dart.y+.16*swell+.41*shortWave.r);
    pool=mix(pool,vec3(.74,.931,.96)*illumination,foam);
    float spark=max(.0,dot(ray,uSunDir));
    float sunspot=uCastInk<1.?.17*pow(spark,136.)+1.8*pow(spark,1800.):0.;
    // Small facets on crossed waves catch the sky along each lane.
    // Filter the crests away before they shrink to single bright pixels.
    float crest=smoothstep(.187,.288,dart.g+.46*shortWave.x+.17*longWave.x);
    float glint=crest*smoothstep(.081,.272,shortWave.g+.41*dart.r);
    glint*=.26+.74*smoothstep(-.061,.079,shortWave.x-dart.r);
    glint*=1.-smoothstep(.039,.184,footprint);
    pool+=glint*(uSkyColor+.592*uSunColor*light)*(.41+1.65*fresnel);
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
