// A pot is an open vessel, a patch of soil and a few branching plants.
// The supporting twigs, leaf pairs and flower cups use the existing
// two-sided architecture batch, including on the small texture profile.
import {FINISH as F} from '../things/paint.js';
import {mulberry} from '../../lib/noise.js';
import {shoot,foldedLeaf} from './sprig.js';

const tau=2*Math.PI;
const seed=(x,z)=>mulberry(Math.round(x*60427)^Math.round(z*339673));
const tint=(c,n)=>[c[0]*n,c[1]*n,c[2]*n];
const clay=[[.386,.073,.047],[.335,.049,.036],[.34,.068,.044],[.294,.041,.038]];
const leaves=[[.066,.164,.024],[.109,.208,.027],[.063,.203,.054],[.131,.223,.033]];
const blooms=[[.793,.048,.161],[.93,.098,.156],[.806,.059,.244],[.94,.223,.246]];

// A narrow, rolled lip and a dark inner bevel leave the roots and the
// soil visible even looking straight down. Keep the collision rim fixed.
export function vessel(m,x,z,y,r,top,detail){
  const rand=seed(x,z),pigment=clay[Math.floor(rand()*clay.length)];
  const n=detail?13:9,soil=top-.081*r;
  const edge=(i,w,Y,u,v)=>{
    const a=tau*i/n;
    return [x+w*r*Math.cos(a),Y,z+w*r*Math.sin(a),u,v];
  };
  m.finish=F.plain;m.glow=0;
  function ring(r0,r1,y0,y1,shade,mark,up=0){
    m.colour=tint(pigment,shade);
    m.param=mark;
    const side=(mark===-4.5?-1:1)*Math.sqrt(1-up*up),turn=Math.sin(Math.PI/n);
    for(let j=0;j<n;j++){
      const a=tau*(j+.5)/n;
      m.face([edge(j+1,r0,y0,-turn,0),edge(j,r0,y0,turn,0),
        edge(j,r1,y1,turn,1),edge(j+1,r1,y1,-turn,1)],
        [Math.cos(a)*side,up,Math.sin(a)*side]);
    }
  }
  const shoulder=top-.221*r;
  ring(.676,.931,y,shoulder,.91,-4,-.158);
  if(detail)ring(.931,1,shoulder,shoulder+.038*r,.654,-4.25,-.91);
  ring(detail?1:.931,.991,shoulder+(detail?.038:0)*r,top,1.12,-4.25,.05);
  ring(.991,.862,top,soil,1.54,-4.5,.926);
  m.colour=[.119,.063,.031];m.param=-4.75;
  for(let j=0;j<n;j++){
    const crumb=i=>edge(i,.862,soil,Math.cos(tau*i/n),Math.sin(tau*i/n));
    m.face([[x,soil,z,0,0],crumb(j+1),crumb(j)],[0,1,0]);
  }
  return soil;
}

// The centre of each shallow cup sits on the end of a stem. The
// material rounds its five lobes and paints the fine veins and eye.
export function blossom(m,point,a,r,colour,lift){
  const c=Math.cos(a),s=Math.sin(a),k=Math.sqrt(1-lift*lift);
  const normal=[c*k,lift,s*k];
  const petal=(u,v,h)=>[point[0]+r*(c*(k*h-lift*v)-s*u),
    point[1]+r*(k*v+lift*h),point[2]+r*(s*(k*h-lift*v)+c*u),u,v];
  const parts=[petal(-1,-1,.23),petal(1,-1,.36),petal(1,1,.38),petal(-1,1,.33)];
  m.colour=colour;m.param=-2;
  const centre=petal(0,0,0);
  for(let i=0;i<4;i++)m.face([centre,parts[i],parts[(i+1)%4]],normal,centre);
}

// A small setting uses fewer offshoots on the same plant, never a
// closed replacement. Keep open sight lines between the lower stems.
export function pottedPlant(m,x,z,soil,r,h,richness=0,detail=0,leafColour){
  const rand=seed(x,z),start=tau*rand(),slope=.147+.238*rand();
  const foliage=leafColour??leaves[Math.floor(rand()*leaves.length)];
  const colour=blooms[Math.floor(rand()*blooms.length)];
  const count=detail+3,aspect=.79+.215*rand();
  const point=(a,w,y)=>[x+Math.cos(a)*r*w,soil+h*y,z+Math.sin(a)*r*w];
  const old=m.glow;
  m.finish=F.leaf;
  m.glow=-1-soil;
  const stem=(foot,tip,radius,young)=>{
    m.param=-1.125;
    m.colour=young?[.192,.231,.049]:[.134,.096,.038];
    m.tube(foot,tip,radius,3);
  };
  for(let j=0;j<count;j++){
    const a=start+j*2.39996+.304*(rand()-.5);
    const lift=aspect*(j===0?.79:j===1?.31+.194*rand():.367+.38*rand());
    const w=j===0?slope:.45+rand()*.406;
    const reach=point(a,w,lift);
    const foot=point(a-.37,.077+.13*rand(),-.012);
    const mid=point(a+.48,w*.57,lift*(.367+.112*rand()));
    const size=Math.min(r*(.697+.381*rand()),h*(.405+.109*rand()));
    const young=tint(foliage,.924+.291*rand());
    const spray=(root,a,t,f=1,shade=1)=>shoot(m,root,a,t,size*f,tint(young,shade),rand,(rand()-.5)*1.92);
    if(!detail){
      // A shorter stem still carries leaves all the way down its
      // length. Place them on the stem itself, including at distance.
      const flower=richness>.5&&(j===0||rand()<richness*.89);
      const end=point(a,w+.229,lift*(flower?1.09:.87));
      const along=t=>foot.map((v,i)=>v+t*(end[i]-v));
      stem(foot,end,.024*r,false);
      spray(along(.32),a+.74,.283,1.151,.819);
      spray(along(.61),a-1.75,.432,.932);
      spray(along(.817),a+1.64,.616,.996);
      if(j<2)spray(along(.55),a+2.73,.467,1.04,.82);
      if(flower)blossom(m,end,a,Math.min(.061,.204*r),colour,.341+.405*rand());
      else{
        spray(end,a,.646+.279*rand(),1.033);
        spray(along(.418),a-.884,.08,1.214);
      }
      continue;
    }
    stem(foot,mid,.029*r,false);
    stem(mid,reach,.018*r,true);
    spray(reach,a,.496+.438*rand(),.89);
    spray(reach,a+1.567,.173+.583*rand(),.87);
    spray(reach,a-1.83,-.261+.841*rand(),.91,.846);
    {
      const angle=a+(j%2?-.77:.691);
      const fork=point(angle,Math.max(.519,w*1.07),lift*.639);
      stem(mid,fork,.017*r,true);
      spray(fork,angle,.258+.37*rand(),1,.913);
      spray(fork,angle-.87,-.08+.308*rand(),.802,.914);
      if(detail>1){
        spray(mid,a+.25,.46,.879,.73);
        spray(mid,a+2.23,.21,.832,.68);
        for(const side of [-1,1])foldedLeaf(m,fork,angle+side*1.27,
          .139+.55*rand(),size*.543,size*.137,.09*size,young);
      }
    }
    if(richness>.5&&(j===0||rand()<richness*.89)){
      const radius=Math.min(.058,.139*r+.016)*(.821+.217*rand());
      const bud=point(a,w+.338,lift+size*.479/h);
      stem(reach,bud,.011*r,true);
      blossom(m,bud,a,radius,tint(colour,.824+.381*rand()),.322+.471*rand());
    }
  }
  m.param=0;m.glow=old;
}
