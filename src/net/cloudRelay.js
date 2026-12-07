/**
 * Zero-Dependency Cross-Site / Cross-Device Cloud Relay (`src/net/cloudRelay.js`).
 * Implements a lightweight MQTT-over-WSS pub/sub transport over native browser WebSockets so
 * players across different websites, browsers, laptops, and mobile phones can host, PIN-lock,
 * wait in lobby, and sync co-op worlds without running a manual server or exposing LAN ports.
 */

const CLOUD_BROKERS = Object.freeze([
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
]);

const TOPIC_PREFIX = '11thhour/coop/v1/';
const KEEPALIVE_SEC = 45;
const UTF8_ENC = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const UTF8_DEC = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

function utf8Bytes(str) {
  if (UTF8_ENC) return UTF8_ENC.encode(String(str));
  const out = [];
  for (let i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
  return new Uint8Array(out);
}

function decodeUtf8(bytes) {
  if (UTF8_DEC) return UTF8_DEC.decode(bytes);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return s;
}

function encodeString(str) {
  const b = utf8Bytes(str);
  const out = new Uint8Array(2 + b.length);
  out[0] = (b.length >> 8) & 0xff;
  out[1] = b.length & 0xff;
  out.set(b, 2);
  return out;
}

function encodeRemLen(n) {
  const bytes = [];
  let v = n;
  do {
    let d = v % 128;
    v = Math.floor(v / 128);
    if (v > 0) d |= 0x80;
    bytes.push(d);
  } while (v > 0);
  return bytes;
}

function buildPacket(headerByte, varHeader, payload) {
  const rem = encodeRemLen(varHeader.length + payload.length);
  const out = new Uint8Array(1 + rem.length + varHeader.length + payload.length);
  let pos = 0;
  out[pos++] = headerByte;
  out.set(rem, pos); pos += rem.length;
  if (varHeader.length) { out.set(varHeader, pos); pos += varHeader.length; }
  if (payload.length) out.set(payload, pos);
  return out;
}

function mqttConnectPacket(clientId) {
  // MQTT 3.1.1 CONNECT, cleanSession = 1, keepalive = 45s
  const vh = new Uint8Array([0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, (KEEPALIVE_SEC >> 8) & 0xff, KEEPALIVE_SEC & 0xff]);
  const pl = encodeString(clientId);
  return buildPacket(0x10, vh, pl);
}

function mqttSubscribePacket(packetId, topic) {
  const vh = new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]);
  const t = encodeString(topic);
  const pl = new Uint8Array(t.length + 1);
  pl.set(t, 0);
  pl[t.length] = 0x00; // QoS 0
  return buildPacket(0x82, vh, pl);
}

function mqttPublishPacket(topic, text) {
  const vh = encodeString(topic);
  const pl = utf8Bytes(text);
  return buildPacket(0x30, vh, pl); // QoS 0
}

function parseMqttPackets(data) {
  const u = data instanceof Uint8Array ? data : new Uint8Array(data);
  const out = [];
  let i = 0;
  while (i + 2 <= u.length) {
    const type = u[i++] >> 4;
    let mul = 1, len = 0, d = 0;
    do {
      if (i >= u.length) return out;
      d = u[i++];
      len += (d & 0x7f) * mul;
      mul *= 128;
    } while ((d & 0x80) !== 0);
    if (i + len > u.length) break;
    const body = u.subarray(i, i + len);
    i += len;
    if (type === 3 && body.length >= 2) {
      const tLen = (body[0] << 8) | body[1];
      if (2 + tLen <= body.length) {
        out.push({
          topic: decodeUtf8(body.subarray(2, 2 + tLen)),
          payload: decodeUtf8(body.subarray(2 + tLen)),
        });
      }
    }
  }
  return out;
}

/**
 * Deterministic salted non-reversible PIN digest (`hashPin`).
 * Never leaves the secret PIN in URL parameters or plain-text room traffic.
 */
export function hashPin(roomId, pin) {
  const cleanPin = String(pin ?? '').trim();
  if (!cleanPin) return '';
  const cleanRoom = String(roomId ?? 'sanctum_1').trim().toLowerCase();
  const input = `11th-hour-pin::${cleanRoom}::${cleanPin}`;
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x9e3779b9 >>> 0;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= (c + i * 31);
    h2 = Math.imul(h2 ^ (h2 >>> 15), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function normalizeRoomCode(raw) {
  return String(raw ?? 'sanctum_1')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 24) || 'sanctum_1';
}

export function generateRoomCode() {
  const words = ['ash', 'ember', 'cinder', 'veil', 'star', 'oak', 'grove', 'sanctum'];
  const w = words[Math.floor(Math.random() * words.length)];
  const n = 1000 + Math.floor(Math.random() * 9000);
  return `${w}_${n}`;
}

/**
 * Cross-site / cross-device pubsub relay over WSS with automatic failover across public brokers.
 */
export class CloudRoomRelay {
  constructor({ roomId, clientId, onOpen, onMessage, onError, onClose } = {}) {
    this.roomId = normalizeRoomCode(roomId);
    this.topic = `${TOPIC_PREFIX}${this.roomId}`;
    this.clientId = `11h_${String(clientId || 'p').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12)}_${Math.random().toString(36).slice(2, 6)}`;
    this.onOpen = onOpen;
    this.onMessage = onMessage;
    this.onError = onError;
    this.onClose = onClose;
    this.ws = null;
    this.ready = false;
    this.disposed = false;
    this._pingTimer = null;
    this._brokerIdx = 0;
    this._connect();
  }

  _connect() {
    if (this.disposed || typeof globalThis.WebSocket !== 'function') return;
    const brokerUrl = CLOUD_BROKERS[this._brokerIdx % CLOUD_BROKERS.length];
    this.brokerUrl = brokerUrl;
    let ws;
    try {
      ws = new globalThis.WebSocket(brokerUrl, 'mqtt');
    } catch {
      this._failover();
      return;
    }
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    let openedOnce = false;

    ws.onopen = () => {
      if (this.disposed || this.ws !== ws) {
        try { ws.close(); } catch {}
        return;
      }
      openedOnce = true;
      try {
        ws.send(mqttConnectPacket(this.clientId));
        ws.send(mqttSubscribePacket(1, this.topic));
      } catch {
        this._failover();
        return;
      }
      this.ready = true;
      this._pingTimer = setInterval(() => {
        if (this.ws === ws && ws.readyState === 1) {
          try { ws.send(new Uint8Array([0xc0, 0x00])); } catch {}
        }
      }, 25000);
      this.onOpen?.(this);
    };

    ws.onmessage = (ev) => {
      if (this.disposed || this.ws !== ws) return;
      const buf = ev?.data;
      if (!buf || typeof buf === 'string') return;
      for (const pkt of parseMqttPackets(buf)) {
        if (pkt.topic !== this.topic) continue;
        try {
          const msg = JSON.parse(pkt.payload);
          this.onMessage?.(msg);
        } catch { /* ignore malformed packet */ }
      }
    };

    ws.onerror = () => {
      if (!openedOnce && !this.disposed) this._failover();
      else this.onError?.(new Error(`Cloud relay error on ${brokerUrl}`));
    };

    ws.onclose = () => {
      if (this._pingTimer) {
        clearInterval(this._pingTimer);
        this._pingTimer = null;
      }
      const wasReady = this.ready;
      this.ready = false;
      if (!openedOnce && !this.disposed) {
        this._failover();
      } else if (wasReady && !this.disposed) {
        this.onClose?.();
      }
    };
  }

  _failover() {
    if (this.disposed) return;
    try { this.ws?.close?.(); } catch {}
    this.ws = null;
    this._brokerIdx++;
    if (this._brokerIdx >= CLOUD_BROKERS.length) {
      this.onError?.(new Error('All cloud co-op relays unreachable'));
      return;
    }
    this._connect();
  }

  send(msg) {
    if (this.disposed || !this.ws || this.ws.readyState !== 1) return false;
    try {
      this.ws.send(mqttPublishPacket(this.topic, JSON.stringify(msg)));
      return true;
    } catch {
      return false;
    }
  }

  close() {
    this.disposed = true;
    this.ready = false;
    if (this._pingTimer) {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === 1) this.ws.send(new Uint8Array([0xe0, 0x00]));
        this.ws.close();
      } catch {}
    }
    this.ws = null;
  }
}
