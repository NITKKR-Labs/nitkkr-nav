// The day controls young leaves, gulmohar, amaltas and dry-season colour.
// These are broad regional windows. Spring and October are deliberate
// art presets and need to work on any calendar day, including a live walk.
const ramp=(t,a,b)=>{
  const f=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return f*f*(3-2*f);
};
export function treeCalendar(out,iso,season=0,snow=0){
  if(snow)return out.set(0,0,0,0);
  // Negative dry colour selects the ornamental spring palette. A
  // naturally occurring flush of new growth does not add pink flowers.
  if(season<0)return out.set(1,.83,.94,-1);
  if(season>0)return out.set(0,0,0,1);
  const days=[31,28,31,30,31,30,31,31,30,31,30,31];
  const month=Number(iso.slice(5,7)),day=Number(iso.slice(8,10));
  const t=month+(day-1)/days[month-1];
  const fresh=ramp(t,2.32,3.58)*(1-ramp(t,4.18,5.70))+.33*ramp(t,6.4,7.67)*(1-ramp(t,8,9.38));
  const scarlet=ramp(t,4.53,5.39)*(1-ramp(t,6.28,7.49));
  const golden=ramp(t,4.41,5.25)*(1-ramp(t,5.93,6.99));
  const dry=.33*(1-ramp(t,1.78,3.17)+ramp(t,10.19,12.22));
  return out.set(fresh,scarlet,golden,dry);
}

// Choose colour once per spray or distant bough, before the lighting
// pass. xyz is the target pigment and w the weight. Keep the unlit tint
// separate from the angle of the leaf and the light moving over it.
export const treeColours=/* glsl */ `
uniform vec4 uTreeCycle;
float chlorophyll(vec4 leaf,float phase){
  return clamp(leaf.x+.17*(phase-.5)-.105*uWet,0.,1.);
}
vec4 leafColour(vec4 leaf,float phase,float open,vec3 dab){
  // The same buds on a particular branch lead or lag each year.
  float timing=.36*(phase-.5)+.31*(open-.57)+.21*(leaf.w-.5);
  vec4 coat=vec4(0.);
  if(dab.g>dab.r)coat=vec4(.328,.47,.079,.63);
  if(uTreeCycle.w>0.){
    float ripe=leaf.y+timing*min(.98,leaf.y*2.);
    float heat=smoothstep(.36,.93,ripe+.14*(leaf.x-.5));
    vec3 gold=mix(vec3(.86,.624,.086),vec3(.91,.342,.034),heat);
    vec3 rust=mix(gold,vec3(.685,.125,.033),smoothstep(.61,1.,heat));
    float turn=smoothstep(.155,.64,ripe)*uTreeCycle.w;
    if(coat.w>0.)coat=mix(coat,vec4(rust,1.),turn);
    else coat=vec4(rust,turn);
  }
  if(uTreeCycle.x>0.){
    float bud=smoothstep(.345,.89,open+.64*timing)*uTreeCycle.x;
    float bronze=1.-smoothstep(.21,.48,leaf.z);
    vec3 shoot=mix(vec3(.497,.654,.083),vec3(.73,.212,.063),bronze);
    float colour=bud*(.17+.38*bronze+.21*leaf.x);
    if(uTreeCycle.w<0.&&leaf.z>.7){
      float blossom=smoothstep(.754,.901,leaf.z+.56*timing);
      vec3 pink=mix(vec3(.94,.245,.436),vec3(1.,.661,.723),.76*phase+.24*open);
      shoot=mix(shoot,pink,smoothstep(.05,.34,blossom));
      colour=max(colour,min(1.,1.23*blossom));
    }
    if(colour>coat.w)coat=vec4(shoot,colour);
  }
  // An actual coloured spray can flower only in its own window.
  // At other times it shades as part of the ordinary green crown.
  if(dab.r>.8){
    float month=dab.g>.5?uTreeCycle.z:uTreeCycle.y;
    float strength=month*smoothstep(.02,.75,month+timing);
    if(strength>coat.w)coat=vec4(dab,strength);
  }
  return coat;
}
`;
