// Production-only browser checks. Use SERIES=full for the longer sweep,
// CASES=football-touch,football-room to isolate problems, and SHOTS for images.
import {spawn} from 'node:child_process';
import {existsSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {createCampusServer} from '../server/index.mjs';
const cwd=fileURLToPath(new URL('../',import.meta.url)),env=process.env;
const root=resolve(cwd,env.ROOT||'dist'),out=env.SHOTS?resolve(env.SHOTS):null;
if(!existsSync(join(root,'index.html')))throw Error('Run npm run build first.');
const campus=createCampusServer(root);
await new Promise((yes,no)=>campus.server.once('error',no).listen(0,'127.0.0.1',yes));
const url='http://127.0.0.1:'+campus.server.address().port+'/';
const smoke=[
  ['football-entry',{MOBILE:1}],['football-visual',{FIRST:1}],
  ['football-touch'],['football-room'],['atlas-sports',{MOBILE:1}],['conditions-visual'],
];
const extended=[
  ['material-styles'],['material-styles',{MOBILE:1}],
  ['canopy-check'],['canopy-check',{MOBILE:1}],
  ['foliage-crossings'],['foliage-crossings',{MOBILE:1}],
  ['sun-profile',{QUALITY:'high'}],['sun-profile',{MOBILE:1,QUALITY:'low'}],
  ['football-entry'],['football-visual',{MOBILE:1,FIRST:1}],
  ['football-visual',{MOBILE:1,FIRST:1,WIDTH:780,HEIGHT:360}],
  ['football-visual',{MOBILE:1,FIRST:1,WIDTH:320,HEIGHT:568}],
  ['football-visual',{MOBILE:1,FIRST:1,WIDTH:568,HEIGHT:320}],
  ['football-impacts'],['football-impacts',{MOBILE:1,ENDLINE:1}],
  ['flight-compare'],['flight-compare',{MOBILE:1}],
  ['evening-link'],['replay-check'],['replay-check',{MOBILE:1}],
  ['context-return'],['context-return',{MOBILE:1}],
  ['graphics-switch'],['graphics-switch',{MOBILE:1}],
  ['water-pass-check'],['water-pass-check',{MOBILE:1}],
  ['lake-path'],['lake-path',{MOBILE:1}],
  ['arrivals'],['arrivals',{MOBILE:1,FIRST:1}],
  ['map-budget'],['map-budget',{MOBILE:1}],
  ['atlas-sports'],['wardrobe',{MOBILE:1,RELOAD:1}],
  ['interior-check',{FULL:1}],['interior-check'],
  ['arch-audit'],['arch-paths'],['arch-paths',{THIRD:1}],
  ['avenue-test',{WALK:1,SKIP_SHOTS:1}],['avenue-test',{WALK:1,THIRD:1,SKIP_SHOTS:1}],
  ['porch'],['seating'],['outdoor-seats'],['library-tour'],['health-tour'],['venues'],
  ['cricket-visual',{MOBILE:1}],['fitness-visual',{MOBILE:1}],
];
const requested=env.CASES?.split(',').map(s=>s.trim()).filter(Boolean);
const tests=env.SERIES==='full'||requested?[...smoke,...extended]:smoke;
const failures=[];
try{
  if(requested)for(const id of requested)if(!tests.some(([name])=>name===id))throw Error('Unknown browser check '+id);
  for(const [name,options={}] of tests){
    if(requested&&!requested.includes(name))continue;
    const testId=[name,options.MOBILE?'mobile':'',options.WIDTH,options.THIRD?'third':'',options.FULL?'full':''].filter(Boolean).join('-');
    const shots=out?join(out,testId):'';
    if(shots)mkdirSync(shots,{recursive:true});
    console.log('\n▶',testId);
    const child=spawn(process.execPath,['tools/'+name+'.mjs'],{
      cwd,stdio:'inherit',env:{...env,MOBILE:'',FULL:'',FIRST:'',THIRD:'',...options,
        URL:url,ROOT:root,SHOTS:shots}
    });
    const ok=await new Promise((yes,no)=>{
      child.once('exit',code=>yes(code===0));
      child.once('error',no);
    });
    if(!ok)failures.push(testId);
  }
}finally{await new Promise(resolve=>campus.close(resolve))}
if(failures.length){
  console.error('Failed',failures.join(', '));
  process.exitCode=1;
}else console.log('Browser checks passed');
