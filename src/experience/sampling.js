// A context-wide MAX_SAMPLES does not describe which multisample counts
// are valid for the colour and depth attachments we use together.
export function sceneSamples(gl,hdr,maximum){
  if(!(maximum>=2)||!gl?.getInternalformatParameter)return [];
  const counts=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES);
  const colour=counts(hdr?gl.RGBA16F:gl.RGBA8),depth=counts(gl.DEPTH_COMPONENT24);
  return [4,2].filter(n=>n<=maximum&&colour?.includes(n)&&depth?.includes(n));
}

// A second scene can be held ready for a seamless switch. Count both
// multisample attachments, resolved colour and depth, and light at .67
// resolution. The rest of the post chain is shared.
export function samplePixels(samples,phone,standby=true){
  return Math.floor((phone?48:128)*1048576/(samples*12+(standby?16:0)));
}
export function fitsSamples(w,h,samples,phone,standby=true){
  return w>0&&h>0&&samples>=2&&w*h<=samplePixels(samples,phone,standby);
}
