import {maxOpenings} from './plant-breaks.js';

// One compact list for the three garden vertex shaders. Keep the
// original directions for the whole five seconds, including when the
// player turns round or opens several other sections of the same bed.
export function createBoughs(uniforms){
  const data=new Float32Array(12*maxOpenings),bounds=new Float32Array(4);
  const count=uniforms.uBoughCount={value:0};
  uniforms.uBoughBounds={value:bounds};
  uniforms.uBoughs={value:data};
  const cached=[];
  function update(bends){
    if(!bends.length&&!count.value)return;
    let dirty=bends.length!==cached.length;
    let left=Infinity,near=Infinity,right=-Infinity,far=-Infinity;
    for(let i=0;i<bends.length;i++){
      const c=bends[i],k=12*i;
      if(cached[i]!==c){dirty=true;cached[i]=c;}
      const r=c.round?c.radius*1.12:Math.max(1.27,c.radius+.61);
      data[k]=c.x;data[k+1]=c.z;data[k+2]=r*r;data[k+3]=c.open*c.weight;
      data[k+4]=c.dx;data[k+5]=c.dz;data[k+6]=c.crush;data[k+7]=c.front;
      data[k+8]=c.base;data[k+9]=c.top;
      data[k+10]=c.round?1:0;data[k+11]=c.radius;
      left=Math.min(left,c.x-r);near=Math.min(near,c.z-r);
      right=Math.max(right,c.x+r);far=Math.max(far,c.z+r);
    }
    count.value=cached.length=bends.length;
    if(dirty){
      if(bends.length){bounds[0]=left;bounds[1]=near;bounds[2]=right;bounds[3]=far;}
      else bounds.fill(0);
      rig.onChange?.(cached);
    }
  }
  const rig={update,onChange:null};
  return rig;
}

// The same deformation drives the low inner stems, outer whorls, folds
// and blossoms. Only the roots under the body fold all the way. A twig
// carries its leaves with it, so no plane clips through the growing tip.
export const plantFlex=/* glsl */ `
uniform int uBoughCount;
uniform vec4 uBoughBounds;
uniform vec4 uBoughs[${3*maxOpenings}];
const int UNDERGROWTH=0, STEM=1, FROND=2, BLADE_TIP=3, BLOSSOM=4;
float flexPlant(inout vec3 w,vec3 pivot,float root,int role,vec2 st){
  if(uBoughCount==0||any(lessThan(pivot.xz,uBoughBounds.xy))||
      any(greaterThan(pivot.xz,uBoughBounds.zw)))return 0.;
  float h=max(0.,(role==STEM?w.y:pivot.y)-root);
  float lift=role==STEM?smoothstep(.021,.412,h):smoothstep(0.,.191,h);
  float best=0.;
  vec4 frame=vec4(0.),shape=vec4(0.);
  vec2 loc=vec2(0.);
  // Select a single parent motion. Adjacent footsteps must never
  // accumulate into a kink or send the same stem in opposite directions.
  for(int i=0;i<${maxOpenings};i++){
    if(i>=uBoughCount)break;
    vec4 bed=uBoughs[i*3];
    vec2 d=pivot.xz-bed.xy;
    if(dot(d,d)>bed.z||bed.w<=best)continue;
    vec4 form=uBoughs[i*3+2];
    if(root>form.y+.053||pivot.y<form.x-.079)continue;
    vec4 move=uBoughs[i*3+1];
    float lateral=d.y*move.x-d.x*move.y,along=dot(d,move.xy);
    float wave=1.-smoothstep(move.w-.256,move.w+.54,along);
    // Fast impacts carry through the upper branches after the front
    // has stopped. Otherwise half a tall crown can hang over the gap.
    float press=bed.w*mix(wave,1.,move.z*smoothstep(.14,1.,bed.w));
    if(form.z<.5){
      float band=.611+.279*move.z;
      press*=1.-smoothstep(.217+.113*move.z,band,abs(lateral));
      press*=1.-smoothstep(form.w+.098,form.w+.541,abs(along));
    }
    if(press>best){
      best=press;loc=vec2(lateral,along);frame=move;shape=form;
    }
  }
  if(best<=.0001)return 0.;
  bool roundBed=shape.z>.5;
  float lateral=loc.x,along=loc.y,wide=frame.z;
  vec2 axis=vec2(-frame.y,frame.x);
  float wave=sin(along*10.4+(pivot.y-root)*5.73+lateral*2.9);
  float curl=sin((pivot.y-root)*14.7+along*7.1-lateral*8.3);
  float edge=lateral+(.038+.021*wide)*wave;
  float side=edge*inversesqrt(.0071+edge*edge);
  // Every corner of a spray resolves to the same root. A centre shoot
  // can tuck into a neighbouring whorl instead of bridging the trail.
  if(roundBed&&(role==FROND||role==BLADE_TIP))
    side=mix(sign(edge+.023*curl),side,.12);
  float norm=clamp((shape.y-shape.x)/.944,.29,1.16);
  // A U-shaped walking path has tall shoulders. At speed the same tips
  // lie outwards in low overlapping fans, with the bark visible above.
  float shoulder=smoothstep(.089,.665+.197*max(0.,h-1.),abs(edge));
  float depth=roundBed?mix(1.-.826*shoulder,1.,wide):1.;
  float opening=best*(1.+(.239*wave-.121*along)*(1.-best));
  float pressed=clamp(depth*opening,0.,1.);
  float fan=side*(.292+.042*wave+.028*curl);
  float reach=fan+.018*curl;
  float spread=.079;
  if(roundBed){
    reach+=wide*(side*.174-.81*lateral);
    reach+=side*(1.-wide)*(.034+.11*smoothstep(.31,.98,h));
    spread=.137+.492*wide;
  }else{
    reach+=wide*side*.124;
    spread=.123*wide;
  }
  vec2 sweep=(axis*reach-frame.xy*along*spread)*opening*mix(.56,1.,norm);
  float cap=lift*(.114+.035*abs(side)+.021*wave)*norm+.053*h;
  if(role==UNDERGROWTH){
    sweep*=.35;
    pressed=min(1.,pressed*(1.+.76*lift));
    cap=-.041*lift;
  }else if(role==STEM){
    sweep*=.82;
    cap=lift*lift*(.218+.031*curl)*norm+.079*h;
    pressed=opening;
  }else{
    vec3 part=w-pivot;
    // Rotate each spray as a unit around its stalk. Retain the small
    // bend of a wind-blown tip as the twig rolls over.
    float angle=side*(.688+.527*wide+.224*curl)*opening;
    float cs=cos(angle),sn=sin(angle);
    float across=dot(part.xz,axis);
    part.xz+=axis*((cs-1.)*across+sn*part.y);
    part.y=(cs*part.y-sn*across)*(1.-.693*pressed);
    if(role==FROND){
      vec2 growth=axis*(side*.49+.27*wave)+frame.xy*(1.42*along+.31*curl);
      growth*=inversesqrt(.005+dot(growth,growth));
      vec2 right=vec2(growth.y,-growth.x);
      vec2 leaf=(st-vec2(.5,.32))*(.501+.106*wave)*mix(.57,1.,norm);
      vec2 span=growth*leaf.y+right*leaf.x;
      float droop=.031*curl+.062*leaf.y-.471*dot(leaf,leaf);
      part=mix(part,vec3(span.x,droop,span.y),wide*opening);
    }
    if(role==BLADE_TIP){
      part.xz*=1.+.313*pressed;
      part.y+=pressed*(.046+.101*st.y*(1.-st.y));
    }
    w=pivot+part;
  }
  w.xz+=sweep*lift;
  w.y-=max(0.,h-cap)*pressed;
  return pressed;
}
`;
