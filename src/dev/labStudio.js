import { GEAR, SWORD_PARAM, getItem } from '../entities/player/gear/index.js';
import { HERO_LOOKS } from '../entities/player/gear/looks.js';
import { MAGE_LOOKS } from '../entities/player/gear/mage.js';
import { ELDEN_LOOKS } from '../entities/player/gear/eldenSets.js';
import { LEGENDARY_LOOKS } from '../entities/player/gear/legendarySets.js';
import { REF11_LOOKS } from '../entities/player/gear/ref11.js';
import { GRAND_LOOKS } from '../entities/player/gear/grandLooks.js';
import { ELDER_SPELLS, ELDER_SPELL_IDS } from '../entities/player/weaponAbilities.js';
import { ENCHANT_IDS, ENCHANT_DEFS } from '../entities/player/cinemaEnchantFx.js';
import { ACTIVE_TECHNIQUES } from '../game/techniques.js';
import { LEVELS } from '../levels/index.js';
import { VISUAL_PROFILES, PROFILE_IDS, CAMERA_PRESETS, CAMERA_PRESET_IDS, REFLECTION_QUALITY_IDS } from '../render/visualProfile.js';
import { el, setText, setClass, button } from './labDom.js';

const weatherModes = [
  ['auto', 'Auto'],
  ['clear', 'Clear'],
  ['drizzle', 'Drizzle'],
  ['rain', 'Rain'],
  ['storm', 'Storm'],
];

const aiModes = [
  ['passive', 'Passive'],
  ['spar', 'Spar'],
  ['active', 'Active'],
];

const charStyles = [
  ['ink', 'Original Ink'],
];

const weaponCats = [
  ['all', 'All'],
  ['classic', 'Classic'],
  ['mage', 'Mage'],
  ['blade', 'Blades'],
  ['polearm', 'Heavy'],
  ['dual', 'Dual'],
  ['bow', 'Bows'],
];

const lookCats = [
  ['all', 'All'],
  ['Classic', 'Classic'],
  ['Knights', 'Knights'],
  ['Abyss', 'Abyss'],
  ['Mystic', 'Mystic'],
  ['Eastern', 'Eastern'],
  ['Hunters', 'Hunters'],
  ['Divine', 'Divine'],
];

function classifyWeapon(w) {
  if (!w.id.startsWith('grand.')) return 'classic';
  const cat = w.weapon?.category ?? 'sword';
  if (cat === 'mage' || cat === 'faith') return 'mage';
  if (cat === 'bow') return 'bow';
  if (cat === 'dual' || cat === 'dagger' || cat === 'sword') return 'dual';
  if (cat === 'spear' || cat === 'polearm') return 'polearm';
  if (cat === 'katana' || cat === 'greatsword') return 'blade';
  return 'classic';
}

function shortWeaponLabel(w) {
  if (w.id === 'wanderer.sword') return 'Moonlit Sword';
  if (w.id === 'moon.sheet' || w.id === 'moonblade.sheet') return 'Sheet Blade';
  if (w.id === 'moon.ribbon' || w.id === 'moonblade.ribbon') return 'Ribbon Blade';
  if (w.id === 'moon.crescent') return 'Crescent';
  return String(w.name).replace(/\s*\([^)]*\)/g, '');
}

/**
 * Builds the unified Cinema Studio, Arsenal (75 weapons / 14 spells / 62 outfits),
 * Physics/VFX toggles, Steed, Weather & Sandbox controls directly inside the F1 Lab drawer.
 */
export function buildLabStudio(lab, root) {
  const g = lab.game;
  const { body } = lab._section(root, 'studio', 'CINEMA & GEAR');
  const st = {
    weaponCat: 'all',
    lookCat: 'all',
    profiles: [],
    charStyles: [],
    camPresets: [],
    reflections: [],
    enchants: [],
    spells: [],
    weaponCats: [],
    weapons: [],
    techs: [],
    lookCats: [],
    looks: [],
    weather: [],
    ai: [],
    foeLevels: [],
    bosses: [],
    matBtn: null,
    grassBtn: null,
    heroBtn: null,
    physBtn: null,
    vfxBtn: null,
    mountBtn: null,
    respawnBtn: null,
  };
  const setHidden = (node, hidden) => {
    if (!node) return;
    node.hidden = !!hidden;
    if (node.style) node.style.display = hidden ? 'none' : '';
  };
  const sync = () => {
    const vpId = g.visualProfile?.id ?? 'cinema_world_ascii';
    for (const [id, b] of st.profiles) setClass(b, 'on', id === vpId);
    const csId = g.charStyle ?? 'ink';
    for (const [id, b] of st.charStyles) setClass(b, 'on', id === csId);
    const camId = g.cameraPreset ?? 'cinema';
    for (const [id, b] of st.camPresets) setClass(b, 'on', id === camId);
    const reflId = g.reflectionQuality ?? g.pipeline?.reflectionQuality ?? 'high';
    for (const [id, b] of st.reflections) setClass(b, 'on', id === reflId);

    const matOn = (g.U?.uCinemaMat?.value ?? 0) > 0.5;
    setClass(st.matBtn, 'on', matOn);
    setText(st.matBtn, `Mat: ${matOn ? 'on' : 'off'}`);

    const grOn = !!g.world?.grass?.mesh?.visible;
    setClass(st.grassBtn, 'on', grOn);
    setText(st.grassBtn, `Grass: ${grOn ? '3D' : 'flat'}`);

    const hrOn = (g.U?.uCinemaHero?.value ?? 0) > 0.5;
    setClass(st.heroBtn, 'on', hrOn);
    setText(st.heroBtn, `Armor: ${hrOn ? 'on' : 'off'}`);

    const phOn = (g.U?.uCinemaPhysics?.value ?? 0) > 0.5;
    setClass(st.physBtn, 'on', phOn);
    setText(st.physBtn, `Physics: ${phOn ? 'on' : 'off'}`);

    const vfxOn = (g.U?.uCinemaVfx?.value ?? 0) > 0.5;
    setClass(st.vfxBtn, 'on', vfxOn);
    setText(st.vfxBtn, `VFX: ${vfxOn ? 'on' : 'off'}`);

    const ench = g.weaponEnchant ?? 'auto';
    for (const [id, b] of st.enchants) setClass(b, 'on', id === ench);

    const spell = g.activeSpell ?? g.player?.weaponFx?.activeSpell ?? 'auto';
    for (const [id, b] of st.spells) setClass(b, 'on', id === spell);

    for (const [cid, b] of st.weaponCats) setClass(b, 'on', cid === st.weaponCat);
    const eqWep = g.player?.loadout?.weapon ?? g.heroLoadout?.weapon ?? 'wanderer.sword';
    for (const [id, b, cat] of st.weapons) {
      setClass(b, 'on', id === eqWep);
      setHidden(b, st.weaponCat !== 'all' && cat !== st.weaponCat);
    }

    const eqTech = g.technique ?? null;
    for (const [id, b] of st.techs) setClass(b, 'on', id === eqTech);

    for (const [cid, b] of st.lookCats) setClass(b, 'on', cid === st.lookCat);
    const eqLook = g.player?.look ?? g.heroLook ?? 'shroud';
    for (const [id, b, order] of st.looks) {
      setClass(b, 'on', id === eqLook);
      setHidden(b, st.lookCat !== 'all' && order !== st.lookCat);
    }

    const mounted = !!g.player?.mounted;
    setClass(st.mountBtn, 'on', mounted);
    setText(st.mountBtn, mounted ? 'Dismount [G]' : 'Warhorse [G]');

    const wMode = g.world?.life?.weather?.mode ?? 'auto';
    for (const [id, b] of st.weather) setClass(b, 'on', id === wMode);

    const dir = g.dragon?.isTesting ? g.dragon : null;
    if (dir) {
      for (const [id, b] of st.ai) setClass(b, 'on', id === (dir.aiMode ?? 'spar'));
      for (const [lv, b] of st.foeLevels) setClass(b, 'on', lv === (dir.foeLevel ?? 1));
      for (const [bid, b] of st.bosses) setClass(b, 'on', bid === (dir.activeBossId ?? null));
      if (st.respawnBtn) {
        const ar = !!dir.autoRespawn;
        setClass(st.respawnBtn, 'on', ar);
        setText(st.respawnBtn, `Respawn: ${ar ? 'on' : 'off'}`);
      }
    }
  };

  // Visual profile & live shader controls
  el('div', 'lab-sub', 'VISUALS & SHADERS', body);
  const prRow = el('div', 'lab-grid', null, body);
  for (const pid of PROFILE_IDS) {
    const lbl = pid === 'cinema_world_ascii' ? 'Cinema' : pid === 'monolith_studio' ? 'Monolith' : 'Classic';
    const b = button(prRow, lbl, () => {
      g.setVisualProfile?.(pid);
      lab._status(`profile: ${lbl}`, 'ok');
    });
    b.title = `${VISUAL_PROFILES[pid]?.label ?? pid} (reloads with ?profile=${pid})`;
    st.profiles.push([pid, b]);
  }

  const csRow = el('div', 'lab-grid', null, body);
  csRow.style.marginTop = '3px';
  for (const [sid, lbl] of charStyles) {
    const b = button(csRow, lbl, () => {
      g.setCharStyle?.(sid);
      sync();
      lab._status(`char style: ${lbl}`, 'ok');
    });
    b.title = `character ASCII rendering: ${lbl}`;
    st.charStyles.push([sid, b]);
  }

  const camRow = el('div', 'lab-grid', null, body);
  camRow.style.marginTop = '3px';
  for (const cid of CAMERA_PRESET_IDS) {
    const cp = CAMERA_PRESETS[cid];
    const lbl = cid === 'exploration' ? 'Explore' : cid[0].toUpperCase() + cid.slice(1);
    const b = button(camRow, lbl, () => {
      g.setCameraPreset?.(cid);
      sync();
      lab._status(`camera: ${lbl}`, 'ok');
    });
    b.title = cp?.label ?? lbl;
    st.camPresets.push([cid, b]);
  }

  const refRow = el('div', 'lab-grid', null, body);
  refRow.style.marginTop = '3px';
  for (const rid of REFLECTION_QUALITY_IDS) {
    const b = button(refRow, `Refl ${rid}`, () => {
      g.setReflectionQuality?.(rid);
      sync();
      lab._status(`reflection: ${rid}`, 'ok');
    });
    b.title = `planar water reflection quality: ${rid}`;
    st.reflections.push([rid, b]);
  }

  const togGrid = el('div', 'lab-grid', null, body);
  togGrid.style.marginTop = '3px';
  st.matBtn = button(togGrid, 'Mat', () => {
    const u = g.U?.uCinemaMat;
    if (u) u.value = u.value > 0.5 ? 0 : 1;
    sync();
  });
  st.matBtn.title = 'toggle Cinema tree & carved stone glyph materials (uCinemaMat)';

  st.grassBtn = button(togGrid, 'Grass', () => {
    const gm = g.world?.grass?.mesh;
    if (gm) gm.visible = !gm.visible;
    if (g.U?.uDgSuppressGrass) g.U.uDgSuppressGrass.value = gm?.visible ? 1 : 0;
    sync();
  });
  st.grassBtn.title = 'toggle 3D standing animated grass vs flat ground meadow';

  st.heroBtn = button(togGrid, 'Armor', () => {
    const on = (g.U?.uCinemaHero?.value ?? 0) > 0.5;
    g.setCinemaHero?.(!on);
    sync();
  });
  st.heroBtn.title = 'toggle Cinema high-detail armor geometry & enchantments (uCinemaHero)';

  st.physBtn = button(togGrid, 'Physics', () => {
    const on = (g.U?.uCinemaPhysics?.value ?? 0) > 0.5;
    g.setCinemaPhysics?.(!on);
    sync();
  });
  st.physBtn.title = 'toggle Verlet rope physics on horse mane/tail, cape, hair & foliage (uCinemaPhysics)';

  st.vfxBtn = button(togGrid, 'VFX', () => {
    const on = (g.U?.uCinemaVfx?.value ?? 0) > 0.5;
    g.setCinemaVfx?.(!on);
    sync();
  });
  st.vfxBtn.title = 'toggle combat rune seals, dynamic light response, water ripples & distortion (uCinemaVfx)';

  // Weapon Enchantment
  el('div', 'lab-sub', 'ENCHANTMENT', body);
  const encGrid = el('div', 'lab-grid c4', null, body);
  for (const eid of ENCHANT_IDS) {
    const lbl = eid === 'none' ? 'Off' : eid[0].toUpperCase() + eid.slice(1);
    const b = button(encGrid, lbl, () => {
      g.setWeaponEnchant?.(eid);
      sync();
      lab._status(`enchant: ${ENCHANT_DEFS[eid]?.label ?? eid}`, 'ok');
    });
    b.title = ENCHANT_DEFS[eid]?.label ?? eid;
    st.enchants.push([eid, b]);
  }

  // Elden Ring Spells
  el('div', 'lab-sub', `ELDEN SPELLS (${ELDER_SPELL_IDS.length}) · [V]`, body);
  const spGrid = el('div', 'lab-grid', null, body);
  for (const sid of ELDER_SPELL_IDS) {
    const sp = ELDER_SPELLS[sid];
    if (!sp) continue;
    const b = button(spGrid, sp.short ?? sp.name, () => {
      g.setSpell?.(sid);
      sync();
      lab._status(`spell: ${sp.name}`, 'ok');
    });
    b.title = sp.summary ? `${sp.name}: ${sp.summary}` : sp.name;
    st.spells.push([sid, b]);
  }

  // Weapons (75+)
  const seenW = new Set();
  const weaponIds = ['wanderer.sword', ...Object.values(SWORD_PARAM)];
  const weapons = [];
  for (const id of weaponIds) {
    if (!id || seenW.has(id)) continue;
    seenW.add(id);
    const item = getItem(id) ?? GEAR[id];
    if (item && item.slot === 'weapon') weapons.push(item);
  }
  el('div', 'lab-sub', `WEAPONS (${weapons.length})`, body);
  const wFilt = el('div', 'lab-filters', null, body);
  for (const [cid, lbl] of weaponCats) {
    const fb = button(wFilt, lbl, () => {
      st.weaponCat = cid;
      sync();
    }, 'lab-filter');
    st.weaponCats.push([cid, fb]);
  }
  const wScroll = el('div', 'lab-scroll', null, body);
  const wGrid = el('div', 'lab-grid c2', null, wScroll);
  for (const w of weapons) {
    const b = button(wGrid, shortWeaponLabel(w), () => {
      g.pickGearSlot?.('weapon', w.id, { fromArmory: true });
      sync();
      lab._syncCutBtns?.();
      lab._status(`weapon: ${w.name}`, 'ok');
    });
    b.title = w.summary ? `${w.name} — ${w.summary}` : w.name;
    st.weapons.push([w.id, b, classifyWeapon(w)]);
  }

  // Outfits (62+)
  const allLooks = { ...HERO_LOOKS, arcanist: MAGE_LOOKS.arcanist, ...ELDEN_LOOKS, ...LEGENDARY_LOOKS, ...REF11_LOOKS, ...GRAND_LOOKS };
  const lookEntries = Object.entries(allLooks).filter(([, v]) => Boolean(v));
  el('div', 'lab-sub', `OUTFITS (${lookEntries.length})`, body);
  const lFilt = el('div', 'lab-filters', null, body);
  for (const [cid, lbl] of lookCats) {
    const fb = button(lFilt, lbl, () => {
      st.lookCat = cid;
      sync();
    }, 'lab-filter');
    st.lookCats.push([cid, fb]);
  }
  const lScroll = el('div', 'lab-scroll', null, body);
  const lGrid = el('div', 'lab-grid c2', null, lScroll);
  for (const [id, look] of lookEntries) {
    const order = look.order ?? 'Classic';
    const b = button(lGrid, look.name, () => {
      g.pickHeroLook?.(id, { fromArmory: true });
      sync();
      lab._syncOutfit?.();
      lab._status(`outfit: ${look.name}`, 'ok');
    });
    b.title = look.order ? `${look.name} (${look.order})` : look.name;
    st.looks.push([id, b, order]);
  }

  // Spirit Technique
  el('div', 'lab-sub', 'SPIRIT TECHNIQUE', body);
  const tGrid = el('div', 'lab-grid', null, body);
  for (const t of [{ id: null, name: 'None' }, ...ACTIVE_TECHNIQUES]) {
    const b = button(tGrid, t.name, () => {
      g.pickTechnique?.(t.id, { fromArmory: true });
      sync();
      lab._status(`technique: ${t.name}`, 'ok');
    });
    b.title = t.line ?? t.name;
    st.techs.push([t.id, b]);
  }

  // Mount & Assists & Weather
  el('div', 'lab-sub', 'STEED · WEATHER · ASSISTS', body);
  const aGrid = el('div', 'lab-grid', null, body);
  st.mountBtn = button(aGrid, 'Warhorse [G]', () => {
    g.player?.mount?.toggle?.();
    sync();
  });
  st.mountBtn.title = 'summon or dismount the Silver Warhorse [G]';

  button(aGrid, 'Refill All', () => {
    const p = g.player;
    if (p) {
      p.hp = p.maxHp;
      p.guard = p.maxGuard ?? p.guard;
      p.flasks = p.maxFlasks ?? p.flasks;
      if (p.tech) p.tech.gauge = p.tech.max ?? 100;
      g.events?.emit?.('player:spirit');
    }
    lab._status('refilled HP, guard, flasks & spirit', 'ok');
  }).title = 'restore full HP, guard, flasks & spirit gauge';

  button(aGrid, '+250 EXP', () => {
    g.progression?.grantExp?.(250, 'lab');
    g.applyProgressionToPlayer?.();
    lab._status('+250 EXP granted', 'ok');
  }).title = 'grant 250 EXP toward skill progression';

  const wGrid2 = el('div', 'lab-grid c5', null, body);
  wGrid2.style.marginTop = '3px';
  for (const [id, lbl] of weatherModes) {
    const b = button(wGrid2, lbl, () => {
      g.world?.life?.weather?.setMode?.(id, 0.8);
      sync();
      lab._status(`weather: ${lbl}`, 'ok');
    });
    b.title = `set weather to ${lbl}`;
    st.weather.push([id, b]);
  }

  // Sandbox Testing Director (when inside Testing Grounds / Cinema arena)
  if (g.dragon?.isTesting) {
    el('div', 'lab-sub', 'SANDBOX SPAWNER & BOSSES', body);
    const spn = el('div', 'lab-grid', null, body);
    for (const [lbl, variant, count] of [
      ['+Weak Skel', 'skirmisher', 1],
      ['+Shield', 'warrior', 1],
      ['+Champion', 'champion', 1],
      ['+Bone Mage', 'caster', 1],
      ['+Dummy', 'dummy', 1],
      ['+Pack x3', 'skirmisher', 3],
    ]) {
      button(spn, lbl, () => {
        g.dragon?.summon?.({ variant, count });
        sync();
      }).title = `summon ${lbl}`;
    }

    const lvRow = el('div', 'lab-grid c5', null, body);
    lvRow.style.marginTop = '3px';
    for (const lv of [1, 5, 15, 30, 50]) {
      const b = button(lvRow, `Lv ${lv}`, () => {
        g.dragon?.setFoeLevel?.(lv);
        sync();
      });
      b.title = `scale spawned mobs to level ${lv}`;
      st.foeLevels.push([lv, b]);
    }

    const aiRow = el('div', 'lab-grid', null, body);
    aiRow.style.marginTop = '3px';
    for (const [id, lbl] of aiModes) {
      const b = button(aiRow, `AI: ${lbl}`, () => {
        g.dragon?.setAiMode?.(id);
        sync();
      });
      st.ai.push([id, b]);
    }

    const dirCtrl = el('div', 'lab-grid', null, body);
    dirCtrl.style.marginTop = '3px';
    st.respawnBtn = button(dirCtrl, 'Respawn', () => {
      if (g.dragon) g.dragon.autoRespawn = !g.dragon.autoRespawn;
      sync();
    });
    button(dirCtrl, 'Clear Mobs', () => {
      g.dragon?.clearAll?.();
      sync();
    }, 'danger');

    el('div', 'lab-sub', `BOSS SUMMONER (${LEVELS.length} WORLDS)`, body);
    const bGrid = el('div', 'lab-grid', null, body);
    for (const L of LEVELS) {
      const short = String(L.boss).split(',')[0].replace(/^THE\s+/i, '');
      const b = button(bGrid, short, () => {
        g.dragon?.summonBoss?.(L.id);
        sync();
      });
      b.title = `${L.boss} (${L.name})`;
      st.bosses.push([L.id, b]);
    }
  }

  sync();
  return sync;
}
