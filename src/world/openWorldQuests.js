/**
 * Open World Narrative Chapters I–XI, Side/Hidden Quests & 11/11 Epilogue (`src/world/openWorldQuests.js`).
 * Synchronizes regional Keeper conquests, hidden grotto/abbey/oakvale discoveries,
 * Citadel Arena Trials, and Ascension tiers with OpenWorldDirector & GameProgression.
 */

export const SIDE_QUESTS = Object.freeze([
  {
    id: 'wilds_warhorse',
    name: 'Echoes of the Fallen',
    exp: 200,
    echoes: 160,
    check: (dir, g) => !!g?.progression?.mountUnlocked || (dir?.quest?.killsInWilds ?? 0) >= (dir?.quest?.targetKills ?? 3),
    hint: (dir) => `Break Risen Skeletons in Resurrection Wilds (${dir?.quest?.killsInWilds ?? 0}/${dir?.quest?.targetKills ?? 3}) -> Claim Warhorse [G]`,
  },
  {
    id: 'oakvale_lanterns',
    name: 'Hearth of Oakvale',
    exp: 180,
    echoes: 140,
    check: (dir) => dir?.claimedChests?.has?.('oakvale_house_chest') || dir?.claimedChests?.has?.('oakvale_mill_chest') || dir?.claimedChests?.has?.('oakvale_cottage_chest'),
    hint: () => 'Search Oakvale Hamlet & Mill (-545, 356) for Lost Supplies',
  },
  {
    id: 'moonlit_waterfall',
    name: 'Secrets Behind the Veil',
    exp: 240,
    echoes: 200,
    check: (dir) => dir?.activatedRunes?.has?.('sanctuary_obelisk') || dir?.claimedChests?.has?.('sanctuary_waterfall_chest') || dir?.harvestedCrystals?.has?.('sanctuary_crystal_1'),
    hint: () => 'Attune the Moonlit Sanctuary Stele or Crystal Grotto (-182, -124)',
  },
  {
    id: 'sunken_abbey',
    name: 'Relics of the Sunken Abbey',
    exp: 260,
    echoes: 220,
    check: (dir) => dir?.claimedChests?.has?.('sunken_abbey_chest') || dir?.claimedChests?.has?.('sunken_abbey_crypt') || dir?.readLore?.has?.('sunken_abbey_lore'),
    hint: () => 'Explore the Sunken Brick Abbey & Crypt (+332, -102)',
  },
  {
    id: 'arena_duelists',
    name: 'Citadel Arena Trials',
    exp: 360,
    echoes: 320,
    check: (dir) => (dir?.defeatedDuelists?.size ?? 0) >= 4,
    hint: (dir) => `Defeat the 4 Citadel Arena Challengers (${dir?.defeatedDuelists?.size ?? 0}/4) at Barracks Yard (-25.5, 31.5)`,
  },
  {
    id: 'first_enemy_return',
    name: '11/11 Epilogue · Return of the Sovereign',
    exp: 1100,
    echoes: 1100,
    check: (dir) => (dir?.conquered?.size ?? 0) >= 11,
    hint: (dir) => `Conquer all 11 Keeper Dominions (${dir?.conquered?.size ?? 0}/11) to unlock Ascension`,
  },
]);

export class OpenWorldQuests {
  constructor() {
    this.completed = new Set();
    this.epilogueShown = false;
    this.ascensionTier = 0;
  }

  load(data) {
    if (!data || typeof data !== 'object') return;
    this.completed.clear();
    if (Array.isArray(data.completed)) {
      for (const id of data.completed) if (typeof id === 'string') this.completed.add(id);
    }
    this.epilogueShown = !!data.epilogueShown;
    this.ascensionTier = Math.max(0, Math.min(3, Math.round(Number(data.ascensionTier) || 0)));
  }

  serialize() {
    return {
      completed: [...this.completed],
      epilogueShown: this.epilogueShown,
      ascensionTier: this.ascensionTier,
    };
  }

  evaluate(director, game) {
    let dirty = false;
    for (const q of SIDE_QUESTS) {
      if (this.completed.has(q.id)) continue;
      if (q.check(director, game)) {
        this.completed.add(q.id);
        dirty = true;
        if (q.id !== 'wilds_warhorse') {
          game?.progression?.grantExp?.(q.exp, q.name);
          game?.progression?.addEchoes?.(q.echoes, q.name);
          game?.applyProgressionToPlayer?.();
        }
        if (q.id === 'first_enemy_return' && !this.epilogueShown) {
          this.epilogueShown = true;
          game?.hud?.banner?.('THE ELEVENTH HOUR COMPLETE · 11/11 CONQUERED', 'victory', {
            sub: 'THE CLOCKWORK CYCLE MENDED · ASCENSION NG+ UNLOCKED AT CITADEL',
          });
          game?.hud?.logPanel?.add?.('All 11 Keepers have fallen. Speak to the Keeper of Records inside The Last Refuge to enter Ascension.', 'lore');
        } else {
          game?.hud?.banner?.(`QUEST COMPLETE · ${q.name.toUpperCase()}`, 'area', {
            sub: `+${q.exp} EXP · +${q.echoes} ECHOES`,
          });
          game?.hud?.logPanel?.add?.(`Completed '${q.name}' (+${q.exp} EXP, +${q.echoes} Echoes).`, 'lore');
        }
      }
    }
    return dirty;
  }

  cycleAscension(director, game) {
    if ((director?.conquered?.size ?? 0) < 11) return { ok: false, reason: 'Conquer all 11 Keeper Dominions first.' };
    this.ascensionTier = (this.ascensionTier + 1) % 4;
    director?.respawnHunts?.();
    director?._saveProgress?.();
    const label = this.ascensionTier === 0 ? 'STANDARD CYCLE' : `ASCENSION TIER ${this.ascensionTier} (×${(1 + this.ascensionTier * 0.35).toFixed(2)} HP/REWARDS)`;
    game?.hud?.banner?.(label, 'phase', { sub: 'Frontier Hunts Refreshed' });
    return { ok: true, tier: this.ascensionTier, label };
  }

  activeQuest(_director, _game) {
    return SIDE_QUESTS.find((q) => !this.completed.has(q.id)) ?? null;
  }

  activeDirectiveText(director, game) {
    const conq = director?.conquered?.size ?? 0;
    const w = director?.weather?.getSummary?.();
    const env = w
      ? `${w.phaseLabel} ${w.hourText} · ${w.weatherLabel}${w.eventName ? ` · [${w.eventName}]` : ''}`
      : 'NIGHT';
    const nextSide = SIDE_QUESTS.find((q) => !this.completed.has(q.id));
    if (conq >= 11) {
      const asc = this.ascensionTier > 0 ? ` · ASCENSION ${this.ascensionTier}` : '';
      return `CH.XI EPILOGUE (11/11 KEEPERS)${asc} | ${env} | Citadel Trials (${director?.defeatedDuelists?.size ?? 0}/4) [N]`;
    }
    const ch = conq + 1;
    const obj = !game?.progression?.mountUnlocked && (director?.quest?.killsInWilds ?? 0) < (director?.quest?.targetKills ?? 3)
      ? `Break Skeletons (${director?.quest?.killsInWilds ?? 0}/3) -> Knight (-758, 472)`
      : nextSide && nextSide.id !== 'first_enemy_return' && director?.unlockedBonfires?.has?.('refuge')
        ? `${nextSide.hint(director)} | Dominions ${conq}/11`
        : `Challenge Keeper Dominions (${conq}/11) · Map [N]`;
    return `CH.${ch} | ${env} | ${obj}`;
  }
}
