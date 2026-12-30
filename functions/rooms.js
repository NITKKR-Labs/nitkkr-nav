// Only the room and count routes use Pages Functions. All assets bypass them.
// Each hostname has its own lobby. Never use a code or a visitor identifier
// in the request URL. A preview and the public release cannot share rooms.
export async function onRequest({request,env}){
  const {origin,hostname,pathname,search}=new URL(request.url);
  if(request.method!=='GET'||pathname!=='/rooms'||search)return new Response(null,{status:404});
  if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')
    return new Response('WebSocket required',{status:426,headers:{Upgrade:'websocket','Cache-Control':'no-store'}});
  if(request.headers.get('Origin')!==origin)return new Response(null,{status:403});
  if(!env.ROOMS)return new Response(null,{status:503});
  const lobby=env.ROOMS.get(env.ROOMS.idFromName('campus-v1/'+hostname));
  // The private service needs the connecting address for the short-lived
  // connection cap. Do not forward cookies, page referrers or other data.
  return lobby.fetch('https://rooms.internal/rooms',{headers:{
    Upgrade:'websocket','X-Client-Address':request.headers.get('CF-Connecting-IP')||'local'
  }});
}
