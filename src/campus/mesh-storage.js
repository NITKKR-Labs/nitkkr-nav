import {Float16BufferAttribute,Int16BufferAttribute} from 'three';

// Read the source words in place. These are already Float32Arrays, so no
// conversion through a single scratch float (or clamping branch per value)
// is necessary. Follow the renderer's truncation, including signed zero.
export function writeHalves(out,values,start=0) {
  const bits=new Uint32Array(values.buffer,values.byteOffset,values.length);
  for(let i=0;i<bits.length;i++){
    const word=bits[i], sign=word>>>16&0x8000, e=word>>>23&255;
    let magnitude;
    if(e>=113&&e<=142)magnitude=((word&0x7fffffff)>>>13)-0x1c000;
    else if(e<103)magnitude=0;
    else if(e<113)magnitude=(0x800000|(word&0x7fffff))>>>(126-e);
    else magnitude=e===255&&word&0x7fffff?0x7c00|((word&0x7fffff)>>>13):0x7bff;
    out[start+i]=sign|magnitude;
  }
  return out;
}

// These attributes are static for the entire walk, shared by the colour
// pass and the shadow casters. Preserve full precision for world positions,
// atlas coordinates, run lengths, and cell seeds. Half floats distinguish
// dark linear colours. Finish IDs (0–42) and style flags (0–31) stay exact.
export function storeArchitecture(root) {
  root.traverse(({geometry:g})=>{
    if(!g||!g.attributes.aPaint||g.attributes.position.count<208)return;
    const a=g.attributes,n=a.normal;
    if(n?.array instanceof Float32Array){
      const attr=new Int16BufferAttribute(n.array.length,3,true);
      const out=attr.array,v=n.array;
      for(let i=0;i<v.length;i++)out[i]=Math.round(v[i]*32767);
      g.setAttribute('normal',attr);
    }
    for(const name of ['aPaint','aTrim','aLife','aMark','aStyle']){
      const b=a[name];
      if(!(b?.array instanceof Float32Array))continue;
      const attr=new Float16BufferAttribute(b.array.length,b.itemSize);
      const out=attr.array,v=b.array;
      writeHalves(out,v);
      g.setAttribute(name,attr);
    }
  });
  return root;
}
