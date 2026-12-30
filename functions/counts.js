import {GAME_ORIGIN,dayKey,istDay,increments,maxBody} from '../lib/play-counts.js';

// A single atomic update even when several clients finish at once. Only
// allowlisted integer deltas participate. Never read totals back to callers.
const merge=`INSERT INTO game_days(day,counts,batches) VALUES (?1,json(?2),1)
ON CONFLICT(day) DO UPDATE SET
  counts=json_patch(game_days.counts, (
    SELECT json_group_object(k.key,k.value+COALESCE(json_extract(game_days.counts,'$.'||k.key),0))
    FROM json_each(excluded.counts) AS k
  )), batches=game_days.batches+1
WHERE game_days.batches<48000`;

const reply=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequest({request,env}){
  if(request.method!=='POST'||request.url!==GAME_ORIGIN+'/counts')return reply(404);
  const h=request.headers;
  if(h.get('Origin')!==GAME_ORIGIN||(h.has('Sec-Fetch-Site')&&h.get('Sec-Fetch-Site')!=='same-origin'))
    return reply(403);
  if(h.get('Content-Type')!=='application/json'||h.has('Content-Encoding'))return reply(415);
  const size=Number(h.get('Content-Length'));
  if(!Number.isInteger(size)||size<2||size>maxBody)return reply(413);
  let day,counts;
  try{
    const bytes=await request.arrayBuffer();
    if(bytes.byteLength!==size)return reply(400);
    const data=JSON.parse(new TextDecoder().decode(bytes));
    if(!data||!Number.isSafeInteger(data.day)||Object.keys(data).length!==2)return reply(400);
    counts=increments(data.counts);
    if(!counts)return reply(400);
    // Keep a walk across midnight together. Don't trust other clock values.
    const today=istDay(Date.now());
    day=dayKey(data.day===today-1?today-1:today);
  }catch{return reply(400);}
  try{
    await env.TOTALS.prepare(merge).bind(day,JSON.stringify(counts)).run();
    return reply(204);
  }catch{return reply(503);}
}
