import { CURSED_OATHS } from '../game/oaths.js';
import { button, el } from './dom.js';
import { injectTitleMenuStyle } from './titleMenuStyle.js';

/**
 * Altar of Cursed Oaths Panel (`src/ui/oathsPanel.js`).
 * Opt-in difficulty chalices raising Heat (H 0..10), scaling enemy vitality/speed & rewards.
 */
export class OathsPanel {
  constructor(game, parent) {
    injectTitleMenuStyle();
    this.game = game;
    this.on = false;

    this.root = el('div', 'ab-settings ab-oaths', null, parent);
    this.root.addEventListener?.('pointerdown', (e) => e.stopPropagation?.());
    this.root.addEventListener?.('click', (e) => {
      e.stopPropagation?.();
      if (e.target === this.root) this.close();
    });

    const shell = el('div', 'ab-panel ab-goty-shell', null, this.root);
    const head = el('div', 'ab-goty-head', null, shell);
    const left = el('div', '', null, head);
    el('div', 'ab-goty-title', 'ALTAR OF CURSED OATHS', left);
    this.subEl = el('div', 'ab-goty-sub', 'Take voluntary vows to harden frontier foes for greater Echoes & EXP.', left);
    const closeBtn = button(head, 'gm-close', () => this.close());
    closeBtn.dataset.oathAction = 'close';
    el('span', '', 'CLOSE [ESC]', closeBtn);

    this.summaryEl = el('div', 'ab-bf-stats', '', shell);
    this.gridEl = el('div', 'ab-goty-grid', null, shell);

    const foot = el('div', 'ab-goty-rowacts', null, shell);
    const clearBtn = button(foot, 'ab-btn', () => {
      this.game?.oaths?.clearAllOaths?.();
      this.game?.applyProgressionToPlayer?.();
      this.game?.audio?.playUiTick?.();
      this.refresh();
    });
    clearBtn.textContent = 'RENUNCIATE ALL OATHS (HEAT 0)';

    if (typeof globalThis.addEventListener === 'function') {
      this._onKey = (e) => {
        if (!this.on || e?.code !== 'Escape') return;
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
        e.stopPropagation?.();
        this.close();
      };
      globalThis.addEventListener('keydown', this._onKey, true);
    }
  }

  open() {
    this.on = true;
    this.refresh();
    this.root.classList.add('on');
    this.game?.audio?.playUiTick?.();
    return true;
  }

  close() {
    if (!this.on) return false;
    this.on = false;
    this.root.classList.remove('on');
    return true;
  }

  toggle(force) {
    return (force === undefined ? !this.on : !!force) ? this.open() : this.close();
  }

  refresh() {
    const g = this.game;
    const o = g?.oaths;
    const asc = g?.dragon?.ascensionTier ?? g?.openWorld?.ascensionTier ?? 0;
    const snap = o?.snapshot?.(asc) ?? { activeIds: [], heat: 0, maxHeat: 10, echoMult: 1, expMult: 1, bestHeatCleared: 0 };

    this.summaryEl.textContent =
      `ACTIVE HEAT: ${snap.heat}/${snap.maxHeat}  ·  ECHOES ×${snap.echoMult.toFixed(2)}  ·  EXP ×${snap.expMult.toFixed(2)}  ·  ASCENSION TIER ${asc}  ·  BEST HEAT CLEARED: ${snap.bestHeatCleared}`;

    this.gridEl.textContent = '';
    for (const def of CURSED_OATHS) {
      const on = !!o?.has?.(def.id);
      const card = el('div', `ab-goty-card${on ? ' lit' : ''}`, null, this.gridEl);
      el('div', 'ab-goty-cname', `${def.sigil} ${def.name} (+${def.heat} HEAT)`, card);
      el('div', 'ab-goty-cmeta', `Rewards: +${Math.round(def.echoWeight * 100)}% Echoes · +${Math.round(def.expWeight * 100)}% EXP`, card);
      el('div', 'ab-goty-desc', def.desc, card);
      const btn = button(card, `ab-btn${on ? ' on' : ''}`, () => {
        const res = o?.toggle?.(def.id);
        g?.applyProgressionToPlayer?.();
        g?.events?.emit?.('world:event', { id: res?.on ? 'oath_vow' : 'oath_clear', kind: 'oath' });
        g?.audio?.playUiConfirm?.();
        this.refresh();
      });
      btn.textContent = on ? 'VOW ACTIVE (REVOKE)' : 'SWEAR OATH';
    }
  }

  dispose() {
    globalThis.removeEventListener?.('keydown', this._onKey, true);
    this.root?.remove?.();
  }
}
