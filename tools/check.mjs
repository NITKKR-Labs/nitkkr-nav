// Run deterministic game, geometry and room tests without launching a GPU.
import {readdirSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const cases=readdirSync(new URL('./',import.meta.url)).filter(name=>
  name.endsWith('.mjs')&&name!=='check.mjs'&&/from ['"]node:test['"]/.test(readFileSync(new URL(name,import.meta.url),'utf8'))
).sort().map(name=>'tools/'+name);
if(!cases.length)throw Error('No tests discovered');
const res=spawnSync(process.execPath,['--test','--test-concurrency=2',...cases],{cwd:root,stdio:'inherit'});
if(res.error)throw res.error;
process.exitCode=res.status??1;
