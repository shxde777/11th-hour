import { button, el } from './dom.js';
import { resolveDisplayBossName, resolveDisplayRealmName } from '../core/originality.js';

/**
 * Bonfire Realm Fast Travel & Keeper Trophy Hub (`M2` / `M3` Bonfire Hub).
 * Opened from the Pause Menu or Title so the wanderer can travel between all 11 bonfire realms
 * and inspect defeated Keepers, best grades, and earned fixed rewards in one screen.
 */
export class RealmsPanel {
  constructor(game, parent) {
    this.game = game;
    this.on = false;
    this.cards = [];

    this.root = el('div', 'ab-settings ab-realms', null, parent);
    this.root.addEventListener?.('click', (e) => {
      if (e?.target === this.root) this.close();
    });

    const panel = el('div', 'ab-settings-panel ab-realms-panel ab-panel', null, this.root);
    el('div', 'ab-pause-title', 'BONFIRE REALMS · FAST TRAVEL', panel);
    this.summaryEl = el('div', 'ab-realms-sum', '', panel);
    this.list = el('div', 'ab-realms-list', null, panel);

    this.buttons = [];
    for (const L of game.levels ?? []) {
      const btn = button(this.list, 'ab-realm-card', () => {
        if (L.id === game.level?.id) {
          this.close();
          return;
        }
        this.close();
        game.pickLevel?.(L.id, { begin: false });
      });
      btn.dataset.realm = L.id;
      const top = el('div', 'ab-realm-top', null, btn);
      const name = el('span', 'ab-realm-name', String(resolveDisplayRealmName(L)).toUpperCase(), top);
      const badge = el('span', 'ab-realm-grade', '', top);
      const boss = el('div', 'ab-realm-boss', String(resolveDisplayBossName(L)), btn);
      const rew = el('div', 'ab-realm-rew', '', btn);
      this.cards.push({ id: L.id, level: L, btn, name, badge, boss, rew });
      this.buttons.push(btn);
    }

    const foot = el('div', 'ab-remap-foot', null, panel);
    this.btnBack = button(foot, 'primary', () => this.close());
    this.btnBack.textContent = 'BACK';
    this.buttons.push(this.btnBack);

    if (typeof addEventListener === 'function') {
      addEventListener('keydown', (e) => {
        if (!this.on || e?.code !== 'Escape') return;
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
        e.stopPropagation?.();
        this.close();
      }, true);
    }
    this.refresh();
  }

  open() {
    this.on = true;
    this.root.classList.add('on');
    this.game.hud?.pauseUi?.root?.classList?.add('settings');
    this.refresh();
  }

  close() {
    if (!this.on) return;
    this.on = false;
    this.root.classList.remove('on');
    this.game.hud?.pauseUi?.root?.classList?.remove('settings');
    this.game.hud?.pauseUi?.refresh?.();
  }

  refresh() {
    const g = this.game;
    const curId = g.level?.id;
    let cleared = 0;
    for (const c of this.cards) {
      const best = g.records?.best?.(c.id) ?? null;
      const clears = Number(best?.clears ?? 0);
      const isClear = clears > 0;
      if (isClear) cleared++;
      c.btn.classList.toggle('current', c.id === curId);
      c.btn.classList.toggle('cleared', isClear);
      if (c.id === curId) {
        c.badge.textContent = best?.bestGrade ? `HERE · ${best.bestGrade.grade}` : 'HERE';
      } else if (isClear) {
        c.badge.textContent = `${best.bestGrade?.grade ?? '✓'} · ${clears} CLEAR${clears === 1 ? '' : 'S'}`;
      } else {
        c.badge.textContent = 'TRAVEL ›';
      }
      const rw = c.level?.reward;
      const hasTech = rw?.usable && g.unlocks?.has?.(rw.id);
      c.rew.textContent = rw
        ? `${hasTech || isClear ? '◆ ' : '◇ '}${rw.name}${rw.usable ? ' (TECHNIQUE)' : ' (TROPHY)'}`
        : c.id === 'training'
          ? (isClear ? '◆ SPARRING RECORDED' : '◇ SPARRING GROUNDS')
          : (isClear ? '◆ KEEPER VANQUISHED · SEAL RECORDED' : '◇ KEEPER AWAITS');
    }
    this.summaryEl.textContent = `${cleared} / ${this.cards.length} KEEPERS VANQUISHED · SELECT A BONFIRE TO TRAVEL`;
  }
}
