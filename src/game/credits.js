// Third-party software notices, font licenses, and CC0 audio credits for 11th hour (Ship S2).
// Sources verified against LICENSE and assets/audio/CREDITS.md.

export const CREDIT_SECTIONS = Object.freeze([
  Object.freeze({
    title: 'GAME & ENGINE',
    items: Object.freeze([
      '11th hour — Open Source under the MIT License',
      'Three.js (WebGL2 3D Engine) — MIT License (mrdoob / Three.js authors)',
      'Vite & esbuild (Build Tooling) — MIT License',
      'JetBrains Mono / Cascadia Mono — SIL Open Font License 1.1',
    ]),
  }),
  Object.freeze({
    title: 'MUSIC (CC0 1.0 · OpenGameArt.org)',
    items: Object.freeze([
      'HaelDB — Creepy Forest (F) · Cinderwood Hollow explore',
      'Nikke — Dark Intro · Cinder Wyrm Phase 1',
      'KarateStudios — Inside the Overlords Domain · Cinder Wyrm Phase 2',
      'Ruskerdax — Ancient Grudge · Cinder Wyrm Phase 3',
      'Umplix — Ambience of a Fallen Age · Ashfall & Obsidian Throne explore',
      'Umplix — Hunted by the Evil · Ash Disciple Phase 1',
      'G_P — Boss_Koto · Ash Disciple Phase 2',
      'Zodik — Zodik Deep Choir · Starless Lord Form 1',
      'cynicmusic — Dramatic Boss Encounter · Starless Lord Form 2',
      'Centurion_of_war — Final Stand · Starless Lord Form 3',
      'nene — Fall of Nightmares · Starless Lord Form 4',
      'cynicmusic — Victory Fanfare Short · Victory theme',
      'Joth — Death of a Ninja (Game Over) · Death theme',
    ]),
  }),
  Object.freeze({
    title: 'SOUND EFFECTS (CC0 1.0 · OpenGameArt.org)',
    items: Object.freeze([
      'NenadSimic — Muffled Distant Explosion (Red warning / slam)',
      'qubodup — Swish bamboo stick weapon swooshes & Punch (Cuts, thrusts, heavy strikes)',
      'artisticdude — RPG Sound Pack & Swishes Sound Pack (Sword draw & unarmed swings)',
      'Ogrebane — Battle Sound Effects (Sword thrusts, CC0)',
      'untamedpixels / Kenney — 150 Combat Sound Effects / Impact Sounds (Plunge impact)',
      'MedicineStorm — Medieval Sound Effects / Weapon Textures & Impacts (Blade clash / parry)',
      'Procedural Synth & Designed SFX — WebAudio WebSynth engine built for 11th hour',
    ]),
  }),
]);

/** Format full plain-text attribution block for in-game viewer and docs export. */
export function formatCreditsText() {
  return CREDIT_SECTIONS.map((sec) => `${sec.title}\n${sec.items.map((x) => `  • ${x}`).join('\n')}`).join('\n\n');
}
