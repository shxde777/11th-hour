import { el } from './dom.js';
import { t } from '../core/i18n.js';

function button(parent, cls, text, onClick) {
  const fn = typeof text === 'function' ? text : onClick;
  const label = typeof text === 'function' ? '' : text;
  const b = el('button', `ab-btn ${cls || ''}`.trim(), label, parent);
  b.type = 'button';
  if (fn) b.addEventListener('click', fn);
  return b;
}

/**
 * CO-OP MULTIPLAYER, PARTY ROSTER, CO-OP HELP PAGE & LEADERBOARDS (`src/ui/coopPanel.js`).
 */
export class CoopPanel {
  constructor(game, root) {
    this.game = game;
    this.root = el('div', 'ab-coop', null, root);
    this.on = false;
    this.tab = 'play'; // 'play' | 'help' | 'lb'
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.close();
    });

    const panel = el('div', 'ab-coop-panel ab-panel', null, this.root);
    const head = el('div', 'ab-coop-head', null, panel);
    el('span', 'ab-coop-title', t('coopTitle', 'CO-OP & ONLINE REALM'), head);
    const headActs = el('div', 'ab-coop-acts', null, head);
    this.helpShortcutBtn = button(headActs, 'ab-coop-help-pill', '? CO-OP HELP', () => this.setTab(this.tab === 'help' ? 'play' : 'help'));
    this.helpShortcutBtn.dataset.coopAction = 'help-page';
    this.closeBtn = button(headActs, 'ab-coop-close', 'CLOSE [ESC]', () => this.close());

    // Clean 3-tab bar: Room & Party | Co-op Help | Leaderboards
    const tabs = el('div', 'ab-remap-tabs ab-coop-tabs', null, panel);
    this.tabPlayBtn = button(tabs, '', 'ROOM & PARTY', () => this.setTab('play'));
    this.tabPlayBtn.dataset.coopTab = 'play';
    this.tabHelpBtn = button(tabs, '', 'CO-OP HELP', () => this.setTab('help'));
    this.tabHelpBtn.dataset.coopTab = 'help';
    this.tabLbBtn = button(tabs, '', 'LEADERBOARD', () => this.setTab('lb'));
    this.tabLbBtn.dataset.coopTab = 'lb';

    // === TAB 1: ROOM & PARTY ===
    this.playPane = el('div', 'ab-coop-pane on', null, panel);

    // 1. Wanderer Name
    const nameRow = el('div', 'ab-coop-row', null, this.playPane);
    el('span', 'ab-coop-lbl', 'NAME', nameRow);
    this.nameIn = el('input', 'ab-coop-in', null, nameRow);
    this.nameIn.type = 'text';
    this.nameIn.maxLength = 24;
    this.nameIn.value = game.coop?.playerName || 'Wanderer';
    for (const ev of ['keydown', 'keyup']) this.nameIn.addEventListener(ev, (e) => e.stopPropagation());
    button(nameRow, '', 'SAVE', () => {
      game.coop?.setPlayerName?.(this.nameIn.value);
      this.refresh();
    });

    // 2. Room & Invite Link
    const roomRow = el('div', 'ab-coop-grid', null, this.playPane);
    this.roomIn = el('input', 'ab-coop-in', null, roomRow);
    this.roomIn.type = 'text';
    this.roomIn.maxLength = 24;
    this.roomIn.value = game.coop?.roomId || 'sanctum_1';
    this.roomIn.placeholder = 'Room ID (e.g. sanctum_1)';
    this.wsIn = el('input', 'ab-coop-in', null, roomRow);
    this.wsIn.type = 'text';
    this.wsIn.value = game.coop?.wsUrl || game.coop?.defaultWsUrl?.() || '';
    this.wsIn.placeholder = 'Optional WS server (ws://... or wss://...)';
    for (const inp of [this.roomIn, this.wsIn]) {
      for (const ev of ['keydown', 'keyup']) inp.addEventListener(ev, (e) => e.stopPropagation());
    }

    const netBtns = el('div', 'ab-coop-acts', null, this.playPane);
    button(netBtns, 'primary', 'JOIN LOCAL ROOM', () => {
      game.coop?.joinLocalRoom?.(this.roomIn.value || 'sanctum_1');
      this.refresh();
    });
    button(netBtns, '', 'CONNECT WS SERVER', () => {
      const ws = (this.wsIn.value || game.coop?.defaultWsUrl?.() || '').trim();
      if (!/^wss?:\/\//i.test(ws)) {
        if (this.inviteEl) {
          this.inviteEl.textContent = 'Enter a WebSocket relay URL (ws:// or wss://) above — see CO-OP HELP step 2, or click JOIN LOCAL ROOM for same-PC tabs.';
        }
        return;
      }
      game.coop?.connectWebSocket?.(ws, this.roomIn.value || 'public_realm');
      this.refresh();
    });
    const invBtn = button(netBtns, '', 'COPY INVITE LINK', () => {
      const link = this._inviteLink();
      this.inviteEl.textContent = `INVITE LINK COPIED: ${link}`;
      try { globalThis.navigator?.clipboard?.writeText?.(link)?.catch?.(() => {}); } catch {}
    });
    invBtn.dataset.coopAction = 'copy-invite';
    button(netBtns, '', 'DISCONNECT', () => {
      game.coop?.disconnect?.();
      this.refresh();
    });
    this.inviteEl = el('div', 'ab-coop-invite', '', this.playPane);

    // 3. Party Roster & Allies (No scaling numbers or bonuses exposed)
    const scaleSec = el('div', 'ab-coop-sec', null, this.playPane);
    const scaleTop = el('div', 'ab-coop-sectop', null, scaleSec);
    el('span', 'ab-coop-lbl', 'PARTY ROSTER', scaleTop);
    const botBtns = el('div', 'ab-coop-acts', null, scaleTop);
    const addBtn = button(botBtns, 'primary', '+1 SIM ALLY', () => {
      game.coop?.addSimAlly?.();
      this.refresh();
    });
    addBtn.dataset.coopAction = 'add-ally';
    const remBtn = button(botBtns, '', '-1 SIM ALLY', () => {
      game.coop?.removeSimAlly?.();
      this.refresh();
    });
    remBtn.dataset.coopAction = 'remove-ally';

    this.scaleEl = el('div', 'ab-coop-scale', '', scaleSec);
    this.rosterEl = el('div', 'ab-coop-roster', '', scaleSec);

    // 4. Party Chat
    const chatForm = el('form', 'ab-coop-row', null, this.playPane);
    this.chatIn = el('input', 'ab-coop-in', null, chatForm);
    this.chatIn.type = 'text';
    this.chatIn.maxLength = 160;
    this.chatIn.placeholder = 'Send message to party...';
    for (const ev of ['keydown', 'keyup']) this.chatIn.addEventListener(ev, (e) => e.stopPropagation());
    const sendBtn = button(chatForm, '', 'SEND MSG', null);
    sendBtn.type = 'submit';
    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const txt = this.chatIn.value.trim();
      if (!txt) return;
      game.coop?.sendChat?.(txt, 'party');
      this.chatIn.value = '';
      this.refresh();
    });

    // === TAB 2: DEDICATED CO-OP HELP PAGE ===
    this.helpPane = el('div', 'ab-coop-pane ab-coop-help-page', null, panel);
    const addHelpCard = (title, steps) => {
      const card = el('div', 'ab-coop-help-card', null, this.helpPane);
      el('div', 'ab-coop-lbl', title, card);
      for (const s of steps) el('div', 'ab-coop-step', s, card);
    };
    addHelpCard('1. CREATE A ROOM & INVITE A FRIEND', [
      '• Enter your Name and any Room ID (e.g. sanctum_1) in the ROOM & PARTY tab.',
      '• Pick either JOIN LOCAL ROOM (2 tabs on the same PC) or CONNECT WS SERVER (across devices).',
      '• Click COPY INVITE LINK and send that link to your friend — opening it automatically loads the world and puts them into your room.',
    ]);
    addHelpCard('2. HOW TO START & USE THE CO-OP SERVER', [
      '• Local / Same PC: Start the co-op relay with "npm run server" (uses ws://127.0.0.1:8787/ws).',
      '• Home Wi-Fi / LAN Friends: Host runs "npm run server:lan" + "npm run dev -- --lan", then connects with their LAN IP (ws://192.168.x.x:8787/ws) and shares the Invite Link.',
      '• Vercel / Online Site: Vercel hosts the game statically; to invite remote friends, run server/onlineServer.mjs on any WebSocket host (Render, Fly.io, Railway or VPS on PORT=8787) and paste its wss://your-server.example/ws URL before clicking CONNECT WS SERVER.',
    ]);
    addHelpCard('3. INSTANT TEST WITHOUT A SERVER', [
      '• 2 Browser Tabs on 1 PC: Open the game in two tabs, enter the same Room ID in both, and click JOIN LOCAL ROOM.',
      '• Offline Companions: Click +1 SIM ALLY in ROOM & PARTY to add AI phantom allies immediately (works everywhere, including Vercel).',
    ]);
    addHelpCard('4. PLAYING TOGETHER IN THE WORLD', [
      '• Party members appear as phantom avatars with cyan beacons in the world and on World Map [N].',
      '• Coordinate boss fights or exploration anytime using the Party Chat box.',
    ]);
    const helpBackRow = el('div', 'ab-coop-acts', null, this.helpPane);
    const goRoomBtn = button(helpBackRow, 'primary', 'GO TO ROOM & INVITE ›', () => this.setTab('play'));
    goRoomBtn.dataset.coopAction = 'back-to-room';

    // === TAB 3: LEADERBOARDS ===
    this.lbPane = el('div', 'ab-coop-pane', null, panel);
    const lbSec = el('div', 'ab-coop-sec', null, this.lbPane);
    const lbTop = el('div', 'ab-coop-sectop', null, lbSec);
    el('span', 'ab-coop-lbl', 'AUTHORITATIVE LEADERBOARDS', lbTop);
    button(lbTop, '', 'REFRESH', async () => {
      await game.coop?.fetchLeaderboards?.();
      this.refresh();
    });
    this.lbEl = el('div', 'ab-coop-lb', '', lbSec);

    if (typeof addEventListener === 'function') {
      addEventListener('keydown', (e) => {
        if (!this.on || e?.code !== 'Escape') return;
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
        e.stopPropagation?.();
        this.close();
      }, true);
    }

    game.coop?.onChange?.(() => {
      if (this.on) this.refresh();
    });
    this.setTab('play');
  }

  setTab(tab = 'play') {
    this.tab = tab === 'help' || tab === 'lb' ? tab : 'play';
    this.playPane?.classList?.toggle?.('on', this.tab === 'play');
    this.helpPane?.classList?.toggle?.('on', this.tab === 'help');
    this.lbPane?.classList?.toggle?.('on', this.tab === 'lb');
    this.tabPlayBtn?.classList?.toggle?.('on', this.tab === 'play');
    this.tabHelpBtn?.classList?.toggle?.('on', this.tab === 'help');
    this.tabLbBtn?.classList?.toggle?.('on', this.tab === 'lb');
    if (this.helpShortcutBtn) {
      this.helpShortcutBtn.textContent = this.tab === 'help' ? '← BACK TO ROOM' : '? CO-OP HELP';
    }
  }

  open(tab = 'play') {
    this.on = true;
    this.root.classList.add('on');
    this.setTab(tab);
    this.game?.coop?.fetchLeaderboards?.().then(() => {
      if (this.on) this.refresh();
    }).catch(() => {});
    this.refresh();
  }

  close() {
    if (!this.on) return;
    this.on = false;
    this.root.classList.remove('on');
  }

  toggle(force) {
    const next = force !== undefined ? !!force : !this.on;
    if (next) this.open();
    else this.close();
    return this.on;
  }

  _inviteLink() {
    const room = this.roomIn?.value || 'sanctum_1';
    const ws = this.wsIn?.value?.trim() || this.game?.coop?.wsUrl || this.game?.coop?.defaultWsUrl?.() || '';
    return this.game?.coop?.buildInviteUrl?.(room, ws) ?? '';
  }

  refresh() {
    const c = this.game?.coop;
    if (!c) {
      this.scaleEl.textContent = 'Co-op subsystem unavailable.';
      return;
    }
    if (this.inviteEl) {
      this.inviteEl.textContent = `INVITE LINK: ${this._inviteLink()}`;
    }
    const count = c.players?.length ?? 1;
    const mode = c.transport === 'ws' ? `ONLINE WS (${c.roomId || 'realm'})` : c.transport === 'broadcast' ? `LOCAL ROOM (${c.roomId || 'sanctum_1'})` : 'SOLO';
    this.scaleEl.textContent = `MODE: ${mode}  |  PARTY: ${count}P`;

    this.rosterEl.textContent = '';
    for (const p of c.players) {
      const tag = p.local ? '[YOU]' : p.simBot ? '[SIM ALLY]' : '[PEER]';
      const hp = `${Math.round(p.hp ?? 160)}/${Math.round(p.maxHp ?? 160)} HP`;
      el('div', 'ab-coop-member', `${tag} ${p.name} · ${hp}`, this.rosterEl);
    }

    this.lbEl.textContent = '';
    const allLb = c.leaderboards || {};
    const curLvl = this.game?.level?.id;
    const keys = curLvl && Array.isArray(allLb[curLvl]) ? [curLvl] : Object.keys(allLb);
    let shown = 0;
    for (const lvl of keys.slice(0, 4)) {
      const list = Array.isArray(allLb[lvl]) ? allLb[lvl].slice(0, 3) : [];
      for (const rec of list) {
        shown++;
        const sec = ((rec.timeMs || 0) / 1000).toFixed(2);
        const playersTag = rec.coopPlayers > 1 ? ` · ${rec.coopPlayers}P` : '';
        el('div', 'ab-coop-lbrow', `${String(lvl).toUpperCase()} · ${rec.playerName || 'Wanderer'} · ${rec.grade || '-'} · ${sec}s${playersTag}`, this.lbEl);
      }
    }
    if (!shown) {
      el('div', 'ab-coop-lbrow muted', 'No verified clear records uploaded yet.', this.lbEl);
    }
  }
}
