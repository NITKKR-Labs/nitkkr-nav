// Node adapter for development and self-hosting.
import {WebSocketServer} from 'ws';
import {CHANNEL} from '../src/social/protocol.js';
import {createRoomHub} from './room-hub.mjs';

const registrations = new WeakMap();

function sameOrigin(req) {
  try {
    const url = new URL(req.headers.origin);
    return (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.origin === req.headers.origin && url.host === req.headers.host?.toLowerCase() &&
      (!req.socket.encrypted || url.protocol === 'https:');
  } catch { return false; }
}

export function attachRooms(server) {
  if (registrations.has(server)) return registrations.get(server);
  const wss = new WebSocketServer({noServer:true, maxPayload:1024, perMessageDeflate:false});
  const hub=createRoomHub();
  function upgrade(req, socket, head) {
    // Leave Vite's hot reload upgrade to Vite.
    if (req.url !== CHANNEL) return;
    const reject = (status) => socket.end('HTTP/1.1 ' + status + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    if (!sameOrigin(req) || req.method !== 'GET') return reject('403 Forbidden');
    if (!hub.available(socket.remoteAddress)) {
      return reject('503 Service Unavailable');
    }
    wss.handleUpgrade(req, socket, head, (ws) => hub.accept(ws, socket.remoteAddress));
  }

  server.on('upgrade',upgrade);
  function close() {
    if (!registrations.delete(server)) return;
    server.off('upgrade',upgrade);
    server.off('close',close);
    hub.close();wss.close();
  }
  const api = {close,get size(){return hub.size;},get roomCount(){return hub.roomCount;}};
  registrations.set(server, api);
  server.once('close',close);
  return api;
}
