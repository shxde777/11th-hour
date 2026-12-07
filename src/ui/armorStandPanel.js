import { button, el } from './dom.js';
import { injectTitleMenuStyle } from './titleMenuStyle.js';

/**
 * In-World Gothic Armory Stand Panel (`src/ui/armorStandPanel.js`).
 * Opened by interacting `[E]` with the Gothic Fantasy Armory Pavilion inside
 * The Last Refuge or Testing Grounds. Uses the live 3D ASCII `ArmoryPreview` camera studio
 * so players can equip Outfits, Weapons, Armor Pieces, Metals & Techniques and forge upgrades live.
 */
export class ArmorStandPanel {
  constructor(game, parent, gear = null) {
    injectTitleMenuStyle();
    this.game = game;
    this.gear = gear;
    this.on = false;
    this.activeTab = 'look';

    this.root = el('div', 'ab-settings gm gm-arm-modal', null, parent);
    this.root.dataset.armorStand = 'modal';
    this.root.addEventListener?.('pointerdown', (e) => e.stopPropagation?.());
    this.root.addEventListener?.('click', (e) => {
      e.stopPropagation?.();
      if (e?.target === this.root) this.close();
    });

    const shell = el('div', 'gm-arm-shell', null, this.root);
    const top = el('div', 'gm-arm-top ab-panel', null, shell);
    const head = el('div', 'gm-dhead gm-arm-head', null, top);
    const titleWrap = el('div', 'gm-arm-hleft', null, head);
    el('span', 'gm-arm-title', 'ARMOR STAND PAVILION · COSTUMES & ARSENAL', titleWrap);
    this.statusEl = el('span', 'gm-arm-status', '', titleWrap);

    const hActs = el('div', 'gm-arm-hacts', null, head);
    this.btnForge = button(hActs, 'gm-close', () => {
      const res = this.game?.progression?.upgradeWeapon?.();
      if (res?.ok) {
        this.game?.applyProgressionToPlayer?.();
        this.game?.hud?.charUi?.refresh?.();
      }
      this.refresh();
    });
    this.btnForge.dataset.armorStandAction = 'forge';
    el('span', '', 'FORGE (+0)', this.btnForge);

    const resetBtn = button(hActs, 'gm-close', () => {
      this._gearApi()?.reset?.();
      this.refresh();
    });
    resetBtn.dataset.armorStandAction = 'reset';
    el('span', '', 'RESET', resetBtn);

    const closeBtn = button(hActs, 'gm-close', () => this.close());
    closeBtn.dataset.armorStandAction = 'close';
    el('span', '', 'CLOSE [ESC]', closeBtn);

    this.tabsEl = el('div', 'gm-arm-tabs', null, top);
    const mWrap = el('div', 'gm-arm-matwrap', null, top);
    el('div', 'gm-dsub gm-arm-mhead', 'MATERIAL OF ALL THE ARMOUR', mWrap);
    this.metalsEl = el('div', 'gm-arm-metals', null, mWrap);

    const main = el('div', 'gm-arm-main', null, shell);
    const stage = el('div', 'gm-arm-stage', null, main);
    this.stageEl = stage;
    const camBar = el('div', 'gm-arm-cam', null, stage);
    this.camBtns = [];
    for (const [id, label] of [
      ['front', 'FRONT'],
      ['threeQuarter', '3/4'],
      ['back', 'BACK'],
      ['spin', 'SPIN'],
      ['reset', 'RESET VIEW'],
    ]) {
      const b = button(camBar, 'gm-close gm-arm-cbtn', (e) => {
        e?.stopPropagation?.();
        const res = this.game?.armoryPreview?.setPreset?.(id);
        if (id === 'spin') b.classList.toggle('on', !!res);
        else this.camBtns.find((x) => x.dataset.armoryCam === 'spin')?.classList.toggle('on', false);
      });
      b.dataset.armoryCam = id;
      el('span', '', label, b);
      this.camBtns.push(b);
    }
    el('div', 'gm-arm-camhint', 'Drag / RMB - turn · Wheel - zoom · MMB / Shift - pan', stage);

    const side = el('div', 'gm-arm-side ab-panel gm-scroll', null, main);
    this.listTitleEl = el('div', 'gm-dsub', 'OUTFIT SETS', side);
    this.gridEl = el('div', 'gm-arm-grid', null, side);
    el('div', 'gm-dsub', 'ACTIVE LOADOUT', side);
    this.summaryEl = el('div', 'gm-arm-sum', null, side);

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

  _gearApi() {
    if (this.gear && typeof this.gear.snapshot === 'function') return this.gear;
    const g = this.game;
    if (!g?.cosmetics || typeof g.cosmetics.snapshot !== 'function') return null;
    return {
      snapshot: () => g.cosmetics.snapshot(),
      pickLook: (id) => g.pickHeroLook?.(id, { fromArmory: true }),
      pickSword: (id) => g.pickSword?.(id, { fromArmory: true }),
      pickSlot: (slot, id) => g.pickGearSlot?.(slot, id, { fromArmory: true }),
      pickMetal: (id) => g.pickMetal?.(id, { fromArmory: true }),
      pickTechnique: (id) => g.pickTechnique?.(id, { fromArmory: true }),
      pickSubWeapon: (id) => g.pickSubWeapon?.(id, { fromArmory: true }),
      reset: () => g.resetCosmetics?.(),
    };
  }

  refresh() {
    const gear = this._gearApi();
    const snap = gear?.snapshot?.();
    if (!snap) return;

    const tabs = snap.tabs ?? [{ id: 'look', label: 'Look' }];
    if (!tabs.some((t) => t.id === this.activeTab)) this.activeTab = tabs[0].id;

    if (this.btnForge) {
      const pr = this.game?.progression;
      const span = this.btnForge.querySelector?.('span') ?? this.btnForge;
      if (pr) {
        const wLv = pr.weaponLevel ?? 0;
        const cost = pr.nextWeaponCost;
        span.textContent = cost != null
          ? `FORGE +${wLv + 1} (${cost} ◈ · HAVE ${pr.echoes ?? 0})`
          : `WEAPON MAX (+${wLv})`;
        this.btnForge.disabled = cost == null || (pr.echoes ?? 0) < cost;
      } else {
        span.textContent = 'FORGE (+0)';
        this.btnForge.disabled = true;
      }
    }

    if (this.tabsEl) {
      this.tabsEl.textContent = '';
      for (const tab of tabs) {
        const b = button(this.tabsEl, `gm-arm-tab${tab.id === this.activeTab ? ' on' : ''}`, () => {
          this.activeTab = tab.id;
          this.refresh();
        });
        b.dataset.armorStandTab = tab.id;
        el('span', '', tab.label.toUpperCase(), b);
      }
    }

    const activeMetal = (snap.metals ?? []).find((m) => m.active) ?? null;
    if (this.statusEl) {
      const sig = activeMetal?.sigil ? `${activeMetal.sigil} ` : '';
      this.statusEl.textContent = `METAL: ${sig}${(activeMetal?.name ?? 'As Forged').toUpperCase()}`;
    }

    if (this.metalsEl) {
      this.metalsEl.textContent = '';
      for (const m of snap.metals ?? []) {
        const cls = `gm-arm-metal${m.active ? ' on' : ''}${m.unlocked ? '' : ' locked'}`;
        const b = button(this.metalsEl, cls, () => {
          if (!m.unlocked) return;
          if (gear.pickMetal?.(m.id) !== false) this.refresh();
        });
        b.disabled = !m.unlocked;
        if (m.sigil) el('span', 'gm-arm-sigil', m.sigil, b);
        el('span', 'gm-arm-mname', m.name, b);
      }
    }

    const activeTab = tabs.find((t) => t.id === this.activeTab);
    if (this.listTitleEl) {
      this.listTitleEl.textContent = this.activeTab === 'look' ? 'OUTFIT SETS & COSTUMES'
        : this.activeTab === 'technique' ? 'MARTIAL TECHNIQUES & SWAP STRIKES'
        : `${(activeTab?.label ?? this.activeTab).toUpperCase()} ARSENAL`;
    }

    if (this.gridEl) {
      this.gridEl.textContent = '';
      if (this.activeTab === 'look') {
        for (const item of snap.outfits ?? []) {
          const cls = `gm-arm${item.active ? ' on' : ''}${item.unlocked ? '' : ' locked'}`;
          const b = button(this.gridEl, cls, () => {
            if (!item.unlocked) return;
            if (gear.pickLook?.(item.id) !== false) this.refresh();
          });
          b.dataset.standItem = `look:${item.id}`;
          b.disabled = !item.unlocked;
          el('span', 'gm-arm-name', item.name, b);
          el('span', 'gm-arm-sub', item.unlocked ? (item.active ? 'EQUIPPED' : 'EQUIP COSTUME') : item.hint, b);
        }
      } else if (this.activeTab === 'technique') {
        for (const item of snap.techniques ?? []) {
          const cls = `gm-arm${item.active ? ' on' : ''}${!item.passive && !item.unlocked ? ' locked' : ''}${item.passive ? ' passive' : ''}`;
          const b = button(this.gridEl, cls, () => {
            if (item.passive || !item.unlocked) return;
            if (gear.pickTechnique?.(item.id) !== false) this.refresh();
          });
          b.disabled = item.passive || !item.unlocked;
          el('span', 'gm-arm-name', item.sigil ? `${item.sigil} ${item.name}` : item.name, b);
          el('span', 'gm-arm-sub', item.passive ? `${item.unlocked ? 'LEARNED' : item.hint}` : (item.active ? 'EQUIPPED' : 'EQUIP'), b);
        }
        for (const item of snap.subWeapons ?? []) {
          const cls = `gm-arm${item.active ? ' on' : ''}${!item.unlocked ? ' locked' : ''}`;
          const b = button(this.gridEl, cls, () => {
            if (!item.unlocked) return;
            if (gear.pickSubWeapon?.(item.id) !== false) this.refresh();
          });
          b.disabled = !item.unlocked;
          el('span', 'gm-arm-name', item.sigil ? `${item.sigil} ${item.name}` : item.name, b);
          el('span', 'gm-arm-sub', item.unlocked ? `SUB [X] · ${item.active ? 'EQUIPPED' : 'EQUIP'}` : item.hint, b);
        }
      } else {
        for (const item of snap.slots?.[this.activeTab] ?? []) {
          const cls = `gm-arm${item.active ? ' on' : ''}${item.unlocked ? '' : ' locked'}`;
          const b = button(this.gridEl, cls, () => {
            if (!item.unlocked) return;
            const ok = gear.pickSlot ? gear.pickSlot(this.activeTab, item.id) : this.activeTab === 'weapon' ? gear.pickSword?.(item.id) : false;
            if (ok !== false) this.refresh();
          });
          b.dataset.standItem = `slot:${this.activeTab}:${item.id ?? 'none'}`;
          b.disabled = !item.unlocked;
          el('span', 'gm-arm-name', item.name, b);
          el('span', 'gm-arm-sub', item.unlocked ? `${item.summary || item.set || ''} · ${item.active ? 'EQUIPPED' : 'EQUIP'}` : item.hint, b);
        }
      }
    }

    if (this.summaryEl) {
      this.summaryEl.textContent = '';
      for (const tab of tabs) {
        if (tab.id === 'look') continue;
        const eq = tab.id === 'technique'
          ? (snap.techniques ?? []).find((x) => !x.passive && x.active)
          : (snap.slots?.[tab.id] ?? []).find((x) => x.active);
        const row = button(this.summaryEl, `gm-arm-srow${this.activeTab === tab.id ? ' on' : ''}`, () => {
          this.activeTab = tab.id;
          this.refresh();
        });
        el('span', 'gm-arm-sk', tab.label.toUpperCase(), row);
        el('span', 'gm-arm-sv', eq?.name ?? 'None', row);
      }
    }
  }

  open() {
    if (this.on) return true;
    this.on = true;
    if (this.game?.input) this.game.input.enabled = false;
    this.refresh();
    this.root.classList.add('on');
    this.game?.armoryPreview?.setActive?.(true, this.stageEl);
    this.game?.audio?.playUiTick?.();
    return true;
  }

  close() {
    if (!this.on) return false;
    this.on = false;
    if (this.game?.input) this.game.input.enabled = true;
    this.root.classList.remove('on');
    this.game?.armoryPreview?.setActive?.(false);
    return true;
  }

  toggle(force) {
    const next = force === undefined ? !this.on : !!force;
    return next ? this.open() : this.close();
  }

  dispose() {
    if (this._onKey) globalThis.removeEventListener?.('keydown', this._onKey, true);
    this.close();
    this.root?.remove?.();
  }
}
