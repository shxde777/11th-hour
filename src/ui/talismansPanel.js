import { BLADE_STANCES } from '../entities/player/bladeStances.js';
import { TALISMANS, SACRED_SEALS, armorResonanceFromLoadout } from '../game/talismans.js';
import { button, el } from './dom.js';
import { injectTitleMenuStyle } from './titleMenuStyle.js';

/**
 * Talismans, Sacred Seals, Blade Stances & Weapon Mastery Panel (`src/ui/talismansPanel.js`).
 */
export class TalismansPanel {
  constructor(game, parent) {
    injectTitleMenuStyle();
    this.game = game;
    this.on = false;
    this.selectedSlot = 0;

    this.root = el('div', 'ab-settings ab-talismans', null, parent);
    this.root.addEventListener?.('pointerdown', (e) => e.stopPropagation?.());
    this.root.addEventListener?.('click', (e) => {
      e.stopPropagation?.();
      if (e.target === this.root) this.close();
    });

    const shell = el('div', 'ab-panel ab-goty-shell', null, this.root);
    const head = el('div', 'ab-goty-head', null, shell);
    const left = el('div', '', null, head);
    el('div', 'ab-goty-title', 'RELICS, SACRED SEALS & BLADE STANCES', left);
    this.subEl = el('div', 'ab-goty-sub', 'Tune passive Talismans, Sacred Seals, and Combat Stance.', left);
    const closeBtn = button(head, 'gm-close', () => this.close());
    closeBtn.dataset.talismanAction = 'close';
    el('span', '', 'CLOSE [ESC]', closeBtn);

    this.metaEl = el('div', 'ab-goty-msg', '', shell);
    this.stanceRow = el('div', 'ab-goty-tabs', null, shell);
    this.slotsRow = el('div', 'ab-goty-tabs', null, shell);
    this.sealRow = el('div', 'ab-goty-grid', null, shell);
    this.gridEl = el('div', 'ab-goty-grid', null, shell);

    if (this.game?.level?.isTesting) {
      const foot = el('div', 'ab-goty-rowacts', null, shell);
      const uBtn = button(foot, 'primary ab-btn', () => {
        this.game?.talismans?.testingUnlockAll?.();
        this.game?.audio?.playUiConfirm?.();
        this.refresh();
      });
      uBtn.textContent = 'SANDBOX: UNLOCK ALL TALISMANS & SEALS';
      uBtn.dataset.talismanAction = 'unlockAll';
    }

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
    const tals = g?.talismans;
    const p = g?.player;
    const unlockedSlots = tals?.unlockedSlotCount?.(g?.dragon?.conquered?.size ?? 0, g?.progression?.rank ?? 'F') ?? 2;
    if (this.selectedSlot >= unlockedSlots) this.selectedSlot = 0;

    const ar = armorResonanceFromLoadout(p?.rig?.loadout, p?.metal);
    const wId = p?.rig?.weaponItem?.id ?? 'today';
    const mp = g?.mastery?.weaponProgress?.(wId);
    this.subEl.textContent = `Resonance: ${ar?.label || 'None'} · Mastery Lv.${mp?.rank ?? 0}/${mp?.maxRank ?? 5} (${mp?.family ?? 'sword'})`;

    // Blade Stances
    this.stanceRow.textContent = '';
    const allowedStance = !!p?.stances?.isAllowedInWorld?.();
    const curStance = p?.stances?.current?.id ?? 'still_ash';
    for (const S of BLADE_STANCES) {
      const b = button(this.stanceRow, `ab-btn${curStance === S.id ? ' on' : ''}`, () => {
        if (!allowedStance) {
          this.metaEl.textContent = 'Blade Stances are locked during ranked Boss Rush.';
          return;
        }
        p?.stances?.set?.(S.id);
        g?.audio?.playUiConfirm?.();
        this.metaEl.textContent = `Stance set: ${S.name} — ${S.desc}`;
        this.refresh();
      });
      b.disabled = !allowedStance;
      b.textContent = `${S.sigil} ${S.short}`;
      b.title = S.desc;
    }

    // Active Talisman Slots (2..4)
    this.slotsRow.textContent = '';
    const eq = tals?.state?.equipped ?? [];
    for (let i = 0; i < 4; i++) {
      const locked = i >= unlockedSlots;
      const eqId = eq[i];
      const def = TALISMANS.find((t) => t.id === eqId);
      const b = button(this.slotsRow, `ab-btn${!locked && this.selectedSlot === i ? ' on' : ''}`, () => {
        if (locked) return;
        if (this.selectedSlot === i && def) {
          tals?.equipTalisman?.(i, null, unlockedSlots);
          g?.applyProgressionToPlayer?.();
          this.metaEl.textContent = `Unequipped ${def.name} from Slot ${i + 1}.`;
        } else {
          this.selectedSlot = i;
          this.metaEl.textContent = `Selected Slot ${i + 1} — pick any unlocked Talisman below.`;
        }
        this.refresh();
      });
      b.disabled = locked;
      b.textContent = locked ? `SLOT ${i + 1} LOCKED` : `S${i + 1}: ${def ? `${def.sigil} ${def.name}` : 'EMPTY'}`;
    }

    // Sacred Seals
    this.sealRow.textContent = '';
    for (const S of SACRED_SEALS) {
      const un = !!tals?.hasSeal?.(S.id);
      const active = tals?.state?.sealId === S.id;
      const card = el('div', `ab-goty-card${active ? ' lit' : ''}`, null, this.sealRow);
      el('div', 'ab-goty-cname', `${active ? '★ ' : ''}SEAL: ${S.name}`, card);
      el('div', 'ab-goty-desc', S.desc, card);
      const btn = button(card, 'ab-btn', () => {
        tals?.equipSeal?.(active ? null : S.id);
        g?.applyProgressionToPlayer?.();
        g?.audio?.playUiConfirm?.();
        this.metaEl.textContent = active ? `Removed ${S.name}.` : `Attuned Sacred Seal: ${S.name}.`;
        this.refresh();
      });
      btn.disabled = !un;
      btn.textContent = !un ? 'LOCKED (SHRINED / TRANSMUTE)' : active ? 'ATTUNED (CLICK TO REMOVE)' : 'ATTUNE SEAL';
    }

    // Talismans list
    this.gridEl.textContent = '';
    for (const T of TALISMANS) {
      const un = !!tals?.hasTalisman?.(T.id);
      const slotIdx = eq.indexOf(T.id);
      const card = el('div', `ab-goty-card${slotIdx >= 0 ? ' lit' : ''}`, null, this.gridEl);
      el('div', 'ab-goty-cname', `${T.sigil} ${T.name}`, card);
      el('div', 'ab-goty-cmeta', `Source: ${T.source}`, card);
      const desc = Object.entries(T.mods).map(([k, v]) => `${k}: ${v}`).join(' · ');
      el('div', 'ab-goty-desc', desc, card);
      const btn = button(card, 'ab-btn', () => {
        if (slotIdx >= 0) {
          tals?.equipTalisman?.(slotIdx, null, unlockedSlots);
        } else {
          tals?.equipTalisman?.(this.selectedSlot, T.id, unlockedSlots);
          g?.audio?.playUiConfirm?.();
        }
        g?.applyProgressionToPlayer?.();
        this.refresh();
      });
      btn.disabled = !un;
      btn.textContent = !un ? 'LOCKED' : slotIdx >= 0 ? `EQUIPPED S${slotIdx + 1} (REMOVE)` : `EQUIP IN SLOT ${this.selectedSlot + 1}`;
    }
  }

  dispose() {
    globalThis.removeEventListener?.('keydown', this._onKey, true);
    this.root?.remove?.();
  }
}
