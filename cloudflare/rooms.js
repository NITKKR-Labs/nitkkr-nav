import {DurableObject} from 'cloudflare:workers';
import {createRoomHub} from '../server/room-hub.mjs';

const encoder=new TextEncoder();
// Adapt a standard Workers socket to the shared room rules. The Node
// transport enforces this same 1 KiB limit on each WebSocket message.
function bindSocket(ws){
  const events={};
  let closed=false;
  function stop(code=1000,reason=''){
    if(closed)return;
    closed=true;
    try{if(ws.readyState<2)ws.close(code,reason);}catch{}
    events.close?.();
  }
  ws.addEventListener('close',()=>stop());
  ws.addEventListener('error',()=>stop(1011));
  ws.addEventListener('message',({data})=>{
    if(closed)return;
    if(typeof data!=='string')return stop(1008,'Text only');
    if(data.length>1024||encoder.encode(data).length>1024)return stop(1009,'Message too large');
    events.message(data,false);
  });
  return {
    on(event,cb){events[event]=cb;},
    get readyState(){return closed?3:ws.readyState;},
    get bufferedAmount(){return ws.bufferedAmount||0;},
    send(text){try{ws.send(text);}catch{stop(1011);}},
    close:stop,
    terminate:()=>stop(1001),
  };
}

// Active matches need real-time simulation. No records or alarms are
// written. Timers stop and all room state is discarded on last disconnect.
export class CampusRooms extends DurableObject {
  #hub=createRoomHub();
  fetch(request){
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426});
    const address=request.headers.get('X-Client-Address')||'local';
    if(!this.#hub.available(address))return new Response(null,{status:503});
    const [client,server]=Object.values(new WebSocketPair());
    server.accept();
    this.#hub.accept(bindSocket(server),address);
    return new Response(null,{status:101,webSocket:client});
  }
}

// No standalone HTTP API is exposed by the Worker.
export default {fetch(){return new Response(null,{status:404});}};
