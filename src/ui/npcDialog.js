import { LEVELS } from '../levels/index.js';
import { GEAR } from '../entities/player/gear/index.js';
import { button, el } from './dom.js';
import { injectTitleMenuStyle } from './titleMenuStyle.js';

/**
 * Story NPC Dialogue & Sanctuary Service Overlay (`src/ui/npcDialog.js`).
 * Opened by interacting `[E]` with any of the 5 NPCs in the Testing Grounds (`?level=testing`)
 * or via the Sandbox Testing Panel.
 */

export class NpcDialogPanel {
  constructor(game, parent) {
    injectTitleMenuStyle();
    this.game = game;
    this.on = false;
    this.current = null;

    this.root = el('div', 'ab-settings gm-npc-dlg', null, parent);
    this.root.addEventListener?.('click', (e) => {
      if (e?.target === this.root) this.close();
    });

    const shell = el('div', 'ab-panel gm-npc-shell', null, this.root);
    const head = el('div', 'gm-npc-head', null, shell);
    const left = el('div', '', null, head);
    this.titleEl = el('div', 'gm-npc-title', '', left);
    this.roleEl = el('div', 'gm-npc-role', '', left);
    const closeBtn = button(head, 'gm-close', () => this.close());
    el('span', '', 'FAREWELL [ESC]', closeBtn);

    this.quoteEl = el('div', 'gm-npc-quote', '', shell);
    this.loreEl = el('div', 'gm-npc-lore', '', shell);
    this.actsEl = el('div', 'gm-npc-acts', null, shell);
    this.msgEl = el('div', 'gm-npc-msg', '', shell);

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

  open(def) {
    if (!def) return false;
    this.current = def;
    this.on = true;
    this.titleEl.textContent = def.name;
    this.roleEl.textContent = def.role;
    this.quoteEl.textContent = `"${def.quote}"`;
    this.loreEl.textContent = def.lore;
    this.msgEl.textContent = '';

    this.actsEl.textContent = '';
    const isOw = !!this.game?.level?.isOpenWorld;
    const rawActs = isOw && def.openActions ? def.openActions : (def.actions ?? []);
    const pr = this.game?.progression;
    for (const act of rawActs) {
      let label = act.label;
      if (act.id === 'upgradeWeapon' && pr) {
        const wLv = pr.weaponLevel ?? 0;
        const cost = pr.nextWeaponCost;
        label = cost != null
          ? `FORGE WEAPON +${wLv} -> +${wLv + 1} (${cost} ECHOES · HAVE ${pr.echoes ?? 0})`
          : `WEAPON AT MAX MASTERY (+${wLv})`;
      } else if (act.id === 'claimMount' && pr) {
        const kills = this.game?.dragon?.quest?.killsInWilds ?? 0;
        const need = this.game?.dragon?.quest?.targetKills ?? 3;
        label = pr.mountUnlocked
          ? 'WARHORSE BONDED [G] (REST AT CAMPFIRE IF DOWNED)'
          : kills >= need
            ? `CLAIM SPECTRAL WARHORSE BRIDLE [G] (${kills}/${need} READY!)`
            : `QUEST: BREAK RISEN SKELETONS (${kills}/${need}) FOR WARHORSE`;
      }
      const b = button(this.actsEl, 'primary gm-close', () => this._runAction(def.id, act.id));
      b.dataset.npcAction = `${def.id}:${act.id}`;
      el('span', '', label, b);
    }

    this.root.classList.add('on');
    this.game?.audio?.playUiTick?.();
    return true;
  }

  close() {
    if (!this.on) return;
    this.on = false;
    this.root.classList.remove('on');
  }

  _runAction(npcId, actId) {
    const g = this.game;
    const p = g?.player;
    const setMsg = (txt) => {
      if (this.msgEl) this.msgEl.textContent = txt;
    };

    if (actId === 'upgradeWeapon' && p) {
      const res = g?.progression?.upgradeWeapon?.();
      if (res?.ok) {
        g?.applyProgressionToPlayer?.();
        g?.hud?.testingPanel?.refresh?.();
        setMsg(`Tempered steel (+${res.weaponLevel}): Attack Power ×${res.mult.toFixed(2)} (${res.spent} Echoes spent, ${res.echoes} left).`);
      } else if (res?.reason === 'max') {
        setMsg(`Your blade has reached Awakening Mastery (+${res.weaponLevel}).`);
      } else {
        setMsg(`Need ${res?.cost ?? 75} Echoes to forge +${(g?.progression?.weaponLevel ?? 0) + 1} (you hold ${res?.echoes ?? 0}). Defeat foes or clear Keepers.`);
      }
      return;
    }

    if (actId === 'buyEmberSalt' && p) {
      if (g?.progression?.spendEchoes?.(50)) {
        if (typeof p.applyTempTonic === 'function') {
          p.applyTempTonic({ id: 'ember_salts', name: 'Ember Salts', dur: 120, mods: { dmgMult: 1.15 } });
        } else {
          p._sandboxDmgMult = Math.max(p._sandboxDmgMult ?? 1, 1.15);
        }
        g?.audio?.playUiConfirm?.();
        setMsg(`Purchased & crushed Ember Salts (-50 Echoes): +15% Attack Resonance active (${g.progression.echoes} Echoes left).`);
      } else {
        setMsg(`Need 50 Echoes for Ember Salts (you hold ${g?.progression?.echoes ?? 0}).`);
      }
      return;
    }

    if (actId === 'temper' && p) {
      const cur = p._sandboxDmgMult ?? 1;
      const next = cur > 1.05 ? 1 : 1.15;
      p._sandboxDmgMult = next;
      setMsg(next > 1 ? 'Sandbox weapon tempered: +15% Testing Grounds attack output.' : 'Weapon tempering reset to standard 1.00× calibration.');
      return;
    }

    if (actId === 'cycleWeapon' && p) {
      const weapons = Object.values(GEAR).filter((w) => w?.slot === 'weapon');
      if (weapons.length) {
        const curId = g?.cosmetics?.weapon ?? p?.loadout?.weapon;
        const idx = weapons.findIndex((w) => w.id === curId);
        const nextW = weapons[(idx + 1 + weapons.length) % weapons.length];
        g?.pickGearSlot?.('weapon', nextW.id, { fromArmory: true });
        g?.hud?.testingPanel?.refresh?.();
        setMsg(`Forged & equipped ${nextW.name}.`);
      }
      return;
    }

    if (actId === 'cycleOutfit' && p) {
      const looks = g?.heroLooks ?? [];
      if (looks.length) {
        const curId = g?.cosmetics?.look ?? g?.heroLook ?? looks[0]?.id;
        const idx = looks.findIndex((l) => l.id === curId);
        const nextL = looks[(idx + 1 + looks.length) % looks.length];
        g?.pickHeroLook?.(nextL.id, { fromArmory: true });
        g?.hud?.testingPanel?.refresh?.();
        setMsg(`Reforged attire to ${nextL.name}.`);
      }
      return;
    }

    if (actId === 'openArmorStand') {
      this.close();
      g?.hud?.armorStandUi?.open?.();
      return;
    }

    if (actId === 'openSandbox') {
      this.close();
      g?.hud?.testingPanel?.toggle?.(true);
      return;
    }

    if (actId === 'openSkills') {
      this.close();
      g?.hud?.charUi?.open?.();
      return;
    }

    if (actId === 'grantExp') {
      const res = g?.progression?.grantExp?.(500, 'npc');
      g?.applyProgressionToPlayer?.();
      g?.hud?.testingPanel?.refresh?.();
      setMsg(`Tarnished Ledger stirs: +500 EXP (${res?.leveledUp ? `Reached Lv.${res.level}!` : `Lv.${g?.progression?.state?.level ?? 1}`}).`);
      return;
    }

    if (actId === 'refill' && p) {
      p.hp = p.maxHp ?? 100;
      p.flasks = p.maxFlasks ?? 3;
      if (Number.isFinite(p.maxGuard)) p.guard = p.maxGuard;
      g?.audio?.playUiConfirm?.();
      setMsg('Flasks, Vitality, and Guard stance restored to full capacity.');
      return;
    }

    if (actId === 'claimMount') {
      const pr = g?.progression;
      const q = g?.dragon?.quest;
      const kills = q?.killsInWilds ?? 0;
      const need = q?.targetKills ?? 3;
      if (q) q.spokeKnight = true;
      if (pr?.mountUnlocked) {
        const m = p?.mount;
        setMsg(`Your Spectral Warhorse is already bonded (${Math.round(m?.hp ?? 100)}/${m?.maxHp ?? 100} Mount HP). Press [G] to ride — if downed by foes, rest at any Campfire to revive it.`);
      } else if (kills >= need) {
        pr?.unlockMount?.();
        p?.mount?.syncStats?.();
        (g?.dragon?._saveProgress ?? g?.dragon?._saveState)?.call(g.dragon);
        g?.audio?.playUiConfirm?.();
        g?.hud?.banner?.('FALLEN KNIGHT QUEST COMPLETE · WARHORSE [G] UNLOCKED', 4200, 'banner-victory');
        setMsg('The Fallen Knight blows an iron whistle into the fog. Spectral Warhorse UNLOCKED! Press [G] anytime to ride — watch its Mount HP, and rest at a Campfire if downed.');
        this.open(this.current);
      } else {
        (g?.dragon?._saveProgress ?? g?.dragon?._saveState)?.call(g.dragon);
        setMsg(`Hunt Risen Skeletons patrolling Resurrection Wilds (${kills}/${need} broken). Return to claim the Spectral Warhorse [G] once 3 fall.`);
      }
      return;
    }

    if (actId === 'openCodex') {
      this.close();
      g?.hud?.codexUi?.open?.();
      return;
    }

    if (actId === 'openTalismans') {
      this.close();
      g?.hud?.talismansUi?.open?.();
      return;
    }

    if (actId === 'openOaths') {
      this.close();
      g?.hud?.oathsUi?.open?.();
      return;
    }

    if (actId === 'cycleBounty' && g?.dragon?.bounties) {
      const next = g.dragon.bounties.cycleContract();
      g.dragon._saveProgress?.();
      g?.audio?.playUiTick?.();
      setMsg(`Active Frontier Bounty: ${next.title} — ${next.desc} (+${next.echoes} Echoes)`);
      return;
    }

    if (actId === 'openMap') {
      this.close();
      g?.hud?.worldMapUi?.open?.();
      return;
    }

    if (actId === 'sparSkirmisher' || actId === 'sparChampion') {
      const variant = actId === 'sparChampion' ? 'champion' : 'skirmisher';
      this.close();
      if (typeof g?.dragon?.summon === 'function') {
        g.dragon.summon({ variant, count: 1, nearPlayer: true });
      } else if (typeof g?.dragon?.spawnSparNearPlayer === 'function') {
        g.dragon.spawnSparNearPlayer(variant);
      }
      return;
    }

    if (actId === 'claimChronicle') {
      const owCleared = g?.dragon?.conquered?.size ?? 0;
      let recCleared = 0;
      for (const L of LEVELS) if (Number(g?.records?.best?.(L.id)?.clears ?? 0) > 0) recCleared++;
      const total = Math.max(owCleared, recCleared);
      const duelists = g?.dragon?.defeatedDuelists?.size ?? 0;
      const asc = g?.dragon?.quests?.ascensionTier ?? 0;
      const w = g?.dragon?.weather?.getSummary?.();
      const env = w ? `${w.phaseLabel} ${w.hourText} (${w.weatherLabel})` : 'NIGHT';
      setMsg(`Chronicles: ${total}/${LEVELS.length} Keepers · ${duelists}/4 Arena Duelists · Asc.${asc} · ${env} · Weapon +${g?.progression?.weaponLevel ?? 0} · ${g?.progression?.echoes ?? 0} Echoes.`);
      return;
    }

    if (actId === 'toggleAscension') {
      const res = g?.dragon?.quests?.cycleAscension?.(g.dragon, g);
      if (res?.ok) {
        g?.audio?.playUiConfirm?.();
        setMsg(`World Cycle shifted: ${res.label}. All frontier hunts have awakened anew.`);
      } else {
        setMsg(res?.reason ?? `Conquer all ${LEVELS.length} Keeper Dominions first to unlock Ascension.`);
      }
      return;
    }

    if (actId === 'challengeDuelist') {
      this.close();
      g?.dragon?.challengeNextDuelist?.();
      return;
    }

    if (actId === 'respec') {
      g?.progression?.respec?.();
      g?.applyProgressionToPlayer?.();
      setMsg('Attributes and Skill Points refunded to your Tarnished Ledger.');
      return;
    }

    if (actId === 'startRush') {
      this.close();
      g?.startRush?.();
      return;
    }

    if (actId === 'reportRecords') {
      let cleared = 0;
      for (const L of LEVELS) if (Number(g?.records?.best?.(L.id)?.clears ?? 0) > 0) cleared++;
      setMsg(`Chronicle Tally: ${cleared} / ${LEVELS.length} Keeper Dominions conquered on record. Open World Map [N] for full terrain blueprints.`);
      return;
    }

    if (actId === 'healSanctuary' && p) {
      p.hp = p.maxHp ?? 100;
      p.flasks = p.maxFlasks ?? 3;
      if (Number.isFinite(p.maxGuard)) p.guard = p.maxGuard;
      if (g?.progression?.mountUnlocked && p?.mount) {
        p.mount.hp = p.mount.maxHp ?? 100;
      }
      g?.audio?.playUiConfirm?.();
      setMsg('Emerald Sanctuary waters mend wounds, refill Flasks, and revive your Spectral Warhorse.');
      return;
    }

    if (actId === 'brewTonic' && p) {
      if (g?.progression?.spendEchoes?.(30)) {
        if (typeof p.applyTempTonic === 'function') {
          p.applyTempTonic({ id: 'ember_tonic', name: 'Alchemical Ember Tonic', dur: 90, mods: { dmgMult: 1.15 } });
        } else {
          p._sandboxDmgMult = Math.max(p._sandboxDmgMult ?? 1, 1.15);
          if (g?.dragon) g.dragon._tonicTimer = 90;
        }
        g?.audio?.playUiConfirm?.();
        setMsg(`Purchased & uncorked Ember Tonic (-30 Echoes): +15% Attack Resonance for 90s (${g.progression.echoes} Echoes left).`);
      } else {
        setMsg(`Need 30 Echoes to brew an Ember Tonic (you hold ${g?.progression?.echoes ?? 0}).`);
      }
      return;
    }

    if (actId === 'innRest' && p) {
      p.hp = p.maxHp ?? 100;
      p.flasks = p.maxFlasks ?? 3;
      if (Number.isFinite(p.maxGuard)) p.guard = p.maxGuard;
      g?.audio?.playUiConfirm?.();
      setMsg('A warm hearth and spiced ale restore Vitality and Flasks before your next expedition.');
      return;
    }

    if (actId === 'stableBond' && p) {
      if (g?.progression?.mountUnlocked && p?.mount) {
        p.mount.hp = p.mount.maxHp ?? 100;
        g?.audio?.playUiConfirm?.();
        setMsg(`Your Spectral Warhorse's vigor is restored (${Math.round(p.mount.hp)}/${Math.round(p.mount.maxHp ?? 100)} HP). Press [G] outside walls to ride.`);
      } else {
        setMsg('Defeat 3 risen skeletons in Resurrection Wilds & speak with The Fallen Knight (-758, 472) to claim the Spectral Warhorse.');
      }
      return;
    }

    if (actId === 'garrisonSpar' && g?.dragon) {
      const n = g.dragon.trainingDummies?.length ?? 0;
      setMsg(`Crossed swords against ${n} Garrison Training Dummies right behind you—build combo rhythm and Posture Break freely without losing HP.`);
      return;
    }

    if (actId === 'prisonerLore') {
      setMsg('Whisper from the cell: "Follow the northern caldera bridge past Shen Hui. Steampunk chain lifts climb Skybreak Summit and the Obsidian Ridge."');
    }
  }
}
