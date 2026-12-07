import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';
import { computeCoopDifficulty } from '../src/net/coopScaling.js';

/**
 * 11th Hour Authoritative Online Leaderboard & Co-op WebSocket Server (`server/onlineServer.mjs`).
 * Zero external dependencies: implements HTTP REST leaderboards + RFC-6455 WebSocket rooms
 * with live party state sync, shared boss combat relay, party chat, and difficulty scaling.
 */

const WS_MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const VALID_GRADES = new Set(['S', 'A', 'B', 'C']);

function encodeWsFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let head;
  if (len < 126) {
    head = Buffer.alloc(2);
    head[0] = 0x81;
    head[1] = len;
  } else if (len < 65536) {
    head = Buffer.alloc(4);
    head[0] = 0x81;
    head[1] = 126;
    head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.alloc(10);
    head[0] = 0x81;
    head[1] = 127;
    head.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([head, payload]);
}

function decodeWsFrames(buf) {
  const frames = [];
  let offset = 0;
  while (offset + 2 <= buf.length) {
    const b0 = buf[offset];
    const b1 = buf[offset + 1];
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let len = b1 & 0x7f;
    let pos = offset + 2;
    if (len === 126) {
      if (pos + 2 > buf.length) break;
      len = buf.readUInt16BE(pos);
      pos += 2;
    } else if (len === 127) {
      if (pos + 8 > buf.length) break;
      len = Number(buf.readBigUInt64BE(pos));
      pos += 8;
    }
    const maskLen = masked ? 4 : 0;
    if (pos + maskLen + len > buf.length) break;
    let payload = buf.subarray(pos + maskLen, pos + maskLen + len);
    if (masked) {
      const mask = buf.subarray(pos, pos + 4);
      const out = Buffer.allocUnsafe(len);
      for (let i = 0; i < len; i++) out[i] = payload[i] ^ mask[i & 3];
      payload = out;
    }
    frames.push({ opcode, data: payload.toString('utf8') });
    offset = pos + maskLen + len;
  }
  return { frames, rest: buf.subarray(offset) };
}

export function validateLeaderboardRecord(raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Missing JSON body' };
  const level = String(raw.level ?? '').trim().slice(0, 32);
  const timeMs = Number(raw.timeMs);
  const deaths = Number(raw.deaths ?? 0);
  const damageTaken = Number(raw.damageTaken ?? 0);
  const grade = String(raw.grade ?? 'C').toUpperCase();
  const playerName = String(raw.playerName ?? 'Wanderer').trim().slice(0, 24) || 'Wanderer';
  const coopPlayers = Math.max(1, Math.min(8, Math.round(Number(raw.coopPlayers ?? 1))));
  if (!level) return { ok: false, error: 'Invalid level' };
  if (!Number.isFinite(timeMs) || timeMs < 500 || timeMs > 36000000) return { ok: false, error: 'Unrealistic timeMs' };
  if (!Number.isFinite(deaths) || deaths < 0 || deaths > 999) return { ok: false, error: 'Invalid deaths' };
  if (!Number.isFinite(damageTaken) || damageTaken < 0 || damageTaken > 1000000) return { ok: false, error: 'Unrealistic damageTaken' };
  if (!VALID_GRADES.has(grade)) return { ok: false, error: 'Invalid grade' };
  return {
    ok: true,
    record: {
      id: crypto.randomUUID(),
      level,
      playerName,
      grade,
      timeMs: Math.round(timeMs),
      deaths: Math.round(deaths),
      damageTaken: Math.max(0, Math.round(Number.isFinite(damageTaken) ? damageTaken : 0)),
      coopPlayers,
      marks: Array.isArray(raw.marks) ? raw.marks.slice(0, 4).map(String) : [],
      at: new Date().toISOString(),
    },
  };
}

export function createOnlineServer({ port = 8787, host = null, lan = false, dataFile = null } = {}) {
  const bindHost = host ?? (lan ? '0.0.0.0' : '127.0.0.1');
  const rooms = new Map(); // roomId -> { id, clients: Map<clientId, clientMeta> }
  const leaderboards = new Map(); // level -> [records]

  if (dataFile && fs.existsSync(dataFile)) {
    try {
      const saved = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
      for (const [k, list] of Object.entries(saved.leaderboards ?? {})) {
        if (Array.isArray(list)) leaderboards.set(k, list);
      }
    } catch { /* fresh */ }
  }

  const persist = () => {
    if (!dataFile) return;
    try {
      fs.mkdirSync(path.dirname(dataFile), { recursive: true });
      const obj = { leaderboards: Object.fromEntries(leaderboards) };
      fs.writeFileSync(dataFile, JSON.stringify(obj, null, 2));
    } catch { /* ignore */ }
  };

  const sendWs = (sock, msg) => {
    if (!sock || sock.destroyed) return;
    try {
      sock.write(encodeWsFrame(JSON.stringify(msg)));
    } catch { /* closed */ }
  };

  const broadcastRoom = (roomId, msg, exceptId = null) => {
    const room = rooms.get(roomId);
    if (!room) return;
    for (const [cid, c] of room.clients) {
      if (cid !== exceptId) sendWs(c.socket, msg);
    }
  };

  const emitRoomState = (roomId) => {
    const room = rooms.get(roomId);
    if (!room) return;
    const players = [...room.clients.values()].map((c) => ({
      id: c.id,
      name: c.name,
      levelId: c.levelId,
      hp: c.hp,
      maxHp: c.maxHp,
      x: c.x,
      y: c.y,
      z: c.z,
      yaw: c.yaw,
      anim: c.anim,
      mounted: c.mounted,
      outfit: c.outfit,
    }));
    if (room.hostId && !room.clients.has(room.hostId)) {
      room.hostId = players[0]?.id ?? null;
    }
    const scaling = computeCoopDifficulty(players.length);
    broadcastRoom(roomId, {
      type: 'room:state',
      roomId,
      hostId: room.hostId ?? null,
      pinProtected: !!room.pinHash,
      worldStarted: !!room.worldStarted,
      players,
      scaling,
    });
  };

  const leaveRoom = (client) => {
    if (!client.roomId) return;
    const room = rooms.get(client.roomId);
    if (room) {
      room.clients.delete(client.id);
      if (room.clients.size === 0) rooms.delete(client.roomId);
      else {
        broadcastRoom(client.roomId, { type: 'chat', channel: 'system', from: 'SERVER', text: `${client.name} left the party.`, at: Date.now() });
        emitRoomState(client.roomId);
      }
    }
    client.roomId = null;
  };

  const gradeRank = { S: 0, A: 1, B: 2, C: 3 };

  const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

    const u = new URL(req.url || '/', 'http://localhost');
    if (req.method === 'GET' && u.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, rooms: rooms.size, leaderboardLevels: leaderboards.size }));
      return;
    }
    if (req.method === 'GET' && u.pathname === '/api/leaderboards') {
      const lv = u.searchParams.get('level');
      const data = lv
        ? (leaderboards.get(lv) ?? [])
        : Object.fromEntries(leaderboards);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, leaderboards: data }));
      return;
    }
    if (req.method === 'POST' && u.pathname === '/api/records') {
      let body = '';
      req.on('data', (c) => {
        body += c;
        if (body.length > 16384) req.destroy();
      });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          const v = validateLeaderboardRecord(parsed);
          if (!v.ok) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(v));
            return;
          }
          const rec = v.record;
          const list = leaderboards.get(rec.level) ?? [];
          list.push(rec);
          list.sort((a, b) => (gradeRank[a.grade] - gradeRank[b.grade]) || (a.timeMs - b.timeMs));
          leaderboards.set(rec.level, list.slice(0, 50));
          persist();
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, record: rec, rank: list.findIndex((r) => r.id === rec.id) + 1 }));
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Malformed JSON' }));
        }
      });
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    if (!key) { socket.destroy(); return; }
    const accept = crypto.createHash('sha1').update(key + WS_MAGIC).digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n'
      + 'Upgrade: websocket\r\n'
      + 'Connection: Upgrade\r\n'
      + `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );

    const client = {
      id: crypto.randomUUID().slice(0, 12),
      name: 'Wanderer',
      roomId: null,
      levelId: 'openworld',
      hp: 160,
      maxHp: 160,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      anim: 'idle',
      mounted: false,
      outfit: 'black',
      socket,
    };
    sendWs(socket, { type: 'welcome', id: client.id });

    let recv = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      recv = Buffer.concat([recv, chunk]);
      const { frames, rest } = decodeWsFrames(recv);
      recv = rest;
      for (const f of frames) {
        if (f.opcode === 0x8) { socket.end(); return; }
        if (f.opcode === 0x9) {
          try { socket.write(Buffer.from([0x8a, 0x00])); } catch {}
          continue;
        }
        if (f.opcode !== 0x1) continue;
        let msg;
        try { msg = JSON.parse(f.data); } catch { continue; }
        if (!msg || typeof msg !== 'object') continue;

        if (msg.type === 'room:join') {
          leaveRoom(client);
          const roomId = String(msg.roomId || 'public_realm').slice(0, 24);
          const reqPinHash = String(msg.pinHash || '').slice(0, 64);
          let room = rooms.get(roomId);
          if (!room) {
            room = {
              id: roomId,
              hostId: client.id,
              pinHash: msg.createRoom ? reqPinHash : reqPinHash,
              worldStarted: !!msg.worldStarted,
              clients: new Map(),
            };
            rooms.set(roomId, room);
          } else if (room.pinHash && reqPinHash !== room.pinHash) {
            sendWs(socket, {
              type: 'room:rejected',
              targetId: client.id,
              roomId,
              pinProtected: true,
              reason: reqPinHash ? 'Incorrect Room PIN / Password' : 'Room PIN / Password required',
            });
            continue;
          }
          client.name = String(msg.name || client.name).slice(0, 24);
          client.levelId = String(msg.levelId || 'openworld').slice(0, 24);
          client.outfit = String(msg.outfit || 'black').slice(0, 24);
          client.roomId = roomId;
          room.clients.set(client.id, client);
          sendWs(socket, {
            type: 'room:accepted',
            targetId: client.id,
            roomId,
            hostId: room.hostId,
            pinProtected: !!room.pinHash,
            worldStarted: !!room.worldStarted,
          });
          broadcastRoom(roomId, {
            type: 'chat',
            channel: 'system',
            from: 'SERVER',
            text: `${client.name} joined (${room.clients.size}P Co-op).`,
            at: Date.now(),
          });
          emitRoomState(roomId);
        } else if (msg.type === 'room:launch' && client.roomId) {
          const room = rooms.get(client.roomId);
          if (room && (!room.hostId || room.hostId === client.id)) {
            room.worldStarted = true;
            broadcastRoom(client.roomId, {
              type: 'room:launch',
              roomId: client.roomId,
              levelId: String(msg.levelId || 'openworld').slice(0, 24),
              hostId: client.id,
            });
            emitRoomState(client.roomId);
          }
        } else if (msg.type === 'room:leave') {
          leaveRoom(client);
        } else if (msg.type === 'player:sync' && client.roomId) {
          client.x = Number(msg.x) || 0;
          client.y = Number(msg.y) || 0;
          client.z = Number(msg.z) || 0;
          client.yaw = Number(msg.yaw) || 0;
          client.hp = Number(msg.hp) || 0;
          client.maxHp = Number(msg.maxHp) || 160;
          client.anim = String(msg.anim || 'idle').slice(0, 24);
          client.mounted = !!msg.mounted;
          broadcastRoom(client.roomId, {
            type: 'player:sync',
            id: client.id,
            name: client.name,
            x: client.x,
            y: client.y,
            z: client.z,
            yaw: client.yaw,
            hp: client.hp,
            maxHp: client.maxHp,
            anim: client.anim,
            mounted: client.mounted,
            attackSeq: Number(msg.attackSeq) || 0,
          }, client.id);
        } else if (msg.type === 'chat' && client.roomId) {
          const text = String(msg.text || '').trim().slice(0, 200);
          if (text) {
            broadcastRoom(client.roomId, {
              type: 'chat',
              channel: msg.channel === 'general' ? 'general' : 'party',
              from: client.name,
              fromId: client.id,
              text,
              at: Date.now(),
            });
          }
        } else if (msg.type === 'coop:hitBoss' && client.roomId) {
          broadcastRoom(client.roomId, {
            type: 'coop:hitBoss',
            fromId: client.id,
            fromName: client.name,
            dmg: Math.max(0, Math.min(2000, Number(msg.dmg) || 0)),
            postureDmg: Math.max(0, Math.min(1000, Number(msg.postureDmg) || 0)),
          }, client.id);
        }
      }
    });

    socket.on('close', () => leaveRoom(client));
    socket.on('error', () => leaveRoom(client));
  });

  return {
    server,
    rooms,
    leaderboards,
    start() {
      return new Promise((resolve) => {
        server.listen(port, bindHost, () => {
          const addr = server.address();
          resolve(typeof addr === 'object' && addr ? addr.port : port);
        });
      });
    },
    stop() {
      for (const room of rooms.values()) {
        for (const c of room.clients.values()) c.socket?.destroy?.();
      }
      rooms.clear();
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}

// Run standalone if executed directly (`node server/onlineServer.mjs` or `--lan`)
const __selfPath = url.fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__selfPath)) {
  const lanMode = process.argv.includes('--lan') || process.env.LAN === '1';
  const srv = createOnlineServer({
    port: Number(process.env.ONLINE_PORT || 8787),
    lan: lanMode,
    dataFile: path.resolve(process.cwd(), '.online', 'data.json'),
  });
  const bound = await srv.start();
  console.log(`11th Hour Online Co-op & Leaderboard server listening on http://127.0.0.1:${bound} (ws://127.0.0.1:${bound}/ws)`);
  if (lanMode) {
    for (const nets of Object.values(os.networkInterfaces())) {
      for (const n of nets ?? []) {
        if (n.family === 'IPv4' && !n.internal) {
          console.log(`  LAN friend WS URL: ws://${n.address}:${bound}/ws`);
        }
      }
    }
  }
}
