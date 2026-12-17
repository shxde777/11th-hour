import { ATTRIBUTE_DEFS, SKILL_BRANCHES, SKILL_TREE } from '../game/progression.js';
import { button, el } from './dom.js';

/**
 * Interactive Character, Attributes (Vigor / Strength / Dexterity / Intelligence / Faith / Endurance),
 * and 3-Branch Skill Tree Modal (`[C]` hotkey / Title & Pause & Sandbox triggers).
 */
export class CharacterPanel {
  constructor(game, parent) {
    this.game = game;
    this.on = false;
    this._attrEls = {};
    this._skillEls = {};
    this._links = {};

    this.root = el('div', 'ab-char-wrap', null, parent);
    this.root.addEventListener('pointerdown', (e) => e.stopPropagation?.());
    this.root.addEventListener('click', (e) => {
      e.stopPropagation?.();
      if (e.target === this.root) this.close();
    });

    this.panel = el('div', 'ab-char ab-panel', null, this.root);
    const head = el('div', 'ab-char-head', null, this.panel);
    el('span', 'ab-char-title', 'TARNISHED LEDGER · ATTRIBUTES & SKILL TREE', head);
    const closeBtn = button(head, 'ab-sbx-close', () => this.close());
    closeBtn.textContent = 'CLOSE [C]';
    closeBtn.dataset.charAction = 'close';

    this.summaryEl = el('div', 'ab-char-sum', null, this.panel);

    const cols = el('div', 'ab-char-cols', null, this.panel);
    this.leftCol = el('div', 'ab-char-col', null, cols);
    this.rightCol = el('div', 'ab-char-col wide', null, cols);

    this._buildAttrs(this.leftCol);
    this._buildSkillTree(this.rightCol);

    const foot = el('div', 'ab-char-foot', null, this.panel);
    this.btnUpgradeWeapon = button(foot, 'ab-sbx-btn', () => {
      const res = this.game?.progression?.upgradeWeapon?.();
      if (res?.ok) {
        this.game?.applyProgressionToPlayer?.();
        this.game?.hud?.testingPanel?.refresh?.();
      }
      this.refresh();
    });
    this.btnUpgradeWeapon.textContent = 'FORGE WEAPON (+0)';
    this.btnUpgradeWeapon.dataset.charAction = 'upgradeWeapon';

    this.btnRespec = button(foot, 'ab-sbx-btn', () => {
      this.game?.progression?.respec?.();
      this.game?.applyProgressionToPlayer?.();
      this.refresh();
    });
    this.btnRespec.textContent = 'RESPEC POINTS';
    this.btnRespec.dataset.charAction = 'respec';

    const btnTals = button(foot, 'ab-sbx-btn', () => {
      this.close();
      this.game?.hud?.talismansUi?.open?.();
    });
    btnTals.textContent = 'TALISMANS & STANCE';
    btnTals.dataset.charAction = 'talismans';

    const btnCodex = button(foot, 'ab-sbx-btn', () => {
      this.close();
      this.game?.hud?.codexUi?.open?.();
    });
    btnCodex.textContent = 'CODEX';
    btnCodex.dataset.charAction = 'codex';

    if (this.game?.level?.isTesting) {
      const xp1 = button(foot, 'ab-sbx-btn', () => {
        this.game?.progression?.grantExp?.(150, 'sandbox');
        this.game?.applyProgressionToPlayer?.();
        this.refresh();
      });
      xp1.textContent = '+150 EXP';
      xp1.dataset.charAction = 'grant150';

      const xp2 = button(foot, 'ab-sbx-btn', () => {
        this.game?.progression?.grantExp?.(1000, 'sandbox');
        this.game?.applyProgressionToPlayer?.();
        this.refresh();
      });
      xp2.textContent = '+1000 EXP';
      xp2.dataset.charAction = 'grant1000';

      const rst = button(foot, 'ab-sbx-btn warn', () => {
        this.game?.progression?.resetAll?.();
        this.game?.applyProgressionToPlayer?.();
        this.refresh();
      });
      rst.textContent = 'RESET LV 1';
      rst.dataset.charAction = 'reset';
    }

    this._onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Escape' && this.on) {
        e.preventDefault();
        e.stopPropagation?.();
        this.close();
        return;
      }
      if (e.code !== 'KeyC') return;
      if (this.game?.hud?.settingsUi?.on || this.game?.hud?.remapUi?.on || this.game?.hud?.newsUi?.on) return;
      e.preventDefault();
      this.toggle();
    };
    globalThis.addEventListener?.('keydown', this._onKey);
    this.game?.progression?.onChange?.(() => {
      if (this.on) this.refresh();
    });
    this.refresh();
  }

  _buildAttrs(parent) {
    el('div', 'ab-sbx-stitle', 'ATTRIBUTES (STAT POINTS)', parent);
    const list = el('div', 'ab-char-attrs', null, parent);
    for (const def of ATTRIBUTE_DEFS) {
      const row = el('div', 'ab-char-attr', null, list);
      const top = el('div', 'ab-char-attr-top', null, row);
      el('span', 'k', `${def.short} · ${def.name.toUpperCase()}`, top);
      const right = el('div', 'ab-char-attr-r', null, top);
      const val = el('span', 'v', String(def.base), right);
      const btn = button(right, 'ab-sbx-btn ab-plus', () => {
        if (this.game?.progression?.upgradeAttr?.(def.id)) {
          this.game?.applyProgressionToPlayer?.();
          this.refresh();
        }
        btn.blur?.();
      });
      btn.textContent = '+';
      btn.dataset.attrPlus = def.id;
      el('div', 'd', def.desc, row);
      this._attrEls[def.id] = { val, btn, def };
    }
    this.combatStatsEl = el('div', 'ab-char-cstats', null, parent);
  }

  _buildSkillTree(parent) {
    el('div', 'ab-sbx-stitle', '3-BRANCH SKILL TREE (SKILL POINTS)', parent);
    const branches = el('div', 'ab-char-branches', null, parent);
    for (const br of SKILL_BRANCHES) {
      const col = el('div', 'ab-char-branch', null, branches);
      el('div', 'ab-char-btitle', br.name, col);
      const nodes = SKILL_TREE.filter((s) => s.branch === br.id);
      for (let i = 0; i < nodes.length; i++) {
        const sk = nodes[i];
        if (i > 0) {
          const link = el('div', 'ab-char-link', '▼', col);
          this._links[sk.id] = link;
        }
        const card = button(col, 'ab-char-node', () => {
          if (this.game?.progression?.unlockSkill?.(sk.id)) {
            this.game?.applyProgressionToPlayer?.();
            this.refresh();
          }
          card.blur?.();
        });
        card.dataset.skillId = sk.id;
        const head = el('div', 'ab-char-ntop', null, card);
        el('span', 'n', `T${sk.tier} · ${sk.name}`, head);
        const st = el('span', 's', 'LOCKED', head);
        el('div', 'd', sk.desc, card);
        this._skillEls[sk.id] = { card, st, sk };
      }
    }
  }

  refresh() {
    const prog = this.game?.progression;
    if (!prog) return;
    const snap = prog.snapshot();
    const D = snap.derived;
    const pct = Math.min(100, Math.round((snap.exp / Math.max(1, snap.next)) * 100));
    const fill = Math.max(0, Math.min(12, Math.round((pct / 100) * 12)));
    const expBar = `${'█'.repeat(fill)}${'░'.repeat(12 - fill)}`;
    this.summaryEl.innerHTML = '';
    const mk = (k, v, cls = '') => {
      const c = el('div', `ab-sbx-stat ${cls}`, null, this.summaryEl);
      el('span', 'k', k, c);
      el('span', 'v', v, c);
    };
    mk('LEVEL', `LV ${snap.level}`);
    mk('EXPERIENCE', `[${expBar}] ${snap.exp}/${snap.next} (${pct}%)`);
    mk('ECHOES', `${snap.echoes ?? 0} ◈`, (snap.echoes ?? 0) > 0 ? 'hi' : '');
    mk('WEAPON FORGE', `+${snap.weaponLevel ?? 0} (×${(D.weaponMult ?? 1).toFixed(2)})`);
    mk('STAT POINTS', String(snap.statPoints), snap.statPoints > 0 ? 'hi' : '');
    mk('SKILL POINTS', String(snap.skillPoints), snap.skillPoints > 0 ? 'hi' : '');
    mk('KILLS (MOB / BOSS)', `${snap.kills.mobs} / ${snap.kills.bosses}`);

    if (this.btnUpgradeWeapon) {
      const cost = snap.nextWeaponCost;
      const wLv = snap.weaponLevel ?? 0;
      if (cost == null) {
        this.btnUpgradeWeapon.textContent = `WEAPON MAX (+${wLv})`;
        this.btnUpgradeWeapon.disabled = true;
      } else {
        this.btnUpgradeWeapon.textContent = `FORGE WEAPON +${wLv + 1} (${cost} ◈)`;
        this.btnUpgradeWeapon.disabled = (snap.echoes ?? 0) < cost;
      }
    }

    for (const [id, r] of Object.entries(this._attrEls)) {
      const v = snap.attrs[id] ?? r.def.base;
      r.val.textContent = String(v);
      r.btn.disabled = snap.statPoints < 1 || v >= r.def.max;
    }

    for (const [id, r] of Object.entries(this._skillEls)) {
      const owned = prog.hasSkill(id);
      const can = prog.canUnlockSkill(id);
      r.card.classList.toggle('owned', owned);
      r.card.classList.toggle('ready', can);
      r.card.disabled = owned || !can;
      r.st.textContent = owned ? 'LEARNED' : can ? 'UNLOCK [1 SP]' : (r.sk.req ? `REQ T${r.sk.tier - 1}` : 'NEED 1 SP');
      const link = this._links?.[id];
      if (link) {
        link.classList.toggle('owned', owned);
        link.classList.toggle('ready', !owned && can);
      }
    }

    if (this.combatStatsEl) {
      const p = this.game?.player;
      const wItem = p?.rig?.weaponItem;
      const wName = wItem ? String(wItem.name || '').replace(/\s*\([^)]*\)/g, '') : "Wanderer's Longsword";
      const wLvTag = (snap.weaponLevel ?? 0) > 0 ? ` +${snap.weaponLevel}` : '';
      const maxHp = Math.round(p?.maxHp ?? (160 + D.maxHpBonus));
      const maxGd = Math.round(p?.maxGuard ?? (100 + D.maxGuardBonus));
      const bm = p?.buildMod;
      const atkTotal = (D.meleeMult * (D.weaponMult ?? 1) * (bm?.dmgMult ?? 1)).toFixed(2);
      const mp = this.game?.mastery?.weaponProgress?.(wItem?.id ?? 'today');
      const rank = this.game?.progression?.rank ?? 'F';
      const stanceName = p?.stances?.current?.name ?? 'Still Ash';
      const mastTag = mp ? ` · MASTERY LV.${mp.rank}` : '';
      this.combatStatsEl.textContent =
        `${wName}${wLvTag} · RANK ${rank} · STANCE ${stanceName}${mastTag} · HP ${maxHp} · GD ${maxGd} · ATK ×${atkTotal} (MELEE ×${D.meleeMult.toFixed(2)} · FORGE ×${(D.weaponMult ?? 1).toFixed(2)}) · SPELL ×${D.spellMult.toFixed(2)} · FAITH ×${D.faithMult.toFixed(2)} · MOUNT ×${(D.mountMult ?? 1).toFixed(2)} · FLASKS ${p?.maxFlasks ?? (5 + D.flaskBonus)}`;
    }
  }

  toggle(force) {
    const next = force === undefined ? !this.on : !!force;
    if (next === this.on) return this.on;
    this.on = next;
    this.root.classList.toggle('on', next);
    if (next) this.refresh();
    return next;
  }

  open() { return this.toggle(true); }
  close() { return this.toggle(false); }

  dispose() {
    globalThis.removeEventListener?.('keydown', this._onKey);
    this.root?.remove?.();
  }
}
