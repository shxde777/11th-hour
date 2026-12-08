import { el } from './dom.js';

// Bottom-left event log (ADR-098): General / Combat / Party / System tabs with consecutive-line
// deduplication ("x2"), time-fade, and an inline chat bar for Party/General co-op messaging.

const MAX_LINES = 80;
const TABS = [
  ['general', 'General', null],
  ['combat', 'Combat', new Set(['combat', 'warn'])],
  ['party', 'Party', new Set(['party', 'system'])],
  ['system', 'System', new Set(['system', 'warn'])],
];
const CHANNELS = new Set(['combat', 'system', 'warn', 'lore', 'drop', 'party', 'general']);

function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

export class LogPanel {
  constructor(game, root) {
    this.game = game;
    this.root = el('div', 'ab-log ab-play', null, root);
    const tabs = el('div', 'ab-tabs', null, this.root);
    this.tabEls = new Map();
    this.filter = 'general';
    for (const [id, label] of TABS) {
      const btn = el('div', `ab-tab${id === this.filter ? ' on' : ''}`, label, tabs);
      btn.dataset.logTab = id;
      btn.addEventListener('click', () => this.setTab(id));
      this.tabEls.set(id, btn);
    }
    this.listEl = el('div', 'ab-lines', null, this.root);

    // Inline Party / General chat bar (hidden in title state via CSS)
    const chat = el('form', 'ab-chat-bar', null, this.root);
    this.chatInput = el('input', 'ab-chat-in', null, chat);
    this.chatInput.type = 'text';
    this.chatInput.maxLength = 160;
    this.chatInput.placeholder = 'Party / World chat...';
    const sendBtn = el('button', 'ab-chat-send', 'SEND', chat);
    sendBtn.type = 'submit';
    for (const ev of ['keydown', 'keyup', 'keypress']) {
      this.chatInput.addEventListener(ev, (e) => {
        e.stopPropagation();
        if (ev === 'keydown' && e.key === 'Escape') this.chatInput.blur();
      });
    }
    chat.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = this.chatInput.value.trim();
      if (!val) {
        this.chatInput.blur();
        return;
      }
      const ch = this.filter === 'general' ? 'general' : 'party';
      if (this.game?.coop?.sendChat) {
        this.game.coop.sendChat(val, ch);
      } else {
        this.add(`[Wanderer] ${val}`, ch);
      }
      this.chatInput.value = '';
      this.chatInput.blur();
    });

    this.entries = [];
  }

  setTab(id) {
    if (!this.tabEls.has(id) || this.filter === id) return;
    this.tabEls.get(this.filter)?.classList.remove('on');
    this.filter = id;
    this.tabEls.get(id)?.classList.add('on');
    this._render();
  }

  add(text, channel = 'system') {
    const ch = CHANNELS.has(channel) ? channel : 'system';
    const msg = String(text);
    const last = this.entries[this.entries.length - 1];
    if (last && last.text === msg && last.channel === ch) {
      last.count++;
      last.t = this.game?.realTime ?? last.t;
      if (last.countEl) last.countEl.textContent = `x${last.count}`;
      return;
    }
    const entry = { t: this.game?.realTime ?? 0, text: msg, channel: ch, count: 1, el: null, countEl: null };
    this.entries.push(entry);
    if (this.entries.length > MAX_LINES) this.entries.shift();
    if (this._accepts(ch)) {
      this.listEl.appendChild(this._buildRow(entry));
      while (this.listEl.children.length > 9) {
        const first = this.listEl.firstElementChild ?? this.listEl.firstChild ?? this.listEl.children[0];
        if (!first?.remove) break;
        first.remove();
      }
    }
  }

  _accepts(ch) {
    const set = TABS.find((t) => t[0] === this.filter)?.[2] ?? null;
    return !set || set.has(ch);
  }

  _buildRow(entry) {
    const row = el('div', `ab-ln ch-${entry.channel}`, null);
    el('span', 'ts', clock(entry.t), row);
    const body = el('span', null, null, row);
    // wrap [BRACKETED] callouts as bold highlights
    const parts = entry.text.split(/(\[[^\]]+\])/g);
    for (const part of parts) {
      if (part.startsWith('[') && part.endsWith(']')) el('b', null, part, body);
      else if (part) body.appendChild(document.createTextNode(part));
    }
    entry.countEl = el('span', 'cnt', entry.count > 1 ? `x${entry.count}` : '', row);
    entry.el = row;
    return row;
  }

  _render() {
    this.listEl.textContent = '';
    const visible = this.entries.filter((e) => this._accepts(e.channel)).slice(-9);
    for (const entry of visible) this.listEl.appendChild(this._buildRow(entry));
  }
}
