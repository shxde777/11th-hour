import { createTestingArena, TESTING_WORLD } from '../world/testingArena.js';
import { TestingDirector } from './testingDirector.js';

/**
 * Testing Grounds (`?level=testing`):
 * Isolated sandbox world excluded from `LEVELS` and Boss Rush so all 9 boss worlds
 * remain untouched. Starts peaceful without any boss; players use the in-world
 * Sandbox panel (`T` / `[SANDBOX]`) to control Weather, summon Skeleton mobs,
 * swap weapons/outfits/techniques live, and inspect combat numbers.
 */
export const TESTING = Object.freeze({
  id: 'testing',
  isTesting: true,
  aliases: ['sandbox', 'test', 'testing-grounds'],
  name: 'Testing Grounds',
  sub: 'isolated sandbox · no boss',
  boss: 'NO BOSS · SANDBOX ARENA',
  world: TESTING_WORLD,
  buildSet: createTestingArena,
  createBoss: (game) => new TestingDirector(game),
  text: Object.freeze({
    arrive: [
      'Testing Grounds — isolated from all 9 boss worlds and records.',
      'Press T or click SANDBOX to summon Skeletons, rain, and swap gear live.',
    ],
    stir: '',
    victory: '',
    fallen: '',
    restReset: 'The glade settles back into silence.',
    again: 'Standing stones await your next test.',
    rise: 'Restored at the Testing Grounds bonfire.',
  }),
});
