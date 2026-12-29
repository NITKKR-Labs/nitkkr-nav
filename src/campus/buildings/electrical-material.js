import * as THREE from 'three';
import { COMMON } from '../../lib/index.js';
import { materialResponse } from '../../experience/materials.js';
import { WEAR } from './wear.js';

// Slender steel sections remain legible across the lawn. Use projected
// widths for the bars and the joints instead of hard thresholds on a
// regular grid. Each window is recessed under the front of its shade.
const fragment=/* glsl */ `
${COMMON}
${WEAR}
${materialResponse}
layout(location=0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vAt;
in vec3 vRun;
in vec4 vStyle;
in vec3 vPaint;
flat in float vCell;

float maskBand(float v,float lo,float hi,float px){
  return smoothstep(lo-px,lo+px,v)*(1.-smoothstep(hi-px,hi+px,v));
}
void main(){
  vec3 N=normalize(vNormal),V=normalize(uCamPos-vWorld);
  if(dot(N,V)<0.)N=-N;
  float kind=floor(vRun.z+.5),id=vStyle.x;
  vec2 width=max(fwidth(vAt),vec2(.0001));
  float px=max(width.x,width.y);
  float x=vAt.x,y=vAt.y,L=vRun.x;
  float edge=min(x,L-x);
  vec2 wall=vAt+vec2(.037*vWorld.y+id*3.72,.153*id);
  vec3 brush=texture(tNoise,wall*vec2(.098,.168)).rgb-.5;
  vec2 weather=wearRain(wall,vCell);
  vec3 grain=texture(tNoise,wall.yx*.817+.071).rgb-.5;
  float wear=brush.r+.37*brush.g+.28*grain.b;
  float light=sunAt(vWorld)*smoothstep(.009,.14,dot(N,uSunDir));
  float sky=1.;
  vec3 response=PBR_CAST_PLASTER;
  vec3 colour=vPaint*(1.+.184*wear);
  vec4 lamp=vec4(0.);
  if(kind==0.||kind==5.||kind==6.){
    float S=max(.1,vStyle.y);
    float level=floor((y-vStyle.z)/S);
    float height=fract((y-vStyle.z)/S);
    float bayNoise=hash12(vec2(level,id));
    float shelf=.568*S,transom=.81*S;
    float bottom=(level==0.?.166:.296)*S,top=(height<.568?shelf-.139:transom);
    float low=height<.568?bottom:shelf;
    bool recess=kind==5.,door=kind==6.;
    if(vStyle.w<.5&&id<1.5&&height<.568)bottom=S;
    if(vStyle.w<.5&&id>=25.&&level==0.)bottom=.081;
    if(recess){
      bottom=.26*S;
      top=.504*S;
      low=bottom;
      colour*=.883;
    }
    if(door){low=bottom=.269;top=vRun.y-.081;level=0.;}
    float h=door?y:height*S;
    low=height<.568?bottom:low;
    float zone=door?1.:step(0.,level)*step(level,2.);
    float row=maskBand(h,low,top,width.y*.58)*zone;
    if(recess)row*=maskBand(x,.49,L-.49,width.x*.58);
    // A cooler, darker strip immediately beneath the overhang. Rain and
    // mineral leaching leave different marks on the sill and spandrel.
    float border=.88+.12*smoothstep(.006,.215,edge);
    float drop=wearFall(weather,bottom-h,1.29,px);
    vec3 old=wearBrick(colour,wall,vCell,px,N);
    colour=mix(colour,old,recess?.063:.36);
    colour=mix(colour,colour*vec3(.57,.48,.395),drop*.73);
    float chalk=smoothstep(.182,.345,wear+.38*grain.g)*smoothstep(.22,1.14,y);
    colour=mix(colour,vec3(.618,.342,.298),chalk*.313);
    colour*=.946+.14*bayNoise;
    if(!door)colour=wearFoot(colour,vAt,y,vCell,px,.52);
    if(y<vStyle.z&&!door)colour=mix(colour,vec3(.213,.141,.126),.64);
    sky=.936*border;
    float shadow=clamp(.43*uSunDir.y/max(.07,dot(N,uSunDir)),.07,.89);
    light*=smoothstep(.59*shadow,shadow,top-h)*smoothstep(.04,.6,edge);
    if(row>0.){
      // Six slender panes per ordinary bay. Recessed mullions, old
      // cream frames, a few closed blinds and dark interiors in between.
      float count=door?4.:recess?11.:id==4.&&vStyle.w<.5?8.:6.;
      float span=L/count;
      float cell=floor(x/span);
      float key=hash12(vec2(cell+id*11.04,level+step(.568,height)*.75));
      float bar=min(abs(fract(x/span+.5)-.5)*span,edge);
      float post=wearLine(bar,door?.061:.046,width.x);
      float rim=wearLine(min(h-low,top-h),.076,width.y);
      float rail=max(rim,post);
      if(door)rail=max(rail,wearLine(h-1.853,.061,width.y));
      float blinds=(1.-smoothstep(.018,.056,px))*(.67+.33*sin(h*61.));
      float covered=step(.788,bayNoise)*step(.136,key);
      vec3 glass=mix(vec3(.023,.019,.016),vec3(.107,.094,.072),key);
      vec3 ray=reflect(-V,N);
      float U=dot(ray,vec3(-N.z,0.,N.x));
      vec2 scene=vec2(x+id*3.4+12.*U,y+7.*ray.y);
      vec3 outlook=texture(tNoise,scene/24.).rgb-.5;
      float blue=smoothstep(-.29,.15,ray.y-.72*outlook.b-.29*outlook.r);
      float grove=smoothstep(.023,.096,outlook.b+.193*ray.y+.25*grain.b);
      glass+=mix(vec3(.021,.028,.015),vec3(.121,.159,.179),blue)*(.317+.514*key)*(1.-.78*grove);
      // Some rooms have roller shades, others have the lower safety
      // grille. Vary the stop height of the fabric beyond the glass.
      float w=fract(x/span);
      float cut=.68-.26*key+.25*bayNoise;
      float panel=(h-low)/max(.02,top-low);
      float shade=step(.566,bayNoise)*smoothstep(cut-.031,cut+.031,panel);
      float fabric=.63+.21*blinds+.102*sin(16.*w);
      glass=mix(glass,vec3(.482,.452,.374)*fabric,max(covered,shade)*.808);
      glass*=1.-.22*smoothstep(.41,.963,panel);
      if(level==0.&&!door&&!recess&&height<.558){
        float grille=wearLine((fract(h/.154)-.5)*.154,.012,width.y);
        float crossbar=wearLine(h-1.682,.038,width.y);
        rail=max(rail,crossbar);
        glass=mix(glass,vec3(.2,.188,.172),grille*.64);
      }
      vec3 frame=mix(vec3(.41,.386,.323),vec3(.798,.712,.601),.41+.48*key);
      if(door)frame*=.42;
      colour=mix(colour,mix(glass,frame,rail),row);
      response=mix(response,mix(PBR_GLASS,PBR_ENAMEL,rail),row);
      lamp=roomLight(vec2(id+103.,level+17.),.116,.027);
      lamp.a*=row*(1.-rail);
      sky*=1.-.24*row;
    }
    if(!door&&!recess&&mod(id,7.)==3.){
      float u=x-L+.08;
      float clip=wearLine((fract(y/1.4)-.5)*1.4,.038,width.y);
      float pipe=wearLine(u,.036+.044*clip,width.x);
      colour=mix(colour,vec3(.457,.349,.263)*(.81-.43*clip),pipe);
    }
  }else if(kind==1.){
    response=PBR_FIRED_BRICK;
    colour=mix(colour,wearBrick(colour,vAt,vCell,px,N),.711);
    colour=wearFoot(colour,wall,y,vCell,px,.41);
    float nick=smoothstep(.094,.344,grain.b+.27*wear);
    float arris=wearLine(edge,.042,width.x);
    colour*=.936+.14*hash12(vec2(id,2.37))+.13*arris;
    colour=mix(colour,vec3(.69,.44,.331),nick*arris*.53);
    colour*=1.-.215*wearFall(weather,vRun.y-y,2.57,px);
  }else if(kind==2.||kind==8.){
    // Concrete darkens at the drip edge and retains the formwork seams.
    sky=kind==2.?1.046:1.;
    colour*=1.-.286*wearFall(weather,vRun.y-y,1.156,px);
    float band=smoothstep(.23,.425,weather.x-.46+.52*brush.g);
    colour=mix(colour,vec3(.49,.457,.39),band*.504);
    colour*=vec3(1.174,1.156,1.082);
    if(kind==8.){
      colour*=1.-.355*wearLine((fract(x/12.81+.5)-.5)*12.81,.029,width.x);
      colour*=1.-.25*(1.-smoothstep(.0,.057,y));
    }
  }else if(kind==3.){
    // Patched flat screed with white sealing runs. Keep the dark
    // waterproofing as visible at flight distance as the repair patches.
    response=vec3(.816,0.,.79);
    float roll=texture(tNoise,vec2(x*.021,y*.296)).b;
    vec2 repairs=vec2(x/4.7,y/1.72)+.088*brush.gb;
    float repair=hash12(floor(repairs));
    float cover=smoothstep(.541,.696,roll*.32+.224*repair+.345*brush.r+.25*grain.x+.176);
    float stripe=1.-smoothstep(.65,1.38,abs(x-5.51)+.339*wear);
    colour=mix(vec3(.165,.153,.141),vec3(.47,.45,.411),cover);
    colour*=.78+.31*roll+.232*wear;
    colour=mix(colour,vec3(.621,.601,.546),.63*stripe);
    float seam=wearLine((fract(y/.94)-.5)*.94,.033,width.y);
    colour*=1.-.364*seam;
    float rust=smoothstep(.162,.362,wear+.117*roll)*(1.-smoothstep(1.,2.45,abs(x-1.44)));
    colour=mix(colour,vec3(.534,.339,.128),.775*rust);
  }else{
    response=PBR_ENAMEL;
    if(kind==4.&&vStyle.w>1.5){
      float trim=wearLine(abs(fract(vAt.x+.5)-.5),.034,width.x);
      trim=max(trim,wearLine(abs(vAt.y-1.005),.028,width.y));
      colour=mix(solarCells(colour,vAt,px),vec3(.68,.691,.70),trim);
      response=mix(PBR_GLASS,PBR_ENAMEL,trim);
    }
    if(kind==7.)colour*=.73+.33*cos(67.*x)*wearSeen(.13,px);
  }
  vec3 sunlight=.454*uSunColor+.289*uSkyColor;
  vec3 ambient=mix(uSkyColor,vec3(dot(uSkyColor,vec3(.333))),.657)*vec3(.985,.953,.953)+.126;
  vec3 lighting=facadeLight(vWorld,N,light,ambient*sky,sunlight);
  vec3 col=colour*(lighting+lampsAt(vWorld.xz+N.xz*.59,vWorld.y));
  col=pbrFinish(col,colour,N,vWorld,vAt,response,light);
  if(kind<3.||kind==8.)col+=colour*vec3(.097,.069,.041)*(1.-uNight);
  if(kind==2.)col+=colour*vec3(.046,.039,.034)*(1.-uNight);
  outC=vec4(applyFog(mix(col,lamp.rgb,lamp.a),vWorld),.4);
}
`;

export function electricalMaterial(field,vertexShader){
  return new THREE.ShaderMaterial({
    name:'Electrical courtyard',glslVersion:THREE.GLSL3,vertexShader,fragmentShader:fragment,
    uniforms:field.uniforms,side:THREE.DoubleSide,
  });
}
