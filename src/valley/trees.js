import { foreground } from '../figure/foreground.js';
// Campus trees and the original valley groves share a seeded trunk and
// branching model. Close sprays, distant crowns and the shadow pass all
// use the same branch tips even when their leaf detail differs.
import * as THREE from 'three';
import {woodWriter} from '../nature/branch-geometry.js';
import {createTreeCuller} from '../nature/tree-culling.js';
import {planGrowth,growthGLSL,leafGrowthGLSL} from '../nature/tree-growth.js';
import {treeStream} from '../nature/tree-stream.js';
import {treeColours} from '../nature/tree-calendar.js';
import {packFlowers} from '../nature/flower-sprays.js';
import {crownEnvelope} from '../nature/canopy-shadow.js';
import { COMMON } from '../lib/index.js';
import { mulberry } from '../lib/noise.js';
import { crownMaterial, crownGeometry, reflectedTrees } from '../nature/crowns.js';
import { foliageAtlas, barkTexture, CANOPY_WIND, CROWN_LIGHT, LEAF_LIGHTING } from '../nature/foliage.js';
import { brushTrail } from '../nature/garden-motion.js';
import { canopyPaint, paintedSprays, paintedCanopy, paintedBark } from '../nature/painted-foliage.js';
import { fromValley, heightAt, pathDistance, riverDistance, TARN, tarnDistance, TREE } from './world.js';

const TAU = Math.PI * 2;
const V3 = THREE.Vector3;

// Unlike the original sphere UVs, leaf clusters have no attribute seams.
// Index their directions once. A close lobe shares 42 vertices across its
// 80 faces, including for wind, lamp and shadow passes.
function lobeDirections(detail){
  const source=new THREE.IcosahedronGeometry(1,detail);
  const attr=source.attributes.position;
  const vertices=[],indices=[],seen=new Map();
  for(let i=0;i<attr.count;i++){
    const v=[attr.getX(i),attr.getY(i),attr.getZ(i)];
    // (finer balls reach one corner from several faces, a last bit apart)
    const key=v.map((q)=>Math.round(q*1e5)).join(',');
    if(!seen.has(key)){
      seen.set(key,vertices.length);
      vertices.push(v);
    }
    indices.push(seen.get(key));
  }
  source.dispose();
  return {vertices,indices};
}
// Four tips share a bough up close. In the middle distance one shell
// represents them all. No change in the number of submitted faces.
const smallTip=lobeDirections(0),fullTip=lobeDirections(1);

// A bough is not one ball. It is eleven smaller heads of leaf pressed
// together round a heart, each with its own lit crown and a cleft where it
// meets the next. This is the outside of that union of balls: how far out it
// lies in a direction, then which way it faces there. Every making of a tree
// reads the same heads from the clump's phase, and draws no random number.
const HEADS=Array.from({length:11},(_,k)=>{
  const y=1-(2*k+1)/11,ring=Math.sqrt(1-y*y),a=k*2.39996;
  return [ring*Math.cos(a),y,ring*Math.sin(a)];
});
const HEART=.84;
function billow(out,x,y,z,phase) {
  const c=Math.cos(phase*TAU),s=Math.sin(phase*TAU);
  out[0]=HEART;out[1]=x;out[2]=y;out[3]=z;
  for(let k=0;k<HEADS.length;k++){
    const h=HEADS[k],hx=c*h[0]-s*h[2],hz=s*h[0]+c*h[2];
    const facing=x*hx+y*h[1]+z*hz;
    if(facing<.34)continue;
    const grain=Math.sin((k+1)*12.9898+phase*78.233)*43758.5453;
    const size=.51+.11*(grain-Math.floor(grain));
    const root=size*size-.25*(1-facing*facing);
    if(root<=0)continue;
    const reach=.5*facing+Math.sqrt(root);
    if(reach<=out[0])continue;
    out[0]=reach;
    out[1]=(x*reach-.5*hx)/size;
    out[2]=(y*reach-.5*h[1])/size;
    out[3]=(z*reach-.5*hz)/size;
  }
  return out;
}

/** A spray of leaves, white on black: the shape every card of a crown is cut to. */
function leafTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d',{willReadFrequently:true});
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#fff';
  const random = mulberry(77);
  const leaf = (x, y, angle, len) => {
    const wid = len * (0.34 + random() * 0.16);
    // (red is how light this leaf is painted; green is where there is leaf at all)
    g.fillStyle = `rgb(${130 + Math.floor(random() * 125)},255,0)`;
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.beginPath();
    g.moveTo(-len / 2, 0);
    g.quadraticCurveTo(-len * 0.05, -wid, len / 2, 0);
    g.quadraticCurveTo(-len * 0.05, wid, -len / 2, 0);
    g.fill();
    g.restore();
  };
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU * 2 + random() * 0.6;
    const d = 22 + random() * 78;
    leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (random() - 0.5) * 1.5, 26 + random() * 22);
  }
  for (let i = 0; i < 8; i++) leaf(128 + (random() - 0.5) * 60, 128 + (random() - 0.5) * 60, random() * TAU, 28 + random() * 18);
  const texture = new THREE.DataTexture(packFlowers(g),size,size);
  texture.needsUpdate = true;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * Grows one tree, standing at the origin. Returns its wood and its leaves as two geometries, and how big its
 * crown is, for its shadow.
 * @param o.trunk height of the bole, o.girth its radius, o.crown the crown's radius, o.rise the crown's height,
 *   o.limbs how many, o.clump the radius of a clump of leaves, o.fill clumps added to round the crown out,
 *   o.cards leaf sprays to a clump, o.spray the size of one
 * Other places' trees ask for more. o.lean how far the bole leans, as a share of its height (0.1). o.lift how
 * steeply the limbs leave it: the least, and the most above that, in radians ([0.38, 0.62]). o.pale how pale
 * its bark is, 0 to 1 (a palm's grey stem, a eucalyptus). o.dab paints some sprays a colour that is not leaf green,
 * for a tree in flower or in new leaf: { colour: [r, g, b], share: of the sprays, where: 'top' for the crown's upper
 * skin only, hang: chains of it hung under each clump }. o.fronds sets the density of a palm's crown.
 * Royal palms carry segmented, folded feathers. Fan palms carry a single blade on each woody stalk.
 *
 * o.coarse makes the same tree of less, for one seen from far off (1) or from very far (2): the same clumps in the
 * same places and tones, but the bole and limbs of few sides (the boughs, and at 2 the limbs, left out), each
 * clump's heart a ball of twenty faces, and a third or an eighth of the sprays, each as much bigger as keeps the
 * crown as full. Every number is drawn in the same order whatever is left out, so that the three are one tree.
 *
 * o.fine asks for a second, closer-grained making of the clumps' hearts (`near`), to be drawn beside the eye only.
 * The plain `core` stays as light as it was: what throws the trees' shade is made from that.
 */
function growTree(seed, o) {
  const random = mulberry(seed);
  const coarse = o.coarse ?? 0;
  const tall=o.name==='eucalyptus'||o.name==='eucalyptusFar';
  const royal=o.name==='palm',young=o.name==='youngPalm';
  // Boughs are domed above and nearly level beneath, as a cumulus is. An
  // ashoka's hang instead, each closing over the head of the one below, so
  // that the column is one plume and not a stack of balls.
  const clipped=o.name==='mastTrim',mast=o.name==='ashoka'||clipped;
  const DOME=mast?1.28:.92,sag=mast?1.6:tall||o.trunk<1?.93:.76;
  const tubes = [],leaders=[];
  const clumps = [];
  // an old tree leans, and its crown is fuller on one side
  const lean = random() * TAU;
  const tilt = o.lean ?? 0.1;
  const top = new V3(Math.cos(lean) * o.trunk * tilt, o.trunk, Math.sin(lean) * o.trunk * tilt);
  const broad=!!o.name&&!mast&&!tall&&!o.fronds&&o.trunk>2.1&&o.name!=='araucaria';
  const old=o.name?.startsWith('avenue');
  const compound=o.name==='avenue4'||o.name==='shade2';
  const spreading=o.name==='avenue3'||o.name==='shade';
  const bend=tall?.59:.25;
  const trunk=[new V3(0,-.8,0),new V3(Math.cos(lean+1)*o.girth*bend,o.trunk*.45,
    Math.sin(lean+1)*o.girth*bend),top];
  if(broad){
    const sweep=(along,side,y)=>new V3(top.x*along-Math.sin(lean)*o.girth*side,o.trunk*y,
      top.z*along+Math.cos(lean)*o.girth*side);
    const arc=(.36+.29*Math.sin(seed*1.73))*(old?1:.69);
    trunk.splice(0,2,new V3(0,-.26,0),sweep(.038,-.045,.131),sweep(.171,arc*.28,.473),
      sweep(.69,arc,.757));
  }
  const shaft=new THREE.CatmullRomCurve3(trunk);
  tubes.push({curve:shaft,r0:o.girth,r1:o.girth*(tall?.58:.74),sides:14,root:true});
  const crownY = o.trunk + o.rise * 0.42;
  const full = lean + 2 + random() * 2;
  const reach = (a) => o.crown * (0.82 + 0.26 * Math.cos(a - full) + 0.1 * Math.sin(a * 3 + seed));
  // The false ashoka keeps one upright leader. Side branches lift from it,
  // bend out in a spiral, then drape down in narrow tiers. All LODs share
  // the leader and bud positions, including the silhouette in reflections.
  if(mast){
    const last=top.clone().add(new V3(.092*Math.cos(lean),o.rise*.89,.092*Math.sin(lean)));
    const bend=top.clone().lerp(last,.46).add(new V3(.146*Math.sin(lean),0,-.146*Math.cos(lean)));
    const stem=new THREE.CatmullRomCurve3([top.clone().setY(top.y-.11),bend,last]);
    tubes.push({curve:stem,r0:o.girth*.77,r1:.017,sides:8});
    const tiers=clipped?13:18;
    for(let i=0;i<tiers;i++){
      const t=(i+.17*random())/tiers;
      const root=stem.getPoint(t);
      const a=lean+i*2.39996+.66*(random()-.5),c=Math.cos(a),s=Math.sin(a);
      const width=clipped?.887+.127*Math.sin(t*5.02+.38):.67+.33*Math.sin(t*4.33+.26);
      const radius=(.44+.2*random())*width;
      const bud=root.clone().add(new V3(c*radius,.13+t*.32,s*radius));
      const axil=root.clone().lerp(bud,.64).add(new V3(-.11*s,.22+.18*random(),.11*c));
      tubes.push({pts:[root,axil,bud],r0:.038*width,r1:.009,sides:6});
      clumps.push({c:bud,r:(.69+.21*random())*width,limb:true});
    }
    clumps.push({c:last,r:.405,limb:true});
  }
  for (let i = 0; !mast && i < o.limbs; i++) {
    const a = ((i + 0.15 + random() * 0.7) / o.limbs) * TAU;
    const elev = (o.lift?.[0] ?? 0.38) + random() * (o.lift?.[1] ?? 0.62);
    const len = reach(a) * (0.62 + 0.26 * random());
    const dir = new V3(Math.cos(a) * Math.cos(elev), Math.sin(elev), Math.sin(a) * Math.cos(elev));
    const side = new V3(-Math.sin(a), 0, Math.cos(a));
    const bend = (random() - 0.5) * len * 0.3;
    const mid = top.clone().addScaledVector(dir, len * 0.5).addScaledVector(side, bend).add(new V3(0, -len * 0.07, 0));
    const end = top.clone().addScaledVector(dir, len).addScaledVector(side, bend * 0.4).add(new V3(0, len * 0.14, 0));
    const q1 = top.clone().lerp(mid, 0.5).add(new V3((random() - 0.5) * len * 0.12, len * 0.05, (random() - 0.5) * len * 0.12));
    const q3 = mid.clone().lerp(end, 0.5).add(new V3((random() - 0.5) * len * 0.14, -len * 0.04, (random() - 0.5) * len * 0.14));
    const rank=(.618034*i+.04)%1;
    const joint=.978-rank*(old?.397:.312);
    const stem=broad?shaft.getTangent(joint):null;
    const start=broad?shaft.getPoint(joint):
      top.clone().add(new V3(0,-o.girth*.5,0));
    if(broad){
      // A main branch leaves the trunk almost upright before the loaded
      // canopy pulls its outer fork sideways. Adjacent boughs alternate.
      const spread=.5+.5*Math.sin(seed*1.553+i*4.8);
      const height=end.y-start.y;
      const rise=Math.min(.31*height,.72*o.girth+.063*len);
      const bias=.082+.104*spread;
      q1.copy(start).lerp(end,bias).addScaledVector(stem,.42*rise);
      q1.y=start.y+rise;
      q1.addScaledVector(side,.077*len*Math.sin(seed+i*3.3));
      mid.y=Math.max(q1.y+.113,start.y+height*(.345+.168*spread));
      mid.lerp(q1,.116-.116*spread);
      q3.y=Math.max(mid.y+.046,.56*mid.y+.44*end.y-.065*len);
      q3.addScaledVector(side,.055*len*Math.sin(seed*.91+i*4));
    }
    const limb=new THREE.CatmullRomCurve3([start,q1,mid,q3,end]);
    if(broad)leaders.push(limb);
    const width=o.girth*(.36+.12*random())*(broad?(i===0?1.347:1.093-.246*rank):1);
    const leader=broad&&i===0?shaft:null;
    tubes.push({curve:limb,r0:width,r1:o.girth*(broad?.066:.10),sides:9,leader,stem,joint});
    const angled=Math.sin(seed*.12+5.28*i);
    const shoot=old&&coarse<2?limb.getPoint(.59+.15*angled):null;
    clumps.push({ c: end, r: o.clump * (0.85 + 0.4 * random()), limb:true,shoot });
    const boughs = 2 + (random() < 0.5 ? 1 : 0);
    for (let j = 0; j < boughs; j++) {
      const from = limb.getPoint(0.4 + 0.45 * random());
      const a2 = a + (random() - 0.5) * 2.2;
      const e2 = 0.25 + random() * 0.85;
      const l2 = len * (0.34 + 0.26 * random());
      const d2 = new V3(Math.cos(a2) * Math.cos(e2), Math.sin(e2), Math.sin(a2) * Math.cos(e2));
      const end2 = from.clone().addScaledVector(d2, l2);
      const mid2 = from.clone().addScaledVector(d2, l2 * 0.5).add(new V3((random() - 0.5) * l2 * 0.2, l2 * 0.06, (random() - 0.5) * l2 * 0.2));
      tubes.push({ pts: [from, mid2, end2], r0: o.girth * 0.13, r1: o.girth * 0.035, sides: 6 });
      clumps.push({ c: end2, r: o.clump * (0.75 + 0.45 * random()) });
    }
  }
  // clumps on the skin of the crown, so its outline is a full, uneven dome and not a ring of branch ends
  const branchTips=clumps.length;
  for (let i = 0; !mast && i < o.fill; i++) {
    const a = random() * TAU;
    const up = Math.min(0.96, -0.3 + 1.3 * random());
    const ring = Math.sqrt(1 - up * up);
    const r = reach(a) * 0.8;
    const radius=o.clump*(.8+.5*random());
    if(broad&&leaders.length>=3&&i<2&&!o.far){
      // Two of the existing outer clusters hang from lower side shoots.
      // Leave irregular windows between them and the higher dense canopy.
      const branch=leaders[(seed+3*i)%leaders.length];
      const base=branch.getPoint(.492+.161*Math.cos(a));
      const c=base.clone().add(new V3(.731*Math.cos(a),.231,.731*Math.sin(a)));
      clumps.push({c,r:radius*(i?.291:.208),fringe:true,base});
    }else{
      clumps.push({c:new V3(Math.cos(a)*ring*r,crownY+up*o.rise*.5,Math.sin(a)*ring*r),r:radius});
    }
  }

  if(broad)for(let i=0;i<clumps.length;i++){
    const clump=clumps[i];
    if(clump.fringe)continue;
    const fold=.5+.5*Math.sin(13.22*i+seed*.671);
    const low=1-THREE.MathUtils.smoothstep(clump.c.y-o.trunk,.44*o.clump,1.45*o.clump);
    clump.c=clump.c.clone().setY(clump.c.y+low*.124*o.clump);
    clump.r*=1-low*(.042+.173*fold);
  }

  // ---- wood ----
  const pos = [];
  const nor = [];
  const bark = [];
  const idx = [];
  const write=woodWriter(pos,nor,bark,idx);
  for (let tube of tubes) {
    // (a bough is the tube of six sides; a limb, of nine)
    if (coarse && !tube.root && (coarse === 2 || tube.sides === 6)) {
      random();
      continue;
    }
    if (coarse) tube = { ...tube, sides: tube.root ? [0, 7, 4][coarse] : 5 };
    // Keep the initial 14 by 14 trunk intact for the projected tree shade.
    const rows=coarse?(tube.root?[0,6,3][coarse]:4):tube.root?14:tube.sides===6?7:10;
    write(tube,rows,random()*TAU,o,broad);
  }
  // Link the outer sprays and the windward fill to real branch tips. A
  // tapered three-sided twig reads as a line at a few metres. Keep these
  // after the trunk as the shadow caster reuses its first index range.
  const axis=new V3(), tangent=new V3(), across=new V3();
  const tipSeeds=[];
  function twig(start,end,width,mid=false,leafDir=null,tone=0,phase=0) {
    if(coarse && !mid) return;
    axis.subVectors(end,start);
    const span=axis.length();
    if(span<.04) return;
    axis.multiplyScalar(1/span);
    if(Math.abs(axis.y)<.9) tangent.set(axis.z,0,-axis.x).normalize();
    else tangent.set(axis.y,-axis.x,0).normalize();
    across.crossVectors(axis,tangent);
    const first=pos.length/3;
    for(let k=0;k<3;k++) {
      const x=k?-.5:1, y=k===1?.866:k===2?-.866:0;
      const nx=x*tangent.x+y*across.x,ny=x*tangent.y+y*across.y,nz=x*tangent.z+y*across.z;
      pos.push(start.x+width*nx,start.y+width*ny,start.z+width*nz);
      nor.push(nx,ny,nz);
      bark.push(k/6,0);
    }
    pos.push(end.x,end.y,end.z);
    const normal=leafDir??axis;
    nor.push(normal.x,normal.y,normal.z);
    if(leafDir)tipSeeds.push(first+3,tone,phase);
    bark.push(.21,span);
    idx.push(first,first+1,first+3,first+1,first+2,first+3,first+2,first,first+3);
  }
  let spurs=0,lastSpur=0;
  if(tall) {
    // An upright leader disappears into the high narrow crown. The
    // lowest branches have been lost, leaving a few angled spurs.
    const leader=top.clone().add(new V3(.51*Math.sin(seed),(crownY-top.y)*1.12,.51*Math.cos(seed)));
    twig(top.clone().setY(top.y-.15),leader,o.girth*.61,true);
    spurs=pos.length/3;
    for(let j=0;j<4;j++){
      const a=lean+1.57+2.39996*j;
      const q=shaft.getPoint(.452+.126*j);
      const r=o.girth*(1.51+.413*Math.sin(5*j)+.527*j);
      const tip=q.clone().add(new V3(Math.cos(a)*r,.053+.45*r,Math.sin(a)*r));
      if(coarse)twig(q,tip,.066+.028*(j%2),true);
      else{
        const neck=q.clone().lerp(tip,.72).add(new V3(-.058*Math.sin(a),-.064,.058*Math.cos(a)));
        write({pts:[q,neck,tip],r0:o.girth*.289,r1:o.girth*.108,sides:5},3,a,o,false);
        if(j>1)twig(neck,tip.clone().add(new V3(.121,.13,-.087)),.043);
      }
    }
    lastSpur=pos.length/3;
  }
  if(broad&&!coarse){
    // Small forks emerge from the actual curves rather than empty space.
    for(let i=1;i<tubes.length;i++){
      const tube=tubes[i];
      if(tube.sides!==9)continue;
      const fork=.279+.083*Math.sin(i*5.223+seed);
      const start=tube.curve.getPoint(fork),elbow=tube.curve.getPoint(fork+.185);
      const a=seed*2.84+i*4.33;
      elbow.add(new V3(.462*Math.cos(a),.069,.462*Math.sin(a)));
      const end=elbow.clone().add(new V3(.413*Math.cos(a),.516+.128*Math.sin(i),.413*Math.sin(a)));
      const toward=start.clone().lerp(elbow,1.27);
      twig(start,toward,.16*o.girth);
      twig(elbow,end,.078*o.girth);
      twig(elbow,elbow.clone().lerp(end,.66).add(new V3(.218,-.016,-.163)),.038*o.girth);
    }
  }
  if(!coarse) for(let i=branchTips;i<clumps.length;i++) {
    const {c,r}=clumps[i];
    if(clumps[i].fringe){
      twig(clumps[i].base,c,.057*r);
      continue;
    }
    let nearest=top;
    for(let k=0;k<branchTips;k++) {
      const tip=clumps[k].c;
      if(tip.distanceToSquared(c)<nearest.distanceToSquared(c)) nearest=tip;
    }
    twig(nearest,c,.033*r);
  }

  const lp = [];
  const insets=[];
  const luv = [];
  const lball = [];
  const leafLight = [];
  const lrand = [];
  const ldab = [];
  const lpivot = []; // the middle of a spray, and the way it faces: it turns about these towards the eye
  const lface = [];
  const lidx = [];
  const NONE = [0, 0, 0];
  const stamp = royal || young ? 2 : o.name === 'fanpalm' ? 3 : compound||['eucalyptus','eucalyptusFar','gulmohar','amaltas','ashoka','mastTrim','araucaria'].includes(o.name) ? 1 : 0;
  const every = [1, 3, 8][coarse];
  const centre = new V3(0, crownY, 0);
  const x = new V3();
  const y = new V3();
  const n = new V3();
  // Each point sees the whole crown as well as the branch it grows on.
  // Across two overlapping sprays use the same rounded lighting field so
  // a patch of sunlight cannot stop at the diagonal of a card. Store the
  // combined normal and the fraction of open sky in four signed bytes.
  // Within the bough the head it lies on leads, and the clefts between heads
  // see less of the sky.
  const unit=new V3(),radial=new V3(),point=new V3(),head=new V3();
  const swell=[1,0,1,0];
  function lightAt(array,positions,lobe) {
    point.fromArray(positions,positions.length-3);
    unit.subVectors(point,lobe.c);
    const squash=unit.y<0?sag:DOME;
    unit.y/=squash;
    unit.normalize();
    billow(swell,unit.x,unit.y,unit.z,lobe.phase);
    head.set(swell[1],swell[2]/squash,swell[3]).normalize();
    const cleft=THREE.MathUtils.smoothstep(swell[0],HEART,1.04);
    radial.subVectors(point,centre);
    radial.x/=o.crown;
    radial.y*=2/o.rise;
    radial.z/=o.crown;
    const edge=radial.length();
    const sky=THREE.MathUtils.clamp(.5+.52*radial.y,0,1);
    const room=.27+.73*THREE.MathUtils.smoothstep(edge,.36,1.13);
    // The closed side of an overlapping bough faces its neighbours.
    // The free side sees more sky. Store this in the existing exposure byte.
    const opening=THREE.MathUtils.clamp(.57+.43*unit.dot(lobe.window),.12,1.);
    const outer=.48+.41*sky+.11*head.y;
    // Broader at the top, more individual, drooping lobes underneath.
    head.lerp(unit,.24).lerp(radial.normalize(),.25+.17*sky).normalize();
    array.push(Math.round(127*head.x),Math.round(127*head.y),Math.round(127*head.z),
      Math.round(127*THREE.MathUtils.clamp(room*outer*(.63+.37*cleft)*(.52+.68*opening),0,1)));
  }
  for (const clump of clumps) {
    const phase = random();
    const window=new V3(0,.35,0);
    for(const other of clumps){
      if(other===clump)continue;
      point.subVectors(clump.c,other.c);
      const reach=clump.r+other.r;
      const d2=point.lengthSq();
      if(d2>reach*reach*2.25)continue;
      window.addScaledVector(point,other.r/(.2+d2));
    }
    clump.window=window.normalize();
    // the mass of the clump: a dark ball the sprays stand on, so a crown is solid and not lace
    {
      const e = Math.hypot((clump.c.x - centre.x) / o.crown, (clump.c.y - centre.y) / (o.rise * 0.5), (clump.c.z - centre.z) / o.crown);
      const low = THREE.MathUtils.smoothstep((clump.c.y - centre.y) / (o.rise * 0.5), -0.9, 0.2);
      const open = THREE.MathUtils.clamp((0.22 + 0.78 * THREE.MathUtils.smoothstep(e, 0.4, 0.95)) * (0.55 + 0.45 * low), 0, 1);
      const tone = random();
      clump.open=open;
      clump.phase=phase;
      clump.tone=tone;
    }
    for (let k = 0; k < o.cards; k++) {
      // points spread evenly over the ball, then shaken
      const up = 1 - (2 * (k + 0.5)) / o.cards;
      const ring = Math.sqrt(1 - up * up);
      const a = k * 2.39996 + phase * TAU;
      const dir = new V3(Math.cos(a) * ring, up, Math.sin(a) * ring).add(new V3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.5)).normalize();
      // It stands clear of the opaque heart. Rooted inside it, half of
      // every spray was cut off along the ball and left as a hard shard.
      // (the same place in every making: a flower's lot below hangs on it)
      billow(swell,dir.x,dir.y,dir.z,phase);
      const hold=clump.r*swell[0]*(.84+.12*random());
      const at=clump.c.clone().addScaledVector(dir,hold);
      at.y=clump.c.y+dir.y*hold*(dir.y<0?sag:DOME);
      const youngTip=clump.shoot&&k>=o.cards-5-3*phase;
      if(youngTip){
        at.copy(clump.shoot).addScaledVector(dir,(.142+.115*phase)*clump.r);
        at.y+=(.064+.12*phase)*clump.r;
      }
      // the spray lies roughly on the ball's skin, tipped every which way
      n.copy(dir).add(new V3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(1.1)).normalize();
      x.set(random() - 0.5, random() - 0.5, random() - 0.5).cross(n).normalize();
      y.crossVectors(n, x);
      // Narrow, folded sprays hang from the outward side of each bud.
      // Keep their roots facing up as the camera passes underneath.
      if(mast){
        const azimuth=Math.atan2(at.z,at.x)+.32*Math.sin(k*1.9);
        const c=Math.cos(azimuth),s=Math.sin(azimuth);
        n.set(c,-.33,s).normalize();
        x.set(-s,0,c).multiplyScalar(.46);
        y.set(.235*c,.99,.235*s);
      }
      // Neighbouring sprays form loose fans on each branch. Squeeze
      // the lower sprays into pendant shapes instead of flat squares.
      if(!mast){
        const hanging=(1.-dir.y)*.5;
        x.multiplyScalar(.81+.17*phase);
        y.multiplyScalar(.89+.15*hanging);
        y.y+=.11*(.5+phase)*Math.sign(y.y);
        // Clumps on adjoining forks open in different directions. On a
        // broad low tree, the last growth trails below the branch. Air
        // can show between the divided leaves of the upright variety.
        if(broad||tall){
          const stretch=Math.sin(phase*57.+dir.x*4.4+dir.z*3.52);
          x.multiplyScalar((compound?.84:.95)+.22*stretch);
          y.multiplyScalar(1.01-.091*stretch);
          if(tall||spreading)y.y+=Math.sign(y.y)*(.067+.28*hanging*phase);
        }
      }
      const span=mast?.98:o.spray*(youngTip?.31+.123*phase:clump.fringe?.497:.845);
      const size = span * (0.75 + 0.6 * random()) * [1, 1.7, 2.8][coarse];
      const first = lp.length / 3;
      // how deep in the crown it sits: the inside and the underside are dark
      const e = Math.hypot((at.x - centre.x) / o.crown, (at.y - centre.y) / (o.rise * 0.5), (at.z - centre.z) / o.crown);
      const low = THREE.MathUtils.smoothstep((at.y - centre.y) / (o.rise * 0.5), -0.9, 0.2);
      const open = THREE.MathUtils.clamp((0.22 + 0.78 * THREE.MathUtils.smoothstep(e, 0.4, 0.95)) * (0.55 + 0.45 * low), 0, 1);
      const tone = random();
      // (in flower, or in new leaf: some sprays are another colour; with `top`, only those the sky sees)
      const dab = o.dab?.share && (o.dab.where !== 'top' || (dir.y > -0.2 && at.y > centre.y - 0.15 * o.rise)) && random() < o.dab.share ? o.dab.colour : NONE;
      if (k % every) continue;
      // High sprays without a visible twig need to overlap the fork even
      // when thin growth turns edge-on in a gust. Keep the outer shoots
      // and their stems long. Leave the bud ordering identical at each LOD.
      if(!youngTip && !mast && clump.c.y>=4.2){
        // At middle distance the wider sprays overlap one another,
        // except at the top where the tips have no neighbouring card.
        const amount=coarse?THREE.MathUtils.smoothstep(dir.y,.44,.89):k%3===0?0:1;
        if(amount)insets.push(first*3,.22*amount*(clump.c.x-at.x),
          .22*amount*(clump.c.y-at.y),.22*amount*(clump.c.z-at.z));
      }
      if(youngTip)twig(clump.shoot,at,.009*clump.r,false,dir,tone,phase);
      else if(!coarse && (clump.c.y<4.2||k%3===0)) twig(clump.c,at,(clump.c.y<4.2?.011:.008)*clump.r,false,dir,tone,phase);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        // The shared diagonal passes through the end of the twig. Let
        // the two outer corners droop a little below that attachment.
        const out = (.056+.035*phase)*(sx*sy-1)*size;
        const droop=spreading||tall ? (.07+.14*phase)*(sx*sy-1)*size : 0;
        lp.push(at.x+(x.x*sx+y.x*sy)*size*.5+n.x*out,
                at.y+(x.y*sx+y.y*sy)*size*.5+n.y*out+droop,
                at.z+(x.z*sx+y.z*sy)*size*.5+n.z*out);
        if(youngTip){
          // A separate growth point sees sky between its upper leaves.
          const sky=.221+.16*tone+.077*phase+.051*sy;
          leafLight.push(Math.round(102*dir.x),Math.round(41+dir.y*47),
            Math.round(102*dir.z),Math.round(127*sky));
        }else lightAt(leafLight,lp,clump);
        luv.push(sx * 0.5 + 0.5, sy * 0.5 + 0.5);
        lball.push(dir.x, dir.y, dir.z);
        lrand.push(tone, phase, open, at.y);
        ldab.push(...dab, stamp);
        lpivot.push(at.x,at.y,at.z);
        lface.push(Math.round(127*n.x),Math.round(127*n.y),Math.round(127*n.z),mast?0:127);
      }
      lidx.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  // The leaves under a bough collect in smaller bunches around its
  // growing points. Offset the centre in three directions, then put a
  // fourth, smaller tuft above the fork. The same offsets work on phones.
  function hearts(fine) {
    const ball=fine?fullTip:smallTip;
    const cp=[],cball=[],coreLight=[],crand=[],coreIndex=[],heart=[];
    for(const lobe of clumps) {
      const {c,r,tone,phase,open}=lobe;
      const parts=coarse?1:4;
      for(let part=0;part<parts;part++){
        const base=cp.length/3;
        for(const index of ball.indices)coreIndex.push(base+index);
        const a=phase*TAU+part*2.0944;
        const spread=coarse?0:part===3?.096:.407+.065*Math.sin(3*a+part);
        const dx=Math.cos(a)*spread,dz=Math.sin(a)*spread;
        const dy=coarse?0:part===3?.365:-.125+.185*Math.cos(a+tone*4.);
        const gaps=compound||tall?.86:broad?.951:1;
        const radius=gaps*(coarse?.784:part===3?.511:.482+.066*Math.sin(a*5.7));
        for(const [nx,ny,nz] of ball.vertices) {
          billow(swell,nx,ny,nz,phase);
          const k=radius*(.96+(swell[0]-.95)*.93);
          const y=dy+ny*k;
          cp.push(c.x+(dx+nx*k)*r,c.y+y*r*(y<0?sag:DOME),c.z+(dz+nz*k)*r);
          lightAt(coreLight,cp,lobe);
          cball.push(nx,ny,nz);
          crand.push(tone,phase,open,c.y);
          heart.push(Math.round(1024*c.x),Math.round(1024*c.z));
        }
      }
    }
    const core=new THREE.BufferGeometry();
    core.setAttribute('position',new THREE.Float32BufferAttribute(cp,3));
    core.setAttribute('aBall',new THREE.Float32BufferAttribute(cball,3));
    core.setAttribute('aShell',new THREE.Int8BufferAttribute(coreLight,4,true));
    core.setAttribute('aRand',new THREE.Float32BufferAttribute(crand,4));
    core.setAttribute('aHeart',new THREE.Int16BufferAttribute(heart,2,true));
    core.setIndex(coreIndex);
    return core;
  }
  /** One spray laid where it is told: `x` and `y` its two edges' ways, `w` and `h` their lengths, lit as facing `ball`. */
  const spray = (at, x, y, w, h, ball, open, dab) => {
    const first = lp.length / 3;
    const tone = random();
    const phase = random();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      lp.push(at.x + (x.x * sx * w + y.x * sy * h) * 0.5, at.y + (x.y * sx * w + y.y * sy * h) * 0.5, at.z + (x.z * sx * w + y.z * sy * h) * 0.5);
      luv.push(sx * 0.5 + 0.5, sy * 0.5 + 0.5);
      lball.push(ball.x, ball.y, ball.z);
      leafLight.push(Math.round(127*ball.x),Math.round(127*ball.y),Math.round(127*ball.z),Math.round(127*open));
      lrand.push(tone, phase, open, at.y);
      ldab.push(...dab, stamp);
      lpivot.push(at.x,at.y,at.z);
      lface.push(0,0,0,0); // (a hanging chain or a fan keeps the way it grew)
    }
    lidx.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  // flower chains: narrow sprays hung under each clump, as an amaltas carries them
  for (const clump of o.dab?.hang ? clumps : []) {
    for (let k = 0; k < o.dab.hang; k++) {
      const a = random() * TAU;
      const out = new V3(Math.cos(a), 0, Math.sin(a));
      const drop = o.spray * (0.9 + 0.7 * random());
      const at = clump.c.clone().addScaledVector(out, clump.r * (0.3 + 0.6 * random())).add(new V3(0, -clump.r * 0.45 - drop * 0.4, 0));
      spray(at, new V3(-out.z, 0, out.x), new V3(0, 1, 0), o.spray * 0.5, drop, out.clone().setY(0.5).normalize(), 0.9, o.dab.colour);
    }
  }
  // The royal palms in front of Golden Jubilee have dark, broken
  // feathers. Draw each as one continuous pair of folded ribbons. A
  // segment samples just its own length of the leaf instead of layering
  // entire fronds over its neighbours. The stem stays put in a gust.
  if(royal||young) {
    const steps=coarse===2?3:coarse===1?Math.min(4,o.cards):Math.max(4,o.cards);
    const count=Math.round(.71*o.fronds);
    const shoots=young?(coarse?9:19):0;
    for(let f=0;f<count+shoots;f++){
      const basal=f>=count;
      const age=basal?random():(f+.8*random())/count;
      const a=f*2.39996+.65*random();
      const length=(basal?.88:o.frond)*(.89+.22*random())*(.86+.14*Math.sin(Math.PI*Math.min(1,age+.2)));
      const phase=random(),tone=random(),twist=random()-.5;
      const wide=length*((young?.104:.154)+.047*random());
      // Immature fronds fan up from the ground with stiff pale stems.
      const root=young?1.49-age*(basal?.87:.68):1.57-1.98*age;
      const curl=young?.377+.5*random():1.27+.56*random()+.31*age;
      const arc=t=>root-curl*t**1.17;
      const out=new V3(Math.cos(a),0,Math.sin(a));
      const side=new V3(-out.z,0,out.x);
      const p=top.clone();
      if(young){
        p.addScaledVector(out,basal?.16:.066);
        if(basal)p.y=.077;
        const stem=p.clone().addScaledVector(out,.23*length*Math.cos(root));
        stem.y+=.23*length*Math.sin(root);
        twig(p,stem,basal?.011:.021,true);
      }
      for(let j=0;j<=steps;j++){
        const t=j/steps;
        const lift=arc(t);
        if(j){
          const mid=arc(t-.5/steps);
          p.addScaledVector(out,length*Math.cos(mid)/steps);
          p.y+=length*Math.sin(mid)/steps;
        }
        const first=lp.length/3;
        const width=wide*(.14+.86*Math.sin(Math.PI*t)**.57);
        const face=out.clone().multiplyScalar(-Math.sin(lift)).setY(Math.cos(lift));
        const lean=twist*(.65+.87*t);
        // A taper to one point at either end removes four narrow
        // triangles from every feather, including those seen far away.
        const point=j===0||j===steps;
        for(const k of point?[0]:[-1,0,1]){
          const edge=width*Math.abs(k);
          const at=p.clone().addScaledVector(side,width*k).addScaledVector(face,k*width*lean);
          at.y-=edge*(.53+.48*age);
          at.addScaledVector(out,edge*.22);
          const normal=face.clone().addScaledVector(side,.44*k-lean).addScaledVector(out,.17).normalize();
          lp.push(at.x,at.y,at.z);
          luv.push(t,k*.5+.5);
          lball.push(normal.x,normal.y,normal.z);
          leafLight.push(Math.round(127*normal.x),Math.round(127*normal.y),Math.round(127*normal.z),Math.round(127*(.43+.57*t)));
          lrand.push(tone,phase,.43+.57*t,at.y);
          // A few old lower fronds gradually turn bronze at the ends.
          const bronze=young?0:THREE.MathUtils.smoothstep(age+.073*twist,.788,1.);
          ldab.push(0,0,bronze,stamp);
          lpivot.push(at.x,at.y,at.z);
          lface.push(0,0,0,0);
        }
        if(j===1)lidx.push(first-1,first,first+1,first-1,first+1,first+2);
        else if(j===steps)lidx.push(first-3,first,first-2,first-2,first,first-1);
        else if(j>1)for(let k=first;k<first+2;k++)lidx.push(k-3,k,k+1,k-3,k+1,k-2);
      }
    }
  } else if(o.fronds) {
    // Silver fan palms have a single radiating blade on each petiole.
    for(let f=0;f<o.fronds;f++){
      const a=f*2.39996+.32*random(),age=(f+random())/o.fronds;
      const out=new V3(Math.cos(a),0,Math.sin(a));
      const lift=1.44-2.65*age;
      const dir=out.clone().multiplyScalar(Math.cos(lift)).setY(Math.sin(lift));
      const side=new V3(-out.z,0,out.x);
      const n=out.clone().multiplyScalar(-Math.sin(lift)).setY(Math.cos(lift));
      const size=o.frond*(.79+.28*random());
      const from=top.clone().addScaledVector(dir,.33*size);
      const at=top.clone().addScaledVector(dir,.657*size);
      twig(top,from.clone().addScaledVector(dir,.27*size),.04,true);
      spray(at,dir,side.addScaledVector(n,(random()-.5)*.63).normalize(),.75*size,.69*size,n,.56+random()*.37,NONE);
    }
  }
  const wood = new THREE.BufferGeometry();
  wood.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  wood.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  wood.setAttribute('aBark', new THREE.Float32BufferAttribute(bark, 2));
  // The outer end of a twig shares the full phase of the spray growing
  // there. Rounding the phase makes the two drift apart on a long walk.
  const barkData=new Float32Array(pos.length);
  for(let i=0;i<pos.length;i+=3)
    barkData[i]=i>=3*spurs&&i<3*lastSpur ? .12 : o.pale??0;
  for(let j=0;j<tipSeeds.length;j+=3){
    const i=tipSeeds[j]*3;
    barkData[i+1]=tipSeeds[j+1];
    barkData[i+2]=tipSeeds[j+2];
  }
  wood.setAttribute('aWood',new THREE.Float32BufferAttribute(barkData,3));
  wood.setIndex(idx);

  // ---- leaves ----
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  leaves.setAttribute('uv', new THREE.Float32BufferAttribute(luv, 2));
  leaves.setAttribute('aBall', new THREE.Float32BufferAttribute(lball, 3));
  leaves.setAttribute('aShell', new THREE.Int8BufferAttribute(leafLight,4,true));
  leaves.setAttribute('aRand', new THREE.Float32BufferAttribute(lrand, 4));
  leaves.setAttribute('aDab', new THREE.Float32BufferAttribute(ldab, 4));
  leaves.setAttribute('aPivot', new THREE.Float32BufferAttribute(lpivot, 3));
  leaves.setAttribute('aFace', new THREE.Int8BufferAttribute(lface,4,true));
  leaves.setIndex(lidx);
  if(insets.length){
    // Measure the full extent only once per template, then translate the
    // complete card and its hinge together. No extra vertex attributes.
    const {position,aPivot,aRand}=leaves.attributes;
    if(!coarse){
      leaves.userData.envelope=crownEnvelope(wood,leaves);
      const reach=new Float32Array(lp.length/4);
      for(let i=0;i<lp.length;i+=12)for(let k=0;k<3;k++)
        reach[i/4+k]=aPivot.array[i+k];
      leaves.userData.reach=reach;
    }
    for(let i=0;i<insets.length;i+=4){
      for(let j=insets[i];j<insets[i]+12;j+=3){
        for(let k=0;k<3;k++){
          position.array[j+k]+=insets[i+1+k];
          aPivot.array[j+k]+=insets[i+1+k];
        }
        aRand.array[4*j/3+3]=aPivot.array[j+1];
      }
    }
  }
  const core=hearts(false);
  core.userData.boughs=clumps.map(({c,r,phase})=>({c,r,phase}));
  const near=o.fine&&!coarse&&clumps.length?hearts(true):null;
  return { wood, leaves, core, near, clumps, top, crown: o.crown, crownY, height: o.trunk + o.rise, seed, o };
}

const leafVertex = /* glsl */ `
${COMMON}
${CANOPY_WIND}
${CROWN_LIGHT}
${growthGLSL}
${leafGrowthGLSL}
${treeColours}
in vec3 aBall;
in vec4 aShell;
in vec4 aRand;   // tone, its clump's phase, how open to the sky, height in the tree
#ifdef CARD
in vec4 aDab;    // the colour of a spray that is flower and not leaf; black for a leaf
flat out vec4 vDab;
in vec3 aPivot;  // the middle of the spray this corner belongs to
in vec4 aFace;   // which way it faces, and whether it may turn
#else
in vec2 aHeart;  // centre of the fork in units of 32 metres
#endif
flat out float vDye;
flat out vec4 vCoat;
flat out vec2 vTurn;  // the tree's own x axis, on the ground
out vec2 vUv;
out vec3 vWorld;
out vec3 vBall;
out vec3 vFace;
out vec3 vBranch;
out vec4 vRand;
out float vGust;      // where a gust is turning the leaves over just now
void main() {
  // The fixed tree group stores surveyed world transforms directly.
  mat4 m = instanceMatrix;
  vec3 tuft=vec3(0.);
#ifdef CARD
  vec3 pivot=growPoint(aPivot);
  vec3 arm=sprayArm(position-aPivot,aRand.y,aDab.w,uv.x);
  vec3 local=pivot+arm;
  float height=m[3].y+pivot.y*m[1].y;
  // A spray seen on edge is a sliver, and round a crown's outline they all
  // are. Turn each about its middle most of the way to the eye, so the rim
  // is leaf too. One facing right away is behind the heart and stays put:
  // nothing in sight ever has to choose which way round to go.
  // Near the eye, ease grazing sprays towards a three-quarter view.
  // The crease stays anchored to the twig as the camera walks around it.
  float nearTurn=1.-smoothstep(25.,256.,dot(m[3].xz-uCamPos.xz,m[3].xz-uCamPos.xz));
  float turn=mix(.387*nearTurn,.76,uCastInk);
  if(turn>.001&&aFace.w>.5){
    vec3 eye=normalize((uCamPos-(m*vec4(pivot,1.)).xyz)*mat3(m));
    vec3 face=normalize(aFace.xyz);
    vec3 aim=normalize(mix(face,eye,turn*smoothstep(-.82,-.18,dot(face,eye))));
    vec3 spin=cross(face,aim);
    arm+=cross(spin,arm)+cross(spin,cross(spin,arm))/(1.+dot(face,aim));
    local=pivot+arm;
    tuft=normalize(arm)*.48*uCastInk;
  }
#else
  vec3 centre=vec3(32.*aHeart.x,aRand.w,32.*aHeart.y);
  vec3 tuftPoint=mix(position,centre,.16*sparseBranch(aRand.y));
  vec3 local=growPoint(tuftPoint);
  float height=m[3].y+(aRand.w+local.y-tuftPoint.y)*m[1].y;
#endif
  vec4 w = m * vec4(local, 1.0);
  vBall = normalize(mat3(m) * aBall);
  vBranch = position;
  vFace = aBall;
  vTurn = normalize(m[0].xz);
  vGust = 0.;
  // the crown rides the gusts, each clump in its own time, each spray trembling
  float gust=gustAt(m[3].xz);
  float time=uCanopyFlow.z;
  float wind=min(8.,uCanopyFlow.w);
  float sway;
  vec2 response=stemResponse(aGrowth.w/m[1].y,aGrowth.z);
  vec3 shift=branchWind(m[3].xz,vBall,aRand.xy,height,gust,response,sway);
  vec2 stem=stemBend(m[3].xz,height,gust,response);
  w.xz+=stem;
#ifdef CARD
  vDab = aDab;
  float rooted=aDab.w>1.5?smoothstep(0.,.88,uv.x):1.;
  w.xyz+=rooted*shift;
  if(aDab.w>1.5){
    // A palm's long rib trails the stem. A delayed wave reaches the tip
    // and twists the two sides of the feather in opposite directions.
    float tail=uv.x*uv.x;
    float wave=sin(time*(3.7+1.6*aRand.x)+aRand.y*34.-uv.x*3.8+sway);
    float press=wind*tail*(.19+.81*gust);
    w.xz+=uWind.xy*press*(.032+.022*wave);
    w.y+=press*(.041*wave+.036*(uv.y-.5)*sway-.009);
    vBall.xz+=uWind.xy*(.041*press*wave);
  }
  if(height<=uCamPos.y+2.35)w.xyz+=canopyContact((m*vec4(pivot,1.)).xyz+shift+vec3(stem.x,0.,stem.y));
#else
  w.xyz+=shift;
  w.xyz+=canopyContact(w.xyz);
#endif
  // Keep the attachment along the centre of the spray still as tips
  // rock. The shell normal varies smoothly over both halves, and leans out
  // to the corners a little: each spray is a small round head of its own.
  float shape=max(uCastInk*(1.59-.59*uCastInk),.70*uRealism);
  vBall=mix(vBall,normalize(mat3(m)*aShell.xyz),shape);
#ifdef CARD
  // A hinged fold reacts to gusts without separating the diagonal
  // from the tip of the twig. The stem of a frond stays fixed.
  if(aDab.w<1.5){
    float tip=(uv.x-uv.y)*mix(.85,1.,uCastInk);
    float flutter=sin(time*(9.7+6.2*aRand.x)+aRand.x*47.+1.71*sway);
    float pulse=(.54*sway+.71*flutter)*min(1.,wind*.83)*(.36+.72*gust);
    float twist=(.047+.005*wind)*pulse*tip;
    float size=length(m[0].xyz);
    w.xyz+=vBall*(twist*size);
    vBall.xz+=uWind.xy*(.24*pulse);
    vBall+=mat3(m)*tuft/size;
  }
#endif
  if(uCastInk>0.){
    // Bright fronts a few metres deep cross the crown as they cross grass.
    vGust=uCastInk*gust*min(1.,.68*wind)*(.65+.35*sway);
  }
  vWorld = w.xyz;
  vUv = uv;
  // Sun visibility changes much more slowly than leaf colour. Interpolate
  // it across a spray, including pixels that overlap other leaf layers.
  vRand = vec4(aRand.xy,mix(aRand.z,aShell.w,max(uCastInk,.76*uRealism)),crownLight(w.xyz));
  vDye=chlorophyll(aFlush,aRand.y);
#ifdef CARD
  vCoat=leafColour(aFlush,aRand.y,aRand.z,aDab.xyz);
  // Reuse the former pigment channel for a flat tile index. A hanging
  // spray stays upright, while flowers higher up follow their branch.
  vDab.x=0.;
  if(aDab.r>.8 && uTreeCycle.w<=0. && vCoat.r>.8 && vCoat.w>.19+.31*aRand.x)
    vDab.x=aDab.g>.5&&aFace.w<.5?1.:2.;
  else if(uTreeCycle.w<0. && vCoat.b>.27 && vCoat.w>.53 && aRand.x<.59)
    vDab.x=3.;
  if(aDab.w==2.)vDab.b*=.21+1.13*aGrowth.z;
#else
  vCoat=leafColour(aFlush,aRand.y,aRand.z,vec3(0.));
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const leafFragment = /* glsl */ `
${COMMON}
layout(location = 0) out vec4 outC;
uniform sampler2D tLeaf;
in vec2 vUv;
in vec3 vWorld;
in vec3 vBall;
in vec4 vRand;
in float vGust;
flat in vec4 vDab;
flat in float vDye;
flat in vec4 vCoat;
uniform sampler2D tCanopy;
${LEAF_LIGHTING}
${paintedCanopy}
uniform sampler2D tBrushLeaf;
void main() {
  float dist = distance(vWorld, uCamPos);
  vec2 tile = vec2(mod(vDab.w,2.0),floor(vDab.w*.5));
  vec2 uv=vUv;
  if(vDab.w<2.) {
    if(vRand.x>.52) uv.x=1.-uv.x;
    if(vRand.y>.47) uv.y=1.-uv.y;
  }
  // Close enough for one cluster to fill the view, keep the finer leaf
  // shapes under the painted colours. Only the handover needs two taps.
  vec4 leaf;
  bool stamp=uCastInk>0. && vDab.w<1.5;
  float brushWeight=stamp?uCastInk*smoothstep(1.8,4.6,dist):0.;
  vec2 brushUv=vec2((uv.x+tile.x)*.5,uv.y);
  if(vDab.x>.5){
    vec2 petalUv=vDab.x<1.5 ? vec2(.5*uv.x,vUv.y)
      : uv*.5+vec2(.5,vDab.x<2.5?.5:0.);
    vec2 bloom=texture(tLeaf,petalUv).ba;
    leaf=vec4(bloom,.14*bloom.y+.64*bloom.x,1.);
  }
  else if(brushWeight>=1.)leaf=texture(tBrushLeaf,brushUv);
  else{
    leaf=stamp || uRealism > 0.45 || vDab.w > 1.5 ? texture(tCanopy, (uv+tile)*.5) : vec4(texture(tLeaf,vUv).rg,0.,1.);
    if(brushWeight>0.)leaf=mix(leaf,texture(tBrushLeaf,brushUv),brushWeight);
  }
  float a = leaf.g;
  // far off the sprays thin to nothing as their picture blurs: keep the crown whole
  float cut = mix(0.5, mix(.16,.095,uRealism), smoothstep(11.0,72.0,dist));
  if(vDab.w>1.5) cut=mix(.44,.268,smoothstep(16.,105.,dist));
  else cut=mix(cut,mix(.431,.23,smoothstep(9.,56.,dist)),uCastInk);
  if(vDab.x>.5)cut*=.82;
  a = clamp((a - cut) / max(fwidth(a), 1e-4) + 0.5, 0.0, 1.0);
  // (a barely covered pixel still writes its depth. Where an outline is
  // drawn from depth it can catch as a black speck, so ink keeps clean edges)
  if (a < mix(mix(0.04,0.26,uRealism),.42,uCastInk)) discard;
  vec3 N = normalize(vBall);
  vec3 V = normalize(uCamPos - vWorld);
  vec3 ink=vec3(0.);
  float cloud=vRand.w;
  float bronze=vDab.w==2.?vDab.b*smoothstep(.04,.87,uv.x):0.;
  if(uCastInk>0.){
    vec2 brush=leaf.rb/max(.08,leaf.g);
    float palm=step(1.5,vDab.w);
    // Against the sun a crown lights up where it is thin, round its rim.
    float back=max(0.,dot(-V,uSunDir)),thin=1.-abs(dot(N,V));
    float rim=back*back*back*mix(.24+.86*thin*thin,1.,palm);
    // Keep thin palm leaflets readable against the open sky.
    float over=mix(N.y,.63*N.y+.28,palm);
    // The gust shows as leaves flicked over to their paler side.
    float flick=vGust*(.5+.5*sin(uCanopyFlow.z*6.1+vRand.x*43.+6.*brush.y));
    float close=1.-smoothstep(1.67,4.32,dist);
    // Give a painted leaf seen from underneath a cool fold and a warm
    // edge. Its midrib and small veins come from the fine sprig atlas.
    float plane=close*(brush.y-.52)*(1.-palm);
    ink=leafWash(over,dot(N,uSunDir),cloud,vRand.z,vDye,
      brush.x+.06*(vRand.x-.5)+.17*flick+.86*plane,brush.y,rim,palm,vCoat,lampsAt(vWorld.xz,vWorld.y));
    float lip=smoothstep(.66,.959,brush.x+.176*plane);
    ink*=1.+close*(.37*lip+.25*plane-.183);
    ink+=close*lip*uSunColor*vec3(.156,.109,.007)*(.318+.682*cloud)*(1.-uSnow);
    ink=mix(ink,vec3(1.33,.89,.38)*ink.g,bronze*.84);
    ink=canopyDepth(ink,vWorld);
    if(uCastInk>=1.){
      outC=vec4(applyFog(ink,vWorld),min(a,plantMask()));
      return;
    }
  }
  if (uRealism > .99) {
    vec3 detail = sunLeaf(N,cloud,vRand.z,vRand.x,vDye,
      leaf.r/max(leaf.g,.08),leaf.b/max(leaf.g,.08),vCoat,vWorld);
    if(vDab.w>1.5) {
      vec3 blue=vec3(dot(detail,vec3(.22,.59,.19)))*vec3(.79,1.16,1.07);
      detail=mix(detail,blue,vDab.w>2.5?.64:.23);
      detail=mix(detail,vec3(1.27,.73,.28)*detail.g,bronze);
    }
    outC = vec4(applyFog(mix(detail,ink,uCastInk),vWorld),min(a,plantMask()));
    return;
  }
  // each clump is lit as a ball; each spray is a shade of its own, as brush marks are
  float tone = dot(N, uSunDir) * 0.5 + 0.5;
  // (from far off a crown is its lobes, not its leaves: the brush gets broader)
  float fine = mix(1.0, 0.25, smoothstep(14.0, 90.0, dist));
  tone = tone * mix(0.5, 1.0, vRand.z) + ((vRand.x - 0.5) * 0.36 + (leaf.r / max(leaf.g, 0.05) - 0.75) * 0.5) * fine;
  vec3 col = mix(vec3(0.014, 0.1, 0.1), vec3(0.035, 0.2, 0.12), smoothstep(0.3, 0.42, tone));
  col = mix(col, vec3(0.1, 0.36, 0.12), smoothstep(0.56, 0.68, tone));
  col = mix(col, vec3(0.3, 0.56, 0.15), smoothstep(0.84, 0.92, tone));
  // a spray in flower: its own colour, in the same lights and darks
  col = mix(col, vCoat.rgb * mix(0.4, 1.0, smoothstep(0.36, 0.8, tone)), vCoat.a);
  vec3 light = uSkyColor * 0.9 + uSunColor * (0.2 + 0.16 * smoothstep(0.5, 0.9, tone)) * mix(0.45, 1.0, clamp((cloud - 0.5) * 2.0, 0.0, 1.0));
  // seen against the sun, leaves glow
  float through = pow(max(dot(-V, uSunDir), 0.0), 2.0);
  col = col * (light + lampsAt(vWorld.xz, vWorld.y) * 0.6) + vec3(0.3, 0.5, 0.05) * uSunColor * through * (0.05 + 0.24 * vRand.x * vRand.x);
  if (uRealism > 0.0) col = mix(col,sunLeaf(N,cloud,vRand.z,vRand.x,vDye,leaf.r/max(leaf.g,.08),leaf.b/max(leaf.g,.08),vCoat,vWorld),uRealism);
  outC = vec4(applyFog(mix(col,ink,uCastInk), vWorld), min(a,plantMask()));
}
`;

const coreFragment = /* glsl */ `
${COMMON}
layout(location = 0) out vec4 outC;
in vec2 vUv;
in vec3 vWorld;
in vec3 vBall;
in vec4 vRand;
in float vGust;
in vec3 vFace;
flat in vec2 vTurn;
flat in float vDye;
flat in vec4 vCoat;
in vec3 vBranch;
uniform sampler2D tLeaf,tCanopy,tCanopyPaint;
${LEAF_LIGHTING}
${paintedCanopy}
void main() {
  vec3 N = normalize(vBall);
  // not a solid: a shell of leaves, cut from the same sprays, that you see into
  if (!gl_FrontFacing) N = -N;
  if(uCastInk<1.){
    // Project from the original local face. Bending light normals must
    // never move leaf tips across a branch or smear the silhouette.
    vec3 w=abs(vFace);
    vec2 uv=w.y>max(w.x,w.z)?vBranch.xz:w.x>w.z?vBranch.zy:vBranch.xy;
    vec2 patchUv=uv*.86+vRand.y*7.;
    if(uRealism>.45){
      vec3 data=textureGrad(tCanopy,.5*fract(patchUv),.5*dFdx(patchUv),.5*dFdy(patchUv)).rgb;
      if(data.g<.185*(1.-uCastInk))discard;
      if(uRealism>.99&&uCastInk<=0.){
        vec2 blade=data.rb/max(data.g,.08);
        vec3 leaf=sunLeaf(N,vRand.w,vRand.z*.84,vRand.x,vDye,
          .85*blade.x,blade.y,vCoat,vWorld);
        outC=vec4(applyFog(leaf*.88,vWorld),plantMask());
        return;
      }
    }else if(texture(tLeaf,patchUv).g<.39*(1.-uCastInk))discard;
  }
  float cloud = vRand.w;
  vec3 ink=vec3(0.);
  if(uCastInk>0.){
    // Heads of leaf a hand or two across, laid on from three sides in the
    // tree's own space, so the wind carries them with the branch. A gust
    // drags them a few centimetres over the bough, and the leaves rustle.
    vec3 q=vBranch*.5+vec3(uWind.x,0.,uWind.y)*(.035*vGust);
    vec3 k=abs(normalize(vFace));
    k*=k;
    k*=k;
    k/=k.x+k.y+k.z;
    vec4 px=texture(tCanopyPaint,q.zy+vec2(.31,.17));
    vec4 py=texture(tCanopyPaint,q.xz);
    vec4 pz=texture(tCanopyPaint,q.xy+vec2(.57,.39));
    vec2 puff=px.rg*k.x+py.rg*k.y+pz.rg*k.z;
    vec2 ax=px.ba*2.-1.,ay=py.ba*2.-1.,az=pz.ba*2.-1.;
    vec3 lean=vec3(ay.x*k.y+az.x*k.z,ax.y*k.x+az.y*k.z,ax.x*k.x+ay.y*k.y);
    lean=vec3(vTurn.x*lean.x-vTurn.y*lean.z,lean.y,vTurn.y*lean.x+vTurn.x*lean.z);
    vec3 V=normalize(uCamPos-vWorld);
    float back=max(0.,dot(-V,uSunDir)),thin=1.-abs(dot(N,V));
    float rim=back*back*back*(.14+.70*thin*thin);
    // Every head turns its own cheek to the light and shades its neighbour.
    vec3 cheek=normalize(N+.86*lean);
    ink=leafWash(cheek.y,dot(cheek,uSunDir),cloud,min(1.,.95*vRand.z*(.66+.5*puff.r)),vDye,
      .045+.42*puff.r+.33*puff.g+.09*vGust,.3+.4*puff.g,rim,.0,vCoat,lampsAt(vWorld.xz,vWorld.y));
    ink=canopyDepth(ink*(.80+.25*puff.r),vWorld);
    if(uCastInk>=1.){
      outC=vec4(applyFog(ink,vWorld),plantMask());
      return;
    }
  }
  float n = texture(tNoise, vWorld.xz * 0.9 + vWorld.y * 0.37).r;
  // lit as the sprays on it are, a tone deeper: it is the inside of the crown
  float tone = dot(N, uSunDir) * 0.5 + 0.5;
  tone = tone * mix(0.5, 1.0, vRand.z) + (n - 0.5) * 0.36 - 0.04;
  vec3 col = mix(vec3(0.014, 0.1, 0.1), vec3(0.035, 0.19, 0.115), smoothstep(0.3, 0.42, tone));
  col = mix(col, vec3(0.09, 0.33, 0.11), smoothstep(0.58, 0.7, tone));
  col *= uSkyColor * 0.9 + uSunColor * (0.2 + 0.14 * smoothstep(0.5, 0.9, tone)) * mix(0.45, 1.0, clamp((cloud - 0.5) * 2.0, 0.0, 1.0)) + lampsAt(vWorld.xz, vWorld.y) * 0.6;
  if (uRealism > 0.0 && uCastInk<1.) col = mix(col,sunLeaf(N,cloud,vRand.z*.87,vRand.x,vDye,n,.35,vCoat,vWorld)*.84,uRealism);
  if(uCastInk>0.)col=mix(col,ink,uCastInk);
  outC = vec4(applyFog(col, vWorld), plantMask());
}
`;

const woodVertex = /* glsl */ `
${COMMON}
${CANOPY_WIND}
${growthGLSL}
in vec2 aBark;
in vec3 aWood; // bark lightness and leaf phase at free tips
in float aWash;  // how many metres of a tree's foot are limewashed, as roadside trees in India are (below 0: with a red band at the ground)
out vec3 vWorld;
out vec3 vNormal;
out vec2 vBark;
out vec3 vPale;
out vec2 vStem;
void main() {
  mat4 m = instanceMatrix;
  float age=aGrowth.z;
  vec4 w=m*vec4(growPoint(position),1.);
  float gust=gustAt(m[3].xz);
  vec2 response=stemResponse(aGrowth.w/m[1].y,age);
  w.xz+=stemBend(m[3].xz,w.y,gust,response);
  vNormal=normalize(mat3(m)*normal);
  if(aWood.y>0.){
    float sway;
    w.xyz+=branchWind(m[3].xz,vNormal,aWood.yz,w.y,gust,response,sway);
    w.xyz+=canopyContact(w.xyz);
  }
  vWorld=w.xyz;
  vBark=aBark;
  vStem=vec2(position.y,age);
  // (the wash goes up the bole to chest height, whatever size the tree was grown)
  float up = position.y * length(instanceMatrix[1].xyz);
  vPale = vec3(aWood.x, aWash != 0.0 ? up / abs(aWash) : 99.0, aWash < 0.0 ? up : 99.0);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const woodFragment = /* glsl */ `
${COMMON}
layout(location = 0) out vec4 outC;
in vec3 vWorld;
in vec3 vNormal;
in vec2 vBark;
uniform sampler2D tBark;
in vec3 vPale;
in vec2 vStem;
${paintedBark}
void main() {
  vec3 N = normalize(vNormal);
  vec3 face=N;
  // bark in long strokes, greyer in places, green with moss where it faces up or away from the sun
  vec2 timber=vBark+vec2(vStem.y,.59*vStem.y);
  float stroke=texture(tNoise,timber*vec2(3.,.156)).r;
  float patchy=texture(tNoise,timber*vec2(1.,.17)+.33).g;
  vec3 col = mix(vec3(0.085, 0.062, 0.05), vec3(0.2, 0.16, 0.125), smoothstep(0.3, 0.7, stroke));
  col = mix(col, vec3(0.24, 0.23, 0.2), smoothstep(0.55, 0.75, patchy) * 0.6);
  float moss = smoothstep(0.45, 0.7, patchy * 0.6 + N.y * 0.5 - dot(N, uSunDir) * 0.2 + 0.25) * 0.75;
  col = mix(col, vec3(0.06, 0.13, 0.035), moss);
  float groove = 1.0;
  if(uRealism > 0.0 && uCastInk<1.) {
    vec2 grainUV=timber*vec2(2.,.61)+vec2(.044*patchy,.098*stroke);
    vec3 detail=texture(tBark,grainUV).rgb;
    // Follow the grain around a tilted limb. Recover its circumferential
    // tangent from the existing UVs, including on the sloping buttresses.
    vec3 across=cross(dFdy(vWorld),N)*dFdx(vBark.x)+cross(N,dFdx(vWorld))*dFdy(vBark.x);
    across*=inversesqrt(max(1.e-18,dot(across,across)));
    vec3 along=cross(N,across);
    float relief=.56+.67*vStem.y;
    N=normalize(N+(across*(detail.g-.5)+along*(detail.b-.5))*(1.48*relief*uRealism));
    groove=mix(1.,clamp(detail.r*detail.r*2.48,.18,1.74),relief);
    float fresh=smoothstep(.23,.74,.52*patchy+.31*stroke+.17*vStem.y);
    vec3 bark=mix(vec3(.092,.061,.039),vec3(.225,.181,.137),fresh)*groove;
    float lichen=smoothstep(.59,.74,.53*patchy+.26*stroke+.21*detail.r);
    bark=mix(bark,vec3(.208,.205,.14)*(.64+.38*groove),lichen*(.21+.49*vStem.y));
    // Moss sits in the roughest grooves at the shaded foot of the trunk.
    bark=mix(bark,vec3(.043,.069,.011)*(.57+.68*groove),moss*(1.-smoothstep(.08,.79,vWorld.y)));
    col=mix(col,bark,uRealism);
  }
  // pale bark, and the lime on a roadside tree's foot, its top edge brushed unevenly
  vec3 lightBark = vec3(.28,.238,.183)*(.46+.54*groove)*(.55+.65*patchy);
  col = mix(col,mix(vec3(.5,.48,.43),lightBark,uRealism),vPale.x);
  // The two tall pale stems have different surfaces. The plantation
  // sheds bark in vertical patches. Royal palms have smooth grey leaf
  // scars and a green sheath below the fronds.
  if(uRealism>.0 && uCastInk<1. && vPale.x>.52) {
    float age=vStem.y;
    float grain=texture(tNoise,vBark*vec2(3.0,.25)+age).g;
    vec3 natural;
    if(vPale.x>.82) {
      float along=vStem.x*(5.83+1.72*age)+patchy*.48+grain*.12;
      float band=abs(fract(along)-.5);
      float aa=max(.015,fwidth(along)*.32);
      float scar=(1.-smoothstep(.025,.115+aa,band))*(1.-smoothstep(.18,.78,aa));
      float sheath=smoothstep(8.45,8.56,vStem.x+.59*age-.23*grain);
      vec3 grey=mix(vec3(.192,.186,.171),vec3(.391,.394,.382),age)*(.94+.16*grain-.34*scar+.092*sin(along*6.283)*(1.-smoothstep(.12,.35,aa)));
      natural=mix(grey,vec3(.049,.089,.017)*(.58+.79*grain),sheath);
      groove=.83+.23*grain;
    } else {
      // The older surface lifts off the gum in long, irregular plates.
      // Keep the exposed wood smooth and leave darker bark at the roots.
      float peel=.63*patchy+.32*grain+.16*age-.13*stroke;
      float line=max(.019,fwidth(peel)*.92);
      float plate=smoothstep(.434-line,.434+line,peel);
      float ridge=1.-smoothstep(.006,.017+line,abs(peel-.434));
      float clean=smoothstep(.1,1.15,vWorld.y+.55*grain-.26*age);
      vec3 fresh=mix(vec3(.229,.174,.12),vec3(.386,.365,.32),.33+.65*age);
      vec3 old=vec3(.119,.105,.079)*(.53+.63*groove+.26*stroke);
      natural=mix(old,fresh*(.74+.31*grain+.15*groove),plate*(.23+.77*clean));
      natural*=1.-.19*ridge;
    }
    col=mix(col,natural,uRealism);
  }
  float edge=vPale.y+.114*(patchy-.5)+.059*(stroke-.5)+.046*(groove-.75);
  float cover=1.-smoothstep(.976,1.015,edge);
  float chalk=.72+.27*clamp(groove,.18,1.25);
  vec3 lime=mix(vec3(.78,.76,.7),vec3(.72,.674,.579)*chalk,uRealism);
  col=mix(col,lime*(.86+.28*stroke),cover);
  col = mix(col, vec3(0.36, 0.085, 0.05) * (0.86 + 0.28 * stroke), 1.0 - smoothstep(0.26, 0.3, vPale.z + 0.04 * patchy));
  col *= mix(1.0,(.66+.31*groove)*(.72+.28*smoothstep(0.0,.39,vWorld.y)),uRealism);
  col = mix(col,vec3(.66,.72,.78),uSnow*smoothstep(.15,.82,N.y));
  col *= 1.0-.25*uWet;
  // it stands in its own shade: light reaches it in spots
  vec2 q=sunFoot(vWorld),bend;
  float dapple=texture(tNoise,dapplePoint(q,bend)*.353).g;
  vec3 c=vec3(0.);
  if(uCastInk<1.){
    // Project the dapple on the same ray as the ground. Its movement
    // follows wind, leaving the grain and weathering fixed to the wood.
    vec4 shade=texture(tShade,extentUv(q));
    float light=1.-smoothstep(vWorld.y+.45,vWorld.y+1.1,shade.b*64.);
    float spot=smoothstep(.463,.646,dapple+.067*bend.y);
    float sun=light*max(0.,dot(N,uSunDir)*.89+.11)*(1.-shade.r*(.944-.877*spot));
    vec3 sky=mix(uBounceColor*2.,uSkyColor,N.y*.42+.5);
    c=col*(uSunColor*sun*(.764+.409*spot)+sky*(.77+.133*stroke)+lampsAt(vWorld.xz,vWorld.y,N));
    float bounce=uRealism*(1.-.8*smoothstep(.23,.48,vPale.x));
    c+=bounce*col*(uSkyColor*.127+uBounceColor*.62)*(1.-cover);
  }
  if(uCastInk>0.){
    float ring=0.;
    if(vPale.x>.82){
      float row=vStem.x*(5.83+1.72*vStem.y)+.28*patchy;
      float aa=fwidth(row);
      ring=(1.-smoothstep(.04,.11+.32*aa,abs(fract(row)-.5)))*(1.-smoothstep(.21,1.,aa));
    }
    float band=1.-smoothstep(.26,.30,vPale.z+.04*patchy);
    float dap=smoothstep(.457,.547,dapple+.067*bend.y);
    float flecks=texture(tNoise,timber*vec2(11.,.82)).g;
    float paintedCover=1.-smoothstep(.986,1.019,vPale.y+.124*(patchy-.5)+.086*(stroke-.5)+.058*(flecks-.5));
    vec3 ink=barkWash(dot(face,uSunDir),vPale.x,vStem.y,stroke,patchy,paintedCover,band,
      ring,moss,dap,lampsAt(vWorld.xz,vWorld.y,face));
    ink=mix(ink,vec3(.66,.72,.78)*uSkyColor,uSnow*smoothstep(.15,.82,face.y));
    c=mix(c,ink,uCastInk);
  }
  outC = vec4(applyFog(c, vWorld), 1.0);
}
`;

/** Where the trees stand: [x, z, kind, scale, turn]. Kind 0 is the great tree. */
function plant() {
  const random = mulberry(20);
  const trees = [[TREE[0], TREE[1], 0, 1, 2.4]];
  const clear = (x, z, gap) => {
    if (tarnDistance(x, z) < 1.75 || pathDistance(x, z) < 6) return false;
    for (const t of trees) if (Math.hypot(t[0] - x, t[1] - z) < gap * (t[2] === 0 ? 5 : 1)) return false;
    return true;
  };
  /**
   * A copse: n trees packed round (u, v) so their crowns run together into one mass, longer one way than the other,
   * big trees in its middle and small ones at its edge.
   */
  const copse = (u, v, n, spread) => {
    const turn = random() * TAU;
    const long = 1.3 + 0.9 * random();
    let tries = 0;
    for (let i = 0; i < n && tries < n * 40; tries++) {
      const a = random() * TAU;
      const d = random() ** 0.7;
      const du = Math.cos(a) * d * spread * long;
      const dv = (Math.sin(a) * d * spread) / long;
      const [x, z] = fromValley(u + du * Math.cos(turn) - dv * Math.sin(turn), v + du * Math.sin(turn) + dv * Math.cos(turn));
      if (Math.hypot(x, z) > 596 || !clear(x, z, 4.4)) continue;
      trees.push([x, z, 1 + Math.floor(random() * 3), (1.95 - 1.05 * d) * (0.75 + 0.5 * random()), random() * TAU]);
      i++;
    }
  };
  /** One big tree standing alone. */
  const lone = (u, v) => {
    const [x, z] = fromValley(u, v);
    if (clear(x, z, 9)) trees.push([x, z, 1 + Math.floor(random() * 3), 1.9 + 0.5 * random(), random() * TAU]);
  };
  // Trees stand together, and the meadow lies open between them. Copses on the slopes either side and behind the
  // start, a few down on the valley floor round the tarn,
  // (two of them stand either side of the view from the start, dark against the valley, as a painter frames one)
  copse(118, -104, 8, 15);
  copse(72, 70, 7, 13);
  copse(150, -245, 12, 26);
  copse(75, 228, 10, 24);
  copse(-165, 50, 16, 34);
  copse(340, -262, 12, 26);
  copse(300, 286, 10, 24);
  copse(-70, -228, 9, 22);
  copse(505, 100, 9, 20);
  copse(548, -40, 9, 20);
  copse(476, -176, 7, 16);
  copse(290, -130, 8, 17);
  copse(300, 150, 6, 13);
  copse(170, 70, 5, 10);
  copse(440, 185, 6, 14);
  // a few big ones alone, where the eye wants one,
  lone(232, 98);
  lone(125, -62);
  lone(400, -112);
  lone(346, -36);
  lone(520, 30);
  // and the valley's rim, wooded, so the walk ends among trees
  for (let k = 0; k < 12; k++) {
    const a = random() * TAU;
    copse((455 + 95 * random()) * Math.cos(a), (455 + 95 * random()) * Math.sin(a), 5 + Math.floor(random() * 9), 16 + 14 * random());
  }
  return trees;
}

/**
 * @param options.cards 0 to 1, the share of leaf sprays drawn
 * @param options.list another place's trees, in place of the valley's: [x, z, kind, scale, turn] each, kind 0 the
 * great tree, 1 to 3 trees, 4 to 6 the same seen far off, 7 and 8 bushes. options.groundAt that place's ground.
 * A sixth number in a tree of the list limewashes its foot that many metres up (1, or so), and below 0 the same
 * with a band of red oxide at the ground.
 * @param options.kinds that place's own kinds of tree, numbered from 9 on: each growTree's options with a `seed`,
 * and `far: true` for one that is only ever seen far off (it throws no shade).
 * @param options.lod { near, far } in metres, for a place with trees by the thousand: a tree nearer the eye than
 * `near` is drawn whole, one beyond it of less, one beyond `far` of least (growTree's o.coarse), and one the eye
 * cannot see is not drawn at all. `lod.gone`, where there is one, is a distance beyond which no tree is drawn
 * while the eye is near the ground (from high above, as a map is seen, all are). Then `see(camera)` must be called before the trees are drawn by any eye, and
 * `casters` is every tree whole and in its place, never drawn: what throws their shade is made from it.
 */
export function createTrees(field, { cards = 1, list = null, groundAt = heightAt, kinds: more = [], lod = null } = {}) {
  const campusOnly = list && list.every((tree)=>tree[2]>=9);
  // The indexed campus list starts at 9. Keep the indices without growing
  // the valley's unused giant oak, roadside trees and bushes.
  const kinds = campusOnly ? new Array(7) : [
    growTree(11, { trunk: 3.6, girth: 0.92, crown: 11.5, rise: 12.5, limbs: 6, clump: 2.7, fill: 26, cards: Math.round(92 * cards), spray: 1.05 }),
    growTree(23, { trunk: 2.6, girth: 0.42, crown: 5.6, rise: 8.2, limbs: 4, clump: 1.9, fill: 9, cards: Math.round(48 * cards), spray: 1.15 }),
    growTree(37, { trunk: 3.3, girth: 0.36, crown: 4.6, rise: 9.6, limbs: 4, clump: 1.7, fill: 10, cards: Math.round(48 * cards), spray: 1.1 }),
    growTree(51, { trunk: 2.2, girth: 0.5, crown: 6.6, rise: 7.2, limbs: 5, clump: 2.1, fill: 8, cards: Math.round(48 * cards), spray: 1.15 }),
  ];
  const trees = list ?? plant();
  // past the walk: the same trees, drawn with a third of the sprays, each bigger
  if (!campusOnly) for (let k = 1; k <= 3; k++) {
    const seed = [0, 23, 37, 51][k];
    const o = [null, { trunk: 2.6, girth: 0.42, crown: 5.6, rise: 8.2, limbs: 4, clump: 1.9, fill: 9 }, { trunk: 3.3, girth: 0.36, crown: 4.6, rise: 9.6, limbs: 4, clump: 1.7, fill: 10 }, { trunk: 2.2, girth: 0.5, crown: 6.6, rise: 7.2, limbs: 5, clump: 2.1, fill: 8 }][k];
    kinds.push(growTree(seed, { ...o, cards: 22, spray: 1.85 }));
  }
  if (!list) {
    const random = mulberry(808);
    const [dx, dz] = [0.6, 0.8];
    let made = 0;
    for (let g = 0; g < 34 && made < 330; g++) {
      // woods and spinneys out on the plain and up the valley's sides
      const u = -700 + 1900 * random();
      const v = (random() - 0.5) * 2200;
      const n = 4 + Math.floor(random() * 13);
      const spread = 7 + n * 1.7;
      for (let i = 0; i < n; i++) {
        const a = random() * TAU;
        const d = spread * random() ** 0.7;
        const x = (u + Math.cos(a) * d) * dx - (v + Math.sin(a) * d) * dz;
        const z = (u + Math.cos(a) * d) * dz + (v + Math.sin(a) * d) * dx;
        if (Math.hypot(x, z) < 640 || Math.hypot(x, z) > 1250 || riverDistance(x, z) < 26) continue;
        trees.push([x, z, 4 + Math.floor(random() * 3), 0.9 + 0.9 * random() ** 1.5, random() * TAU]);
        made++;
      }
    }
  }
  // bushes: the same leaves in low mounds, among the stones, beside the path and round the tarn
  const BUSH = kinds.length;
  if(campusOnly) kinds.length = 9;
  else kinds.push(
    growTree(71, { trunk: 0.25, girth: 0.07, crown: 1.5, rise: 1.9, limbs: 3, clump: 0.8, fill: 7, cards: Math.round(30 * cards), spray: 0.62 }),
    growTree(83, { trunk: 0.2, girth: 0.06, crown: 2.1, rise: 1.5, limbs: 4, clump: 0.85, fill: 8, cards: Math.round(30 * cards), spray: 0.62 }),
  );
  if (!list) {
    const random = mulberry(313);
    const bush = (x, z, scale) => {
      if (pathDistance(x, z) < 2.4 || tarnDistance(x, z) < 0.9) return;
      if (Math.hypot(x - TREE[0], z - TREE[1]) < 9) return;
      trees.push([x, z, BUSH + (random() < 0.5 ? 0 : 1), scale, random() * TAU]);
    };
    const spots = [
      [22, 18], [52, -18], [98, 28], [134, -72], [178, -30], [220, 44], [268, -86], [306, 28], [358, 68], [398, -22],
      [-22, -48], [68, 68], [42, -64], [336, -34], [252, 126], [150, 16], [84, -40], [196, 84], [286, -30], [20, -30],
    ];
    for (const [u, v] of spots) {
      const n = 1 + Math.floor(random() * 4);
      for (let i = 0; i < n; i++) {
        const a = random() * TAU;
        const d = 1 + 5 * random();
        const [x, z] = fromValley(u + Math.cos(a) * d, v + Math.sin(a) * d);
        bush(x, z, 0.6 + 0.9 * random());
      }
    }
    // round the tarn, on its bank
    for (let tries = 0, made = 0; tries < 600 && made < 16; tries++) {
      const x = TARN.at[0] + (random() - 0.5) * TARN.rx * 3;
      const z = TARN.at[1] + (random() - 0.5) * TARN.rx * 3;
      const t = tarnDistance(x, z);
      if (t < 0.93 || t > 1.16) continue;
      bush(x, z, 0.6 + 0.8 * random());
      made++;
    }
    // at the feet of the copses, where they hide the trunks
    for (const t of trees.slice()) {
      if (t[2] < 1 || t[2] > 3 || random() > 0.5) continue;
      const a = random() * TAU;
      const d = 2.5 + 3.5 * random();
      bush(t[0] + Math.cos(a) * d, t[1] + Math.sin(a) * d, 0.6 + 0.8 * random());
    }
    // thickets: bushes run together into masses, longer one way than the other, with open grass between
    const thickets = [
      [250, -60, 14, 15], [330, 112, 12, 13], [382, -150, 16, 17], [472, 44, 12, 13], [204, 150, 10, 11], [524, -92, 14, 15], [162, -152, 10, 11],
      [432, 222, 12, 13], [292, -232, 10, 11], [562, 152, 12, 13], [352, 12, 8, 8], [452, -232, 10, 11], [232, 62, 8, 8], [584, -12, 10, 10],
      [140, 212, 9, 10], [402, 300, 10, 11], [498, -300, 10, 11], [310, -20, 6, 7],
    ];
    for (const [u, v, n, spread] of thickets) {
      const turn = random() * TAU;
      const long = 1.4 + random();
      for (let i = 0; i < n; i++) {
        const a = random() * TAU;
        const d = Math.sqrt(random());
        const du = Math.cos(a) * d * spread * long;
        const dv = (Math.sin(a) * d * spread) / long;
        const [x, z] = fromValley(u + du * Math.cos(turn) - dv * Math.sin(turn), v + du * Math.sin(turn) + dv * Math.cos(turn));
        bush(x, z, (1.5 - 0.7 * d) * (0.6 + 0.5 * random()));
      }
    }
    // and rows of them wandering across the meadow, old field edges, with gaps
    for (let k = 0; k < 10; k++) {
      const u0 = 170 + 400 * random();
      const v0 = -270 + 540 * random();
      const way = Math.PI / 2 + (random() - 0.5) * 1.3;
      const length = 70 + 90 * random();
      for (let s = -length / 2; s < length / 2; s += 2.6 + 2.6 * random()) {
        if (Math.sin(s / 15 + k * 2.1) > 0.7) continue;
        const bend = 7 * Math.sin(s / 26 + k);
        const [x, z] = fromValley(u0 + Math.cos(way) * s - Math.sin(way) * bend, v0 + Math.sin(way) * s + Math.cos(way) * bend);
        bush(x, z, 0.55 + 0.6 * random());
      }
    }
    // and a few out on the open meadow, in twos and threes
    for (let k = 0; k < 24; k++) {
      const a = random() * TAU;
      const r = 90 + 500 * Math.sqrt(random());
      const n = 1 + Math.floor(random() * 3.5);
      for (let i = 0; i < n; i++) bush(Math.cos(a) * r + (random() - 0.5) * 9, Math.sin(a) * r + (random() - 0.5) * 9, 0.5 + 0.9 * random());
    }
  }
  const lite=!!lod?.lite||cards<.7;
  for (const { seed, ...o } of more) kinds.push(Object.assign(growTree(seed, { ...o, fine: !!lod && !lite && !o.far, cards: Math.max(1, Math.round(o.cards * (o.far ? 1 : cards))) }), { far: o.far }));
  const group = new THREE.Group();
  const uBrushLag=brushTrail(field.uniforms);
  const leafMaterial = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    defines: { CARD: 1 },
    vertexShader: leafVertex,
    fragmentShader: foreground(leafFragment,{canopy:true,spraySeed:'vRand.x'}),
    uniforms: { ...field.uniforms, uBrushLag, tLeaf: { value: leafTexture() }, tCanopy: { value: foliageAtlas(lite) },
      tBrushLeaf:{value:paintedSprays(lite)} },
    side: THREE.DoubleSide,
    alphaToCoverage: true,
  });
  field.uniforms.tCanopy=leafMaterial.uniforms.tCanopy;
  const woodMaterial = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: woodVertex, fragmentShader: foreground(woodFragment,{canopy:true}), uniforms: { ...field.uniforms, uBrushLag, tBark:{value:barkTexture()} } });
  const coreMaterial = new THREE.ShaderMaterial({
    glslVersion:THREE.GLSL3, vertexShader:leafVertex, fragmentShader:foreground(coreFragment,{canopy:true,spraySeed:'vRand.x'}),
    uniforms:{...field.uniforms,uBrushLag,tLeaf:leafMaterial.uniforms.tLeaf,tCanopyPaint:{value:canopyPaint(!!lod?.lite)}},
    side:THREE.DoubleSide
  });
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new V3(0, 1, 0);
  const casters = new THREE.Group();
  const sets = [];
  const plans=planGrowth(trees,kinds);
  const distant=campusOnly&&lod?crownMaterial(field):null;
  kinds.forEach((kind, k) => {
    const mine = trees.filter((t) => t[2] === k);
    if (!mine.length) return;
    const leaves = new THREE.InstancedMesh(kind.leaves, leafMaterial, mine.length);
    const wood = new THREE.InstancedMesh(kind.wood, woodMaterial, mine.length);
    const core = new THREE.InstancedMesh(kind.core, coreMaterial, mine.length);
    // (a palm has no clumps, and so no dark heart to draw)
    core.visible = kind.core.attributes.position.count > 0;
    const wash = new Float32Array(mine.length);
    const plan=plans[k];
    const traits=new Uint32Array(plan.buffer);
    wood.userData.traits=leaves.userData.traits=traits;
    const tall=kind.o.name==='eucalyptus'||kind.o.name==='eucalyptusFar';
    mine.forEach(([x, z, , scale, turn, washed], i) => {
      q.setFromAxisAngle(up, turn);
      const height=tall?(.91+.18*Math.abs(Math.sin(x*.691+z*3.41))):(.94+.03*((i*7)%5));
      matrix.compose(new V3(x, groundAt(x, z), z), q, new V3(scale,scale*height,scale));
      // Only the upright basis changes. Every LOD, reflection and
      // shadow therefore agrees at the surveyed foot of each stem.
      if(tall) {
        const sway=scale*.052*Math.sin(x*3.97+z*7.31);
        matrix.elements[4]=sway*Math.cos(x+.41*turn);
        matrix.elements[6]=sway*Math.sin(x+.41*turn);
      }
      leaves.setMatrixAt(i, matrix);
      wood.setMatrixAt(i, matrix);
      core.setMatrixAt(i, matrix);
      wash[i] = washed || 0;
    });
    // (each kind's wood is its own, so this is that kind's trees and no others')
    kind.wood.setAttribute('aWash', new THREE.InstancedBufferAttribute(wash, 1));
    leaves.frustumCulled = wood.frustumCulled = core.frustumCulled = false;
    if (!lod){
      const fixed=treeStream(mine.length,false);
      fixed.words.set(traits);
      for(const mesh of [wood,core,leaves])fixed.bind(mesh.geometry);
      group.add(wood,core,leaves);
      return;
    }
    casters.add(wood, core, leaves);
    // the same trees as three makings each, and a list for each of those that are drawn so this frame
    const n = mine.length;
    const round = new Float32Array(n * 4); // each tree's middle, and how far from it any of it reaches
    mine.forEach(([x, z, , scale], i) => {
      const m=wood.instanceMatrix.array,k=16*i,h=kind.height*.5;
      round.set([x+h*m[k+4],m[k+13]+h*m[k+5],z+h*m[k+6],Math.hypot(kind.crown,h*1.1)*scale*1.1],i*4);
    });
    const crown=distant?crownGeometry(kind):null;
    const useCrown=crown&&!kind.o.fronds;
    const levels = [kind, growTree(kind.seed, { ...kind.o, coarse: 1 }), useCrown?null:growTree(kind.seed, { ...kind.o, coarse: 2 })].map((made) => {
      const matrices = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16).setUsage(THREE.DynamicDrawUsage);
      const washes = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
      const profiles=treeStream(n);
      if(!made) {
        const mesh=new THREE.InstancedMesh(profiles.bind(crown),distant,0);
        mesh.instanceMatrix=matrices;
        mesh.frustumCulled=false;
        mesh.renderOrder=2;
        group.add(mesh);
        return {matrices,washes,profiles,meshes:[mesh]};
      }
      // (the whole tree's wood is the casters' too, with its own wash: this is the same wood under another list)
      const woodOf = new THREE.BufferGeometry().setIndex(made.wood.index);
      for (const [name, attribute] of Object.entries(made.wood.attributes)) if (name !== 'aWash') woodOf.setAttribute(name, attribute);
      woodOf.setAttribute('aWash', washes);
      const meshes = [new THREE.InstancedMesh(woodOf, woodMaterial, 0), new THREE.InstancedMesh(made.near ?? made.core, coreMaterial, 0), new THREE.InstancedMesh(made.leaves, leafMaterial, 0)];
      // The trunk, dense inner canopy and opaque buildings can reject
      // hidden pixels before the more expensive cutout leaf shaders.
      meshes[2].renderOrder=1;
      for (const mesh of meshes) {
        profiles.bind(mesh.geometry);
        mesh.instanceMatrix = matrices;
        mesh.frustumCulled = false;
      }
      group.add(...meshes);
      return { matrices, washes, profiles, meshes };
    });
    // The trees themselves are static. Only upload the part of an
    // instance list that actually changed when the camera or LOD moved.
    for(const level of levels)level.ids=new Uint32Array(n);
    // Allow for sprays reaching past the nominal crown without making
    // the stem or the detail transitions any larger.
    const padding=kind.o.name==='gulmohar'?1.16:kind.o.name==='mastTrim'?1.24:1;
    sets.push({ n, all: wood.instanceMatrix.array, traits, wash, round, padding, levels, crown, was: new Uint8Array(n).fill(9) });
  });

  const see=lod?createTreeCuller(sets,lod):null;

  // ---- their shade on the ground ----
  const RES = 1024;
  const data = new Uint8Array(RES * RES);
  const shade = new THREE.DataTexture(data, RES, RES, THREE.RedFormat, THREE.UnsignedByteType);
  shade.minFilter = shade.magFilter = THREE.LinearFilter;
  shade.unpackAlignment = 1;
  const extentMin = field.uniforms.uExtentMin.value;
  const extent = 1 / field.uniforms.uExtentInv.value;
  field.uniforms.tShade.value = shade;

  const made = {
    group,
    trees,
    canopy:leafMaterial.uniforms.tCanopy.value,
    brushLeaf:leafMaterial.uniforms.tBrushLeaf.value,
    ...(lod ? { see, casters } : {}),
    ...(distant ? { reflection: include=>reflectedTrees(sets,distant,include) } : {}),
    /** Lays every crown's shadow on the ground for this sun. Call when the hour changes. */
    cast(sunDir) {
      data.fill(0);
      lay(data, sunDir, 0, trees.length);
      shade.needsUpdate = true;
      slow = null;
    },
    /**
     * The same for a light that moves slowly, as time going by makes: call it every frame with the light as it is.
     * It lays a new shade on a sheet of its own, a few trees a call (`ms` of work), shows it whole when it is done
     * and begins the next, so the shade follows the light a few seconds behind and no frame waits for it.
     */
    castSlowly(sunDir, ms = 2) {
      slow ??= { dir: sunDir.clone(), at: 0, sheet: new Uint8Array(RES * RES) };
      const until = performance.now() + ms;
      while (slow.at < trees.length && performance.now() < until) {
        lay(slow.sheet, slow.dir, slow.at, Math.min(trees.length, slow.at + 64));
        slow.at += 64;
      }
      if (slow.at < trees.length) return;
      data.set(slow.sheet);
      shade.needsUpdate = true;
      slow.sheet.fill(0);
      slow.at = 0;
      slow.dir.copy(sunDir);
    },
  };

  let slow = null;
  /** The shadows of the trees from one to another of the list, onto a sheet. */
  function lay(data, sunDir, from, to) {
    const flat = Math.hypot(sunDir.x, sunDir.z) || 1e-3;
    const sx = sunDir.x / flat;
    const sz = sunDir.z / flat;
    const slope = flat / Math.max(sunDir.y, 0.12); // metres of shadow to a metre of height
    const texel = extent / RES;
    for (let t = from; t < to; t++) {
      const [x, z, k, scale] = trees[t];
      if ((k > 3 && k < BUSH) || kinds[k].far) continue;
      const kind = kinds[k];
      const r = kind.crown * scale * 1.02;
      const long = Math.hypot(r, kind.height * 0.28 * scale * slope);
      const cx = x - sx * kind.crownY * scale * slope;
      const cz = z - sz * kind.crownY * scale * slope;
      const reach = long + 2;
      const i0 = Math.max(0, Math.floor((cx - reach - extentMin.x) / texel));
      const i1 = Math.min(RES - 1, Math.ceil((cx + reach - extentMin.x) / texel));
      const j0 = Math.max(0, Math.floor((cz - reach - extentMin.y) / texel));
      const j1 = Math.min(RES - 1, Math.ceil((cz + reach - extentMin.y) / texel));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const dx = extentMin.x + (i + 0.5) * texel - cx;
          const dz = extentMin.y + (j + 0.5) * texel - cz;
          // stretched along the sun's line
          const al = (dx * sx + dz * sz) / long;
          const ac = (-dx * sz + dz * sx) / r;
          const d = Math.hypot(al, ac);
          if (d >= 1.08) continue;
          // a ragged edge: the outline of a crown is clumps
          const ang = Math.atan2(ac, al);
          const edge = 0.9 + 0.09 * Math.sin(ang * 5 + x) + 0.06 * Math.sin(ang * 9 + z);
          const v = 255 * (1 - THREE.MathUtils.smoothstep(d, edge - 0.16, edge + 0.04));
          const at = i + j * RES;
          if (v > data[at]) data[at] = v;
        }
      }
    }
  }
  return made;
}
