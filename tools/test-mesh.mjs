import test from 'node:test';
import assert from 'node:assert/strict';
import {DataUtils} from 'three';
import {writeHalves} from '../src/campus/mesh-storage.js';
test('Packed paint, style and trim use the same bits as Three.js',()=>{
  const data=new Float32Array(1+65536*10);
  const bits=new Uint32Array(data.buffer);
  let k=1;
  for(let i=0;i<65536;i++){
    const factor=i&0x8000?-1:1;
    const value=DataUtils.fromHalfFloat(i);
    data[k++]=Number.isFinite(value)?value:factor*65504;
    for(const mantissa of [0,1,4111,8192,8193,4194303,4194304,4194305,8388607]){
      bits[k++]=((i&0x1ff)<<23)|mantissa;
    }
  }
  const out=new Uint16Array(k+1).fill(0xdead);
  writeHalves(out,data.subarray(1),2);
  assert.deepEqual([...out.subarray(0,2)],[0xdead,0xdead]);
  for(let i=1;i<k;i++){
    const v=data[i];
    const expected=DataUtils.toHalfFloat(Math.max(-65504,Math.min(65504,v)));
    if(!Number.isNaN(v)&&out[i+1]!==expected)assert.equal(out[i+1],expected,'at '+v);
  }
});
