import {BufferGeometry,DynamicDrawUsage,InstancedInterleavedBuffer,InterleavedBufferAttribute} from 'three';

// Two normalised byte attributes packed in a single eight-byte record.
// The static plan is in survey order. Each culled list, including shadows
// and reflections, owns its own small stream in the same order as its matrices.
export function treeStream(n,dynamic=true){
  const bytes=new Uint8Array(n*8);
  const data=new InstancedInterleavedBuffer(bytes,8);
  if(dynamic)data.setUsage(DynamicDrawUsage);
  const growth=new InterleavedBufferAttribute(data,4,0,true);
  const flush=new InterleavedBufferAttribute(data,4,4,true);
  const words=new Uint32Array(bytes.buffer);
  return {
    words,
    bind(g){
      g.setAttribute('aGrowth',growth);
      g.setAttribute('aFlush',flush);
      return g;
    },
    update(first,end){
      data.clearUpdateRanges();
      data.addUpdateRange(first*8,(end-first)*8);
      data.needsUpdate=true;
    }
  };
}

// The colour draw, the light camera and the lake see different tree
// lists. Share their immutable vertex and index buffers only.
export function treeView(g){
  const view=new BufferGeometry();
  for(const key in g.attributes){
    if(key!=='aGrowth'&&key!=='aFlush')view.setAttribute(key,g.attributes[key]);
  }
  view.setIndex(g.index);
  view.setDrawRange(g.drawRange.start,g.drawRange.count);
  return view;
}
