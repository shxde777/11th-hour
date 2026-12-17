import { REMEMBRANCES } from '../game/remembrances.js';
import { BOUNTY_CONTRACTS } from '../world/openWorldBounties.js';
import { button, el } from './dom.js';
import { injectTitleMenuStyle } from './titleMenuStyle.js';

/**
 * Bestiary, Keepers, Remembrances & Lore Codex Panel (`src/ui/codexPanel.js`).
 * Displays discovered creatures, Keeper move chronicles, Remembrances (Consume / Transmute),
 * Ancient Echo lore transcripts, and Frontier Bounty Contracts.
 */
export class CodexPanel {
  constructor(game, parent) {
    injectTitleMenuStyle();
    this.game = game;
    this.on = false;
    this.tab = 'keepers';

    this.root = el('div', 'ab-settings ab-codex', null, parent);
    this.root.addEventListener?.('pointerdown', (e) => e.stopPropagation?.());
    this.root.addEventListener?.('click', (e) => {
      e.stopPropagation?.();
      if (e.target === this.root) this.close();
    });

    const shell = el('div', 'ab-panel ab-goty-shell', null, this.root);
    const head = el('div', 'ab-goty-head', null, shell);
    const left = el('div', '', null, head);
    el('div', 'ab-goty-title', 'CODEX OF ASH & REMEMBRANCES', left);
    this.subEl = el('div', 'ab-goty-sub', 'Chronicles of Keepers, Bestiary Bane & Relics.', left);
    const closeBtn = button(head, 'gm-close', () => this.close());
    closeBtn.dataset.codexAction = 'close';
    el('span', '', 'CLOSE [ESC]', closeBtn);

    const tabs = el('div', 'ab-goty-tabs', null, shell);
    this.tabBtns = {};
    for (const [id, lbl] of [
      ['keepers', 'KEEPERS & REMEMBRANCES'],
      ['bestiary', 'BESTIARY (27)'],
      ['lore', 'LORE CHRONICLES'],
      ['bounties', 'BOUNTIES'],
    ]) {
      const b = button(tabs, 'ab-btn', () => this.setTab(id));
      b.textContent = lbl;
      b.dataset.codexTab = id;
      this.tabBtns[id] = b;
    }

    this.msgEl = el('div', 'ab-goty-msg', '', shell);
    this.bodyEl = el('div', 'ab-goty-grid', null, shell);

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

  setTab(tab = 'keepers') {
    this.tab = ['keepers', 'bestiary', 'lore', 'bounties'].includes(tab) ? tab : 'keepers';
    this.refresh();
  }

  open(tab = null) {
    if (tab) this.setTab(tab);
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
    const codex = g?.codex;
    const rems = g?.remembrances;
    const tals = g?.talismans;
    for (const [k, b] of Object.entries(this.tabBtns)) {
      b.classList.toggle('on', k === this.tab);
    }
    this.bodyEl.textContent = '';

    const studied = codex?.allKeepers?.()?.filter((k) => (k.tierUnlocked ?? 0) >= 1).length ?? 0;
    const baneCount = codex?.allCreatures?.()?.filter((c) => c.baneUnlocked).length ?? 0;
    this.subEl.textContent = `Keepers Chronicled: ${studied}/11 · Bestiary Bane Mastered: ${baneCount}/27`;

    if (this.tab === 'keepers') {
      for (const R of REMEMBRANCES) {
        const k = codex?.inspectKeeper?.(R.id);
        const cnt = rems?.countOf?.(R.id) ?? { held: 0, obtained: 0, consumed: 0 };
        const card = el('div', `ab-goty-card${cnt.held > 0 ? ' lit' : ''}`, null, this.bodyEl);
        el('div', 'ab-goty-cname', `${R.boss} (${R.realm})`, card);
        el('div', 'ab-goty-cmeta', `${R.name} · Held: ${cnt.held} · Wins: ${k?.progress?.kills ?? 0} · Tier ${k?.tierUnlocked ?? 0}${k?.baneUnlocked ? ' (BANE +4%)' : ''}`, card);
        el('div', 'ab-goty-desc', k?.lore ?? R.lore, card);
        const acts = el('div', 'ab-goty-rowacts', null, card);
        const cBtn = button(acts, 'ab-btn', () => {
          const res = rems?.consume?.(R.id, g?.progression);
          if (res?.ok) {
            g?.applyProgressionToPlayer?.();
            g?.audio?.playUiConfirm?.();
            this.msgEl.textContent = `Consumed ${R.name}: +${res.echoes} Echoes, +${res.skillPoints} SP.`;
          } else {
            this.msgEl.textContent = `Defeat ${R.boss} in their Dominion to claim a Remembrance first.`;
          }
          this.refresh();
        });
        cBtn.disabled = cnt.held <= 0;
        cBtn.textContent = `CONSUME (+${R.echoValue}◈/+${R.skillPointValue}SP)`;

        R.transmutes.forEach((tr, idx) => {
          const already = tals?.isTransmutedUnlocked?.(tr) || rems?.hasTransmuted?.(`${tr.kind}:${tr.id}`);
          const tBtn = button(acts, 'ab-btn', () => {
            const res = rems?.transmute?.(R.id, idx, tals);
            if (res?.ok) {
              g?.applyProgressionToPlayer?.();
              g?.events?.emit?.('relic:chime', { id: tr.id, kind: tr.kind });
              g?.audio?.playUiConfirm?.();
              this.msgEl.textContent = `Transmuted ${tr.name}: ${tr.desc}`;
            } else {
              this.msgEl.textContent = res?.reason === 'already_transmuted'
                ? `${tr.name} already forged in Talismans.`
                : `Requires held ${R.name} to forge ${tr.name}.`;
            }
            this.refresh();
          });
          tBtn.disabled = cnt.held <= 0 || already;
          tBtn.textContent = already ? `✓ ${tr.name}` : `FORGE: ${tr.name}`;
        });
      }
      return;
    }

    if (this.tab === 'bestiary') {
      const list = codex?.allCreatures?.() ?? [];
      for (const c of list) {
        const tier = c.tierUnlocked ?? 0;
        const card = el('div', `ab-goty-card${tier >= 3 ? ' lit' : ''}`, null, this.bodyEl);
        el('div', 'ab-goty-cname', `${c.name} [${String(c.tierClass || '').toUpperCase()}]`, card);
        el('div', 'ab-goty-cmeta', `Kills: ${c.progress.kills} · Parries: ${c.progress.parries} · Tier ${tier}/3${c.baneUnlocked ? ' · BANE +4% DMG / +6% POISE' : ''}`, card);
        const info = tier >= 1 && c.stats
          ? `HP ${c.stats.hp} · Posture ${c.stats.posture}${c.stats.shielded ? ' · Shielded' : ''}${c.stats.ranged ? ' · Ranged' : ''}`
          : 'Encounter or slay to reveal vitals (Tier 1).';
        el('div', 'ab-goty-desc', info, card);
        if (tier >= 2 && c.tactics?.length) {
          el('div', 'ab-goty-desc', `Moves: ${c.tactics.map((m) => `${m.name} (${m.tell})`).join(' · ')}`, card);
        }
      }
      return;
    }

    if (this.tab === 'lore') {
      const lore = codex?.allLoreEntries?.() ?? [];
      if (!lore.length) {
        const card = el('div', 'ab-goty-card', null, this.bodyEl);
        el('div', 'ab-goty-cname', 'NO INSCRIPTIONS ARCHIVED YET', card);
        el('div', 'ab-goty-desc', 'Inspect Ancient Echo Wisps and carved monolith stones across the Open World.', card);
        return;
      }
      for (const l of lore) {
        const card = el('div', 'ab-goty-card lit', null, this.bodyEl);
        el('div', 'ab-goty-cname', l.id.replace(/_/g, ' ').toUpperCase(), card);
        el('div', 'ab-goty-desc', l.text, card);
      }
      return;
    }

    if (this.tab === 'bounties') {
      const bd = g?.dragon?.bounties;
      const curId = bd?.activeContractId;
      for (const B of BOUNTY_CONTRACTS) {
        const done = bd?.completed?.has?.(B.id);
        const cnt = bd?.progress?.[B.id] ?? 0;
        const active = B.id === curId;
        const card = el('div', `ab-goty-card${done || active ? ' lit' : ''}`, null, this.bodyEl);
        el('div', 'ab-goty-cname', `${done ? '✓ ' : active ? '◆ ' : ''}${B.title}`, card);
        el('div', 'ab-goty-cmeta', `Region: ${B.regionId.toUpperCase()} · Progress ${Math.min(B.count, cnt)}/${B.count} · +${B.echoes}◈ +${B.exp} EXP`, card);
        el('div', 'ab-goty-desc', B.desc, card);
      }
    }
  }

  dispose() {
    globalThis.removeEventListener?.('keydown', this._onKey, true);
    this.root?.remove?.();
  }
}
