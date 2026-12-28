// Keep the jaw, nose, cheek and mouth controls local to the renderer.
// Rooms exchange only the index, separately from the existing outfit code.
const profiles=[
  [0,0,0,0],[-.89,.48,-.88,.23],[.76,-.76,.83,.94],
  [.95,.68,-.56,-.91],[-.49,-.88,.94,-.77],[.07,.87,.13,.83],
].map(p=>Object.freeze(p));
export const LOOK_OPTIONS=Object.freeze({
  body:Object.freeze(['Male','Female']),
  face:Object.freeze(profiles.map((_,i)=>(i+1)+' / '+profiles.length)),
  skin:Object.freeze(['#6e402b','#825741','#966c54','#ae8469','#c69a7c','#dfb190']
    .map((color,i)=>Object.freeze({name:'Tone '+(i+1),color}))),
  shirt:Object.freeze(['Campus tee','Rugby stripes','Track jersey','Varsity','Sweatshirt','Check shirt','Boxy tee','Overshirt']),
  hair:Object.freeze(['Short','Cap','Ponytail','Curls','High bun','Side part','Turban','Soft waves','Braids','Bob']),
  pants:Object.freeze(['Relaxed denim','Wide cargos','Track pants','Straight chinos','Pleated midi']),
  bottom:Object.freeze(['#355171','#6695aa','#232936','#515840','#ac946e','#d0c8b4','#483445','#616571']),
  glasses:false,
  pack:false,
});
export const DEFAULT_LOOK=Object.freeze({body:1,pants:0,bottom:1,skin:5,shirt:0,hair:7,glasses:true,pack:false});
const complexions=[0,.115,.254,.46,.70,1];
const styles=[.35,.82,.21,.54,.12,.67,.36,.57];
const tones=LOOK_OPTIONS.skin.length;
const tops=LOOK_OPTIONS.shirt.length,heads=LOOK_OPTIONS.hair.length;
const bodies=LOOK_OPTIONS.body.length,cuts=LOOK_OPTIONS.pants.length,dyes=LOOK_OPTIONS.bottom.length;
const combinations=tones*tops*heads;
export const OUTFITS=4*combinations*bodies*cuts*dyes;
const choices=[],renderStyles=[];
const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<max;

// Codes 0…1007 keep the first seven hairstyles and six tops in their
// original order. Existing saves have no body, pants or bottom fields.
const oldCuts=7*tones*6, oldHeads=7*tones*tops;
export function encodeLook(look){
  if(!look)return null;
  const {skin,shirt,hair,pack,glasses,body=0,pants=0,bottom=0,face=0}=look;
  if(!valid(face,profiles.length)||!valid(skin,tones)||!valid(shirt,tops)||!valid(hair,heads)||!valid(body,bodies)||
    !valid(pants,cuts)||!valid(bottom,dyes)||typeof glasses!=='boolean'||typeof pack!=='boolean')return null;
  const top=hair>=7 ? oldHeads+((hair-7)*tones+skin)*tops+shirt :
    shirt>=6 ? oldCuts+(hair*tones+skin)*(tops-6)+shirt-6 : (hair*tones+skin)*6+shirt;
  return (((body*cuts+pants)*dyes+bottom)*combinations+top)*4+(glasses?2:0)+(pack?1:0);
}
export const defaultOutfit=encodeLook(DEFAULT_LOOK);
export function decodeLook(code,face=0){
  if(!valid(code,OUTFITS)||!valid(face,profiles.length))return null;
  const key=code+face*OUTFITS;
  if(choices[key])return choices[key];
  // Preserve the original object shape for default faces and older saves.
  if(face)return choices[key]=Object.freeze({...decodeLook(code),face});
  const top=(code>>2)%combinations,lower=Math.floor(code/(4*combinations));
  const original=top<oldCuts,newHair=top>=oldHeads;
  const group=original?top:newHair?top-oldHeads:top-oldCuts;
  const width=original?6:newHair?tops:tops-6;
  return choices[code]=Object.freeze({
    body:Math.floor(lower/(cuts*dyes)),pants:Math.floor(lower/dyes)%cuts,bottom:lower%dyes,
    skin:Math.floor(group/width)%tones,shirt:group%width+(original||newHair?0:6),
    hair:Math.floor(group/(width*tones))+(newHair?7:0),glasses:!!(code&2),pack:!!(code&1)});
}

// One highp float carries a 23-bit mask exactly. Bits 4 to 8 are reserved
// for changing poses. Bits 9 to 22 encode hairstyle, top, build and bottoms.
export const wardrobeFlags=({shirt,hair,glasses,pack,body=0,pants=0,bottom=0})=>
  (hair===1?1:hair===2?2:0)|(glasses?4:0)|(pack?0:8)|
  (hair<<9)|(shirt<<13)|(body<<16)|(pants<<17)|(bottom<<20);

export function clothing(look){
  const encoded=encodeLook(look),code=encoded??defaultOutfit;
  const face=encoded===null?0:look.face??0;
  const key=code+face*OUTFITS;
  if(renderStyles[key])return renderStyles[key];
  const settings=decodeLook(code);
  const style={skin:complexions[settings.skin],scale:1,width:1,
    style:styles[settings.shirt],features:wardrobeFlags(settings)};
  if(face)style.profile=profiles[face];
  return renderStyles[key]=Object.freeze(style);
}
