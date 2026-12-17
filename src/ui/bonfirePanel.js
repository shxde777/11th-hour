import { OPEN_REGIONS } from '../world/openWorldLayout.js';
import { button, el } from './dom.js';
import { injectTitleMenuStyle } from './titleMenuStyle.js';

let styleInjected = false;
function injectBonfireStyle() {
  if (styleInjected || typeof document === 'undefined' || !document.head) return;
  styleInjected = true;
  const s = document.createElement('style');
  s.textContent = `
    .ab-bonfire .ab-bf-shell { width: min(880px, 94vw); max-height: 88vh; overflow: auto; display: flex; flex-direction: column; gap: 12px; padding: 20px 24px; }
    .ab-bf-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; border-bottom: 1px solid rgba(255,148,74,0.28); padding-bottom: 10px; }
    .ab-bf-title { font: 700 18px/1.2 var(--ab-mono, monospace); letter-spacing: 0.14em; color: #ffb478; text-transform: uppercase; }
    .ab-bf-sub { font: 500 12px/1.35 var(--ab-mono, monospace); color: rgba(215,222,235,0.72); margin-top: 3px; }
    .ab-bf-stats { display: flex; flex-wrap: wrap; gap: 10px 18px; padding: 9px 12px; background: rgba(255,138,61,0.08); border: 1px solid rgba(255,138,61,0.22); font: 600 12px/1.3 var(--ab-mono, monospace); color: #e8edf6; }
    .ab-bf-actions { display: flex; flex-wrap: wrap; gap: 10px; }
    .ab-bf-sec { font: 700 11px/1.2 var(--ab-mono, monospace); letter-spacing: 0.16em; color: rgba(255,176,112,0.86); text-transform: uppercase; margin-top: 4px; }
    .ab-bf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(248px, 1fr)); gap: 9px; }
    .ab-bf-card { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 10px 12px; text-align: left; border: 1px solid rgba(255,148,74,0.34); background: rgba(18,22,30,0.88); color: #edf1f8; font: 500 11.5px/1.35 var(--ab-mono, monospace); cursor: pointer; transition: border-color 140ms, background 140ms; }
    .ab-bf-card:hover:not(:disabled) { border-color: #ff9c54; background: rgba(42,26,18,0.92); }
    .ab-bf-card.cur { border-color: #6ce09a; background: rgba(18,34,26,0.86); }
    .ab-bf-card.locked { opacity: 0.56; border-color: rgba(160,175,200,0.18); background: rgba(10,13,18,0.65); cursor: not-allowed; }
    .ab-bf-cname { font-weight: 700; font-size: 12.5px; letter-spacing: 0.08em; color: #ffcf9e; }
    .ab-bf-card.cur .ab-bf-cname { color: #9cf5bd; }
    .ab-bf-card.locked .ab-bf-cname { color: rgba(188,198,215,0.68); }
    .ab-bf-cmeta { font-size: 10.5px; color: rgba(205,214,228,0.68); }
  `;
  document.head.appendChild(s);
}

/**
 * Interactive Campfire Sanctuary Overlay (`src/ui/bonfirePanel.js`).
 * Opened upon resting at any Campfire in the Combined Open World (`?level=openworld`),
 * allowing the Wanderer to level up attributes/skills `[C]`, view Echoes/Weapon tier,
 * and fast travel directly to any OTHER UNLOCKED campfire discovered across the world.
 */
export class BonfirePanel {
  constructor(game, parent) {
    injectTitleMenuStyle();
    injectBonfireStyle();
    this.game = game;
    this.on = false;
    this.activeRegionId = 'wilds';

    this.root = el('div', 'ab-settings ab-bonfire', null, parent);
    this.root.addEventListener?.('click', (e) => {
      if (e?.target === this.root) this.close();
    });

    const shell = el('div', 'ab-panel ab-bf-shell', null, this.root);
    const head = el('div', 'ab-bf-head', null, shell);
    const left = el('div', '', null, head);
    this.titleEl = el('div', 'ab-bf-title', 'CAMPFIRE SANCTUARY', left);
    this.subEl = el('div', 'ab-bf-sub', 'Vitals, Guard, and Flasks restored.', left);
    const closeBtn = button(head, 'gm-close', () => this.close());
    closeBtn.dataset.bonfireAction = 'close';
    el('span', '', 'RISE [ESC]', closeBtn);

    this.statsEl = el('div', 'ab-bf-stats', '', shell);

    const acts = el('div', 'ab-bf-actions', null, shell);
    this.btnLevel = button(acts, 'primary gm-close', () => {
      this.close();
      this.game?.hud?.charUi?.open?.();
    });
    this.btnLevel.dataset.bonfireAction = 'levelUp';
    this.btnLevelSpan = el('span', '', 'LEVEL UP · TARNISHED LEDGER [C]', this.btnLevel);

    this.btnMap = button(acts, 'gm-close', () => {
      this.close();
      this.game?.hud?.worldMapUi?.open?.();
    });
    this.btnMap.dataset.bonfireAction = 'map';
    el('span', '', 'WORLD MAP [N]', this.btnMap);

    this.btnTalismans = button(acts, 'gm-close', () => {
      this.close();
      this.game?.hud?.talismansUi?.open?.();
    });
    this.btnTalismans.dataset.bonfireAction = 'talismans';
    el('span', '', 'TALISMANS & STANCE', this.btnTalismans);

    this.btnOaths = button(acts, 'gm-close', () => {
      this.close();
      this.game?.hud?.oathsUi?.open?.();
    });
    this.btnOaths.dataset.bonfireAction = 'oaths';
    el('span', '', 'ALTAR OF OATHS', this.btnOaths);

    this.btnCodex = button(acts, 'gm-close', () => {
      this.close();
      this.game?.hud?.codexUi?.open?.();
    });
    this.btnCodex.dataset.bonfireAction = 'codex';
    el('span', '', 'CODEX & REMEMBRANCES', this.btnCodex);

    this.btnVigil = button(acts, 'gm-close', () => {
      const w = this.game?.dragon?.weather;
      if (!w) return;
      const next = (Math.floor((w.hour + 6) % 24));
      w.setTimeOfDay?.(next);
      this.game?.audio?.playUiTick?.();
      this.refresh();
      this.msgEl.textContent = `Passed time at the hearth until ${w.phaseLabel} (${w.hourText}).`;
    });
    this.btnVigil.dataset.bonfireAction = 'vigil';
    el('span', '', 'PASS TIME (+6H VIGIL)', this.btnVigil);

    this.btnRematch = button(acts, 'gm-close', () => {
      const cur = OPEN_REGIONS.find((r) => r.id === this.activeRegionId);
      if (cur?.bossId) {
        this.close();
        this.game?.dragon?.challengeKeeper?.(cur.id);
      }
    });
    this.btnRematch.dataset.bonfireAction = 'rematch';
    this.btnRematchSpan = el('span', '', 'KEEPER REMATCH', this.btnRematch);

    el('div', 'ab-bf-sec', 'FAST TRAVEL BETWEEN UNLOCKED CAMPFIRES', shell);
    this.gridEl = el('div', 'ab-bf-grid', null, shell);
    this.msgEl = el('div', 'ab-bf-sub', '', shell);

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

  open(region = null) {
    this.activeRegionId = region?.id ?? this.game?.dragon?.currentRegionId ?? 'wilds';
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

  refresh() {
    const g = this.game;
    const ow = g?.dragon;
    const pr = g?.progression;
    const snap = pr?.snapshot?.();
    const unlockedSet = ow?.unlockedBonfires instanceof Set
      ? ow.unlockedBonfires
      : (ow?.discovered instanceof Set ? ow.discovered : new Set(['wilds']));
    const conquered = ow?.conquered instanceof Set ? ow.conquered : new Set();

    const curReg = OPEN_REGIONS.find((r) => r.id === this.activeRegionId) ?? OPEN_REGIONS[1];
    this.titleEl.textContent = `CAMPFIRE · ${curReg.name}`;
    this.subEl.textContent = `HP, Guard & Flasks restored · Unlocked Campfires: ${unlockedSet.size} / ${OPEN_REGIONS.length}`;
    if (this.btnRematch) {
      this.btnRematch.style.display = curReg?.bossId ? '' : 'none';
      if (this.btnRematchSpan) {
        this.btnRematchSpan.textContent = conquered.has(curReg.id) ? `REMATCH: ${curReg.bossName}` : `CHALLENGE: ${curReg.bossName}`;
      }
    }

    if (snap) {
      const pts = (snap.statPoints || 0) + (snap.skillPoints || 0);
      this.statsEl.textContent =
        `LV ${snap.level}  ·  EXP ${snap.exp}/${snap.next}  ·  ECHOES ${snap.echoes ?? 0} ◈  ·  WEAPON +${snap.weaponLevel ?? 0}  ·  UNSPENT PTS: ${pts}`;
      if (this.btnLevelSpan) {
        this.btnLevelSpan.textContent = pts > 0
          ? `LEVEL UP (+${pts} PT AVAILABLE) · LEDGER [C]`
          : 'TARNISHED LEDGER · STATS & SKILLS [C]';
      }
    }

    this.gridEl.textContent = '';
    this.msgEl.textContent = '';

    for (const reg of OPEN_REGIONS) {
      const unlocked = unlockedSet.has(reg.id);
      const isCur = reg.id === this.activeRegionId;
      const done = conquered.has(reg.id);
      const cls = `ab-bf-card${isCur ? ' cur' : ''}${unlocked ? '' : ' locked'}`;
      const card = button(this.gridEl, cls, () => {
        if (!unlocked) {
          this.msgEl.textContent = `${reg.name} Campfire is undiscovered — explore ${reg.dirHint} and ignite it first.`;
          return;
        }
        this.close();
        ow?.fastTravel?.(reg.id);
      });
      if (unlocked) card.dataset.bonfireTravel = reg.id;
      else card.dataset.bonfireLocked = reg.id;
      card.disabled = !unlocked;

      const badge = !unlocked ? '🔒' : isCur ? '★' : done ? '✓' : '🔥';
      el('div', 'ab-bf-cname', `${badge} ${reg.name}`, card);
      el('div', 'ab-bf-cmeta', `Lv. ${reg.lv[0]}–${reg.lv[1]} · ${reg.bossName ? reg.bossName : reg.sub}`, card);
      el(
        'div',
        'ab-bf-cmeta',
        !unlocked
          ? `Explore (${reg.dirHint}) to unlock`
          : isCur
            ? 'Active Campfire Checkpoint'
            : 'Click to Fast Travel ›',
        card,
      );
    }
  }

  dispose() {
    globalThis.removeEventListener?.('keydown', this._onKey, true);
    this.root?.remove?.();
  }
}
