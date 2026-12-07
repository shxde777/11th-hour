import { isOriginalMode } from './build.js';

/**
 * Original IP Release Mapping (`src/core/originality.js`, Roadmap S2).
 * When `--original` build or `?original=1` is enabled, maps all realm/Keeper display names
 * and narrative titles to 100% original 11th Hour universe archetypes while preserving
 * internal save IDs and level routing keys (`cinderwood`, `starless`, etc.).
 */
export const ORIGINAL_REALM_TITLES = Object.freeze({
  cinderwood: { name: 'Emberwild Timber', boss: 'Vaelgrim, Sovereign of Cinders' },
  ash: { name: 'Ashen Cloister', boss: 'Shen Hui, Last Lamplighter' },
  starless: { name: 'Obsidian Zenith', boss: 'Nyx-Vael, Keeper of the Still Clock' },
  ring: { name: 'Thunderveil Peak', boss: 'Lei Zhen, Warden of the Eighth Peal' },
  fox: { name: 'Vermilion Mist Terrace', boss: 'Bai Qing, Keeper of Nine Mirrors' },
  grove: { name: 'Silent Culm Hollow', boss: 'Wu Sheng, Monk of Unstruck Jade' },
  city: { name: 'Hall of Falling Ink', boss: 'Xin Yi, Scribe of Shattered Seals' },
  halcyon: { name: 'Gilded Horizon', boss: 'Aurelius, Architect of Dawn' },
  veil: { name: 'Unreached Threshold', boss: 'Wu Ji, Keeper of the Blank Barrier' },
  foundry: { name: 'Clockwork Crucible', boss: 'Anselm, Forgemaster of the Pendulum' },
  interchange: { name: 'Astral Spire Terminus', boss: 'Orin, Keeper of the Eleventh Chime' },
});

export function resolveDisplayRealmName(level) {
  if (!level) return '';
  if (!isOriginalMode()) return level.name ?? level.id ?? '';
  return ORIGINAL_REALM_TITLES[level.id]?.name ?? level.name ?? level.id ?? '';
}

export function resolveDisplayBossName(level) {
  if (!level) return '';
  if (!isOriginalMode()) return level.boss ?? '';
  return ORIGINAL_REALM_TITLES[level.id]?.boss ?? level.boss ?? '';
}
