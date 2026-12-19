import { applyDeviceMode, getDeviceChoice, hasSavedDeviceChoice, urlDeviceChoice } from '../core/device.js';
import { t } from '../core/i18n.js';
import { GAME_VERSION } from './changelog.js';
import { STORE_BUILD } from '../core/build.js';
import { button, controlsGrid, el, fillKeyText, tellLegend, touchGrid } from './dom.js';
import { bossNames } from './bossName.js';
import { formatTime } from '../game/records.js';
import { formatCreditsText } from '../game/credits.js';
import { lookOf } from '../entities/enemies/duelist/lookSwitch.js';
import { GCD_LOGO } from './gcdLogo.js';
import { buildEmberClockHeader, buildStoreLogoCrest, GAME_TAGLINE, GAME_TAGLINE_2, HOME_ICONS } from './brandLogo.js';
import { svgEl } from './dom.js';
import { buildAsciiDiorama } from './asciiBackdrop.js';
import { WorldMapPanel } from './worldMapPanel.js';
import { injectTitleMenuStyle } from './titleMenuStyle.js';

// The title's new layouts (`?menu=a|b|c`; options for the owner, none is the default yet: with no
// parameter the title is drawn as before, ui/screens.js). The stage picker becomes the fires the
// sword can reach: every level is a world with its bonfire and its keeper (the boss).
//
//   a  the world list: a numbered list of worlds beside a detail panel for the one in focus
//   b  the campfire grid: one framed card per world, a strip under it for the one in focus
//   c  the sword's path: the worlds as fires along one line, the one in focus opened under it
//
// One selection drives all three: the mouse's hover, the pad's focus or the arrow keys pick the world
// shown in detail; a click / tap / A / Enter on the selected entry acts on it (travel there, or begin at
// the current fire). A click or a tap acts at once: only a mouse's hover (or a keyboard's focus)
// selects, never a touch, since iOS Safari takes a tap whose hover changes the page as a hover alone
// and wants a second tap for the click (the owner's two taps to begin; ADR-270).

const MENUS = ['home', 'a', 'b', 'c'];

/** The layout asked for by `?menu=` ('home' | 'a' | 'b' | 'c'), or null for the classic `?menu=0` title. */
export function menuNow() {
  const v = lookOf('menu', 'home');
  return MENUS.includes(v) ? v : null;
}

// a small fire for each world: lit at the current world (three frames, stepped on the title's clock),
// cold embers elsewhere
const FIRE_LIT = [
  ['   (   ', '  ) )  ', ' ( ( ) ', ' ═╩═╩═ '],
  ['   )   ', '  ( (  ', ' ) ) ( ', ' ═╩═╩═ '],
  ['  (    ', '   ) ) ', ' ( ( ) ', ' ═╩═╩═ '],
];
const FIRE_COLD = ['       ', '       ', '   ·   ', ' ═╩═╩═ '];
const FIRE_HZ = 5;
const HEAD = 'FIRES THE SWORD CAN REACH';

const gradeClass = (g) => `gr-${String(g ?? '').toLowerCase()}`;
const two = (n) => String(n).padStart(2, '0');

export class TitleMenu {
  /** screen: the TitleScreen (its `stageButtons` / `navButtons` / `newsButton` are filled here).
   *  stage: { levels: [{ id, name, sub, boss }], current, pick(id), begin() }; news: the WHAT'S NEW
   *  panel; records: { bestFor(id), startRush() }. */
  constructor(screen, root, look, stage, news, records, gear = null, settings = null) {
    this.screen = screen;
    this.root = root;
    this.look = look;
    this.stage = stage;
    this.records = records;
    this.gear = gear;
    this.settings = settings;
    this.current = stage?.current ?? null;
    this.worlds = (stage?.levels ?? []).map((L, i) => ({ ...L, n: i + 1, names: bossNames(L.boss) }));
    this.entries = []; // { id, kind: 'world' | 'rush' | 'news' | 'ctrl', btn, ... }
    this.sel = null; // the id shown in detail
    this._ate = new Set(); // key codes this frame's menu used (not a "press any key")
    this.fireT = 0;
    this.fireF = 0;
    this._fires = []; // [pre, lit] the small fires to step
    injectTitleMenuStyle();

    const R = root;
    this.stageEntries = [];
    this.loadOn = false;
    this.aboutOn = false;
    this.exitOn = false;
    this.loadEl = null;
    this.aboutEl = null;
    this.exitEl = null;
    this.homeWorldMap = null;
    this.homeSummaryEl = null;
    this.creditsArea = null;
    this.creditsWrap = null;
    this.creditsOn = false;

    if (look === 'home') {
      this._buildHome(news);
      this._buildDrawer();
      this._buildLoadModal();
      this._buildAboutModal(news);
      this._buildExitModal();
      this._buildDevicePrompt();

      screen.stageButtons = this.stageEntries.filter((e) => e.kind === 'world' || e.kind === 'rush').map((e) => e.btn);
      screen.navButtons = this.entries.map((e) => e.btn);
      screen.newsButton = null;
      screen.testingButton = this.testingButton ?? null;
      screen.cinemaButton = null;
      screen.foundryButton = null;
      screen.interchangeButton = null;
      screen.labButton = this.homeLabButton ?? this.labButton ?? null;
      this.select(this.entries[0]?.id ?? 'start', true);
      this.refresh();

      this._onKey = (e) => this._key(e);
      globalThis.addEventListener?.('keydown', this._onKey);
      return;
    }

    // the corner: WHAT'S NEW and CONTROLS (a: under the list instead)
    const top = el('div', 'gm-top', null, R);
    this.logo = el('pre', 'ab-logo gm-logo', GCD_LOGO.join('\n'), top);
    this.cornerEl = el('div', 'gm-corner', null, top);
    this.body = el('div', `gm-body gm-scroll`, null, R);
    if (look === 'a') this._buildList();
    else if (look === 'b') this._buildGrid();
    else this._buildPath();
    this._buildExtras(news);
    const foot = el('div', 'gm-foot', null, R);
    el('div', 'ab-press gm-press kb-only', 'PRESS ANY KEY', foot);
    el('div', 'ab-press gm-press tp-only', 'TAP TO BEGIN', foot);
    el('div', 'ab-press gm-press pad-only', 'PRESS ANY BUTTON', foot);
    el('div', 'ab-credit gm-credit', `prototype v${GAME_VERSION}`, R);
    this._buildDrawer();

    // the lists the gamepad and the old tests read (ui/gamepad.js): worlds then the rush, as before;
    // navButtons = every entry in reading order, walked in two dimensions (navigate)
    screen.stageButtons = this.entries.filter((e) => e.kind === 'world' || e.kind === 'rush').map((e) => e.btn);
    screen.navButtons = this.entries.map((e) => e.btn);
    screen.newsButton = null; // (in navButtons already)
    screen.testingButton = this.testingButton ?? null;
    screen.cinemaButton = this.cinemaButton ?? null;
    screen.foundryButton = this.foundryButton ?? null;
    screen.interchangeButton = this.interchangeButton ?? null;
    screen.labButton = this.labButton ?? null;
    this.select(this.current, true);
    this.refresh();

    // the arrow keys walk, Enter acts; read here and marked eaten so the flow's "press any key" skips them
    this._onKey = (e) => this._key(e);
    globalThis.addEventListener?.('keydown', this._onKey);
  }

  /** New Conqueror's Awakening Home Page matching assets/home page & Story §54 1:1. */
  _buildHome(news) {
    const R = this.root;
    buildAsciiDiorama(R, { variant: 'home' });

    const left = el('div', 'gm-home-left', null, R);
    const brand = buildEmberClockHeader(left);
    this.logo = brand.logoEl;

    const nav = el('div', 'gm-home-nav', null, left);
    const addNav = (id, label, act, cls = '') => {
      const E = this._entry(nav, 'home', id, `gm-hbtn ${cls}`.trim(), act);
      for (const c of ['tl', 'tr', 'bl', 'br']) el('span', `gm-hc ${c}`, '', E.btn);
      const ic = svgEl('svg', { viewBox: '0 0 24 24', class: 'gm-hicon', 'aria-hidden': 'true' }, null, E.btn);
      if (HOME_ICONS[id]) ic.innerHTML = HOME_ICONS[id];
      el('span', 'gm-name', label, E.btn);
      return E;
    };

    const startE = addNav('start', 'START', () => this._startFromHome(), 'gm-hprimary');
    this.startButton = startE.btn;
    const loadE = addNav('load', 'LOAD GAME', () => this.loadModal(!this.loadOn));
    this.loadButton = loadE.btn;
    const testE = addNav('testing', 'TESTING', () => this._enterTestingFromHome());
    this.testingButton = testE.btn;
    if (this.stage?.openLab && !STORE_BUILD) {
      const labE = addNav('lab', 'LAB', () => this.stage.openLab());
      labE.btn.dataset.level = 'lab';
      this.homeLabButton = labE.btn;
    }
    const setE = addNav('settings', 'SETTINGS', () => (this.settings ? this.settings.open() : this.drawer(!this.drawerOn)));
    this.settingsButton = setE.btn;
    const aboutE = addNav('about', 'ABOUT', () => this.aboutModal(!this.aboutOn));
    this.aboutButton = aboutE.btn;
    this.news = news;
    if (news) {
      this.newsBadge = el('span', 'ab-news-badge', '', aboutE.btn);
      const sync = () => {
        const n = news.unseenCount();
        const on = Number.isFinite(n) && n > 0;
        if (this.newsBadge) {
          this.newsBadge.textContent = on ? `${n} NEW` : '';
          this.newsBadge.classList.toggle('on', on);
        }
        if (this.aboutNewsBadge) {
          this.aboutNewsBadge.textContent = on ? `${n} NEW` : '';
          this.aboutNewsBadge.classList.toggle('on', on);
        }
      };
      news.onChange(sync);
      this._syncAboutBadge = sync;
    }
    const exitE = addNav('exit', 'EXIT', () => this.exitModal(!this.exitOn));
    this.exitButton = exitE.btn;

    const foot = el('div', 'gm-home-foot', null, R);
    el('div', 'gm-home-ver', `v${GAME_VERSION}  |  11TH HOUR`, foot);
    this.coopHomeBtn = button(foot, 'gm-home-device', () => this.stage?.game?.hud?.coopUi?.open?.());
    this.coopHomeBtn.dataset.coopOpen = 'home';
    this._syncCoopHomeBtn();
    this.deviceBadgeBtn = button(foot, 'gm-home-device', () => this.openDevicePrompt(true));
    this.deviceBadgeBtn.dataset.deviceToggle = 'home';
    this._syncDeviceBadge();
  }

  _syncCoopHomeBtn() {
    if (!this.coopHomeBtn) return;
    const n = this.stage?.game?.coop?.players?.length ?? 1;
    this.coopHomeBtn.textContent = n > 1 ? `CO-OP & ONLINE [${n}P]` : 'CO-OP & ONLINE';
  }

  _syncDeviceBadge() {
    if (!this.deviceBadgeBtn) return;
    const mode = this.stage?.game?.deviceMode ?? getDeviceChoice() ?? 'pc';
    this.deviceBadgeBtn.textContent =
      mode === 'mobile'
        ? 'PLATFORM: MOBILE · TOUCH [SWITCH]'
        : mode === 'controller'
          ? 'PLATFORM: CONTROLLER · PAD [SWITCH]'
          : 'PLATFORM: PC · KB/M [SWITCH]';
    if (this._deviceCards) {
      for (const [m, card] of Object.entries(this._deviceCards)) {
        card?.classList?.toggle?.('active', m === mode);
      }
    }
  }

  _buildDevicePrompt() {
    const needPrompt = !urlDeviceChoice() && !hasSavedDeviceChoice();
    this.devicePromptOn = needPrompt;
    const D = el('div', `gm-drawer gm-device-prompt${needPrompt ? ' on' : ''}`, null, this.root);
    const P = el('div', 'gm-dpanel gm-dev-shell ab-panel', null, D);
    const head = el('div', 'gm-dhead', null, P);
    el('span', '', t('devicePromptTitle', 'CHOOSE YOUR PLATFORM'), head);
    el('p', 'gm-about-p', t('devicePromptSub', 'Select how you want to play 11th Hour. You can switch anytime from the Home footer.'), P);
    const row = el('div', 'gm-dev-grid', null, P);

    const pick = (mode) => {
      const g = this.stage?.game ?? null;
      applyDeviceMode(g, mode, { persist: true });
      this.openDevicePrompt(false);
      this._syncDeviceBadge();
    };

    const pcBtn = button(row, 'gm-dev-card', () => pick('pc'));
    pcBtn.dataset.devicePick = 'pc';
    el('span', 'gm-dev-k', 'DESKTOP / LAPTOP', pcBtn);
    el('span', 'gm-dev-t', t('devicePcTitle', 'PC · KEYBOARD & MOUSE'), pcBtn);
    el('span', 'gm-dev-d', t('devicePcDesc'), pcBtn);

    const ctrlBtn = button(row, 'gm-dev-card', () => pick('controller'));
    ctrlBtn.dataset.devicePick = 'controller';
    el('span', 'gm-dev-k', 'GAMEPAD / DECK', ctrlBtn);
    el('span', 'gm-dev-t', t('deviceControllerTitle', 'CONTROLLER · GAMEPAD'), ctrlBtn);
    el('span', 'gm-dev-d', t('deviceControllerDesc'), ctrlBtn);

    const mobBtn = button(row, 'gm-dev-card', () => pick('mobile'));
    mobBtn.dataset.devicePick = 'mobile';
    el('span', 'gm-dev-k', 'PHONE / TABLET', mobBtn);
    el('span', 'gm-dev-t', t('deviceMobileTitle', 'MOBILE · TOUCH CONTROLS'), mobBtn);
    el('span', 'gm-dev-d', t('deviceMobileDesc'), mobBtn);

    this._deviceCards = { pc: pcBtn, controller: ctrlBtn, mobile: mobBtn };
    this.devicePromptEl = D;
    this._syncDeviceBadge();
  }

  openDevicePrompt(on) {
    this.devicePromptOn = !!on;
    if (this.devicePromptOn) this._syncDeviceBadge();
    this.devicePromptEl?.classList?.toggle?.('on', this.devicePromptOn);
  }

  _startFromHome() {
    const coop = this.stage?.game?.coop;
    if (coop && typeof coop.canEnterOpenWorld === 'function' && !coop.canEnterOpenWorld()) {
      coop.pushChat?.('SERVER', 'Waiting for another player to join your Co-op room before entering Open World.', 'warn');
      this.stage?.game?.hud?.coopUi?.open?.('play');
      return;
    }
    this.openDevicePrompt?.(false);
    this._closeModals();
    if (this.current === 'openworld') {
      this.stage?.begin?.();
      return;
    }
    this.stage?.pick?.('openworld');
  }

  _enterTestingFromHome() {
    this.openDevicePrompt?.(false);
    this._closeModals();
    if (this.current === 'testing') {
      this.stage?.begin?.();
      return;
    }
    this.stage?.pick?.('testing');
  }

  _mapShimGame() {
    if (this.stage?.game) return this.stage.game;
    const bestFn = (id) => {
      try {
        const b = this.records?.bestFor?.(id);
        return b ? { clears: b.clears ?? 1, bestGrade: b, bestTime: b } : null;
      } catch {
        return null;
      }
    };
    return {
      level: { id: this.current },
      records: { best: bestFn },
      progression: this.screen?.charUi?.prog ?? null,
      pickLevel: (id) => this.stage?.pick?.(id),
      startRush: () => this.records?.startRush?.(),
      flow: { beginFromTitle: () => this.stage?.begin?.() },
    };
  }

  _buildLoadModal() {
    const D = el('div', 'gm-drawer gm-load-modal', null, this.root);
    D.addEventListener('click', (e) => {
      if (e.target === D) this.loadModal(false);
    });
    const P = el('div', 'gm-dpanel gm-load-shell ab-panel gm-scroll', null, D);
    const head = el('div', 'gm-dhead', null, P);
    el('span', '', 'LOAD GAME · WORLD & SAVE TRAVEL', head);
    const close = button(head, 'gm-close', () => this.loadModal(false));
    el('span', '', 'CLOSE [ESC]', close);

    const tabsRow = el('div', 'gm-load-tabs', null, P);
    this.loadTab = 'sanctuary';
    this._loadTabs = [];
    this._loadPanes = {};

    const addTab = (id, label) => {
      const b = button(tabsRow, `gm-arm-tab${id === this.loadTab ? ' on' : ''}`, () => this._setLoadTab(id));
      b.dataset.loadTab = id;
      el('span', '', label, b);
      this._loadTabs.push([id, b]);
      const pane = el('div', `gm-load-pane${id === this.loadTab ? ' on' : ''}`, null, P);
      this._loadPanes[id] = pane;
      return pane;
    };

    const pSanctuary = addTab('sanctuary', 'SANCTUARY & CONTINUE');
    const pMap = addTab('map', 'WORLD MAP');
    const pRealms = addTab('realms', '11 KEEPERS & BOSS RUSH');

    // Tab 1: Save overview + quick Sanctuary / Testing Grounds / Armory / Skills access
    this.homeSummaryEl = el('div', 'gm-save-box', '', pSanctuary);
    const sActs = el('div', 'gm-save-acts', null, pSanctuary);
    const bContinue = button(sActs, 'primary gm-wmap-btn', () => this._startFromHome());
    const curW = this.worlds.find((w) => w.id === this.current);
    const curLabel = curW ? curW.name.toUpperCase() : this.current === 'testing' ? 'TESTING GROUNDS SANCTUARY' : this.current === 'openworld' ? 'OPEN WORLD · RESURRECTION WILDS' : 'COMBINED OPEN WORLD';
    bContinue.textContent = `ENTER ${curLabel} ›`;

    if (this.stage?.pick && !this.records?.inRush) {
      const T = button(sActs, 'gm-wmap-btn ab-test-btn', () => this.stage.pick('testing'));
      T.dataset.level = 'testing';
      T.textContent = this.current === 'testing' ? 'RELOAD TESTING GROUNDS SANCTUARY ›' : 'ENTER TESTING GROUNDS SANCTUARY (5 NPCs) ›';
      if (!this.testingButton) this.testingButton = T;
    }
    const row2 = el('div', 'gm-save-row2', null, pSanctuary);
    if (this.gear) {
      const bGear = button(row2, 'gm-close', () => this.armory(true));
      bGear.dataset.level = 'gear';
      el('span', '', 'ARMORY · CRAFT / LOOK', bGear);
      this.gearButton = bGear;
    }
    if (this.screen?.charUi) {
      const bChar = button(row2, 'gm-close', () => {
        this.loadModal(false);
        this.screen.openChar();
      });
      bChar.dataset.level = 'char';
      el('span', '', 'CHARACTER & SKILLS [C]', bChar);
      this.charButton = bChar;
    } else {
      this.charButton = null;
    }
    const bGoMap = button(row2, 'gm-close', () => this._setLoadTab('map'));
    el('span', '', 'VIEW WORLD MAP ›', bGoMap);

    // Tab 2: Embedded interactive House ASCII World Map
    this.homeWorldMap = new WorldMapPanel(this._mapShimGame(), pMap, {
      embedded: true,
      onTravel: (id) => this.stage?.pick?.(id),
      onBossRush: () => this.records?.startRush?.(),
    });

    // Tab 3: All 11 Keepers + Boss Rush record list (populates screen.stageButtons)
    el('div', 'gm-dsub', 'SELECT A KEEPER DOMINION TO CHALLENGE OR CONQUER IN ORDER', pRealms);
    const list = el('div', 'gm-list gm-load-list', null, pRealms);
    for (const W of this.worlds) {
      const b = button(list, `gm-e gm-world ${W.id === this.current ? 'on' : ''}`.trim(), () => this._world(W.id));
      b.dataset.level = W.id;
      el('span', 'gm-n', two(W.n), b);
      el('span', 'gm-name', String(W.name).toUpperCase(), b);
      el('span', 'gm-sub', W.names.short, b);
      const g = el('span', 'gm-g', '', b);
      this.stageEntries.push({ id: W.id, kind: 'world', btn: b, grade: g });
    }
    if (this.records?.startRush) {
      const b = button(list, 'gm-e gm-rush gm-x', () => this.records.startRush());
      b.dataset.level = 'rush';
      el('span', 'gm-remb', '◆', b);
      const tx = el('span', 'gm-rtx', null, b);
      el('span', 'gm-name', 'BOSS RUSH', tx);
      const sub = el('span', 'gm-sub', 'every keeper, one clock', tx);
      const g = el('span', 'gm-g', '', b);
      el('span', 'gm-chev', '›', b);
      this.rushButton = b;
      this.screen.rushButton = b;
      this.stageEntries.push({ id: 'rush', kind: 'rush', btn: b, grade: g, sub });
    }
    this.loadEl = D;
  }

  _setLoadTab(id) {
    this.loadTab = id;
    for (const [tid, b] of this._loadTabs ?? []) b.classList.toggle('on', tid === id);
    for (const [pid, pane] of Object.entries(this._loadPanes ?? {})) pane.classList.toggle('on', pid === id);
    if (id === 'map') this.homeWorldMap?.refresh?.();
  }

  _buildAboutModal(news) {
    const D = el('div', 'gm-drawer gm-about-modal', null, this.root);
    D.addEventListener('click', (e) => {
      if (e.target === D) this.aboutModal(false);
    });
    const P = el('div', 'gm-dpanel gm-about-shell ab-panel gm-scroll', null, D);
    const head = el('div', 'gm-dhead', null, P);
    el('span', '', 'ABOUT · 11TH HOUR', head);
    const close = button(head, 'gm-close', () => this.aboutModal(false));
    el('span', '', 'CLOSE [ESC]', close);

    buildStoreLogoCrest(P);

    const lore = el('div', 'gm-about-lore', null, P);
    el('div', 'gm-about-lead', `${GAME_TAGLINE} ${GAME_TAGLINE_2}`, lore);
    el('p', 'gm-about-p', "Awakened from an unmarked grave under the Emberclock Ruins, the Wanderer carries the Conqueror's Ledger — a fragment of the Unknown System measuring Will, Steel, and Resonance from Rank F toward EX.", lore);
    el('p', 'gm-about-p', 'Visit the Testing Grounds Sanctuary to meet all 5 Story NPCs, test mounted physics, weapons, weather and the moonlit waterfall before setting out against the Eleven Keepers.', lore);

    const acts = el('div', 'gm-save-row2', null, P);
    if (news) {
      const bNews = button(acts, 'gm-close', () => {
        this.aboutModal(false);
        news.open();
      });
      bNews.dataset.level = 'news';
      el('span', '', "WHAT'S NEW", bNews);
      this.aboutNewsBadge = el('span', 'ab-news-badge', '', bNews);
      this._syncAboutBadge?.();
    }
    const bCtrl = button(acts, 'gm-close', () => this.drawer(true));
    bCtrl.dataset.level = 'ctrl';
    el('span', '', 'CONTROLS & TELLS', bCtrl);
    this.ctrlButton = bCtrl;

    if (this.gear) {
      const bGear = button(acts, 'gm-close', () => this.armory(true));
      el('span', '', 'ARMORY', bGear);
    }
    this.labButton = null;
    if (this.stage?.openLab && !STORE_BUILD) {
      const bLab = button(acts, 'gm-close', () => this.stage.openLab());
      bLab.dataset.level = 'lab';
      el('span', '', 'TRAINING LAB', bLab);
      this.labButton = bLab;
    }
    const bCred = button(acts, 'gm-close', () => {
      this.creditsOn = !this.creditsOn;
      this.creditsWrap?.classList?.toggle?.('on', this.creditsOn);
    });
    el('span', '', 'CREDITS & LICENSES', bCred);

    this.creditsWrap = el('div', 'ab-settings-tray ab-credits-tray', null, P);
    this.creditsArea = el('pre', 'ab-credits-box', formatCreditsText(), this.creditsWrap);
    this.aboutEl = D;
  }

  _buildExitModal() {
    const D = el('div', 'gm-drawer gm-exit-modal', null, this.root);
    D.addEventListener('click', (e) => {
      if (e.target === D) this.exitModal(false);
    });
    const P = el('div', 'gm-dpanel gm-exit-shell ab-panel', null, D);
    const head = el('div', 'gm-dhead', null, P);
    el('span', '', 'EXIT SANCTUARY', head);
    const close = button(head, 'gm-close', () => this.exitModal(false));
    el('span', '', 'CANCEL', close);
    el('p', 'gm-about-p', "Step away from the Eleventh Hour? Your Conqueror's Ledger, Armory gear, and best boss records are saved automatically in local storage.", P);
    this.exitNoteEl = el('div', 'gm-exit-note', '', P);
    const acts = el('div', 'gm-save-row2', null, P);
    const bStay = button(acts, 'primary gm-close', () => this.exitModal(false));
    el('span', '', 'RETURN TO MENU', bStay);
    const bReload = button(acts, 'gm-close', () => globalThis.location?.reload?.());
    el('span', '', 'RELOAD SESSION', bReload);
    const bQuit = button(acts, 'gm-close', () => {
      try {
        globalThis.close?.();
      } catch {}
      if (this.exitNoteEl) {
        this.exitNoteEl.textContent = 'If the browser prevented closing this tab automatically, you may safely close the tab now.';
      }
    });
    el('span', '', 'CLOSE TAB', bQuit);
    this.exitEl = D;
  }

  _closeModals(except = null) {
    if (except !== 'drawer' && this.drawerOn) this.drawer(false);
    if (except !== 'armory' && this.armoryOn) this.armory(false);
    if (except !== 'load' && this.loadOn) {
      this.loadOn = false;
      this.loadEl?.classList?.remove('on');
    }
    if (except !== 'about' && this.aboutOn) {
      this.aboutOn = false;
      this.aboutEl?.classList?.remove('on');
    }
    if (except !== 'exit' && this.exitOn) {
      this.exitOn = false;
      this.exitEl?.classList?.remove('on');
    }
  }

  loadModal(on, tab = null) {
    if (!this.loadEl) return;
    if (on) {
      this._closeModals('load');
      this.refresh();
      if (tab) this._setLoadTab(tab);
    }
    this.loadOn = !!on;
    this.loadEl.classList.toggle('on', this.loadOn);
  }

  aboutModal(on) {
    if (!this.aboutEl) return;
    if (on) {
      this._closeModals('about');
      this._syncAboutBadge?.();
    }
    this.aboutOn = !!on;
    this.aboutEl.classList.toggle('on', this.aboutOn);
  }

  exitModal(on) {
    if (!this.exitEl) return;
    if (on) {
      this._closeModals('exit');
      if (this.exitNoteEl) this.exitNoteEl.textContent = '';
    }
    this.exitOn = !!on;
    this.exitEl.classList.toggle('on', this.exitOn);
  }

  // ------------------------------------------------------------------ build
  _entry(parent, kind, id, cls, act) {
    const b = button(parent, `gm-e gm-${kind} ${cls}`.trim(), () => this._click(id, act));
    b.dataset.level = id;
    b.addEventListener('pointerenter', (e) => {
      if (e?.pointerType === 'mouse') this.select(id);
    });
    b.addEventListener('focus', () => {
      if (b.matches?.(':focus-visible')) this.select(id);
    });
    const E = { id, kind, btn: b, act };
    this.entries.push(E);
    return E;
  }

  /** a: a numbered list of worlds; the detail panel beside it (under it, upright). */
  _buildList() {
    const wrap = el('div', 'gm-a-wrap', null, this.body);
    const col = el('div', 'gm-col', null, wrap);
    el('div', 'gm-head', HEAD, col);
    const list = el('div', 'gm-list', null, col);
    this.listEl = list;
    for (const W of this.worlds) {
      const E = this._entry(list, 'world', W.id, W.id === this.current ? 'on' : '', () => this._world(W.id));
      el('span', 'gm-n', two(W.n), E.btn);
      el('span', 'gm-name', String(W.name).toUpperCase(), E.btn);
      E.grade = el('span', 'gm-g', '', E.btn);
      E.here = W.id === this.current ? el('span', 'gm-here', '◆', E.btn) : null;
    }
    this.xList = el('div', 'gm-xlist', null, list);
    this.detail = el('div', 'gm-detail', null, wrap);
  }

  /** b: one framed card per world; the strip for the one in focus under the grid. */
  _buildGrid() {
    el('div', 'gm-head', HEAD, this.body);
    const grid = el('div', 'gm-grid', null, this.body);
    for (const W of this.worlds) {
      const lit = W.id === this.current;
      const E = this._entry(grid, 'world', W.id, `gm-card${lit ? ' on' : ''}`, () => this._world(W.id));
      const fire = el('pre', `gm-fire${lit ? ' lit' : ''}`, '', E.btn);
      this._fires.push([fire, lit]);
      const txt = el('span', 'gm-ctext', null, E.btn);
      const head = el('span', 'gm-chead', null, txt);
      el('span', 'gm-n', two(W.n), head);
      E.grade = el('span', 'gm-g', '', head);
      el('span', 'gm-name', String(W.name).toUpperCase(), txt);
      el('span', 'gm-boss', W.names.short, txt);
      E.time = el('span', 'gm-t', '', txt);
    }
    this.detail = el('div', 'gm-detail gm-strip', null, this.body);
    this.xList = el('div', 'gm-xlist', null, this.body);
  }

  /** c: the worlds as fires on one line (a column, upright); the one in focus opens under it. */
  _buildPath() {
    el('div', 'gm-head', HEAD, this.body);
    const path = el('div', 'gm-path', null, this.body);
    this.pathEl = path;
    for (const W of this.worlds) {
      const lit = W.id === this.current;
      const E = this._entry(path, 'world', W.id, `gm-node${lit ? ' on' : ''}`, () => this._world(W.id));
      const fire = el('pre', `gm-fire${lit ? ' lit' : ''}`, '', E.btn);
      this._fires.push([fire, lit]);
      el('span', 'gm-mark', lit ? '◆' : '◇', E.btn);
      const txt = el('span', 'gm-ntext', null, E.btn);
      el('span', 'gm-n', two(W.n), txt);
      el('span', 'gm-name', String(W.name).replace(/^The /, '').toUpperCase(), txt);
      E.grade = el('span', 'gm-g', '', txt);
    }
    // one panel (ADR-270, the owner's call): the world in focus on the left, BOSS RUSH on the right
    // (the worlds on the line above are the buttons that begin / travel)
    this.detail = el('div', 'gm-detail gm-open', null, this.body);
    this.infoEl = el('div', 'gm-info', null, this.detail);
    this.xList = el('div', 'gm-acts', null, this.detail);
  }

  /** BOSS RUSH, WHAT'S NEW and CONTROLS: under the list (a), the rush under the grid / path and the
   *  other two in the top corner (b, c). */
  _buildExtras(news) {
    const R = this.records;
    if (R?.startRush) {
      const E = this._entry(this.xList, 'rush', 'rush', 'gm-x', () => R.startRush());
      el('span', 'gm-remb', '◆', E.btn);
      const tx = el('span', 'gm-rtx', null, E.btn);
      el('span', 'gm-name', 'BOSS RUSH', tx);
      E.sub = el('span', 'gm-sub', 'every keeper, one clock', tx);
      E.grade = el('span', 'gm-g', '', E.btn);
      el('span', 'gm-chev', '›', E.btn);
      this.rushButton = E.btn;
      this.screen.rushButton = E.btn;
    }
    const host = this.look === 'a' ? el('div', 'gm-xrow', null, this.xList) : this.cornerEl;
    if (news) {
      const E = this._entry(host, 'news', 'news', 'gm-x gm-small', () => news.open());
      el('span', 'gm-name', "WHAT'S NEW", E.btn);
      this.newsBadge = el('span', 'ab-news-badge', '', E.btn);
      const sync = () => {
        const n = news.unseenCount();
        const on = Number.isFinite(n) && n > 0;
        this.newsBadge.textContent = on ? `${n} NEW` : '';
        this.newsBadge.classList.toggle('on', on);
      };
      news.onChange(sync);
      sync();
      this.news = news;
    }
    const C = this._entry(host, 'ctrl', 'ctrl', 'gm-x gm-small', () => this.drawer(!this.drawerOn));
    el('span', 'gm-name', 'CONTROLS', C.btn);
    this.ctrlButton = C.btn;
    if (this.gear) {
      const G = this._entry(host, 'gear', 'gear', 'gm-x gm-small', () => this.armory(!this.armoryOn));
      el('span', 'gm-name', 'ARMORY', G.btn);
      this.gearButton = G.btn;
    }
    if (this.screen?.charUi) {
      const CH = this._entry(host, 'char', 'char', 'gm-x gm-small', () => this.screen.openChar());
      CH.btn.dataset.level = 'char';
      el('span', 'gm-name', 'SKILLS', CH.btn);
      this.charButton = CH.btn;
    } else {
      this.charButton = null;
    }
    if (this.settings) {
      const S = this._entry(host, 'settings', 'settings', 'gm-x gm-small', () => this.settings.open());
      el('span', 'gm-name', 'SETTINGS', S.btn);
      this.settingsButton = S.btn;
    }
    this.testingButton = null;
    if (this.stage?.pick && this.stage?.current !== 'testing' && !this.records?.inRush) {
      const T = button(host, 'gm-e gm-x gm-small ab-test-btn', () => this.stage.pick('testing'));
      T.dataset.level = 'testing';
      el('span', 'gm-name', 'TESTING', T);
      this.testingButton = T;
    }
    this.cinemaButton = null;
    this.foundryButton = null;
    this.interchangeButton = null;
    this.labButton = null;
    if (this.stage?.openLab) {
      const L = this._entry(host, 'lab', 'lab', 'gm-x gm-small', () => this.stage.openLab());
      el('span', 'gm-name', 'LAB', L.btn);
      L.btn.title = 'the training room with the Cinder Wyrm';
      this.labButton = L.btn;
    }
  }

  /** CONTROLS and ARMORY drawers. */
  _buildDrawer() {
    const D = el('div', 'gm-drawer', null, this.root);
    D.addEventListener('click', (e) => {
      if (e.target === D) this.drawer(false);
    });
    const P = el('div', 'gm-dpanel ab-panel gm-scroll', null, D);
    const head = el('div', 'gm-dhead', null, P);
    el('span', '', 'CONTROLS', head);
    const close = button(head, 'gm-close', () => this.drawer(false));
    el('span', '', 'CLOSE', close);
    controlsGrid(P, 'kb').classList.add('kb-only');
    controlsGrid(P, 'pad').classList.add('pad-only');
    touchGrid(P).classList.add('tp-only');
    el('div', 'gm-dsub', 'ATTACK TELLS', P);
    tellLegend(P);
    this.drawerEl = D;
    this.drawerOn = false;
    this.armoryEl = null;
    this.armoryOn = false;
    if (this.gear) this._buildArmory();
  }

  _buildArmory() {
    const D = el('div', 'gm-drawer gm-arm-modal', null, this.root);
    D.addEventListener('click', (e) => {
      if (e.target === D) this.armory(false);
    });
    const S = el('div', 'gm-arm-shell', null, D);

    const top = el('div', 'gm-arm-top ab-panel', null, S);
    const head = el('div', 'gm-dhead gm-arm-head', null, top);
    const titleWrap = el('div', 'gm-arm-hleft', null, head);
    el('span', 'gm-arm-title', 'ARMORY · CRAFT / LOOK', titleWrap);
    this.armoryStatusEl = el('span', 'gm-arm-status', '', titleWrap);
    const hActs = el('div', 'gm-arm-hacts', null, head);
    const reset = button(hActs, 'gm-close', () => {
      this.gear?.reset?.();
      this.refreshGear();
    });
    reset.dataset.armoryAction = 'reset';
    el('span', '', 'RESET', reset);
    const close = button(hActs, 'gm-close', () => this.armory(false));
    el('span', '', 'CLOSE', close);

    this.armoryTabsEl = el('div', 'gm-arm-tabs', null, top);
    const mWrap = el('div', 'gm-arm-matwrap', null, top);
    el('div', 'gm-dsub gm-arm-mhead', 'MATERIAL OF ALL THE ARMOUR', mWrap);
    this.armoryMetalsEl = el('div', 'gm-arm-metals', null, mWrap);

    const main = el('div', 'gm-arm-main', null, S);
    const stage = el('div', 'gm-arm-stage', null, main);
    this.armoryStageEl = stage;
    const camBar = el('div', 'gm-arm-cam', null, stage);
    this.armoryCamBtns = [];
    for (const [id, label] of [
      ['front', 'FRONT'],
      ['threeQuarter', '3/4'],
      ['back', 'BACK'],
      ['spin', 'SPIN'],
      ['reset', 'RESET VIEW'],
    ]) {
      const b = button(camBar, 'gm-close gm-arm-cbtn', (e) => {
        e?.stopPropagation?.();
        const res = this.gear?.preview?.setPreset?.(id);
        if (id === 'spin') b.classList.toggle('on', !!res);
        else this.armoryCamBtns.find((x) => x.dataset.armoryCam === 'spin')?.classList.toggle('on', false);
      });
      b.dataset.armoryCam = id;
      el('span', '', label, b);
      this.armoryCamBtns.push(b);
    }
    el('div', 'gm-arm-camhint', 'Drag / RMB - turn · Wheel - zoom · MMB / Shift - move', stage);

    const side = el('div', 'gm-arm-side ab-panel gm-scroll', null, main);
    this.armoryListTitleEl = el('div', 'gm-dsub', 'OUTFIT SETS', side);
    this.armoryGridEl = el('div', 'gm-arm-grid', null, side);
    el('div', 'gm-dsub', 'ACTIVE BUILD', side);
    this.armorySummaryEl = el('div', 'gm-arm-sum', null, side);

    this.armoryTab = 'look';
    this.armoryEl = D;
    this.gear?.preview?.attach?.(stage);
    this.refreshGear();
  }

  refreshGear() {
    if (!this.gear || !this.armoryEl) return;
    const snap = this.gear.snapshot?.();
    if (!snap) return;
    const tabs = snap.tabs ?? [{ id: 'look', label: 'Look' }];
    if (!tabs.some((t) => t.id === this.armoryTab)) this.armoryTab = tabs[0].id;

    if (this.armoryTabsEl) {
      this.armoryTabsEl.textContent = '';
      for (const tab of tabs) {
        const b = button(this.armoryTabsEl, `gm-arm-tab${tab.id === this.armoryTab ? ' on' : ''}`, () => {
          this.armoryTab = tab.id;
          this.refreshGear();
        });
        b.dataset.armoryTab = tab.id;
        el('span', '', tab.label.toUpperCase(), b);
      }
    }

    const activeMetal = (snap.metals ?? []).find((m) => m.active) ?? null;
    if (this.armoryStatusEl) {
      const sig = activeMetal?.sigil ? `${activeMetal.sigil} ` : '';
      this.armoryStatusEl.textContent = `METAL: ${sig}${(activeMetal?.name ?? 'As Forged').toUpperCase()}`;
    }

    if (this.armoryMetalsEl) {
      this.armoryMetalsEl.textContent = '';
      for (const m of snap.metals ?? []) {
        const cls = `gm-arm-metal${m.active ? ' on' : ''}${m.unlocked ? '' : ' locked'}`;
        const b = button(this.armoryMetalsEl, cls, () => {
          if (!m.unlocked) return;
          if (this.gear.pickMetal?.(m.id) !== false) this.refreshGear();
        });
        b.dataset.cosmetic = `metal:${m.id}`;
        b.disabled = !m.unlocked;
        b.title = m.unlocked ? m.name : m.hint || m.name;
        if (m.sigil) el('span', 'gm-arm-sigil', m.sigil, b);
        el('span', 'gm-arm-mname', m.name, b);
      }
    }

    const activeTab = tabs.find((t) => t.id === this.armoryTab);
    if (this.armoryListTitleEl) {
      this.armoryListTitleEl.textContent = this.armoryTab === 'look' ? 'OUTFIT SETS' : this.armoryTab === 'technique' ? 'MARTIAL TECHNIQUES' : `${(activeTab?.label ?? this.armoryTab).toUpperCase()} GEAR`;
    }

    if (this.armoryGridEl) {
      this.armoryGridEl.textContent = '';
      if (this.armoryTab === 'look') {
        for (const item of snap.outfits ?? []) {
          const cls = `gm-arm${item.active ? ' on' : ''}${item.unlocked ? '' : ' locked'}`;
          const b = button(this.armoryGridEl, cls, () => {
            if (!item.unlocked) return;
            if (this.gear.pickLook?.(item.id) !== false) this.refreshGear();
          });
          b.dataset.cosmetic = `look:${item.id}`;
          b.disabled = !item.unlocked;
          el('span', 'gm-arm-name', item.name, b);
          el('span', 'gm-arm-sub', item.unlocked ? (item.active ? 'EQUIPPED' : 'EQUIP PRESET') : item.hint, b);
        }
      } else if (this.armoryTab === 'technique') {
        for (const item of snap.techniques ?? []) {
          const cls = `gm-arm${item.active ? ' on' : ''}${!item.passive && !item.unlocked ? ' locked' : ''}${item.passive ? ' passive' : ''}`;
          const key = item.id ?? 'none';
          const b = button(this.armoryGridEl, cls, () => {
            if (item.passive || !item.unlocked) return;
            if (this.gear.pickTechnique?.(item.id) !== false) this.refreshGear();
          });
          b.dataset.cosmetic = `tech:${key}`;
          b.disabled = item.passive || !item.unlocked;
          el('span', 'gm-arm-name', item.sigil ? `${item.sigil} ${item.name}` : item.name, b);
          const sub = item.passive
            ? `${item.unlocked ? 'LEARNED' : item.hint} · ${item.cue}`
            : item.unlocked
              ? (item.id === null ? 'Unequip active technique' : `SP ${item.cost} · ${item.active ? 'EQUIPPED' : 'EQUIP'}`)
              : item.hint;
          el('span', 'gm-arm-sub', sub, b);
          if (item.line) b.title = item.line;
        }
        for (const item of snap.subWeapons ?? []) {
          const cls = `gm-arm${item.active ? ' on' : ''}${!item.unlocked ? ' locked' : ''}`;
          const key = item.id ?? 'none';
          const b = button(this.armoryGridEl, cls, () => {
            if (!item.unlocked) return;
            if (this.gear.pickSubWeapon?.(item.id) !== false) this.refreshGear();
          });
          b.dataset.cosmetic = `sub:${key}`;
          b.disabled = !item.unlocked;
          el('span', 'gm-arm-name', item.sigil ? `${item.sigil} ${item.name}` : item.name, b);
          const sub = item.unlocked
            ? (item.id === null ? 'Unequip sub-weapon' : `SUB [X] · ${item.uses} USES · +${item.guardRestore} GD · ${item.active ? 'EQUIPPED' : 'EQUIP'}`)
            : item.hint;
          el('span', 'gm-arm-sub', sub, b);
          if (item.line) b.title = item.line;
        }
      } else {
        const list = snap.slots?.[this.armoryTab] ?? [];
        for (const item of list) {
          const cls = `gm-arm${item.active ? ' on' : ''}${item.unlocked ? '' : ' locked'}`;
          const key = item.id ?? 'none';
          const b = button(this.armoryGridEl, cls, () => {
            if (!item.unlocked) return;
            const ok = this.gear.pickSlot ? this.gear.pickSlot(this.armoryTab, item.id) : this.armoryTab === 'weapon' ? this.gear.pickSword?.(key) : false;
            if (ok !== false) this.refreshGear();
          });
          b.dataset.cosmetic = `slot:${this.armoryTab}:${key}`;
          b.disabled = !item.unlocked;
          el('span', 'gm-arm-name', item.name, b);
          const meta = item.summary ? item.summary : item.set;
          const sub = item.unlocked ? `${meta} · ${item.active ? 'EQUIPPED' : 'EQUIP'}` : item.hint;
          el('span', 'gm-arm-sub', sub, b);
        }
      }
    }

    if (this.armorySummaryEl) {
      this.armorySummaryEl.textContent = '';
      for (const tab of tabs) {
        if (tab.id === 'look') continue;
        const eq = tab.id === 'technique'
          ? (snap.techniques ?? []).find((x) => !x.passive && x.active)
          : (snap.slots?.[tab.id] ?? []).find((x) => x.active);
        const eqSub = tab.id === 'technique' ? (snap.subWeapons ?? []).find((x) => x.id !== null && x.active) : null;
        const row = button(this.armorySummaryEl, `gm-arm-srow${this.armoryTab === tab.id ? ' on' : ''}`, () => {
          this.armoryTab = tab.id;
          this.refreshGear();
        });
        row.dataset.armorySummary = tab.id;
        el('span', 'gm-arm-sk', tab.label.toUpperCase(), row);
        el('span', 'gm-arm-sv', eqSub && eq ? `${eq.name} · ${eqSub.name}` : eq?.name ?? eqSub?.name ?? 'None', row);
      }
    }
  }

  drawer(on) {
    if (on) this._closeModals('drawer');
    this.drawerOn = !!on;
    this.drawerEl.classList.toggle('on', this.drawerOn);
    if (this.armoryOn) this.armory(false);
  }

  armory(on) {
    if (!this.armoryEl) return;
    if (on) this._closeModals('armory');
    this.armoryOn = !!on;
    if (this.armoryOn) {
      if (this.drawerOn) {
        this.drawerOn = false;
        this.drawerEl.classList.remove('on');
      }
      this.refreshGear();
    }
    this.armoryEl.classList.toggle('on', this.armoryOn);
    this.root.classList?.toggle?.('armory-open', this.armoryOn);
    this.gear?.preview?.setActive?.(this.armoryOn);
  }

  // ------------------------------------------------------------------ records
  _best(id) {
    try {
      return this.records?.bestFor?.(id) ?? null;
    } catch {
      return null;
    }
  }

  /** Every entry's grade (and time on a card), then the detail; call again when a record is saved. */
  refresh() {
    const list = [...this.entries, ...(this.stageEntries ?? [])];
    for (const E of list) {
      if (!E.grade) continue;
      const b = this._best(E.id);
      E.grade.textContent = b ? b.grade : '';
      E.grade.className = `gm-g ${b ? gradeClass(b.grade) : ''}`;
      E.btn.classList.toggle('has-best', !!b);
      if (E.time) E.time.textContent = b ? formatTime(b.timeMs) : '';
      // the rush's best on its own button (the panel keeps showing a world)
      if (E.kind === 'rush' && E.sub) E.sub.textContent = b ? `every keeper, one clock · best ${formatTime(b.timeMs)}` : 'every keeper, one clock';
    }
    if (this.homeSummaryEl) {
      let cleared = 0;
      for (const W of this.worlds) if (this._best(W.id)) cleared++;
      const prog = this.stage?.game?.progression;
      const lvStr = prog ? `Lv.${prog.state?.level ?? 1} · Rank ${prog.rank ?? 'F'}` : 'Wanderer Ledger';
      const curW = this.worlds.find((w) => w.id === this.current)?.name ?? (this.current === 'testing' ? 'Testing Grounds · Sanctuary' : 'Sanctuary');
      this.homeSummaryEl.textContent = `${lvStr}  ·  ${cleared} / ${this.worlds.length} Keepers Conquered  ·  Active: ${curW}`;
    }
    this.homeWorldMap?.refresh?.();
    this._detail(true);
    this.refreshGear();
  }

  // ------------------------------------------------------------------ selection
  select(id, force = false) {
    if (id == null) return;
    if (id === this.sel && !force) return;
    if (!this.entries.some((E) => E.id === id)) return;
    this.sel = id;
    for (const E of this.entries) E.btn.classList.toggle('sel', E.id === id);
    this._detail(false);
  }

  /** The detail of the selection: a world (the last one shown while the rush, news or controls entry
   *  is selected: the rush says all it has on its own button). */
  _detail(force) {
    const other = this.sel === 'news' || this.sel === 'ctrl' || this.sel === 'gear' || this.sel === 'settings' || this.sel === 'char' || this.sel === 'lab' || this.sel === 'rush';
    const id = other ? this._shown ?? this.current : this.sel ?? this.current;
    if (id === this._shown && !force) return;
    this._shown = id;
    const D = this.infoEl ?? this.detail;
    if (!D) return;
    D.textContent = '';
    this._detailFire = null;
    const W = this.worlds.find((w) => w.id === id);
    if (!W) return;
    const here = W.id === this.current;
    if (this.look === 'a') {
      this._detailFire = el('pre', `gm-fire big${here ? ' lit' : ''}`, '', D);
      this._paintFire(this._detailFire, here);
    }
    const h = el('div', 'gm-dt', null, D);
    el('span', 'gm-dn', two(W.n), h);
    el('span', 'gm-dname', String(W.name).toUpperCase(), h);
    if (here) el('span', 'gm-dhere', 'YOU ARE HERE', h);
    const k = el('div', 'gm-keeper', null, D);
    el('span', 'gm-kk', 'KEEPER ', k);
    el('span', 'gm-kn', W.names.short, k);
    el('span', 'gm-ke', `, ${W.names.title}`, k);
    el('div', 'gm-dsub2', W.sub ?? '', D);
    this._recLine(D, this._best(W.id));
    // no button here: the world itself (its fire, its card, its line) begins the fight or travels
    const it = { a: 'its name', b: 'its card' }[this.look] ?? 'its fire';
    el('div', 'gm-go', here ? `› choose ${it} to begin the fight` : `› choose ${it}: the sword takes you there and the fight begins`, D);
  }

  _recLine(D, b) {
    const r = el('div', 'gm-rec', null, D);
    if (!b) {
      el('span', 'gm-ru', 'not yet beaten', r);
      return;
    }
    el('span', 'gm-rk', 'BEST ', r);
    el('span', `gm-rg ${gradeClass(b.grade)}`, b.grade, r);
    el('span', 'gm-rt', `  ${formatTime(b.timeMs)}`, r);
    if (b.marks?.length) el('span', 'gm-rm', `  ${b.marks.join(' · ')}`, r);
    if (b.clears) el('span', 'gm-rc', `  ·  ${b.clears} clear${b.clears === 1 ? '' : 's'}`, r);
  }

  // ------------------------------------------------------------------ acting
  /** A click acts at once: travel to that world, or begin at the current fire (the owner's call: no
   *  select-then-click-again, on a mouse or a touch). */
  _click(id, act) {
    this.select(id);
    act?.();
  }

  /** A world's action: begin at the current fire, else travel (the page reloads into it). */
  _world(id) {
    if (id === this.current) this.stage?.begin?.();
    else this.stage?.pick?.(id);
  }

  /** The entry from `el` in direction (dx, dy), by where the entries are drawn (reading order when
   *  nothing is laid out: the headless tests). */
  navigate(fromEl, dx, dy) {
    const list = this.entries.map((E) => E.btn).filter((b) => b && !b.closest?.('.gm-hide'));
    if (!list.length) return null;
    const i = list.indexOf(fromEl);
    if (i < 0) return list.find((b) => b.classList?.contains('sel')) ?? list[0];
    const rect = (b) => b.getBoundingClientRect?.() ?? null;
    const a = rect(fromEl);
    if (!a || !(a.width > 0)) return list[(i + (dx || dy) + list.length) % list.length];
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bestD = Infinity, laidOut = false;
    for (const b of list) {
      if (b === fromEl) continue;
      const r = rect(b);
      if (!r || !(r.width > 0)) continue;
      const bx = r.left + r.width / 2, by = r.top + r.height / 2;
      if (Math.abs(bx - ax) + Math.abs(by - ay) > 1) laidOut = true;
      const along = dx ? (bx - ax) * dx : (by - ay) * dy;
      if (along <= 2) continue;
      const across = dx ? Math.abs(by - ay) : Math.abs(bx - ax);
      // overlap on the cross axis (same row / column) is free; off it costs three times its distance,
      // and an entry far off to the side is not "that way" at all
      const ov = dx ? Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) : Math.min(a.right, r.right) - Math.max(a.left, r.left);
      if (ov <= 0 && across > along * 1.2) continue;
      const d = along + (ov > 0 ? 0 : across * 3);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (best) return best;
    // down / up with nothing in line (the path's first fire over the rush): the nearest below / above
    if (dy && laidOut) {
      for (const b of list) {
        const r = b === fromEl ? null : rect(b);
        if (!r || !(r.width > 0)) continue;
        const along = (r.top + r.height / 2 - ay) * dy;
        if (along <= 2) continue;
        const d = along + Math.abs(r.left + r.width / 2 - ax);
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
      if (best) return best;
    }
    // nothing that way: stay; with nothing laid out (the headless tests) step along reading order
    return laidOut ? fromEl : list[(i + (dx || dy) + list.length) % list.length];
  }

  _key(e) {
    if (!e || !this.screen.visible) return;
    const code = e.code;
    if (this.news?.on || this.settings?.on) return;
    if (this.stage?.game?.hud?.coopUi?.on) {
      if (code === 'Escape') {
        this.stage.game.hud.coopUi.close();
        this._ate.add(code);
        e.preventDefault?.();
      }
      return;
    }
    if (this.armoryOn) {
      if (code === 'Escape') {
        this.armory(false);
        this._ate.add(code);
      }
      return;
    }
    if (this.loadOn || this.aboutOn || this.exitOn) {
      if (code === 'Escape') {
        this._closeModals();
        this._ate.add(code);
        e.preventDefault?.();
      }
      return;
    }
    if (this.drawerOn) {
      if (code === 'Escape' || code === 'Enter' || code === 'Backspace') {
        this.drawer(false);
        this._ate.add(code);
      }
      return;
    }
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[code];
    if (dir) {
      const from = this.entries.find((E) => E.id === this.sel)?.btn ?? null;
      const to = this.navigate(from, dir[0], dir[1]);
      if (to) {
        this.select(to.dataset.level);
        to.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      }
      this._ate.add(code);
      e.preventDefault?.();
      return;
    }
    if (code === 'Enter' || code === 'NumpadEnter') {
      if (this.look === 'home') {
        const E = this.entries.find((x) => x.id === this.sel) ?? this.entries[0];
        this._ate.add(code);
        if (E && E.id !== 'start' && E.id !== 'testing') E.act?.();
        return;
      }
      // Enter on the current world (or nothing) is a "press any key": it begins
      if (!this.sel || this.sel === this.current) return;
      const E = this.entries.find((x) => x.id === this.sel);
      this._ate.add(code);
      E?.act?.();
    }
  }

  /** Did the menu use this key this frame (so it does not start the game)? */
  eats(code) {
    return this._ate.has(code);
  }

  // ------------------------------------------------------------------ per frame
  _paintFire(pre, lit) {
    if (!lit) {
      if (pre.dataset.cold !== '1') pre.textContent = FIRE_COLD.join('\n');
      pre.dataset.cold = '1';
      return;
    }
    // a lit fire: each row its own heat (the tips pale, the logs dark)
    const rows = FIRE_LIT[this.fireF % FIRE_LIT.length];
    pre.dataset.cold = '';
    if (pre.childNodes.length !== rows.length * 2 - 1) {
      pre.textContent = '';
      rows.forEach((r, i) => {
        if (i) pre.appendChild(document.createTextNode('\n'));
        el('span', `f${i}`, r, pre);
      });
      return;
    }
    for (let i = 0; i < rows.length; i++) pre.childNodes[i * 2].textContent = rows[i];
  }

  update(dt) {
    this._ate.clear();
    // the pad's focus is the selection
    const f = this.entries.find((E) => E.btn.classList?.contains('pad-focus'));
    if (f && f.id !== this.sel) {
      this.select(f.id);
      f.btn.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    this.fireT += Number.isFinite(dt) ? dt : 0;
    if (this.fireT < 1 / FIRE_HZ && this._firesDrawn) return;
    this.fireT = 0;
    this.fireF++;
    this._firesDrawn = true;
    for (const [pre, lit] of this._fires) this._paintFire(pre, lit);
    if (this._detailFire) this._paintFire(this._detailFire, this._shown === this.current);
  }
}
