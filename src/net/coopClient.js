import { computeCoopDifficulty, scalePartyWorld } from './coopScaling.js';
import { RemotePlayerManager } from './remotePlayers.js';

/**
 * Unified Co-op Multiplayer, Local Cross-Tab Room, Simulated Ally & Online Leaderboard Client (`src/net/coopClient.js`).
 */

const ACCOUNT_KEY = '11th-hour.coopName.v1';
const OFFLINE_LB_KEY = '11th-hour.onlineLeaderboardCache.v1';

export class CoopManager {
  constructor(game, { storage = globalThis.localStorage ?? null } = {}) {
    this.game = game;
    this.storage = storage;
    this.playerId = `p_${Math.random().toString(36).slice(2, 9)}`;
    this.playerName = this._loadName();
    this.roomId = null;
    this.connected = false;
    this.transport = 'solo'; // 'solo' | 'ws' | 'broadcast'
    this.ws = null;
    this.wsUrl = null;
    this.bc = null;
    this.simAllies = [];
    this.players = [{ id: this.playerId, name: this.playerName, local: true }];
    this.scaling = computeCoopDifficulty(1);
    this.chatHistory = [];
    this.leaderboards = {};
    this._syncAcc = 0;
    this._atkSeq = 0;
    this.remote = new RemotePlayerManager(game);
    this._onChange = new Set();

    // Auto-join room from URL (`?room=my_party&coopBots=1`)
    this._checkUrlBoot();
  }

  _loadName() {
    try {
      return this.storage?.getItem?.(ACCOUNT_KEY) || 'Wanderer';
    } catch {
      return 'Wanderer';
    }
  }

  setPlayerName(name) {
    this.playerName = String(name || 'Wanderer').trim().slice(0, 24) || 'Wanderer';
    try { this.storage?.setItem?.(ACCOUNT_KEY, this.playerName); } catch {}
    const me = this.players.find((p) => p.id === this.playerId);
    if (me) me.name = this.playerName;
    this._notify();
    return this.playerName;
  }

  defaultWsUrl() {
    const h = String(globalThis.location?.hostname ?? '');
    if (!h) return 'ws://127.0.0.1:8787/ws';
    const isLocalOrLan = /^(localhost|127\.0\.0\.1|::1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[^.]+\.local)$/i.test(h);
    if (!isLocalOrLan) return '';
    const proto = globalThis.location?.protocol === 'https:' ? 'wss' : 'ws';
    return `${proto}://${h}:8787/ws`;
  }

  buildInviteUrl(roomOverride = null, wsOverride = null) {
    const loc = globalThis.location;
    const base = loc?.origin && loc.origin !== 'null'
      ? `${loc.origin}${loc.pathname || '/'}`
      : 'http://127.0.0.1:5173/';
    const u = new URL(base);
    u.searchParams.set('level', this.game?.level?.id || 'openworld');
    u.searchParams.set('room', String(roomOverride || this.roomId || 'sanctum_1').trim() || 'sanctum_1');
    const ws = String(wsOverride ?? this.wsUrl ?? this.defaultWsUrl()).trim();
    if (/^wss?:\/\//i.test(ws)) u.searchParams.set('coopWs', ws);
    return u.toString();
  }

  onChange(fn) {
    if (typeof fn === 'function') this._onChange.add(fn);
    return () => this._onChange.delete(fn);
  }

  _notify() {
    this._recomputeRoster();
    for (const fn of this._onChange) {
      try { fn(this); } catch {}
    }
    this.game?.events?.emit?.('coop:updated', {
      roomId: this.roomId,
      players: this.players.length,
      scaling: this.scaling,
    });
  }

  _checkUrlBoot() {
    try {
      const s = globalThis.location?.search;
      if (!s) return;
      const q = new URLSearchParams(s);
      const room = q.get('room');
      const ws = q.get('coopWs');
      const bots = Number(q.get('coopBots') || 0);
      if (ws) this.connectWebSocket(ws, room || 'public_realm');
      else if (room) this.joinLocalRoom(room);
      for (let i = 0; i < Math.min(3, Math.max(0, bots)); i++) this.addSimAlly();
    } catch {}
  }

  _recomputeRoster() {
    const netPeers = this._netPeers ?? [];
    const roster = [
      {
        id: this.playerId,
        name: this.playerName,
        local: true,
        hp: this.game?.player?.hp ?? 160,
        maxHp: this.game?.player?.maxHp ?? 160,
      },
      ...netPeers,
      ...this.simAllies,
    ];
    this.players = roster;
    this.scaling = computeCoopDifficulty(roster.length);
    this.remote?.syncRoster?.(roster, this.playerId);
    scalePartyWorld(this.game);
  }

  addSimAlly() {
    if (this.simAllies.length >= 3) return null;
    const idx = this.simAllies.length + 1;
    const p = this.game?.player?.position;
    const ally = {
      id: `sim_ally_${idx}`,
      name: `Phantom Ally #${idx}`,
      simBot: true,
      outfit: ['robe', 'cloak', 'shroud'][idx % 3],
      x: (p?.x ?? 0) + idx * 2.4,
      y: p?.y ?? 0,
      z: (p?.z ?? 0) + 1.8,
      hp: 180,
      maxHp: 180,
    };
    this.simAllies.push(ally);
    this.pushChat(`SERVER`, `${ally.name} joined your party (${this.players.length + 1}P Co-op).`, 'system');
    this._notify();
    return ally;
  }

  removeSimAlly() {
    const gone = this.simAllies.pop();
    if (!gone) return false;
    this.pushChat('SERVER', `${gone.name} departed.`, 'system');
    this._notify();
    return true;
  }

  joinLocalRoom(roomId = 'sanctum_1') {
    this.disconnect(false);
    this.roomId = String(roomId || 'sanctum_1').trim().slice(0, 24);
    this.transport = 'broadcast';
    this.connected = true;
    this._netPeers = [];
    if (typeof globalThis.BroadcastChannel === 'function') {
      this.bc = new globalThis.BroadcastChannel(`11th-hour-coop:${this.roomId}`);
      this.bc.onmessage = (ev) => this._handleMessage(ev.data);
      this.bc.postMessage({
        type: 'bc:join',
        id: this.playerId,
        name: this.playerName,
        outfit: this.game?.cosmetics?.snapshot?.()?.look ?? 'black',
      });
    }
    this.pushChat('SERVER', `Joined Local Co-op Room '${this.roomId}'`, 'system');
    this._notify();
    return true;
  }

  connectWebSocket(url = '', roomId = 'public_realm') {
    const cleanUrl = String(url ?? '').trim();
    if (!/^wss?:\/\//i.test(cleanUrl)) {
      this.pushChat('SERVER', 'Provide a WebSocket relay URL (ws:// or wss://) to play remotely, or use Local Room.', 'warn');
      this._notify();
      return false;
    }
    this.disconnect(false);
    this.wsUrl = cleanUrl;
    this.roomId = String(roomId || 'public_realm').trim().slice(0, 24);
    this._netPeers = [];
    if (typeof globalThis.WebSocket !== 'function') {
      this.pushChat('SERVER', 'WebSocket unavailable; using Local Broadcast Room.', 'warn');
      return this.joinLocalRoom(this.roomId);
    }
    try {
      const ws = new globalThis.WebSocket(cleanUrl);
      this.ws = ws;
      this.transport = 'ws';
      ws.onopen = () => {
        this.connected = true;
        ws.send(JSON.stringify({
          type: 'room:join',
          roomId: this.roomId,
          name: this.playerName,
          levelId: this.game?.level?.id ?? 'openworld',
          outfit: this.game?.cosmetics?.snapshot?.()?.look ?? 'black',
        }));
        this._notify();
      };
      ws.onmessage = (ev) => {
        try { this._handleMessage(JSON.parse(ev.data)); } catch {}
      };
      ws.onclose = () => {
        if (this.ws === ws) {
          this.connected = false;
          this.transport = 'solo';
          this._netPeers = [];
          this._notify();
        }
      };
      ws.onerror = () => {
        this.pushChat('SERVER', `Co-op server unreachable at ${url}`, 'warn');
      };
      return true;
    } catch {
      return false;
    }
  }

  disconnect(notify = true) {
    try { this.ws?.close?.(); } catch {}
    this.ws = null;
    if (this.bc) {
      try {
        this.bc.postMessage({ type: 'bc:leave', id: this.playerId });
        this.bc.close();
      } catch {}
    }
    this.bc = null;
    this.connected = false;
    this.transport = 'solo';
    this.roomId = null;
    this._netPeers = [];
    if (notify) this._notify();
  }

  _handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'welcome') {
      this.playerId = msg.id || this.playerId;
    } else if (msg.type === 'room:state') {
      this._netPeers = (msg.players ?? []).filter((p) => p.id !== this.playerId);
      this._notify();
    } else if (msg.type === 'bc:join' && msg.id && msg.id !== this.playerId) {
      const list = this._netPeers ?? [];
      if (!list.some((p) => p.id === msg.id)) {
        list.push({ id: msg.id, name: msg.name || 'Ally', outfit: msg.outfit || 'black', x: 0, y: 0, z: 0 });
        this._netPeers = list;
        this.bc?.postMessage?.({ type: 'bc:here', id: this.playerId, name: this.playerName, outfit: this.game?.cosmetics?.snapshot?.()?.look ?? 'black' });
        this._notify();
      }
    } else if (msg.type === 'bc:here' && msg.id && msg.id !== this.playerId) {
      const list = this._netPeers ?? [];
      if (!list.some((p) => p.id === msg.id)) {
        list.push({ id: msg.id, name: msg.name || 'Ally', outfit: msg.outfit || 'black', x: 0, y: 0, z: 0 });
        this._netPeers = list;
        this._notify();
      }
    } else if (msg.type === 'bc:leave' && msg.id) {
      this._netPeers = (this._netPeers ?? []).filter((p) => p.id !== msg.id);
      this._notify();
    } else if (msg.type === 'player:sync' && msg.id !== this.playerId) {
      this.remote?.applySyncPacket?.(msg);
    } else if (msg.type === 'chat') {
      this.pushChat(msg.from || 'Ally', msg.text, msg.channel === 'general' ? 'general' : msg.channel === 'system' ? 'system' : 'party');
    } else if (msg.type === 'coop:hitBoss' && msg.fromId !== this.playerId) {
      const boss = this.game?.dragon?.activeBoss ?? (this.game?.dragon?.isTesting ? null : this.game?.dragon);
      if (boss && boss.hp > 0 && msg.dmg > 0) {
        boss.hp = Math.max(1, boss.hp - msg.dmg);
        if (Number.isFinite(boss.posture) && msg.postureDmg > 0) boss.posture += msg.postureDmg;
      }
    }
  }

  pushChat(from, text, channel = 'party') {
    const clean = String(text ?? '').trim();
    if (!clean) return;
    const entry = { from, text: clean, channel, at: Date.now() };
    this.chatHistory.push(entry);
    if (this.chatHistory.length > 60) this.chatHistory.shift();
    const prefix = channel === 'system' ? '' : `[${from}] `;
    this.game?.hud?.logPanel?.add?.(`${prefix}${clean}`, channel === 'party' ? 'party' : channel);
  }

  sendChat(text, channel = 'party') {
    const clean = String(text ?? '').trim().slice(0, 200);
    if (!clean) return false;
    const pkt = { type: 'chat', channel, from: this.playerName, fromId: this.playerId, text: clean, at: Date.now() };
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(pkt));
    } else {
      this.pushChat(this.playerName, clean, channel);
      this.bc?.postMessage?.(pkt);
    }
    return true;
  }

  sendBossStrike(dmg, postureDmg = 0) {
    if (!this.connected) return;
    const pkt = { type: 'coop:hitBoss', fromId: this.playerId, dmg, postureDmg };
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(pkt));
    else this.bc?.postMessage?.(pkt);
  }

  async submitRecord(rec) {
    if (!rec) return null;
    const payload = {
      ...rec,
      playerName: this.playerName,
      coopPlayers: this.players.length,
    };
    try {
      const cache = JSON.parse(this.storage?.getItem?.(OFFLINE_LB_KEY) || '{}');
      const list = Array.isArray(cache[payload.level]) ? cache[payload.level] : [];
      list.push(payload);
      list.sort((a, b) => (a.timeMs - b.timeMs));
      cache[payload.level] = list.slice(0, 20);
      this.storage?.setItem?.(OFFLINE_LB_KEY, JSON.stringify(cache));
      this.leaderboards = cache;
    } catch {}

    const baseHttp = this.wsUrl ? this.wsUrl.replace(/^ws/i, 'http').replace(/\/ws$/i, '') : null;
    if (baseHttp && typeof globalThis.fetch === 'function') {
      try {
        const res = await fetch(`${baseHttp}/api/records`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: globalThis.AbortSignal?.timeout?.(2500),
        });
        if (res.ok) return await res.json();
      } catch {}
    }
    return { ok: true, offline: true, record: payload };
  }

  async fetchLeaderboards(levelId = null) {
    const baseHttp = this.wsUrl ? this.wsUrl.replace(/^ws/i, 'http').replace(/\/ws$/i, '') : null;
    if (baseHttp && typeof globalThis.fetch === 'function') {
      try {
        const q = levelId ? `?level=${encodeURIComponent(levelId)}` : '';
        const res = await fetch(`${baseHttp}/api/leaderboards${q}`, {
          signal: globalThis.AbortSignal?.timeout?.(2500),
        });
        if (res.ok) {
          const data = await res.json();
          if (data.ok) {
            if (levelId) this.leaderboards[levelId] = data.leaderboards;
            else this.leaderboards = data.leaderboards;
            return this.leaderboards;
          }
        }
      } catch {}
    }
    try {
      this.leaderboards = JSON.parse(this.storage?.getItem?.(OFFLINE_LB_KEY) || '{}');
    } catch { this.leaderboards = {}; }
    return this.leaderboards;
  }

  update(dt) {
    this.remote?.update?.(dt);
    if (!this.connected) return;
    this._syncAcc += dt;
    if (this._syncAcc >= 0.05) {
      this._syncAcc = 0;
      const p = this.game?.player;
      if (p?.position) {
        const pkt = {
          type: 'player:sync',
          id: this.playerId,
          name: this.playerName,
          x: +p.position.x.toFixed(2),
          y: +p.position.y.toFixed(2),
          z: +p.position.z.toFixed(2),
          yaw: +(p.rotation?.y ?? 0).toFixed(2),
          hp: Math.round(p.hp ?? 160),
          maxHp: Math.round(p.maxHp ?? 160),
          anim: p.state ?? 'idle',
          mounted: !!p.mounted,
        };
        if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(pkt));
        else this.bc?.postMessage?.(pkt);
      }
    }
  }

  dispose() {
    this.disconnect(false);
    this.remote?.dispose?.();
  }
}
