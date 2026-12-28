// Public animation-only GLBs from https://opengame.io/gcd. Keep the
// downloaded files out of the repository and the public file tree.
// Usage terms: https://github.com/opengamehq/game-character-database/blob/main/LICENSE.md
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const source=process.env.CAMPUS_MOVES||join(process.env.XDG_CACHE_HOME||join(homedir(),'.cache'),'nitkkr-walk','motions');
export const cache=fileURLToPath(new URL('../.cache/rehearsal.bin',import.meta.url));
// A dance, its entry frame and the exact motion used when fitting the rig.
const records={
  slide:['hip_hop_slide',85,'71e065fcda89e824c32cb7f40204e0cc20c14781aeaa23c2370a0bf547a870c1'],
  sidestep:['hip_hop_side_step',412,'2c4e7fd07584535b2cc93171f0ebc9432706c47f14d26f96167da90ae86adfbe'],
  house:['house_dance',47,'72eb54019462e2ed0951f8586673aed4c75e15de3bb12629789c57ef0482b7bd'],
  salsa:['salsa_dance',288,'22f8d0d373033b3377ffa10d5a89a643da9a9b2c95419571ecb1b13ed0155da8'],
  robot:['robot_dance',80,'6fb4e0561ab5cde4304bcd442707883eaa9aae0109d9883cd4ec91b09acbad5b'],
  runningman:['running_man',51,'b8c19289a95db3113c64a6300465f6d08645feeb728b404d8e23039e5ebd64ba'],
  twist:['twist_dance',144,'b18b27312275564102f9a0e8ff9f0555589d0094736e8596183243e7ab505272'],
  swing:['swing_dance',89,'b9949f7a846c43c11bf75955145dee564f373f17e1045a765e513b82e5488042'],
  uprock:['breakdance_uprock',48,'9df04e40fbfd6fe57c5a998ec791f2781f6532631176329773e369d85423947f'],
  samba:['samba_dance',197,'f5d1ee52491656e5585618f482fb68cea72206b74b19926e2bfed8cdbc515203'],
  rumba:['rumba_dance',63,'a8ed1500d02ec1e3815bb58e39ea0d0f5a2cee7855cf22a1c1af784189c923a3'],
  jazz:['jazz_dance',51,'e88baeb6a4566e0a543bd89fc4b230ac3da3baf6383a58fbfcfe8b36b06c300e'],
  belly:['belly_dance',266,'c1c2312feb83a1f373f9a050811889d95a943b09d39a223677ae7130a1aae869'],
  groove:['belly_dance_groove',113,'d4be22a730e3bfb7c8f89627c8bc5fdaf7b807126f96adb000ec96e2a122b36d'],
  northspin:['northern_soul_spin',54,'81c6813877de2b91d6940494ad51e5a8e1ab4dd2bed43f8785562a92e6201d9d'],
  macarena:['macarena_dance',246,'530032eea502c96c28db2de848751788f0822d1e1c337b84648621f32f7bbfe6'],
  ymca:['ymca_dance',31,'f671d2a6661673f1007ad6f9c5c194d43ba28c98de4e9174cbee897bd777f900'],
  gangnam:['gangnam_style',11,'456d99e32ea6aa48f169266b2254ddab30a7901438b8c46cc95412d4bc6d9d88'],
  chicken:['chicken_dance',103,'70dc39a30225e803c0c8056630767a58308ddb0d7a5c62a49c822486049f123a'],
  silly:['silly_dance',44,'22c5e9255abd03005626b512020d4b1c4c523fc435503b89d3615b68c97d0522'],
  thriller:['thriller_part_1',296,'40408633bc9f3ff0b466ff6dcd37d5b88556e6e98b7e1670590b4a55506052bf'],
  thriller2:['thriller_part_2',103,'86e15d30a3538d964e0a8a078ff9a02b6c99cba2e8c86d2beec8d2eee512ded8'],
  footwork:['breakdance_footwork',32,'e731a4fe2fd2ef0da19359854359e64d9638625893749b269370941e9b3501ed'],
  flair:['breakdance_flair',1,'f5fc6620450391a8fb78fc58a23d2856734f344a7835a95614e6ac255e33b607']
};
export async function sourceClip(id){
  const [name,first,digest]=records[id];
  const path=join(source,name+'.glb');
  const verified=data=>createHash('sha256').update(data).digest('hex')===digest;
  let bytes;
  try{bytes=await readFile(path);}catch(e){if(e.code!=='ENOENT')throw e;}
  if(!bytes){
    const url='https://characters.opengame.io/a/'+name+'.'+digest.slice(0,16)+'.glb?via=api';
    const res=await fetch(url,{signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw new Error(name+' motion unavailable ('+res.status+')');
    bytes=Buffer.from(await res.arrayBuffer());
    if(!verified(bytes))throw new Error('Unexpected motion contents for '+name);
    await mkdir(source,{recursive:true});
    await writeFile(path,bytes);
  }
  if(!verified(bytes))throw new Error('Unexpected cached motion contents for '+name);
  return {first,bytes:Uint8Array.from(bytes).buffer};
}

// Only a finished game includes the fitted poses. A fresh checkout can
// rebuild them from the public source without ever committing any GLB.
export function rehearsal(){
  let pending;
  async function prepare(context){
    const {channels,frames,STEPS}=await import('../src/social/steps.js');
    const size=STEPS.length*channels*frames*2;
    try{
      const data=await readFile(cache);
      if(data.length===size)return data;
    }catch(e){if(e.code!=='ENOENT')throw e;}
    try{return await (await import('./bake-moves.mjs')).bake();}
    catch(err){
      context.warn('Optional rehearsal pack unavailable. Run npm run moves when online. '+err.message);
      return null;
    }
  }
  return {
    name:'campus-rehearsal',
    enforce:'pre',
    watchChange(id){if(id===cache)pending=null;},
    async transform(code,id){
      const file=id.split('?')[0],main=file.endsWith('/src/social/freestyle.js');
      if(!main&&!file.endsWith('/src/social/dance-player.js'))return;
      this.addWatchFile(cache);
      const data=await (pending??=prepare(this));
      if(!data)return;
      return {code:main?code.replace('const supported=false;','const supported=true;'):
        code.replace("const packed='';","const packed='"+data.toString('base64')+"';"),map:null};
    }
  };
}
