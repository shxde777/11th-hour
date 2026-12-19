import { el } from './dom.js';
import { t } from '../core/i18n.js';
import { generateRoomCode } from '../net/cloudRelay.js';

function button(parent, cls, text, onClick) {
  const fn = typeof text === 'function' ? text : onClick;
  const label = typeof text === 'function' ? '' : text;
  const b = el('button', `ab-btn ${cls || ''}`.trim(), label, parent);
  b.type = 'button';
  if (fn) b.addEventListener('click', fn);
  return b;
}

/**
 * CO-OP LOBBY, PIN SECURITY, WAIT GATE, HELP PAGE & LEADERBOARDS (`src/ui/coopPanel.js`).
 */
export class CoopPanel {
  constructor(game, root) {
    this.game = game;
    this.root = el('div', 'ab-coop', null, root);
    this.on = false;
    this.tab = 'play'; // 'play' | 'help' | 'lb'
    this.advOpen = false;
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

    // === TAB 1: ROOM & PARTY LOBBY ===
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

    // 2. Room Code & Optional PIN / Password
    const roomPinRow = el('div', 'ab-coop-pinrow', null, this.playPane);
    const roomBox = el('div', 'ab-coop-row', null, roomPinRow);
    el('span', 'ab-coop-lbl', 'ROOM', roomBox);
    this.roomIn = el('input', 'ab-coop-in', null, roomBox);
    this.roomIn.type = 'text';
    this.roomIn.maxLength = 24;
    this.roomIn.value = game.coop?.roomId || 'sanctum_1';
    this.roomIn.placeholder = 'Room code (e.g. sanctum_1)';
    button(roomBox, '', 'NEW', () => {
      this.roomIn.value = generateRoomCode();
      this.refresh();
    });

    const pinBox = el('div', 'ab-coop-row', null, roomPinRow);
    el('span', 'ab-coop-lbl', 'PIN / PASS', pinBox);
    this.pinIn = el('input', 'ab-coop-in', null, pinBox);
    this.pinIn.type = 'password';
    this.pinIn.maxLength = 32;
    this.pinIn.placeholder = 'Optional lock PIN (blank = open)';

    for (const inp of [this.roomIn, this.pinIn]) {
      for (const ev of ['keydown', 'keyup']) inp.addEventListener(ev, (e) => e.stopPropagation());
    }

    // 3. Host Options: Wait for Player Before Open World
    const optsRow = el('label', 'ab-coop-chk', null, this.playPane);
    this.waitGateCb = el('input', '', null, optsRow);
    this.waitGateCb.type = 'checkbox';
    this.waitGateCb.checked = game.coop?.waitForPlayers !== false;
    this.waitGateCb.dataset.coopAction = 'wait-gate';
    this.waitGateCb.addEventListener('change', () => {
      game.coop?.setWaitForPlayers?.(this.waitGateCb.checked);
      this.refresh();
    });
    el('span', '', 'REQUIRE FRIEND TO JOIN BEFORE ENTERING OPEN WORLD (HOST GATE)', optsRow);

    // 4. Cross-Site Host / Join / Invite Actions
    const netBtns = el('div', 'ab-coop-acts', null, this.playPane);
    this.hostBtn = button(netBtns, 'primary', 'HOST ROOM', () => {
      game.coop?.joinCloudRoom?.(this.roomIn.value || 'sanctum_1', {
        host: true,
        pin: this.pinIn.value,
        waitForPlayers: this.waitGateCb.checked,
      });
      this.refresh();
    });
    this.hostBtn.dataset.coopAction = 'host-room';

    this.joinBtn = button(netBtns, '', 'JOIN ROOM', () => {
      const c = game.coop;
      if (!c) return;
      if (c.transport === 'cloud' && (c.authStatus === 'needs_pin' || c.authStatus === 'rejected')) {
        c.submitPin(this.pinIn.value);
      } else if (c.transport === 'ws' && this.wsIn?.value?.trim()) {
        c.connectWebSocket(this.wsIn.value.trim(), this.roomIn.value || 'sanctum_1', {
          host: false,
          pin: this.pinIn.value,
        });
      } else {
        c.joinCloudRoom(this.roomIn.value || 'sanctum_1', {
          host: false,
          pin: this.pinIn.value,
        });
      }
      this.refresh();
    });
    this.joinBtn.dataset.coopAction = 'join-room';

    const invBtn = button(netBtns, '', 'COPY INVITE LINK', () => {
      const link = this._inviteLink();
      this.inviteEl.textContent = `INVITE LINK COPIED: ${link}`;
      try { globalThis.navigator?.clipboard?.writeText?.(link)?.catch?.(() => {}); } catch {}
    });
    invBtn.dataset.coopAction = 'copy-invite';

    this.leaveBtn = button(netBtns, '', 'LEAVE', () => {
      game.coop?.disconnect?.();
      this.refresh();
    });
    this.leaveBtn.dataset.coopAction = 'leave-room';

    // PIN / Rejection Notice Banner
    this.pinPromptEl = el('div', 'ab-coop-pinprompt', '', this.playPane);
    this.inviteEl = el('div', 'ab-coop-invite', '', this.playPane);

    // Optional Private WS Server / Local Tab (collapsed cleanly so default Vercel flow stays simple)
    const advToggle = button(this.playPane, 'ab-coop-advbtn', 'PRIVATE WS SERVER / SAME-PC TAB ▾', () => {
      this.advOpen = !this.advOpen;
      this.advWrap?.classList?.toggle?.('on', this.advOpen);
      advToggle.textContent = this.advOpen ? 'PRIVATE WS SERVER / SAME-PC TAB ▴' : 'PRIVATE WS SERVER / SAME-PC TAB ▾';
    });
    this.advWrap = el('div', 'ab-coop-adv', null, this.playPane);
    const wsRow = el('div', 'ab-coop-row', null, this.advWrap);
    this.wsIn = el('input', 'ab-coop-in', null, wsRow);
    this.wsIn.type = 'text';
    this.wsIn.value = game.coop?.wsUrl || game.coop?.defaultWsUrl?.() || '';
    this.wsIn.placeholder = 'Optional private WS URL (ws://... or wss://...)';
    for (const ev of ['keydown', 'keyup']) this.wsIn.addEventListener(ev, (e) => e.stopPropagation());
    button(wsRow, '', 'HOST WS', () => {
      const ws = (this.wsIn.value || game.coop?.defaultWsUrl?.() || '').trim();
      if (!/^wss?:\/\//i.test(ws)) {
        this.inviteEl.textContent = 'Enter a valid WebSocket server URL (ws:// or wss://) above or use HOST ROOM / JOIN ROOM.';
        return;
      }
      game.coop?.connectWebSocket?.(ws, this.roomIn.value || 'public_realm', {
        host: true,
        pin: this.pinIn.value,
        waitForPlayers: this.waitGateCb.checked,
      });
      this.refresh();
    });
    button(wsRow, '', 'JOIN WS', () => {
      const ws = (this.wsIn.value || game.coop?.defaultWsUrl?.() || '').trim();
      if (!/^wss?:\/\//i.test(ws)) {
        this.inviteEl.textContent = 'Enter a valid WebSocket server URL (ws:// or wss://) above or use JOIN ROOM.';
        return;
      }
      game.coop?.connectWebSocket?.(ws, this.roomIn.value || 'public_realm', {
        host: false,
        pin: this.pinIn.value,
      });
      this.refresh();
    });
    button(wsRow, '', 'LOCAL TAB ONLY', () => {
      game.coop?.joinLocalRoom?.(this.roomIn.value || 'sanctum_1', {
        host: true,
        pin: this.pinIn.value,
        waitForPlayers: this.waitGateCb.checked,
      });
      this.refresh();
    });

    // 5. Party Roster & World Launch Gate (No scaling numbers or bonuses exposed)
    const scaleSec = el('div', 'ab-coop-sec', null, this.playPane);
    const scaleTop = el('div', 'ab-coop-sectop', null, scaleSec);
    el('span', 'ab-coop-lbl', 'PARTY ROSTER', scaleTop);
    const botBtns = el('div', 'ab-coop-acts', null, scaleTop);
    const addBtn = button(botBtns, '', '+1 SIM ALLY', () => {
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

    // Primary Open World Gate Button
    this.launchBtn = button(scaleSec, 'ab-coop-launch', 'ENTER OPEN WORLD ›', () => {
      const res = game.coop?.launchWorld?.();
      if (res && !res.ok) this.refresh();
    });
    this.launchBtn.dataset.coopAction = 'enter-world';

    // 6. Party Chat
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
    addHelpCard('1. HOST A ROOM & SET AN OPTIONAL PIN / PASSWORD', [
      '• Set your Name and pick or click NEW to generate a Room Code in ROOM & PARTY.',
      '• Type a secret PIN / PASSWORD if you want only invited friends to enter (or leave blank for open rooms).',
      '• Keep "REQUIRE FRIEND TO JOIN" checked so ENTER OPEN WORLD stays locked until your friend joins, then click HOST ROOM.',
    ]);
    addHelpCard('2. INVITE A FRIEND ON ANY WEBSITE, BROWSER, OR PHONE', [
      '• Click COPY INVITE LINK and send that URL to your friend.',
      '• Cloud Rooms work automatically across Vercel, localhost, Chrome, Edge, and mobile phones — no manual server needed.',
      '• When your friend opens the link, the Co-op Lobby opens automatically. If you set a PIN, tell them privately so they enter it and click JOIN ROOM.',
      '• Once they appear in your Party Roster (2P+), ENTER OPEN WORLD unlocks — click it to launch everyone into Open World together!',
    ]);
    addHelpCard('3. OPTIONAL PRIVATE SERVER (LAN / SELF-HOSTED)', [
      '• Want your own relay server instead of the built-in cloud relay? Run "npm run server" (this PC) or "npm run server:lan" (same Wi-Fi).',
      '• Open PRIVATE WS SERVER / SAME-PC TAB, enter your ws:// or wss:// URL, and click HOST WS / JOIN WS.',
    ]);
    addHelpCard('4. COMPANIONS & IN-WORLD SYNC', [
      '• You can also add AI allies anytime with +1 SIM ALLY in solo or multiplayer.',
      '• Allies show cyan beacons in the world and on World Map [M], and Party Chat syncs live between all members.',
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
    const ws = this.game?.coop?.transport === 'ws' ? (this.wsIn?.value?.trim() || this.game?.coop?.wsUrl || '') : '';
    const locked = !!this.pinIn?.value?.trim() || !!this.game?.coop?.pinProtected;
    return this.game?.coop?.buildInviteUrl?.(room, ws, { pinProtected: locked }) ?? '';
  }

  refresh() {
    const c = this.game?.coop;
    if (!c) {
      this.scaleEl.textContent = 'Co-op subsystem unavailable.';
      return;
    }
    if (c.roomId && this.roomIn && document.activeElement !== this.roomIn) {
      this.roomIn.value = c.roomId;
    }
    if (this.waitGateCb) {
      this.waitGateCb.checked = c.waitForPlayers !== false;
    }
    if (this.inviteEl) {
      this.inviteEl.textContent = `INVITE LINK: ${this._inviteLink()}`;
    }

    // PIN Prompt / Rejection Alert Banner
    if (this.pinPromptEl) {
      let note = '';
      let isErr = false;
      if (c.authStatus === 'rejected') {
        note = `ACCESS DENIED: ${c.authError || 'Incorrect Room PIN / Password'}. Enter the right PIN above and click JOIN ROOM.`;
        isErr = true;
      } else if (c.authStatus === 'needs_pin') {
        note = `ROOM '${c.roomId || 'sanctum_1'}' IS PIN LOCKED — enter the Room PIN / Password above and click JOIN ROOM.`;
      } else if (c.authStatus === 'pending' && c.connected) {
        note = `Waiting for Host to verify join request for '${c.roomId}'...`;
      }
      this.pinPromptEl.textContent = note;
      this.pinPromptEl.classList.toggle('on', !!note);
      this.pinPromptEl.classList.toggle('err', isErr);
    }

    const count = c.players?.length ?? 1;
    const mode = c.transport === 'ws'
      ? `PRIVATE WS (${c.roomId || 'realm'})`
      : c.transport === 'cloud'
        ? `CLOUD ROOM (${c.roomId || 'sanctum_1'})`
        : c.transport === 'broadcast'
          ? `LOCAL ROOM (${c.roomId || 'sanctum_1'})`
          : 'SOLO';
    const roleTag = c.connected ? (c.isHost ? 'HOST' : 'GUEST') : 'IDLE';
    const lockTag = c.pinProtected ? 'PIN LOCKED' : 'OPEN';
    this.scaleEl.textContent = `MODE: ${mode}  |  ${roleTag}  |  ${lockTag}  |  PARTY: ${count}P`;

    this.rosterEl.textContent = '';
    for (const p of c.players) {
      const tag = p.local ? (c.isHost ? '[HOST·YOU]' : '[YOU]') : p.isHost ? '[HOST]' : p.simBot ? '[SIM ALLY]' : '[PEER]';
      const hp = `${Math.round(p.hp ?? 160)}/${Math.round(p.maxHp ?? 160)} HP`;
      el('div', 'ab-coop-member', `${tag} ${p.name} · ${hp}`, this.rosterEl);
    }

    // Open World Gate Button State
    if (this.launchBtn) {
      const allowed = c.canEnterOpenWorld?.() !== false;
      this.launchBtn.disabled = !allowed;
      this.launchBtn.classList.toggle('primary', allowed);
      this.launchBtn.classList.toggle('locked', !allowed);
      if (!c.connected) {
        this.launchBtn.textContent = 'ENTER OPEN WORLD (SOLO) ›';
      } else if (c.isHost) {
        this.launchBtn.textContent = allowed
          ? `ENTER OPEN WORLD (${count}P READY) ›`
          : `WAITING FOR FRIEND TO JOIN ROOM (${count}P / 2P+ REQUIRED)`;
      } else if (c.authStatus === 'needs_pin' || c.authStatus === 'rejected') {
        this.launchBtn.textContent = 'ENTER PIN ABOVE & CLICK JOIN ROOM';
      } else if (c.authStatus !== 'accepted') {
        this.launchBtn.textContent = 'CONNECTING TO ROOM...';
      } else {
        this.launchBtn.textContent = allowed
          ? `JOIN HOST IN OPEN WORLD (${count}P) ›`
          : `WAITING FOR HOST TO START OPEN WORLD (${count}P IN ROOM)...`;
      }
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
