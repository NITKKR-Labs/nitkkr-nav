// One short, independently bounded message per 60 ms of speech. Even the
// fallback (3 header bytes + 720 packed bytes) fits the 1 KiB room limit.
export const VOICE_MS=60, VOICE_RATE=24000;
export const VOICE_SAMPLES=VOICE_RATE*VOICE_MS/1000;
export const IMA_BYTES=3+VOICE_SAMPLES/2;
export const VOICE_HZ=1000/VOICE_MS;

export function voiceMode(p){
  if(!p || !['off','listen','talk'].includes(p.mode) || typeof p.opus!=='boolean')return null;
  return {mode:p.mode,opus:p.opus};
}

export function speechOf(p){
  if(!p || !Number.isInteger(p.n) || p.n<0 || p.n>65535 || typeof p.data!=='string')return null;
  const {n,codec,data}=p;
  if(codec==='ima'){
    if(data.length!==IMA_BYTES*4/3 || !/^[A-Za-z0-9+/]+$/.test(data))return null;
  }else if(codec==='opus'){
    if(!data.length || data.length>960 || data.length%4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data))return null;
  }else return null;
  return {n,codec,data};
}
