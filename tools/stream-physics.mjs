// The checked-in compatibility build embeds its wasm as base64. Keeping that
// distribution intact in source lets the editor run without a build. In the
// release, wasm-bindgen's normal URL loader can compile as the bytes arrive.
import {createHash} from 'node:crypto';
export function streamPhysics(){
  let fileName;
  return {
    name:'stream-physics',apply:'build',enforce:'pre',
    transform(code,id){
      if(!id.split('?')[0].endsWith('/figure/rapier/rapier.mjs'))return null;
      const prefix='oC.toByteArray("',suffix='").buffer';
      const start=code.indexOf(prefix+'AGFzbQ'),end=code.indexOf(suffix,start);
      if(start<0||end<start)throw Error('Rapier module changed. Verify its wasm loader before building.');
      const bytes=Buffer.from(code.slice(start+prefix.length,end),'base64');
      fileName='assets/physics-'+createHash('sha256').update(bytes).digest('hex').slice(0,12)+'.wasm';
      this.emitFile({type:'asset',fileName,source:bytes});
      const js=code.slice(0,start)+JSON.stringify('./'+fileName)+code.slice(end+suffix.length);
      return {code:js.replace(/\/\/# sourceMappingURL=.*$/m,''),map:null};
    },
    transformIndexHtml(){
      return fileName?[{tag:'link',attrs:{rel:'preload',href:'./'+fileName,as:'fetch',type:'application/wasm',crossorigin:'anonymous'},injectTo:'head'}]:[];
    }
  };
}

