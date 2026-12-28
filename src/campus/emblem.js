// The printed signs and metal casts share the institute's original linework.
// Reuse the title's transparent ink directly, including the antialiased
// edges. A second luminance mask would turn transparent black into paper.
let ink;
const dies=new Map();
export async function prepareEmblem(image){
  if(ink||!image)return;
  try{
    await image.decode();
    ink=image;
  }catch{
    // If the file failed to load, leave the mounting clear and keep playing.
    console.warn('Could not load the institute emblem.');
  }
}
export function crest(ctx,x,y,r,colour='#800000'){
  if(!ink)return;
  if(!dies.has(colour)){
    const die=document.createElement('canvas');
    die.width=ink.naturalWidth;die.height=ink.naturalHeight;
    const painter=die.getContext('2d');
    painter.drawImage(ink,0,0);
    painter.globalCompositeOperation='source-in';
    painter.fillStyle=colour;
    painter.fillRect(0,0,die.width,die.height);
    dies.set(colour,die);
  }
  const width=2*r*ink.naturalWidth/ink.naturalHeight;
  ctx.save();
  ctx.imageSmoothingEnabled=true;
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(dies.get(colour),x-width/2,y-r,width,2*r);
  ctx.restore();
}
