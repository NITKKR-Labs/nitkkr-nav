import * as T from 'three';
import {PART} from './outfit.js';

// At walking distance much of the close-up figure is smaller than a
// pixel. Keep the same skinned vertices, changing only the triangle list.
// Group vertices within one garment panel, with finer cells around the
// face, fingers, trainers and moving edges. This preserves the original
// joint weights, feature bits and cloth patterns in all poses.
const cells=new Map([
  [PART.PARTING,.036],[PART.CROP,.043],[PART.TUFT,.038],[PART.OVERLAY,.035],
  [PART.EAR,.028],[PART.TANK,.043],[PART.WAISTCOAT,.042],[PART.CURLS,.051],
  [PART.UNIFORM,.052],[PART.SKIN,.036],[PART.SHOE,.036],[PART.HAIR,.024],
  [PART.EYE,.019],[PART.MOUTH,.015],[PART.PACK,.031],[PART.POCKET,.051],
  [PART.TAPE,.029],[PART.CAP,.039],[PART.TAIL,.035],[PART.BUN,.046],
  [PART.GLASSES,.009],[PART.TURBAN,.041],[PART.SIDE,.036],
  [PART.RIBBON,.012],[PART.BANGLE,.012],[PART.HOOD,.054],[PART.TROUSER,.059],[PART.SLEEVE,.042],
  [PART.WAVE,.051],[PART.BRAID,.036],[PART.BOB,.047],
  [PART.CARGO,.02],[PART.FLAP,.02],[PART.PLEAT,.092],[PART.LONG,.048],
  [PART.SWIMCAP,.039],[PART.STRAP,.025],[PART.LENS,.019],[PART.BALL,.062]
]);
// Drop fine trims, small accessories and the extra curls over the scalp.
const trim=new Set([PART.LOOP,PART.LACE,PART.STUD,PART.HOOP,PART.PEN,PART.TRIM,PART.WATCH,PART.WATCHCASE,
  PART.TIE,PART.CORD,PART.GRIP]);

export function studentLod(source){
  const g=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(source.attributes)){
    if(!attribute.isInstancedBufferAttribute)g.setAttribute(name,attribute);
  }
  const position=g.attributes.position.array;
  const part=g.attributes.aPart.array;
  const bucket=new Map();
  const slot=new Int32Array(part.length);
  const chosen=new Int32Array(part.length);
  const distance=new Float32Array(part.length);
  let count=0;
  for(let i=0;i<part.length;i++){
    const id=part[i],p=i*3;
    if(trim.has(id)){slot[i]=-1;continue;}
    let edge=cells.get(id);
    if(!edge){chosen[count]=i;slot[i]=count++;continue;}
    if(id===PART.SKIN){
      if(position[p+1]>1.595 && Math.abs(position[p])<.123)edge=.0069;
      else if(Math.abs(position[p])>.671)edge=.017;
      else if(Math.abs(position[p])<.113)edge=.019;
    }
    if(id===PART.UNIFORM && position[p+1]>1.481)edge=.021;
    // Keep the two rings at the turn of the shorts hem distinct.
    if(id===PART.TROUSER && position[p+1]>.567 && position[p+1]<.682)edge=.024;
    const x=position[p]/edge,y=position[p+1]/edge,z=position[p+2]/edge;
    // A cell centred on the midline can weld the left trouser leg
    // to the right one. Place a cell boundary on that line below the
    // crotch so each leg keeps its own weights when the feet separate.
    const leg=id===PART.TROUSER&&position[p+1]<.84;
    const a=leg?Math.floor(x):Math.round(x),b=Math.round(y),c=Math.round(z);
    // Nine vertical bits leave room for the finest facial cells, plus
    // a signed byte for each of the two horizontal coordinates.
    const key=(id<<25)|((a&255)<<17)|((b&511)<<8)|(c&255);
    const d=(x-a-(leg?.5:0))**2+(y-b)**2+(z-c)**2;
    let cell=bucket.get(key);
    if(cell===undefined){
      cell=count++;
      bucket.set(key,cell);
      chosen[cell]=i;
      distance[cell]=d;
    }else if(d<distance[cell]){
      chosen[cell]=i;
      distance[cell]=d;
    }
    slot[i]=cell;
  }
  const triangles=source.index.array,indices=[];
  for(let i=0;i<triangles.length;i+=3){
    const x=slot[triangles[i]];
    if(x<0)continue;
    const a=chosen[x],b=chosen[slot[triangles[i+1]]],c=chosen[slot[triangles[i+2]]];
    if(a!==b&&b!==c&&a!==c)indices.push(a,b,c);
  }
  g.setIndex(indices);
  return g;
}
