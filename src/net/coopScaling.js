/**
 * Co-op Party Difficulty Scaling (`src/net/coopScaling.js`).
 * Dynamically scales Boss & Open World enemy Max HP, Posture, Outgoing Damage,
 * Aggression Cadence, and Echo/EXP Rewards as player count increases.
 */

export function computeCoopDifficulty(playerCount = 1) {
  const n = Math.max(1, Math.min(8, Math.round(Number(playerCount) || 1)));
  const extra = n - 1;
  return Object.freeze({
    players: n,
    hpMult: +(1 + 0.65 * extra).toFixed(2),
    postureMult: +(1 + 0.45 * extra).toFixed(2),
    damageMult: +(1 + 0.16 * extra).toFixed(2),
    cadenceMult: +(1 + 0.08 * Math.min(3, extra)).toFixed(2),
    echoRewardMult: +(1 + 0.25 * extra).toFixed(2),
    extraPatrols: extra,
  });
}

export function applyDifficultyToActor(actor, scaling) {
  if (!actor || !scaling) return false;
  if (typeof actor.maxHp === 'number' && Number.isFinite(actor.maxHp) && actor.maxHp > 0) {
    if (!Number.isFinite(actor._coopBaseMaxHp)) actor._coopBaseMaxHp = actor.maxHp;
    const prevMax = Math.max(1, actor.maxHp);
    const ratio = Number.isFinite(actor.hp) ? Math.max(0, Math.min(1, actor.hp / prevMax)) : 1;
    const nextMax = Math.round(actor._coopBaseMaxHp * scaling.hpMult);
    if (nextMax !== actor.maxHp) {
      actor.maxHp = nextMax;
      if (Number.isFinite(actor.hp) && actor.hp > 0) {
        actor.hp = Math.max(1, Math.round(nextMax * ratio));
      }
    }
  }
  if (typeof actor.maxPosture === 'number' && Number.isFinite(actor.maxPosture) && actor.maxPosture > 0) {
    if (!Number.isFinite(actor._coopBaseMaxPosture)) actor._coopBaseMaxPosture = actor.maxPosture;
    actor.maxPosture = Math.round(actor._coopBaseMaxPosture * scaling.postureMult);
  }
  actor.coopDamageMult = scaling.damageMult;
  actor.coopCadenceMult = scaling.cadenceMult;
  return true;
}

export function scalePartyWorld(game) {
  const scaling = game?.coop?.scaling ?? computeCoopDifficulty(1);
  if (game) game.coopDamageMult = scaling.damageMult;
  const d = game?.dragon;
  if (d) {
    if (d.activeBoss) applyDifficultyToActor(d.activeBoss, scaling);
    else if (!d.isTesting) applyDifficultyToActor(d, scaling);
    if (Array.isArray(d.mobs)) {
      for (const m of d.mobs) applyDifficultyToActor(m, scaling);
    }
  }
  return scaling;
}
