import { createCinemaArena, CINEMA_WORLD } from '../world/cinemaArena.js';
import { TestingDirector } from './testingDirector.js';

/**
 * Cinema Grove (`?level=cinema`):
 * Completely isolated Phase 1A showcase world excluded from `LEVELS`, campaign
 * saves, Boss Rush, and EXP progression so the new Cinema World ASCII rendering
 * direction can be evaluated safely without altering the original game.
 */
export const CINEMA = Object.freeze({
  id: 'cinema',
  isTesting: true,
  isCinemaWorld: true,
  defaultProfile: 'cinema_world_ascii',
  aliases: ['studio', 'v2', 'phase1a', 'cinema-grove'],
  name: 'Cinema Grove',
  sub: 'phase 5 showcase · combat vfx, runes, shockwaves & world response',
  boss: 'MOONLIT SANCTUARY · PHASE 5',
  world: CINEMA_WORLD,
  buildSet: createCinemaArena,
  createBoss: (game) => new TestingDirector(game),
  text: Object.freeze({
    arrive: [
      'Cinema Grove — Moonlit Sanctuary arena with lakeside reflections, waterfall & destructible pines.',
      'Press F1 for Debug Mode (live shaders, 62 outfits, 75 weapons, 14 Arcane spells, Warhorse & VFX).',
    ],
    stir: '',
    victory: '',
    fallen: '',
    restReset: 'The cypress glade settles back into quiet moonlight.',
    again: 'Ancient ruins await your test.',
    rise: 'Restored at the Cinema Grove shrine.',
  }),
});
