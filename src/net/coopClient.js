import { computeCoopDifficulty, scalePartyWorld } from './coopScaling.js';
import { RemotePlayerManager } from './remotePlayers.js';
import { CloudRoomRelay, hashPin, normalizeRoomCode } from './cloudRelay.js';

/**
 * Unified Co-op Multiplayer, Cross-Site Cloud Room, PIN Security, Lobby Gate & Leaderboards (`src/net/coopClient.js`).
 */

const ACCOUNT_KEY = '11th-hour.coopName.v1';
const OFFLINE_LB_KEY = '11th-hour.onlineLeaderboardCache.v1';
const SESSION_KEY = '11th-hour.coopSession.v1';

export class CoopManager {
  constructor(game, { storage = globalThis.localStorage ?? null } = {}) {
    this.game = game;
    this.storage = storage;
    this.playerId = `p_${Math.random().toString(36).slice(2, 9)}`;
    this.playerName = this._loadName();
    this.roomId = null;
    this.connected = false;
    this.transport = 'solo'; // 'solo' | 'cloud' | 'ws' | 'broadcast'
    this.ws = null;
    this.wsUrl = null;
    this.cloud = null;
    this.bc = null;

    // Host / PIN / Open World Waiting Gate state
    this.isHost = false;
    this.hostId = null;
    this.pinProtected = false;
    this.hostPinHash = '';
    this.guestPinHash = '';
    this.waitForPlayers = true; // default ON when hosting Co-op: require >=2P before entering Open World
    this.worldStarted = false;
    this.authStatus = 'idle'; // 'idle' | 'connecting' | 'needs_pin' | 'pending' | 'accepted' | 'rejected'
    this.authError = '';

    this.simAllies = [];
    this._netPeers = [];
    this.players = [{ id: this.playerId, name: this.playerName, local: true }];
    this.scaling = computeCoopDifficulty(1);
    this.chatHistory = [];
    this.leaderboards = {};
    this._syncAcc = 0;
    this._atkSeq = 0;
    this._heartbeatAcc = 0;
    this._seenMsgIds = new Set();
    this.remote = new RemotePlayerManager(game);
    this._onChange = new Set();
    this._urlBoot = this._parseUrlBoot();

    // Legacy tests without HUD still boot straight via URL params when present without wait-PIN
    if (this._urlBoot && !this._urlBoot.pinreq && this._urlBoot.ws && !game?.hud) {
      this.connectWebSocket(this._urlBoot.ws, this._urlBoot.room);
    }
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

  buildInviteUrl(roomOverride = null, wsOverride = null, opts = {}) {
    const loc = globalThis.location;
    const base = loc?.origin && loc.origin !== 'null'
      ? `${loc.origin}${loc.pathname || '/'}`
      : 'http://127.0.0.1:5173/';
    const u = new URL(base);
    u.searchParams.set('level', 'openworld');
    const rm = normalizeRoomCode(roomOverride || this.roomId || 'sanctum_1');
    u.searchParams.set('room', rm);
    const ws = String(wsOverride ?? (this.transport === 'ws' ? this.wsUrl : '') ?? '').trim();
    if (/^wss?:\/\//i.test(ws)) {
      u.searchParams.set('coopWs', ws);
      u.searchParams.set('coopMode', 'ws');
    } else {
      u.searchParams.set('coopMode', 'cloud');
    }
    const locked = opts.pinProtected !== undefined ? !!opts.pinProtected : !!this.pinProtected;
    if (locked) u.searchParams.set('pinreq', '1');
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
      canEnterWorld: this.canEnterOpenWorld(),
    });
  }

  _parseUrlBoot() {
    try {
      const s = globalThis.location?.search;
      if (!s) return null;
      const q = new URLSearchParams(s);
      const room = q.get('room');
      const ws = q.get('coopWs');
      const mode = (q.get('coopMode') || '').toLowerCase();
      const pinreq = q.get('pinreq') === '1';
      const bots = Math.min(3, Math.max(0, Number(q.get('coopBots') || 0)));
      if (!room && !ws && !bots) return null;
      return { room: room ? normalizeRoomCode(room) : null, ws, mode, pinreq, bots };
    } catch {
      return null;
    }
  }

  _saveSession() {
    try {
      const ss = globalThis.sessionStorage;
      if (!ss) return;
      if (!this.connected || !this.roomId) {
        ss.removeItem(SESSION_KEY);
        return;
      }
      ss.setItem(SESSION_KEY, JSON.stringify({
        roomId: this.roomId,
        transport: this.transport,
        wsUrl: this.wsUrl,
        isHost: this.isHost,
        pinProtected: this.pinProtected,
        pinHash: this.isHost ? this.hostPinHash : this.guestPinHash,
        waitForPlayers: this.waitForPlayers,
        worldStarted: this.worldStarted,
        at: Date.now(),
      }));
    } catch {}
  }

  _loadSession() {
    try {
      const raw = globalThis.sessionStorage?.getItem?.(SESSION_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s?.roomId || Date.now() - Number(s.at) > 120000) return null;
      return s;
    } catch {
      return null;
    }
  }

  /** Called right after game.hud mounts in main.js so invites & reload sessions open Lobby cleanly. */
  handlePostHudInit() {
    const saved = this._loadSession();
    if (saved && saved.roomId) {
      if (saved.isHost) {
        if (saved.transport === 'ws' && saved.wsUrl) {
          this.connectWebSocket(saved.wsUrl, saved.roomId, { host: true, pinHash: saved.pinHash, waitForPlayers: saved.waitForPlayers, worldStarted: saved.worldStarted });
        } else if (saved.transport === 'broadcast') {
          this.joinLocalRoom(saved.roomId, { host: true, pinHash: saved.pinHash, waitForPlayers: saved.waitForPlayers, worldStarted: saved.worldStarted });
        } else {
          this.joinCloudRoom(saved.roomId, { host: true, pinHash: saved.pinHash, waitForPlayers: saved.waitForPlayers, worldStarted: saved.worldStarted });
        }
      } else {
        if (saved.transport === 'ws' && saved.wsUrl) {
          this.connectWebSocket(saved.wsUrl, saved.roomId, { host: false, pinHash: saved.pinHash });
        } else if (saved.transport === 'broadcast') {
          this.joinLocalRoom(saved.roomId, { host: false, pinHash: saved.pinHash });
        } else {
          this.joinCloudRoom(saved.roomId, { host: false, pinHash: saved.pinHash });
        }
      }
      if (!saved.worldStarted) this.game?.hud?.coopUi?.open?.('play');
      return;
    }

    const u = this._urlBoot;
    if (!u) return;
    if (u.bots > 0) {
      for (let i = 0; i < u.bots; i++) this.addSimAlly();
    }
    if (!u.room && !u.ws) return;
    const room = u.room || 'sanctum_1';

    if (u.ws && u.mode === 'ws') {
      if (u.pinreq) {
        this.roomId = room;
        this.wsUrl = u.ws;
        this.transport = 'ws';
        this.pinProtected = true;
        this.authStatus = 'needs_pin';
        this.authError = '';
        this._notify();
        this.game?.hud?.coopUi?.open?.('play');
      } else {
        this.connectWebSocket(u.ws, room, { host: false });
        this.game?.hud?.coopUi?.open?.('play');
      }
    } else {
      // Cross-site invite default (?room=..., with optional ?pinreq=1)
      if (u.pinreq) {
        this.roomId = room;
        this.transport = 'cloud';
        this.pinProtected = true;
        this.authStatus = 'needs_pin';
        this.authError = '';
        this._notify();
        this.game?.hud?.coopUi?.open?.('play');
      } else {
        this.joinCloudRoom(room, { host: false });
        this.game?.hud?.coopUi?.open?.('play');
      }
    }
  }

  _recomputeRoster() {
    const netPeers = this._netPeers ?? [];
    const roster = [
      {
        id: this.playerId,
        name: this.playerName,
        local: true,
        isHost: this.isHost,
        hp: this.game?.player?.hp ?? 160,
        maxHp: this.game?.player?.maxHp ?? 160,
        outfit: this.game?.cosmetics?.snapshot?.()?.look ?? 'black',
      },
      ...netPeers,
      ...this.simAllies,
    ];
    this.players = roster;
    this.scaling = computeCoopDifficulty(roster.length);
    this.remote?.syncRoster?.(roster, this.playerId);
    scalePartyWorld(this.game);
  }

  /** True if player is allowed to enter Open World (when hosting with Wait Gate ON, requires >= 2P in room). */
  canEnterOpenWorld() {
    if (!this.connected) return true;
    if (this.isHost) {
      if (!this.waitForPlayers) return true;
      return this.players.length >= 2;
    }
    if (this.authStatus !== 'accepted') return false;
    return this.worldStarted || this.players.length >= 2;
  }

  setWaitForPlayers(on) {
    this.waitForPlayers = !!on;
    this._saveSession();
    this._notify();
    return this.waitForPlayers;
  }

  /** Host creates or launches Open World together for the party once Wait Gate is satisfied. */
  launchWorld() {
    if (!this.canEnterOpenWorld()) {
      const need = 'Waiting for at least 1 other player to join the room first.';
      this.authError = need;
      this.pushChat('SERVER', need, 'warn');
      this._notify();
      return { ok: false, reason: need };
    }
    if (this.connected) {
      this.worldStarted = true;
      this._saveSession();
      this._emitRaw({
        type: 'room:launch',
        roomId: this.roomId,
        hostId: this.playerId,
        levelId: 'openworld',
      });
      if (this.isHost) this._broadcastHostState();
    }
    this._enterOpenWorldLocal();
    return { ok: true };
  }

  _enterOpenWorldLocal() {
    const g = this.game;
    if (!g) return;
    g.hud?.coopUi?.close?.();
    if (g.state === 'explore' || g.state === 'boss' || g.state === 'bossIntro') return;
    g.hud?.titleUi?.menu?.openDevicePrompt?.(false);
    if (g.level?.id === 'openworld' && g.flow?.beginFromTitle) {
      if (!g.flow.beginFromTitle()) {
        g.flow.autoBegin = true;
      }
    } else if (typeof g.pickLevel === 'function') {
      this._saveSession();
      g.pickLevel('openworld', { begin: true });
    }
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
    this.pushChat('SERVER', `${ally.name} joined your party (${this.players.length + 1}P Co-op).`, 'system');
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

  /**
   * Host or join a zero-config cross-site / cross-device Cloud Room (uses CloudRoomRelay over WSS + BroadcastChannel mirror).
   */
  joinCloudRoom(roomId = 'sanctum_1', opts = {}) {
    const cleanRoom = normalizeRoomCode(roomId);
    this.disconnect(false);
    this.roomId = cleanRoom;
    this.transport = 'cloud';
    this.isHost = !!opts.host;
    this.hostId = this.isHost ? this.playerId : null;
    this.waitForPlayers = opts.waitForPlayers !== undefined ? !!opts.waitForPlayers : true;
    this.worldStarted = !!opts.worldStarted;
    const rawPin = String(opts.pin ?? '').trim();
    const preHash = String(opts.pinHash ?? '').trim();
    const resolvedHash = preHash || (rawPin ? hashPin(cleanRoom, rawPin) : '');

    if (this.isHost) {
      this.pinProtected = !!resolvedHash;
      this.hostPinHash = resolvedHash;
      this.guestPinHash = '';
      this.authStatus = 'accepted';
      this.authError = '';
      this.connected = true;
    } else {
      this.pinProtected = !!opts.pinreq || !!resolvedHash;
      this.hostPinHash = '';
      this.guestPinHash = resolvedHash;
      this.authStatus = 'connecting';
      this.authError = '';
      this.connected = true;
    }

    // Same-origin local BroadcastChannel mirror so 2 local tabs also sync instantly
    if (typeof globalThis.BroadcastChannel === 'function') {
      this.bc = new globalThis.BroadcastChannel(`11th-hour-coop:${cleanRoom}`);
      this.bc.onmessage = (ev) => this._handleMessage(ev.data);
    }

    const onReady = () => {
      if (this.transport !== 'cloud' || this.roomId !== cleanRoom) return;
      if (this.isHost) {
        this._broadcastHostState();
        this.pushChat('SERVER', `Hosting Room '${cleanRoom}'${this.pinProtected ? ' [PIN Locked]' : ''}. Share Invite Link & wait for player.`, 'system');
      } else {
        this.authStatus = 'pending';
        this._sendJoinRequest();
      }
      this._saveSession();
      this._notify();
    };

    if (typeof globalThis.WebSocket === 'function') {
      this.cloud = new CloudRoomRelay({
        roomId: cleanRoom,
        clientId: this.playerId,
        onOpen: onReady,
        onMessage: (msg) => this._handleMessage(msg),
        onError: (err) => {
          this.pushChat('SERVER', `${err?.message || 'Cloud relay fallback: Local Broadcast active'}`, 'warn');
          this._notify();
        },
        onClose: () => {
          if (this.transport === 'cloud') {
            this.pushChat('SERVER', 'Cloud connection interrupted.', 'warn');
            this._notify();
          }
        },
      });
    } else {
      onReady();
    }

    this._saveSession();
    this._notify();
    return true;
  }

  /** Local same-browser tab room via BroadcastChannel. */
  joinLocalRoom(roomId = 'sanctum_1', opts = {}) {
    const cleanRoom = normalizeRoomCode(roomId);
    this.disconnect(false);
    this.roomId = cleanRoom;
    this.transport = 'broadcast';
    this.isHost = !!opts.host;
    this.hostId = this.isHost ? this.playerId : null;
    this.waitForPlayers = opts.waitForPlayers !== undefined ? !!opts.waitForPlayers : true;
    this.worldStarted = !!opts.worldStarted;
    const rawPin = String(opts.pin ?? '').trim();
    const preHash = String(opts.pinHash ?? '').trim();
    const resolvedHash = preHash || (rawPin ? hashPin(cleanRoom, rawPin) : '');

    if (this.isHost) {
      this.pinProtected = !!resolvedHash;
      this.hostPinHash = resolvedHash;
      this.authStatus = 'accepted';
    } else {
      this.pinProtected = !!opts.pinreq || !!resolvedHash;
      this.guestPinHash = resolvedHash;
      this.authStatus = this.pinProtected && !resolvedHash ? 'needs_pin' : 'accepted';
    }
    this.authError = '';
    this.connected = true;
    this._netPeers = [];
    if (typeof globalThis.BroadcastChannel === 'function') {
      this.bc = new globalThis.BroadcastChannel(`11th-hour-coop:${this.roomId}`);
      this.bc.onmessage = (ev) => this._handleMessage(ev.data);
      if (this.isHost) {
        this._broadcastHostState();
      } else {
        this._sendJoinRequest();
        this.bc.postMessage({
          type: 'bc:join',
          id: this.playerId,
          name: this.playerName,
          pinHash: this.guestPinHash,
          outfit: this.game?.cosmetics?.snapshot?.()?.look ?? 'black',
        });
      }
    }
    this.pushChat('SERVER', `Joined Local Co-op Room '${this.roomId}'`, 'system');
    this._saveSession();
    this._notify();
    return true;
  }

  connectWebSocket(url = '', roomId = 'public_realm', opts = {}) {
    const cleanUrl = String(url ?? '').trim();
    if (!/^wss?:\/\//i.test(cleanUrl)) {
      this.pushChat('SERVER', 'Provide a WebSocket relay URL (ws:// or wss://) to use private server, or click HOST / JOIN CLOUD ROOM.', 'warn');
      this._notify();
      return false;
    }
    this.disconnect(false);
    this.wsUrl = cleanUrl;
    const cleanRoom = normalizeRoomCode(roomId || 'public_realm');
    this.roomId = cleanRoom;
    this.isHost = !!opts.host;
    this.waitForPlayers = opts.waitForPlayers !== undefined ? !!opts.waitForPlayers : true;
    this.worldStarted = !!opts.worldStarted;
    const rawPin = String(opts.pin ?? '').trim();
    const preHash = String(opts.pinHash ?? '').trim();
    const resolvedHash = preHash || (rawPin ? hashPin(cleanRoom, rawPin) : '');
    if (this.isHost) {
      this.pinProtected = !!resolvedHash;
      this.hostPinHash = resolvedHash;
      this.authStatus = 'connecting';
    } else {
      this.pinProtected = !!opts.pinreq || !!resolvedHash;
      this.guestPinHash = resolvedHash;
      this.authStatus = 'connecting';
    }
    this.authError = '';
    this._netPeers = [];
    if (typeof globalThis.WebSocket !== 'function') {
      this.pushChat('SERVER', 'WebSocket unavailable; using Local Broadcast Room.', 'warn');
      return this.joinLocalRoom(cleanRoom, opts);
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
          createRoom: this.isHost,
          pinHash: this.isHost ? this.hostPinHash : this.guestPinHash,
          worldStarted: this.worldStarted,
          name: this.playerName,
          levelId: this.game?.level?.id ?? 'openworld',
          outfit: this.game?.cosmetics?.snapshot?.()?.look ?? 'black',
        }));
        this._saveSession();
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
        this.pushChat('SERVER', `Co-op server unreachable at ${cleanUrl}`, 'warn');
      };
      return true;
    } catch {
      return false;
    }
  }

  /** Submit a Room PIN/Password when prompted on join or after rejection. */
  submitPin(pin) {
    const rm = this.roomId || 'sanctum_1';
    const cleanPin = String(pin ?? '').trim();
    if (!cleanPin) {
      this.authError = 'Please enter the Room PIN / Password.';
      this._notify();
      return false;
    }
    const h = hashPin(rm, cleanPin);
    this.guestPinHash = h;
    this.authError = '';
    this.authStatus = 'pending';
    if (this.transport === 'ws' && this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify({
        type: 'room:join',
        roomId: rm,
        createRoom: false,
        pinHash: h,
        name: this.playerName,
        levelId: this.game?.level?.id ?? 'openworld',
        outfit: this.game?.cosmetics?.snapshot?.()?.look ?? 'black',
      }));
    } else if (this.transport === 'ws' && this.wsUrl) {
      return this.connectWebSocket(this.wsUrl, rm, { host: false, pinHash: h });
    } else if (this.transport === 'cloud' && !this.cloud) {
      return this.joinCloudRoom(rm, { host: false, pinHash: h });
    } else {
      this._sendJoinRequest();
    }
    this._saveSession();
    this._notify();
    return true;
  }

  _sendJoinRequest() {
    this._emitRaw({
      type: 'room:joinReq',
      id: this.playerId,
      roomId: this.roomId,
      name: this.playerName,
      pinHash: this.guestPinHash,
      levelId: this.game?.level?.id ?? 'openworld',
      outfit: this.game?.cosmetics?.snapshot?.()?.look ?? 'black',
    });
  }

  _broadcastHostState() {
    if (!this.isHost || !this.connected) return;
    const roster = [
      {
        id: this.playerId,
        name: this.playerName,
        levelId: this.game?.level?.id ?? 'openworld',
        hp: Math.round(this.game?.player?.hp ?? 160),
        maxHp: Math.round(this.game?.player?.maxHp ?? 160),
        outfit: this.game?.cosmetics?.snapshot?.()?.look ?? 'black',
        x: +(this.game?.player?.position?.x ?? 0).toFixed(2),
        y: +(this.game?.player?.position?.y ?? 0).toFixed(2),
        z: +(this.game?.player?.position?.z ?? 0).toFixed(2),
      },
      ...(this._netPeers ?? []),
    ];
    this._emitRaw({
      type: 'room:state',
      roomId: this.roomId,
      hostId: this.playerId,
      pinProtected: this.pinProtected,
      worldStarted: this.worldStarted,
      players: roster,
      scaling: computeCoopDifficulty(roster.length + this.simAllies.length),
    });
  }

  _emitRaw(pkt) {
    if (!pkt || typeof pkt !== 'object') return;
    const msg = { ...pkt, fromId: pkt.fromId ?? this.playerId, _mid: `${this.playerId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` };
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(msg));
    } else {
      this.cloud?.send?.(msg);
      this.bc?.postMessage?.(msg);
    }
  }

  disconnect(notify = true) {
    if (this.connected && this.roomId) {
      try {
        if (this.ws && this.ws.readyState === 1) {
          this.ws.send(JSON.stringify({ type: 'room:leave', roomId: this.roomId }));
        } else {
          const leave = { type: 'bc:leave', id: this.playerId, roomId: this.roomId };
          this.cloud?.send?.(leave);
          this.bc?.postMessage?.(leave);
        }
      } catch {}
    }
    try { this.ws?.close?.(); } catch {}
    this.ws = null;
    try { this.cloud?.close?.(); } catch {}
    this.cloud = null;
    try { this.bc?.close?.(); } catch {}
    this.bc = null;
    this.connected = false;
    this.transport = 'solo';
    this.roomId = null;
    this.isHost = false;
    this.hostId = null;
    this.pinProtected = false;
    this.hostPinHash = '';
    this.guestPinHash = '';
    this.worldStarted = false;
    this.authStatus = 'idle';
    this.authError = '';
    this._netPeers = [];
    this._saveSession();
    if (notify) this._notify();
  }

  _handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg._mid) {
      if (this._seenMsgIds.has(msg._mid)) return;
      this._seenMsgIds.add(msg._mid);
      if (this._seenMsgIds.size > 300) {
        const first = this._seenMsgIds.values().next().value;
        this._seenMsgIds.delete(first);
      }
    }
    if (msg.fromId === this.playerId && msg.type !== 'room:state' && msg.type !== 'chat') return;

    if (msg.type === 'welcome') {
      this.playerId = msg.id || this.playerId;
    } else if (msg.type === 'room:joinReq') {
      if (!this.isHost || msg.id === this.playerId || msg.roomId !== this.roomId) return;
      if (this.pinProtected && msg.pinHash !== this.hostPinHash) {
        this._emitRaw({
          type: 'room:rejected',
          targetId: msg.id,
          roomId: this.roomId,
          pinProtected: true,
          reason: msg.pinHash ? 'Incorrect Room PIN / Password' : 'Room PIN / Password required',
        });
        return;
      }
      const list = this._netPeers ?? [];
      if (!list.some((p) => p.id === msg.id)) {
        list.push({
          id: msg.id,
          name: String(msg.name || 'Ally').slice(0, 24),
          outfit: msg.outfit || 'black',
          x: 0,
          y: 0,
          z: 0,
          hp: 160,
          maxHp: 160,
        });
        this._netPeers = list;
        this.pushChat('SERVER', `${msg.name || 'Ally'} joined room '${this.roomId}' (${list.length + 1}P Co-op).`, 'system');
      }
      this._emitRaw({
        type: 'room:accepted',
        targetId: msg.id,
        roomId: this.roomId,
        hostId: this.playerId,
        pinProtected: this.pinProtected,
        worldStarted: this.worldStarted,
      });
      this._broadcastHostState();
      if (this.worldStarted) {
        this._emitRaw({ type: 'room:launch', roomId: this.roomId, hostId: this.playerId, levelId: 'openworld' });
      }
      this._notify();
    } else if (msg.type === 'room:accepted') {
      if (msg.targetId && msg.targetId !== this.playerId) return;
      this.hostId = msg.hostId || this.hostId;
      this.pinProtected = !!msg.pinProtected;
      this.authStatus = 'accepted';
      this.authError = '';
      if (msg.worldStarted) {
        this.worldStarted = true;
        this._enterOpenWorldLocal();
      }
      this._saveSession();
      this._notify();
    } else if (msg.type === 'room:rejected') {
      if (msg.targetId && msg.targetId !== this.playerId) return;
      this.pinProtected = !!msg.pinProtected;
      this.authStatus = 'rejected';
      this.authError = msg.reason || 'Incorrect Room PIN / Password';
      this._netPeers = [];
      this.pushChat('SERVER', this.authError, 'warn');
      this._notify();
    } else if (msg.type === 'room:state') {
      if (msg.roomId && this.roomId && msg.roomId !== this.roomId) return;
      if (this.isHost && msg.hostId && msg.hostId !== this.playerId && this.transport !== 'ws') return;
      if (!this.isHost && msg.pinProtected && this.authStatus !== 'accepted' && !msg.players?.some?.((p) => p.id === this.playerId)) {
        this.pinProtected = true;
        if (this.authStatus !== 'rejected') this.authStatus = 'needs_pin';
        this._notify();
        return;
      }
      if (!this.isHost && msg.hostId) {
        this.hostId = msg.hostId;
        this.isHost = msg.hostId === this.playerId;
      }
      if (msg.players?.some?.((p) => p.id === this.playerId)) {
        this.authStatus = 'accepted';
        this.authError = '';
      }
      this.pinProtected = !!msg.pinProtected;
      const prevStarted = this.worldStarted;
      this.worldStarted = !!msg.worldStarted;
      this._netPeers = (msg.players ?? []).filter((p) => p.id !== this.playerId);
      if (!prevStarted && this.worldStarted && this.authStatus === 'accepted') {
        this._enterOpenWorldLocal();
      }
      this._notify();
    } else if (msg.type === 'room:launch') {
      if (msg.roomId && this.roomId && msg.roomId !== this.roomId) return;
      if (!this.isHost && this.authStatus !== 'accepted') return;
      this.worldStarted = true;
      this._enterOpenWorldLocal();
      this._notify();
    } else if (msg.type === 'bc:join' && msg.id && msg.id !== this.playerId) {
      if (this.pinProtected && this.isHost && msg.pinHash !== this.hostPinHash) return;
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
      const prevLen = (this._netPeers ?? []).length;
      this._netPeers = (this._netPeers ?? []).filter((p) => p.id !== msg.id);
      if (this._netPeers.length !== prevLen) {
        if (this.isHost) this._broadcastHostState();
        this._notify();
      }
    } else if (msg.type === 'player:sync' && msg.id !== this.playerId) {
      if (!this.isHost && this.authStatus !== 'accepted') return;
      this.remote?.applySyncPacket?.(msg);
    } else if (msg.type === 'chat') {
      if (!this.isHost && this.authStatus !== 'accepted' && msg.channel === 'party') return;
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
      this._emitRaw(pkt);
    }
    return true;
  }

  sendBossStrike(dmg, postureDmg = 0) {
    if (!this.connected) return;
    this._emitRaw({ type: 'coop:hitBoss', fromId: this.playerId, dmg, postureDmg });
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

    // Periodic host heartbeat so late joiners receive fresh state/auth & pending guests retry cleanly
    this._heartbeatAcc += dt;
    if (this._heartbeatAcc >= 2.0) {
      this._heartbeatAcc = 0;
      if (this.isHost) {
        this._broadcastHostState();
      } else if (this.authStatus === 'pending') {
        this._sendJoinRequest();
      }
    }

    if (this.authStatus !== 'accepted' && this.transport !== 'broadcast') return;
    this._syncAcc += dt;
    if (this._syncAcc >= 0.05) {
      this._syncAcc = 0;
      const p = this.game?.player;
      if (p?.position) {
        this._emitRaw({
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
        });
      }
    }
  }

  dispose() {
    this.disconnect(false);
    this.remote?.dispose?.();
  }
}
