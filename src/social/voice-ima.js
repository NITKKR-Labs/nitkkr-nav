// IMA ADPCM for browsers without WebCodecs Opus. The predictor and step
// index restart in every packet, so a late join or missed frame is harmless.
import {IMA_BYTES,VOICE_SAMPLES} from './voice-wire.js';

const step=[7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,
  73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,
  494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,
  2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,
  10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767];
const adjust=[-1,-1,-1,-1,2,4,6,8];
const clamp=n=>Math.max(-32768,Math.min(32767,n));
const next=(index,n)=>Math.max(0,Math.min(88,index+adjust[n&7]));
function delta(s,n){
  const amount=(s>>3)+(n&4?s:0)+(n&2?s>>1:0)+(n&1?s>>2:0);
  return n&8?-amount:amount;
}

export function packIMA(pcm){
  const bytes=new Uint8Array(IMA_BYTES);
  let pred=clamp(Math.round(pcm[0]*32768)),index=0;
  const initial=Math.abs(pcm[1]*32768-pred);
  while(index<88 && step[index]<initial)index++;
  bytes[0]=pred;bytes[1]=pred>>8;bytes[2]=index;
  for(let i=1;i<VOICE_SAMPLES;i++){
    const change=clamp(Math.round(pcm[i]*32768))-pred,s=step[index];
    const n=(change<0?8:0)|Math.min(7,Math.floor(Math.abs(change)*4/s));
    pred=clamp(pred+delta(s,n));
    index=next(index,n);
    bytes[3+((i-1)>>1)]|=n<<(((i-1)&1)*4);
  }
  return bytes;
}

export function unpackIMA(bytes){
  if(bytes.length!==IMA_BYTES || bytes[2]>88)return null;
  let pred=(bytes[0]|(bytes[1]<<8))<<16>>16,index=bytes[2];
  const pcm=new Float32Array(VOICE_SAMPLES);
  pcm[0]=pred/32768;
  for(let i=1;i<VOICE_SAMPLES;i++){
    const n=bytes[3+((i-1)>>1)]>>(((i-1)&1)*4)&15;
    pred=clamp(pred+delta(step[index],n));
    pcm[i]=pred/32768;
    index=next(index,n);
  }
  return pcm;
}
