import {surfaceTexture} from '../lib/decode-texture.js';
// A small set of hemisphere radiance maps replaces the campus's per-hour
// 2048 px cube ray march. The terrain and the sun disc are rendered live.
// Each ray samples the same instant, even during a fast clock scrub.
import * as THREE from 'three';
import day from './textures/day.webp';
import dawn from './textures/dawn.webp';
import dusk from './textures/dusk.webp';
import dayLite from './textures/day-lite.webp';
import dawnLite from './textures/dawn-lite.webp';
import duskLite from './textures/dusk-lite.webp';

export function createAtmosphere(small) {
  const uniforms = {uSkyReady:{value:0}};
  const names = ['tSkyDay', 'tSkyDawn', 'tSkyDusk'];
  const maps = small ? [dayLite,dawnLite,duskLite] : [day,dawn,dusk];
  let decoded = 0;
  const ready = Promise.all(maps.map((url,i) => {
    const uniform = uniforms[names[i]] = {value:null};
    return surfaceTexture(url).then(texture => {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.ClampToEdgeWrapping;
      texture.colorSpace = THREE.NoColorSpace;
      uniform.value = texture;
      decoded++;
      if (decoded === maps.length) uniforms.uSkyReady.value = 1;
    }).catch(() => { /* The analytic sky can stand on its own. */ });
  }));
  // The campus is level. Its skyline comes from real meshes, not the
  // mountain paintings used in the starter scene.
  const backdrop = {el:[-2,-1.9],textures:[null,null,null]};
  const clouds = {uniforms,ready,compile:async()=>{},setLight(){},drawAll(){},update(){}};
  return {backdrop,clouds};
}

export const ATMOSPHERE = /* glsl */ `
uniform sampler2D tSkyDay, tSkyDawn, tSkyDusk;
uniform float uSkyReady;

// Logarithmic latitude would pinch around the pupil at noon. This local
// remapping preserves both the horizon and zenith and pins the bright patch
// to the light, with the clouds progressively less warped away from it.
vec2 skyUv(vec3 ray, float capturedSun, float height) {
  vec2 axis = normalize(uSunAt.xz+1e-6);
  float slope = atan(dot(ray.xz,vec2(-axis.y,axis.x)),dot(ray.xz,axis)) / TAU;
  float y = asin(clamp(ray.y,0.0,1.0)) * (4.0 / TAU);
  float toSun = exp(-55.0*slope*slope);
  float u = clamp(height, 0.028, 0.88);
  float curve = y < u ? y*capturedSun/u : 1.0-(1.0-y)*(1.0-capturedSun)/(1.0-u);
  float cap = 1.0-smoothstep(.72,1.0,y);
  return vec2(0.5+slope, mix(y,curve,toSun*cap));
}
vec3 readDome(sampler2D dome, vec2 uv) {
  // Explicit derivatives avoid the mip seam where the azimuth wraps.
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= round(dx.x);
  dy.x -= round(dy.x);
  vec3 encoded = textureGrad(dome,uv,dx,dy).rgb;
  return 2.0 * encoded * encoded;
}

vec4 campusClouds(vec3 d, float sd, vec3 air) {
  float h = max(0.0,d.y);
  float altitude = asin(clamp(uSunAt.y,-1.0,1.0)) * (4.0 / TAU);
  float day = smoothstep(0.07,0.335,altitude);
  float night = smoothstep(0.01,0.12,-altitude);
  float morning = smoothstep(-0.1,0.1,uSunAt.x);
  float cloud = clamp(uCloudiness,0.0,1.0);
  // Drift follows the field wind. A very long period bounds offsets over
  // multi-hour sessions, with no wrapping seam at a time boundary.
  vec2 current = uWindScroll * 0.00052;
  vec2 motion = sin(current) * (0.08 + 0.15*cloud);
  vec3 ray = normalize(d-vec3(motion.x,0.0,motion.y)*h*(1.0-smoothstep(0.85,1.0,sd)));
  vec2 sky = skyUv(ray,0.554,altitude);
  vec2 low = skyUv(ray,0.048,altitude);
  float heavy = smoothstep(.42,.96,cloud);
  vec3 daylight = readDome(tSkyDay,sky);
  // The low-sun plates are not needed under a high, clear sun.
  vec3 dawn = vec3(.33), dusk = vec3(.33);
  if(day<1.0||heavy>0.0) {
    dawn = readDome(tSkyDawn,low);
    dusk = readDome(tSkyDusk,low);
  }
  // Let one plate lead at each end of the day. An even blend of two different
  // cloudscapes cancels the modelling in both and leaves a pale wash.
  vec3 evening = mix(dusk,dawn,0.24+0.68*morning);
  // Keep the camera's light adaptation coherent with the rest of the world.
  evening *= mix(vec3(1.1,0.88,0.82),vec3(1.10,1.07,1.0),morning);
  vec3 photo = mix(evening,daylight,day);
  photo = mix(photo,air,0.15+0.4*night);
  // Low sun: deepen the upper sky, warm the sun's side of the horizon and put
  // a faint belt of rose over the blue on the other. A grade, not new paint.
  float lowSun = (1.0-day)*(1.0-night);
  if(lowSun>0.0) {
    float sunward = smoothstep(-.7,.92,dot(d.xz,uSunAt.xz));
    float luma = dot(photo,vec3(.2126,.7152,.0722));
    photo = max(vec3(0.0),mix(vec3(luma),photo,1.0+.34*lowSun));
    photo *= mix(1.0,.80+.45*smoothstep(.18,.85,luma),.6*lowSun*smoothstep(.03,.2,h));
    photo *= mix(vec3(1.0),mix(vec3(.66,.76,.98),vec3(.86,.78,.90),sunward),lowSun*smoothstep(.06,.52,h));
    float belt = smoothstep(.02,.11,h)*(1.0-smoothstep(.16,.38,h));
    photo += vec3(.085,.022,.052)*belt*(1.0-sunward)*lowSun;
    photo = mix(photo,photo*vec3(1.10,.86,.70)+vec3(.10,.025,0.0),.8*sunward*lowSun*exp(-h*6.5));
  }
  float hue = clamp((daylight.r+0.008)/(daylight.b+0.016),0.0,1.0);
  float streaks = smoothstep(.48,.91,hue);
  float fair = smoothstep(.0,.6,cloud);
  float opacity = mix(.55,.98,fair) * (.83+.17*streaks);
  float rim = smoothstep(0.001,0.15,h);
  float head = smoothstep(0.02,0.09,h);
  photo = mix(air,photo,opacity*mix(head,rim,day));
  float sun = smoothstep(-0.005,0.025,uSunAt.y);
  photo += (uGlow*(pow(sd,40.0)*.2 + pow(sd,1700.0)*.62) +
            uSunDisc*smoothstep(.999904,.999982,sd)*5.0)*sun;
  vec3 n = texture(tNoise, ray.xz/(0.30+h)*0.72-uWindScroll*.00016).rgb;
  float density = clamp(0.52*(0.48+0.5*streaks)+0.34*n.x+0.22*n.g,0.0,1.0);
  // Low, mottled stratus as the cloud cover fills. Preserve horizon luminance
  // and rain-darkened undersides. A snowy sky has more diffuse ground bounce.
  float depth = clamp((1.15-density)*0.8+(dusk.g-.33)*.76,.1,1.0);
  vec3 rain = mix(uFogColor,vec3(0.19,0.235,0.285)*(1.0+uSnow*.55),smoothstep(.01,.6,h));
  rain *= (0.57 + depth*0.81) * (1.0 - .21*uWet);
  rain += vec3(0.16,0.153,0.14) * pow(sd,12.0) * depth;
  rain *= 1.0-.64*night;
  photo = mix(photo,rain,heavy);
  vec3 color = photo;
  if(uRealism<.999) {
    // Block in broad masses with a smaller mip, then break their lit
    // edges with the same strokes used in the grass and painted buildings.
    vec3 broad=textureLod(tSkyDay,sky,4.2).rgb;
    float pale=smoothstep(.40,.93,pow((broad.r+.009)/(broad.b+.012),2.));
    float bristle=texture(tStrokes,ray.xz/(.4+h)*.74+.23).r-.5;
    float fleck=(n.b-.5)*.18+bristle*.18;
    float mass=mix(streaks,pale,.55)+fleck;
    float cover=smoothstep(.065,.67,mass)*rim;
    float value=.53*daylight.g+.96*broad.g*broad.g+fleck;
    float brush=.46*smoothstep(.23,.46,value)+.43*smoothstep(.53,.78,value);
    vec3 ink=mix(uBankShade,uBankLit,brush)*(.89+.17*bristle+.07*head);
    ink+=uGlow*.23*pow(sd,24.)*(1.-cover);
    vec3 painted=mix(air,ink,cover*.92);
    color=mix(mix(painted,rain,heavy),photo,uRealism);
  }
  // Night stays transparent outside the cloud banks for the stars and moon.
  float nocturnal = (.08+.33*streaks)*smoothstep(.02,.45,h);
  vec3 moonlit = mix(uBankShade*0.67,rain,heavy);
  float alpha = mix(1.0,mix(nocturnal,0.88,heavy),night)*uSkyReady;
  return vec4(mix(color,moonlit,night)*alpha,alpha);
}
`;
