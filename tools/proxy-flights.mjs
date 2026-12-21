// Optional, offline conversion for browsers without HEVC support.
// No clip or location tag goes into a public folder or a campus build.
//   node tools/proxy-flights.mjs <folder-of-originals> <private-output-folder> [9,4,...]
import {spawnSync} from 'node:child_process';
import {chmodSync,existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,realpathSync,linkSync,unlinkSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const tracks=JSON.parse(readFileSync(new URL('../src/experience/tracks.json',import.meta.url)));
const [, ,from,to,ids]=process.argv;
if(!from||!to)throw Error('Provide an original video folder and a separate private output folder.');
const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const folder=realpathSync(from);
const output=resolve(to);
const inProject=p=>p===root||p.startsWith(root+sep);
if(inProject(output))throw Error('Choose a location outside the game folder.');
process.umask(0o077);
mkdirSync(output,{recursive:true,mode:0o700});
if(inProject(realpathSync(output))||realpathSync(output)===folder)throw Error('Use a separate private folder outside the project.');
const originals=readdirSync(folder);
function run(bin,args,stdout=false){
  const p=spawnSync(bin,args,{stdio:['ignore',stdout?'pipe':'inherit','inherit'],encoding:'utf8'});
  if(p.status!==0)throw p.error||Error(bin+' failed');
  return p.stdout;
}
function verify(path,duration) {
  if(!lstatSync(path).isFile())throw Error('Expected a regular file');
  const info=JSON.parse(run('ffprobe',['-v','error','-show_entries','format=duration:stream=width,height,codec_name','-of','json',path],true));
  const [v]=info.streams;
  if(!v||v.codec_name!=='h264'||v.width!==1280||v.height!==720||info.streams.length!==1||!(Math.abs(Number(info.format.duration)-duration)<.15))
    throw Error('Unexpected resolution, stream or timing in '+path);
}
// On a machine with an NVIDIA HEVC decoder and H.264 encoder, opt in
// with NVENC=1. Rate-limit the dedicated codec engines during game play.
const hardware=process.env.NVENC==='1';
const decode=hardware?
  ['-readrate','4','-hwaccel','cuda','-hwaccel_output_format','cuda','-c:v','hevc_cuvid','-resize','1280x720']:
  ['-threads','4','-filter_threads','2'];
const encode=hardware?
  ['-c:v','h264_nvenc','-preset','p4','-tune','hq','-rc','vbr','-cq','22','-b:v','0']:
  ['-vf','scale=1280:720:flags=bicubic,setsar=1','-pix_fmt','yuv420p','-c:v','libx264','-threads','3',
   '-preset','veryfast','-crf','21'];
const selected=ids?ids.split(',').map(Number):tracks.map(f=>f.id);
for(const id of selected){
  const f=tracks.find(x=>x.id===id);
  if(!f)throw Error('Unknown flight '+id);
  const suffix='_'+String(id).padStart(4,'0')+'.mp4';
  const matched=originals.filter(s=>s.toLowerCase().endsWith(suffix));
  if(matched.length!==1)throw Error('Expected one source ending in '+suffix);
  const clip=join(folder,matched[0]);
  const duration=f.path.at(-1)[0];
  const base='Flight '+String(id).padStart(2,'0')+' - '+f.title+'.mp4';
  const dest=join(output,base),tmp=join(output,'.flight-'+id+'-'+process.pid+'.mp4');
  if(existsSync(dest)){verify(dest,duration);console.log('Checked',base);continue;}
  const start=Date.now();
  console.log('Preparing',base,duration+'s');
  try {
    run('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-n',...decode,
      '-i',clip,'-map','0:v:0','-map_metadata','-1','-map_chapters','-1','-an','-sn','-dn','-t',String(duration),
      ...encode,'-maxrate','3400k','-bufsize','4500k','-g','24','-movflags','+faststart',tmp]);
    chmodSync(tmp,0o600);
    verify(tmp,duration);
    linkSync(tmp,dest);
    console.log('Ready',base,(lstatSync(dest).size/1e6).toFixed(2)+' MB',Math.round((Date.now()-start)/1000)+'s');
  }finally{
    if(existsSync(tmp))unlinkSync(tmp);
  }
}
