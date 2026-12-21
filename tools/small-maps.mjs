// Build the low-quality shader data alongside the full-resolution set.
// Packed normals and albedo stay separate through a 4:4:4 JPEG encode.
// Only the colour map uses an sRGB transfer curve during downsampling.
// Run after changing materials.sh or the two Ground103 texture sources.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const layers=[
  ['world','asphalt',640],['world','paving',512],['world','plaster',512],
  ['world','wood',512],['world','weave',640],['world','terrazzo',512],['world','granite',512],
  ['textures','Ground103_Color',640,true],['textures','Ground103_NormalGL',512],
];
let full=0,lite=0,texels=0;
for(const [folder,layer,size,srgb] of layers){
  const dir=join(root,folder),out=join(dir,'lite');
  mkdirSync(out,{recursive:true});
  const input=join(dir,layer+'.jpg'),output=join(out,layer+'.jpg');
  execFileSync('magick',[input,'-strip','-virtual-pixel','tile','-filter','Lanczos2',
    ...(srgb?['-colorspace','RGB']:[]),'-resize',size+'x'+size,
    ...(srgb?['-colorspace','sRGB']:[]),'-sampling-factor','4:4:4','-quality','91',output],
    {env:{...process.env,MAGICK_THREAD_LIMIT:'2'}});
  const f=statSync(input).size,l=statSync(output).size;
  if(l>=f)throw Error(layer+' did not get smaller');
  full+=f;lite+=l;texels+=1024*1024-size*size;
  console.log(layer,size,f,'→',l);
}
console.log({full,lite,savedMiBWithRGBAMipmaps:+(texels*4*4/3/1048576).toFixed(1)});
