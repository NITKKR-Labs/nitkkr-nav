// Rebuild the landscape texture lookup tables from the CC0 source assets.
// Run with the input directory containing the original Poly Haven files.
// Requires ImageMagick 7 with WebP support. No network required in the game.
import { readFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FloatType } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const directory = process.argv[2];
if (!directory) throw new Error('Usage: node tools/nature-textures.mjs /path/to/poly-haven-sources');
const dst = fileURLToPath(new URL('../src/nature/textures/', import.meta.url));
mkdirSync(dst, {recursive: true});
function source(name, check) {
  const path = join(directory, name);
  const bytes = readFileSync(path);
  if (createHash('md5').update(bytes).digest('hex') !== check) throw new Error('Unexpected file: ' + name);
  return bytes;
}
function encode(rgb, w, h, width, name, q=91) {
  execFileSync('magick', ['-size', w+'x'+h, '-depth','8','rgb:-','-resize', width+'x','-quality',String(q), '-define', 'webp:method=6',join(dst,name+'.webp')], {input:rgb,env:{...process.env,MAGICK_THREAD_LIMIT:'2'}});
}
// Keep a hemisphere, with 0 at the horizon. Capture radiance on a square root
// scale and softly roll off the extreme solar radiance. The sun disc itself is
// analytic so it travels with the light source and never doubles in transitions.
function hemisphere(id, digest, exposure, name, width, skyOnly) {
  const bytes = source(id + '_4k.hdr', digest);
  const { width:w, height, data } = new HDRLoader().setDataType(FloatType).parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset + bytes.length));
  const h = height >> 1;
  const pixels = Buffer.alloc(w*h*3);
  let brightest=0, sunX=0;
  for(let i=0; i<w*h; i++){
    if(data[i*4+1]>brightest) { brightest=data[i*4+1];sunX=i%w; }
  }
  for(let y=0; y<h; y++) {
    // In the daylight capture, omit the ground and all visible tree crowns.
    const row = skyOnly ? y : Math.round(y * 0.803);
    for(let x=0; x<w; x++) {
      const i = (row*w + (x+sunX+(w>>1))%w)*4;
      const largest=Math.max(data[i],data[i+1],data[i+2])*exposure;
      const scale=largest > 0.8 ? (0.8 + (largest-0.8)/(1.0+(largest-0.8)/1.2))/largest : 1;
      // Remove the clipped blue halo from the HDR capture around the disc.
      const glare = !skyOnly ? Math.min(1, Math.max(0, (largest - 2.0) * 0.16)) : 0;
      for(let k=0; k<3; k++) {
        const rad = data[i+k]*exposure*scale*(1-glare) + glare*(1.96-k*.035);
        pixels[(y*w+x)*3+k] = Math.round(255*Math.sqrt(Math.max(0,rad*0.5)));
      }
    }
  }
  encode(pixels,w,h,width,name,93);
  encode(pixels,w,h,1280,name+'-lite',85);
}
hemisphere('cloud_layers', 'c93c30e5984e723157c411f32fc9c3e5', 1.62, 'day', 3584, false);
hemisphere('kloppenheim_06_puresky','63e9826c43b973f8b6ecb07cb6a89227', 0.54, 'dawn', 3072, true);
hemisphere('industrial_sunset_puresky','45dde2afb42e42fa7b2f3a3b36bf6a95', 0.49, 'dusk', 2816, true);
// Pack bark value, azimuthal normal and axial normal into one RGB sampler.
function bark() {
  const rgb = (id, digest) => execFileSync('magick', ['jpg:-','-resize','768x768!', '-depth','8','rgb:-'], {input:source(id,digest), maxBuffer:3*768*768+128});
  const color = rgb('tree_bark_03_diff_1k.jpg', '7f09750a7529c52977f79dae90f1d713');
  const normal = rgb('tree_bark_03_nor_gl_1k.jpg', '1cd06150599a6202807f71f34ce8fe41');
  for(let i=0;i<color.length;i+=3) {
    color[i] = Math.round(color[i]*0.31 + color[i+1]*0.6 + color[i+2]*0.09);
    color[i+1] = normal[i]; color[i+2]=normal[i+1];
  }
  encode(color,768,768,768,'wood',89);
}
bark();

// Fibre and leaf detail in the lawns. The phone requests the lighter pair.
for(const [id,md5,name,full,lite] of [
  ['leafy_grass_diff_1k.jpg','0dbc071e91d6905edfcfbe8eb785a1ab','grass',896,416],
  ['leafy_grass_nor_gl_1k.jpg','8279e096e204ea326d57a318869f99df','grass-n',640,320],
]) {
  const data=source(id,md5);
  for (const [width,suffix,q] of [[full,'',84],[lite,'-lite',76]]) {
    execFileSync('magick',['jpg:-','-resize',width+'x','-quality',String(q),
      '-define','webp:method=6',join(dst,name+suffix+'.webp')],{input:data});
  }
}
