import { createOpenWorld } from '../world/openWorld.js';
import { OPEN_REGIONS } from '../world/openWorldLayout.js';
import { OpenWorldDirector } from './openWorldDirector.js';

const wilds = OPEN_REGIONS[1];

/**
 * Combined Seamless Open World Level (`?level=openworld`).
 * Spawns in Resurrection Wilds (Chapter One of `11TH_HOUR_GAME_STORY.md`) overlooking the ruined hamlet
 * and the winding road northeast toward The Last Refuge (Central Sanctuary Hub with all 5 Story NPCs)
 * and all 11 Keeper Dominions.
 */
export const OPENWORLD = Object.freeze({
  id: 'openworld',
  aliases: ['world', 'open', 'wilds', 'overworld', 'continent'],
  name: 'The Eleventh Hour World',
  sub: 'Resurrection Wilds · Chapter One',
  boss: 'OPEN WORLD · 11 DOMINIONS',
  isOpenWorld: true,
  isTesting: true,
  world: Object.freeze({
    arenaRadius: 1200,
    playerBound: 1200,
    dragonBound: 1200,
    bonfire: { ...wilds.bonfire },
    playerSpawn: { ...wilds.spawn },
    dragonSleep: { x: -790, z: 485, yaw: 0 },
    bossTriggerZ: -9999,
    wakeRadius: -1,
    worldExtent: 200,
  }),
  buildSet: createOpenWorld,
  createBoss: (game) => new OpenWorldDirector(game),
  text: Object.freeze({
    arrive: [
      'THE ELEVENTH HOUR · SYSTEM RESTORATION COMPLETE · COMPATIBILITY ESTABLISHED.',
      'Initial Rewards: Wanderer’s Longsword · Minor Healing Flasks · Tarnished Ledger [C].',
      'Chapter One: Speak to The Fallen Knight NE of Resurrection Wilds, break 3 Skeletons to earn your Spectral Warhorse [G], and check [M / N] World Map to set waypoint markers & travel to The Last Refuge.',
    ],
    stir: 'The air thickens...',
    victory: 'KEEPER VANQUISHED',
    fallen: 'You fall in the mist. The Eleventh Hour summons you back to the last lit bonfire.',
    restReset: 'The Ember glows steady across the sanctuary.',
    again: 'The continent awaits beneath the moon.',
    rise: 'You rise once more beside the bonfire.',
  }),
});
