import Phaser from 'phaser';
import { COLLECTIBLES } from '../data/collectibles';
import { getThemeSkinDef, THEME_SKINS, type HeroGender, type ThemeSkinId } from '../data/themes';
import {
  DIFFICULTY_LEVELS,
  GRADE_LEVELS,
  SKILL_FLOORS,
  TOWER_PROBLEM_TYPES,
  TOWER_ROOMS,
  type GradeLevelInfo,
  type SkillFloorInfo,
} from '../math/problems';
import { gameAudio } from '../services/audio';
import {
  cycleKnightTitle,
  getActiveTheme,
  getHeroGender,
  getKnightTitle,
  getSave,
  recordProgress,
  setActiveTheme,
  setHeroGender,
  unlockAllForDevMode,
} from '../services/storage';
import type {
  DifficultyId,
  EndingType,
  GameMode,
  GradeLevelId,
  SkillFloorId,
  SpeedrunVariant,
} from '../types';
import { syncGameState } from '../stateBridge';
import {
  createStyledKnightSprite,
  getHeroStaticKey,
  playKnightAnim,
  prewarmKnightAnims,
  queueThemeHeroPacks,
} from '../utils/knightAppearance';
import { bindMuteButtonWithDebugLongPress, isCompactMuteViewport } from '../utils/muteButtonHelper';
import { createFullscreenButton } from '../utils/fullscreenHelper';
import {
  ensureQuirkAndCelebrationTextures,
  playKnightTapQuirk,
  playStreakCelebration,
  type StreakCelebrationKind,
} from '../utils/quirksAndCelebrations';
import { triggerHeroPetTap } from '../utils/heroTrinket';
import {
  getThemeBgKey,
  queueCelebrationSprites,
  queueThemeBgAsset,
} from '../utils/themeWorldTextures';

interface ModeCardDef {
  mode: GameMode;
  title: string;
  subtitle: string;
  badge: string;
  accent: number;
  border: number;
}

const MODE_CARDS: ModeCardDef[] = [
  {
    mode: 'tower',
    title: 'Tower Climb',
    subtitle: '30-Room Grade Quest · 3 Bosses\nK–G8 · Squire / Knight / Champion',
    badge: 'STORY',
    accent: 0xffa726,
    border: 0x6d3b14,
  },
  {
    mode: 'skill',
    title: 'Skill Floors',
    subtitle: '20-Room Single-Skill Quest\n15 Math Types · Squire / Knight / Champion',
    badge: 'SKILLS',
    accent: 0x42a5f5,
    border: 0x1b4f72,
  },
  {
    mode: 'speedrun',
    title: 'Speed-Run',
    subtitle: 'Classic 60s or +3s Bonus!\nK–G8 · Squire / Knight / Champion',
    badge: 'TIMED',
    accent: 0xab47bc,
    border: 0x4a235a,
  },
];

interface SpeedrunOptionDef {
  variant: SpeedrunVariant;
  badge: string;
  title: string;
  subtitle: string;
  accent: number;
  border: number;
}

const SPEEDRUN_OPTIONS: readonly SpeedrunOptionDef[] = [
  {
    variant: 'classic',
    badge: '⏳ CLASSIC',
    title: 'Classic 60s',
    subtitle: 'Race the 60-second clock!\nEvery 3x streak adds +3s bonus.',
    accent: 0xab47bc,
    border: 0x4a235a,
  },
  {
    variant: 'time_bonus',
    badge: '⚡ +3s BONUS',
    title: 'Time Bonus (+3s)',
    subtitle: 'Every correct answer adds +3s!\nKeep solving to extend your run!',
    accent: 0x26a69a,
    border: 0x004d40,
  },
];

const PRACTICE_NOOK_IDX = 3;
const TREASURE_ROOM_IDX = 4;
const TOTAL_TITLE_OPTIONS = 5;

type TitleSubScreen = 'main' | 'tower_setup' | 'speedrun_setup' | 'theme_select' | 'skill' | 'practice';

interface VerticalScrollViewport {
  left: number;
  top: number;
  width: number;
  height: number;
  contentH: number;
  scrollY: number;
  maxScrollY: number;
  contentContainer: Phaser.GameObjects.Container;
  maskGfx: Phaser.GameObjects.Graphics;
  scrollbarGfx?: Phaser.GameObjects.Graphics;
  trackX: number;
  trackY: number;
  trackW: number;
  trackH: number;
  itemRects: { top: number; bottom: number }[];
}

interface HorizontalScrollViewport {
  left: number;
  top: number;
  width: number;
  height: number;
  contentW: number;
  scrollX: number;
  maxScrollX: number;
  contentContainer: Phaser.GameObjects.Container;
  maskGfx: Phaser.GameObjects.Graphics;
  scrollbarGfx?: Phaser.GameObjects.Graphics;
  trackX: number;
  trackY: number;
  trackW: number;
  trackH: number;
  itemRects: { left: number; right: number }[];
}

export class TitleScene extends Phaser.Scene {
  private bgTile!: Phaser.GameObjects.TileSprite;
  private knight!: Phaser.GameObjects.Sprite;
  private knightBase = { x: 0, y: 0, scale: 1 };
  private fxLayer!: Phaser.GameObjects.Container;
  private floatingGems: Phaser.GameObjects.Image[] = [];

  private uiRoot!: Phaser.GameObjects.Container;
  private subScreen: TitleSubScreen = 'main';
  private selectedModeIdx = 0; // 0..2 = Mode cards, 3 = Practice Nook, 4 = Treasure Room
  private selectedSkillIdx = 1; // 0..5 -> GRADE_LEVELS (K..G5), default G1
  private selectedSkillTypeIdx = 0; // 0..9 -> SKILL_FLOORS (Counting..Factoring), default Counting
  private selectedDifficultyIdx = 1; // 0 = Squire, 1 = Knight, 2 = Champion
  private selectedSpeedrunIdx = 0; // 0 = Classic 60s, 1 = Time Bonus (+3s)
  private speedrunFocusRow: 'mode' | 'grade' | 'difficulty' | 'start' = 'mode';
  private selectedThemeIdx = 0;
  private themeFocusRow: 'gender' | 'name' | 'themes' = 'themes';
  private selectedGenderIdx = 0;

  // Shared Picker focus row (used by Tower Climb, Skill Floors, and Practice Nook)
  private practiceFocusRow: 'skills' | 'topics' | 'tier' | 'start' = 'skills';
  private enabledTopicIds: Set<SkillFloorId> = new Set(TOWER_PROBLEM_TYPES.map((t) => t.id));
  private selectedTopicChipIdx = 0; // 0 = All, 1..10 = TOWER_PROBLEM_TYPES

  // Scrollable viewport states (Skill Floors vertical grid, Practice horizontal topic filter, and full-page menu scroll)
  private skillGridScroll?: VerticalScrollViewport;
  private pageScroll?: VerticalScrollViewport;
  private topicBarScroll?: HorizontalScrollViewport;
  private topicChipContainers: Phaser.GameObjects.Container[] = [];
  private topicStripBg?: Phaser.GameObjects.Graphics;
  private topicStripRect?: { x: number; y: number; w: number; h: number };
  private topicCountLabel?: Phaser.GameObjects.Text;
  private static readonly SCROLL_TAP_THRESHOLD_PX = 9;

  private activeScrollDrag?: {
    kind: 'skill_content' | 'skill_thumb' | 'page_content' | 'page_thumb' | 'topic_content' | 'topic_thumb';
    pointerId: number;
    startPointerX: number;
    startPointerY: number;
    lastPointerX: number;
    lastPointerY: number;
    totalTravel: number;
    startScroll: number;
    moved: boolean;
  };
  private pointerGesture?: {
    pointerId: number;
    downX: number;
    downY: number;
    lastX: number;
    lastY: number;
    totalTravel: number;
    uiGeneration: number;
  };
  private uiGeneration = 0;
  private suppressClickUntil = 0;

  private starting = false;

  private modeContainers: Phaser.GameObjects.Container[] = [];
  private speedrunContainers: Phaser.GameObjects.Container[] = [];
  private speedrunGradeContainers: Phaser.GameObjects.Container[] = [];
  private speedrunGradeStripBg?: Phaser.GameObjects.Graphics;
  private speedrunGradeStripRect?: { x: number; y: number; w: number; h: number };
  private themeContainers: Phaser.GameObjects.Container[] = [];
  private themeGenderContainers: Phaser.GameObjects.Container[] = [];
  private themeGenderStripBg?: Phaser.GameObjects.Graphics;
  private themeGenderStripRect?: { x: number; y: number; w: number; h: number };
  private themeNameStripBg?: Phaser.GameObjects.Graphics;
  private themeNameStripRect?: { x: number; y: number; w: number; h: number };
  private themeNamePill?: Phaser.GameObjects.Container;
  private themeNameLabel?: Phaser.GameObjects.Text;
  private practiceBtnContainer?: Phaser.GameObjects.Container;
  private treasureBtnContainer?: Phaser.GameObjects.Container;
  private skillContainers: Phaser.GameObjects.Container[] = [];
  private difficultyContainers: Phaser.GameObjects.Container[] = [];
  private practiceTierStripBg?: Phaser.GameObjects.Graphics;
  private practiceTierStripRect?: { x: number; y: number; w: number; h: number };
  private practiceStartBtn?: Phaser.GameObjects.Container;
  private hintText?: Phaser.GameObjects.Text;
  private muteBtnBg?: Phaser.GameObjects.Graphics;
  private muteBtnRect?: { x: number; y: number; w: number; h: number };
  private muteBtnText?: Phaser.GameObjects.Text;
  private onResizeBound?: (size: Phaser.Structs.Size) => void;
  private onHeroLoadCompleteBound?: () => void;

  // Secret Developer Mode overlay state
  private devModeOpen = false;
  private devModalLayer?: Phaser.GameObjects.Container;
  private devStatusText?: Phaser.GameObjects.Text;
  private devModalButtons: {
    x: number;
    y: number;
    row: number;
    container: Phaser.GameObjects.Container;
    glow: Phaser.GameObjects.Graphics;
    onClick: () => void;
  }[] = [];
  private devModalFocusIdx = 1;
  private devModalDownBtnIdx: number | null = null;
  private titleSecretTapCount = 0;
  private titleSecretLastTap = 0;

  constructor() {
    super({ key: 'TitleScene' });
  }

  init(): void {
    this.starting = false;
    this.devModeOpen = false;
    this.devModalButtons = [];
    this.devModalFocusIdx = 1;
    this.devModalDownBtnIdx = null;
    this.titleSecretTapCount = 0;
    this.titleSecretLastTap = 0;
    this.subScreen = 'main';
    this.selectedModeIdx = 0;
    this.selectedSkillIdx = 1;
    this.selectedSkillTypeIdx = 0;
    this.selectedTopicChipIdx = 0;
    this.enabledTopicIds = new Set(TOWER_PROBLEM_TYPES.map((t) => t.id));
    this.activeScrollDrag = undefined;
    this.pointerGesture = undefined;
    this.uiGeneration = 0;
    this.suppressClickUntil = 0;
    this.selectedSpeedrunIdx = 0;
    this.speedrunFocusRow = 'mode';
    const activeTheme = getActiveTheme();
    const tIdx = THEME_SKINS.findIndex((t) => t.id === activeTheme);
    this.selectedThemeIdx = tIdx >= 0 ? tIdx : 0;
    this.themeFocusRow = 'themes';
    this.selectedGenderIdx = getHeroGender() === 'girl' ? 1 : 0;
    this.selectedDifficultyIdx = 1;
    this.practiceFocusRow = 'skills';
  }

  preload(): void {
    const activeTheme = getActiveTheme();
    queueThemeBgAsset(this, activeTheme);
    queueThemeHeroPacks(this, activeTheme);
  }

  create(): void {
    const { width, height } = this.scale;
    ensureQuirkAndCelebrationTextures(this);

    const activeTheme = getActiveTheme();
    this.bgTile = this.add
      .tileSprite(0, 0, width, height, getThemeBgKey(this, activeTheme))
      .setOrigin(0, 0);
    this.updateBgScale(width, height);

    const veil = this.add.rectangle(0, 0, width, height, 0x1e1328, 0.22).setOrigin(0, 0);
    veil.setName('veil');

    // Animated Cardboard Hero wearing equipped Dress-Up Shop cosmetics & active Theme Skin!
    this.knight = createStyledKnightSprite(this, width * 0.16, height * 0.88, 'knight_idle');
    this.knight.setDepth(22);
    this.knight.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      if (this.starting || this.devModeOpen || this.time.now < this.suppressClickUntil) return;
      this.triggerKnightTap();
    });

    this.floatingGems = [];
    for (let i = 0; i < 4; i++) {
      const gem = this.add.image(0, 0, 'star_gem').setDepth(4).setAlpha(0.85);
      this.floatingGems.push(gem);
    }

    this.uiRoot = this.add.container(0, 0).setDepth(20);
    this.devModalLayer = this.add.container(0, 0).setDepth(60);
    this.fxLayer = this.add.container(0, 0).setDepth(80);
    this.rebuildUI();
    this.bindInput();
    // If the player returned to TitleScene while their finger/pointer is still pressed
    // (e.g. from a pointerdown button in another scene), ignore the lingering release.
    if (this.input.activePointer?.isDown) {
      this.suppressClickUntil = this.time.now + 260;
    }

    let lastResizeW = Math.round(this.scale.width);
    let lastResizeH = Math.round(this.scale.height);
    this.onResizeBound = () => {
      if (!this.scene.isActive()) return;
      const w = this.scale.width;
      const h = this.scale.height;
      const rw = Math.round(w);
      const rh = Math.round(h);
      if (rw === lastResizeW && rh === lastResizeH) return;
      lastResizeW = rw;
      lastResizeH = rh;
      this.updateBgScale(w, h);
      const v = this.children.getByName('veil') as Phaser.GameObjects.Rectangle | null;
      if (v) v.setSize(w, h);
      this.rebuildUI();
      if (this.devModeOpen) {
        this.rebuildDevModal(true);
      }
    };
    this.scale.on('resize', this.onResizeBound);
    const unsubMute = gameAudio.onMuteChange((muted) => {
      if (this.scene.isActive()) {
        this.updateMuteBtnLabel(muted);
      }
    });
    this.events.once('shutdown', () => {
      unsubMute();
      this.tweens.killAll();
      if (this.onHeroLoadCompleteBound) {
        this.load.off(Phaser.Loader.Events.COMPLETE, this.onHeroLoadCompleteBound);
        this.onHeroLoadCompleteBound = undefined;
      }
      this.activeScrollDrag = undefined;
      this.pointerGesture = undefined;
      if (this.skillGridScroll) {
        this.skillGridScroll.contentContainer?.clearMask(true);
        this.skillGridScroll.maskGfx?.destroy();
        this.skillGridScroll = undefined;
      }
      if (this.pageScroll) {
        this.pageScroll.contentContainer?.clearMask(true);
        this.pageScroll.maskGfx?.destroy();
        this.pageScroll = undefined;
      }
      if (this.topicBarScroll) {
        this.topicBarScroll.contentContainer?.clearMask(true);
        this.topicBarScroll.maskGfx?.destroy();
        this.topicBarScroll = undefined;
      }
      if (this.onResizeBound) {
        this.scale.off('resize', this.onResizeBound);
      }
    });

    gameAudio.startBgm();
    this.pushState();
  }

  public applyThemeLive(themeId: ThemeSkinId): void {
    setActiveTheme(themeId);
    const gender = getHeroGender();
    const idx = THEME_SKINS.findIndex((t) => t.id === themeId);
    if (idx >= 0) this.selectedThemeIdx = idx;
    if (!this.scene.isActive()) return;
    const queuedBg = queueThemeBgAsset(this, themeId);
    if (!queuedBg && this.bgTile?.active) {
      this.bgTile.setTexture(getThemeBgKey(this, themeId));
      this.updateBgScale(this.scale.width, this.scale.height);
    }
    this.syncKnightForThemeAndGender(themeId, gender, queuedBg);
    this.rebuildUI();
    this.pushState();
  }

  public applyHeroGenderLive(gender: HeroGender): void {
    setHeroGender(gender);
    this.selectedGenderIdx = gender === 'girl' ? 1 : 0;
    if (!this.scene.isActive()) return;
    const themeId = getActiveTheme();
    this.syncKnightForThemeAndGender(themeId, gender, false);
    this.rebuildUI();
    this.pushState();
  }

  private syncKnightForThemeAndGender(
    themeId: ThemeSkinId,
    gender: HeroGender,
    queuedBg = false,
  ): void {
    if (!this.knight?.active) return;
    const queuedHero = queueThemeHeroPacks(this, themeId, gender);
    if (queuedHero || queuedBg) {
      if (queuedHero) {
        const staticKey = getHeroStaticKey(themeId, gender);
        if (this.textures.exists(staticKey)) {
          this.knight.stop();
          this.knight.setTexture(staticKey).setOrigin(0.5, 1.0);
        }
      }
      if (this.onHeroLoadCompleteBound) {
        this.load.off(Phaser.Loader.Events.COMPLETE, this.onHeroLoadCompleteBound);
      }
      this.onHeroLoadCompleteBound = () => {
        this.onHeroLoadCompleteBound = undefined;
        if (!this.scene.isActive()) return;
        const curTheme = getActiveTheme();
        const curGender = getHeroGender();
        if (this.bgTile?.active && curTheme === themeId) {
          this.bgTile.setTexture(getThemeBgKey(this, themeId));
          this.updateBgScale(this.scale.width, this.scale.height);
        }
        if (this.knight?.active && curTheme === themeId && curGender === gender) {
          prewarmKnightAnims(this, themeId, gender);
          playKnightAnim(this, this.knight, 'knight_idle', false, 1, undefined, themeId, gender);
        }
      };
      this.load.once(Phaser.Loader.Events.COMPLETE, this.onHeroLoadCompleteBound);
      if (!this.load.isLoading()) {
        this.load.start();
      }
    } else {
      prewarmKnightAnims(this, themeId, gender);
      playKnightAnim(this, this.knight, 'knight_idle', false, 1, undefined, themeId, gender);
    }
  }

  private updateBgScale(w: number, h: number): void {
    const texKey = this.bgTile?.texture?.key || 'bg_castle';
    const tex = this.textures.get(texKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
    const srcH = (tex as HTMLImageElement)?.naturalHeight || tex?.height || 1024;
    const scale = h / srcH;
    this.bgTile.setSize(w, h);
    this.bgTile.setTileScale(scale, scale);
  }

  private bindInput(): void {
    this.input.keyboard?.on('keydown-LEFT', (ev: KeyboardEvent) => {
      if (this.devModeOpen) {
        ev.preventDefault();
        this.moveDevModalFocus(-1, false);
        return;
      }
      this.moveSelection(-1, false);
    });
    this.input.keyboard?.on('keydown-RIGHT', (ev: KeyboardEvent) => {
      if (this.devModeOpen) {
        ev.preventDefault();
        this.moveDevModalFocus(1, false);
        return;
      }
      this.moveSelection(1, false);
    });
    this.input.keyboard?.on('keydown-UP', (ev: KeyboardEvent) => {
      if (this.devModeOpen) {
        ev.preventDefault();
        this.moveDevModalFocus(-1, true);
        return;
      }
      this.moveSelection(-1, true);
    });
    this.input.keyboard?.on('keydown-DOWN', (ev: KeyboardEvent) => {
      if (this.devModeOpen) {
        ev.preventDefault();
        this.moveDevModalFocus(1, true);
        return;
      }
      this.moveSelection(1, true);
    });
    this.input.keyboard?.on('keydown-SPACE', (ev: KeyboardEvent) => {
      if (this.devModeOpen) {
        ev.preventDefault();
        this.activateDevModalFocus();
        return;
      }
      this.confirmSelection(false);
    });
    this.input.keyboard?.on('keydown-ENTER', (ev: KeyboardEvent) => {
      if (this.devModeOpen) {
        ev.preventDefault();
        this.activateDevModalFocus();
        return;
      }
      this.confirmSelection(true);
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.devModeOpen) {
        gameAudio.playMove();
        this.toggleDevMode(false);
        return;
      }
      if (this.subScreen !== 'main') {
        gameAudio.playMove();
        this.subScreen = 'main';
        this.rebuildUI();
        this.pushState();
      }
    });
    this.input.keyboard?.on('keydown-D', (ev: KeyboardEvent) => {
      if (this.starting || !ev.shiftKey) return;
      ev.preventDefault();
      gameAudio.playConfirm();
      this.toggleDevMode();
    });
    this.input.keyboard?.on('keydown-TAB', (ev: KeyboardEvent) => {
      if (this.starting) return;
      if (this.devModeOpen) {
        ev.preventDefault();
        this.moveDevModalFocus(ev.shiftKey ? -1 : 1, false);
        return;
      }
      if (this.subScreen === 'theme_select') {
        ev.preventDefault();
        gameAudio.playMove();
        const rows: readonly ('gender' | 'name' | 'themes')[] = ['gender', 'name', 'themes'];
        const curIdx = rows.indexOf(this.themeFocusRow);
        const step = ev.shiftKey ? -1 : 1;
        this.themeFocusRow = rows[(curIdx + step + rows.length) % rows.length];
        this.ensureActiveThemeFocusVisible();
        this.refreshSelectionVisuals();
        this.pushState();
        return;
      }
      if (this.subScreen === 'speedrun_setup') {
        ev.preventDefault();
        gameAudio.playMove();
        const rows: readonly ('mode' | 'grade' | 'difficulty' | 'start')[] = [
          'mode',
          'grade',
          'difficulty',
          'start',
        ];
        const curIdx = rows.indexOf(this.speedrunFocusRow);
        const step = ev.shiftKey ? -1 : 1;
        this.speedrunFocusRow = rows[(curIdx + step + rows.length) % rows.length];
        this.ensureActiveSpeedrunFocusVisible();
        this.refreshSelectionVisuals();
        this.pushState();
        return;
      }
      if (
        this.subScreen !== 'tower_setup' &&
        this.subScreen !== 'skill' &&
        this.subScreen !== 'practice'
      ) {
        return;
      }
      ev.preventDefault();
      gameAudio.playMove();
      const rows: readonly ('skills' | 'topics' | 'tier' | 'start')[] =
        this.subScreen === 'practice' ? ['skills', 'topics', 'tier', 'start'] : ['skills', 'tier', 'start'];
      const curIdx = rows.indexOf(this.practiceFocusRow);
      const step = ev.shiftKey ? -1 : 1;
      this.practiceFocusRow = rows[(curIdx + step + rows.length) % rows.length];
      if (this.practiceFocusRow === 'skills') {
        this.ensureSkillCardVisible(
          this.subScreen === 'skill' ? this.selectedSkillTypeIdx : this.selectedSkillIdx,
        );
      } else if (this.practiceFocusRow === 'topics') {
        this.ensureTopicChipVisible(this.selectedTopicChipIdx);
      }
      this.refreshSelectionVisuals();
      this.pushState();
    });
    const diffHotkeys: [string, number][] = [
      ['keydown-ONE', 0],
      ['keydown-TWO', 1],
      ['keydown-THREE', 2],
    ];
    for (const [evName, diffIdx] of diffHotkeys) {
      this.input.keyboard?.on(evName, () => {
        if (
          this.starting ||
          this.devModeOpen ||
          (this.subScreen !== 'practice' &&
            this.subScreen !== 'skill' &&
            this.subScreen !== 'tower_setup' &&
            this.subScreen !== 'speedrun_setup')
        ) {
          return;
        }
        gameAudio.playMove();
        this.selectedDifficultyIdx = diffIdx;
        this.refreshSelectionVisuals();
        this.pushState();
      });
    }
    this.input.keyboard?.on('keydown-T', () => {
      if (this.starting || this.devModeOpen) return;
      gameAudio.playConfirm();
      if (this.subScreen === 'theme_select') {
        this.subScreen = 'main';
      } else {
        this.subScreen = 'theme_select';
        this.themeFocusRow = 'themes';
        this.selectedGenderIdx = getHeroGender() === 'girl' ? 1 : 0;
      }
      this.rebuildUI();
      this.pushState();
    });

    // Mouse wheel scrolling for Skill Floors / Grade grids, full-page menu viewports, & Practice topic filter bar
    this.input.on(
      'wheel',
      (
        pointer: Phaser.Input.Pointer,
        _gos: Phaser.GameObjects.GameObject[],
        deltaX: number,
        deltaY: number,
      ) => {
        if (this.starting || this.devModeOpen) return;
        const hasCardGrid =
          this.subScreen === 'skill' ||
          this.subScreen === 'tower_setup' ||
          this.subScreen === 'practice';
        if (hasCardGrid && this.skillGridScroll && this.skillGridScroll.maxScrollY > 0) {
          const vp = this.skillGridScroll;
          if (
            pointer.x >= vp.left - 8 &&
            pointer.x <= vp.left + vp.width + 24 &&
            pointer.y >= vp.top - 6 &&
            pointer.y <= vp.top + vp.height + 6
          ) {
            this.setSkillGridScrollY(vp.scrollY + deltaY * 0.65);
            return;
          }
        }
        if (this.pageScroll && this.pageScroll.maxScrollY > 0) {
          const vp = this.pageScroll;
          if (
            pointer.x >= vp.left - 8 &&
            pointer.x <= vp.left + vp.width + 26 &&
            pointer.y >= vp.top - 6 &&
            pointer.y <= vp.top + vp.height + 6
          ) {
            this.setPageScrollY(vp.scrollY + deltaY * 0.65);
            return;
          }
        }
        if (
          this.subScreen === 'practice' &&
          this.topicBarScroll &&
          this.topicBarScroll.maxScrollX > 0
        ) {
          const vp = this.topicBarScroll;
          if (
            pointer.x >= vp.left - 8 &&
            pointer.x <= vp.left + vp.width + 8 &&
            pointer.y >= vp.top - 16 &&
            pointer.y <= vp.top + vp.height + 22
          ) {
            const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
            this.setTopicBarScrollX(vp.scrollX + delta * 0.75);
          }
        }
      },
    );

    // Touch / pointer drag scrolling for Skill Floors / Grade grids, full-page menu viewports, Practice Topic Filter bar, and scrollbar thumbs
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.starting || this.devModeOpen || this.time.now < this.suppressClickUntil) return;
      this.pointerGesture = {
        pointerId: pointer.id,
        downX: pointer.x,
        downY: pointer.y,
        lastX: pointer.x,
        lastY: pointer.y,
        totalTravel: 0,
        uiGeneration: this.uiGeneration,
      };
      const hasCardGrid =
        this.subScreen === 'skill' ||
        this.subScreen === 'tower_setup' ||
        this.subScreen === 'practice';
      if (hasCardGrid && this.skillGridScroll && this.skillGridScroll.maxScrollY > 0) {
        const vp = this.skillGridScroll;
        if (
          pointer.x >= vp.trackX - 8 &&
          pointer.x <= vp.trackX + vp.trackW + 10 &&
          pointer.y >= vp.trackY - 4 &&
          pointer.y <= vp.trackY + vp.trackH + 4
        ) {
          const ratio = Phaser.Math.Clamp((pointer.y - vp.trackY) / Math.max(1, vp.trackH), 0, 1);
          this.setSkillGridScrollY(ratio * vp.maxScrollY);
          this.activeScrollDrag = {
            kind: 'skill_thumb',
            pointerId: pointer.id,
            startPointerX: pointer.x,
            startPointerY: pointer.y,
            lastPointerX: pointer.x,
            lastPointerY: pointer.y,
            totalTravel: TitleScene.SCROLL_TAP_THRESHOLD_PX + 1,
            startScroll: vp.scrollY,
            moved: true,
          };
          return;
        }
        if (
          pointer.x >= vp.left &&
          pointer.x <= vp.left + vp.width &&
          pointer.y >= vp.top &&
          pointer.y <= vp.top + vp.height
        ) {
          this.activeScrollDrag = {
            kind: 'skill_content',
            pointerId: pointer.id,
            startPointerX: pointer.x,
            startPointerY: pointer.y,
            lastPointerX: pointer.x,
            lastPointerY: pointer.y,
            totalTravel: 0,
            startScroll: vp.scrollY,
            moved: false,
          };
          return;
        }
      }
      if (this.pageScroll && this.pageScroll.maxScrollY > 0) {
        const vp = this.pageScroll;
        if (
          pointer.x >= vp.trackX - 8 &&
          pointer.x <= vp.trackX + vp.trackW + 10 &&
          pointer.y >= vp.trackY - 4 &&
          pointer.y <= vp.trackY + vp.trackH + 4
        ) {
          const ratio = Phaser.Math.Clamp((pointer.y - vp.trackY) / Math.max(1, vp.trackH), 0, 1);
          this.setPageScrollY(ratio * vp.maxScrollY);
          this.activeScrollDrag = {
            kind: 'page_thumb',
            pointerId: pointer.id,
            startPointerX: pointer.x,
            startPointerY: pointer.y,
            lastPointerX: pointer.x,
            lastPointerY: pointer.y,
            totalTravel: TitleScene.SCROLL_TAP_THRESHOLD_PX + 1,
            startScroll: vp.scrollY,
            moved: true,
          };
          return;
        }
        if (
          pointer.x >= vp.left &&
          pointer.x <= vp.left + vp.width &&
          pointer.y >= vp.top &&
          pointer.y <= vp.top + vp.height
        ) {
          this.activeScrollDrag = {
            kind: 'page_content',
            pointerId: pointer.id,
            startPointerX: pointer.x,
            startPointerY: pointer.y,
            lastPointerX: pointer.x,
            lastPointerY: pointer.y,
            totalTravel: 0,
            startScroll: vp.scrollY,
            moved: false,
          };
          return;
        }
      }
      if (
        this.subScreen === 'practice' &&
        this.topicBarScroll &&
        this.topicBarScroll.maxScrollX > 0
      ) {
        const vp = this.topicBarScroll;
        if (
          pointer.x >= vp.trackX - 4 &&
          pointer.x <= vp.trackX + vp.trackW + 4 &&
          pointer.y >= vp.trackY - 6 &&
          pointer.y <= vp.trackY + vp.trackH + 10
        ) {
          const ratio = Phaser.Math.Clamp((pointer.x - vp.trackX) / Math.max(1, vp.trackW), 0, 1);
          this.setTopicBarScrollX(ratio * vp.maxScrollX);
          this.activeScrollDrag = {
            kind: 'topic_thumb',
            pointerId: pointer.id,
            startPointerX: pointer.x,
            startPointerY: pointer.y,
            lastPointerX: pointer.x,
            lastPointerY: pointer.y,
            totalTravel: TitleScene.SCROLL_TAP_THRESHOLD_PX + 1,
            startScroll: vp.scrollX,
            moved: true,
          };
          return;
        }
        if (
          pointer.x >= vp.left &&
          pointer.x <= vp.left + vp.width &&
          pointer.y >= vp.top &&
          pointer.y <= vp.top + vp.height
        ) {
          this.activeScrollDrag = {
            kind: 'topic_content',
            pointerId: pointer.id,
            startPointerX: pointer.x,
            startPointerY: pointer.y,
            lastPointerX: pointer.x,
            lastPointerY: pointer.y,
            totalTravel: 0,
            startScroll: vp.scrollX,
            moved: false,
          };
        }
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;
      if (this.pointerGesture && this.pointerGesture.pointerId === pointer.id) {
        const step = Math.hypot(pointer.x - this.pointerGesture.lastX, pointer.y - this.pointerGesture.lastY);
        this.pointerGesture.totalTravel += step;
        this.pointerGesture.lastX = pointer.x;
        this.pointerGesture.lastY = pointer.y;
      }
      const drag = this.activeScrollDrag;
      if (!drag || drag.pointerId !== pointer.id) return;
      const stepDist = Math.hypot(pointer.x - drag.lastPointerX, pointer.y - drag.lastPointerY);
      drag.totalTravel += stepDist;
      drag.lastPointerX = pointer.x;
      drag.lastPointerY = pointer.y;
      const netDist = Math.hypot(pointer.x - drag.startPointerX, pointer.y - drag.startPointerY);
      if (
        !drag.moved &&
        (drag.totalTravel > TitleScene.SCROLL_TAP_THRESHOLD_PX ||
          netDist > TitleScene.SCROLL_TAP_THRESHOLD_PX)
      ) {
        drag.moved = true;
      }

      if (drag.kind === 'skill_content' && this.skillGridScroll) {
        const dy = pointer.y - drag.startPointerY;
        if (drag.moved) {
          this.setSkillGridScrollY(drag.startScroll - dy);
        }
      } else if (drag.kind === 'skill_thumb' && this.skillGridScroll) {
        const vp = this.skillGridScroll;
        const dy = pointer.y - drag.startPointerY;
        const trackRatio = dy / Math.max(1, vp.trackH);
        this.setSkillGridScrollY(drag.startScroll + trackRatio * vp.maxScrollY);
      } else if (drag.kind === 'page_content' && this.pageScroll) {
        const dy = pointer.y - drag.startPointerY;
        if (drag.moved) {
          this.setPageScrollY(drag.startScroll - dy);
        }
      } else if (drag.kind === 'page_thumb' && this.pageScroll) {
        const vp = this.pageScroll;
        const dy = pointer.y - drag.startPointerY;
        const trackRatio = dy / Math.max(1, vp.trackH);
        this.setPageScrollY(drag.startScroll + trackRatio * vp.maxScrollY);
      } else if (drag.kind === 'topic_content' && this.topicBarScroll) {
        const dx = pointer.x - drag.startPointerX;
        if (drag.moved) {
          this.setTopicBarScrollX(drag.startScroll - dx);
        }
      } else if (drag.kind === 'topic_thumb' && this.topicBarScroll) {
        const vp = this.topicBarScroll;
        const dx = pointer.x - drag.startPointerX;
        const trackRatio = dx / Math.max(1, vp.trackW);
        this.setTopicBarScrollX(drag.startScroll + trackRatio * vp.maxScrollX);
      }
    });

    const finishScrollDrag = (pointer: Phaser.Input.Pointer) => {
      const dragMoved =
        this.activeScrollDrag &&
        this.activeScrollDrag.pointerId === pointer.id &&
        (this.activeScrollDrag.moved ||
          this.activeScrollDrag.totalTravel > TitleScene.SCROLL_TAP_THRESHOLD_PX);
      const gestureMoved =
        this.pointerGesture &&
        this.pointerGesture.pointerId === pointer.id &&
        this.pointerGesture.totalTravel > TitleScene.SCROLL_TAP_THRESHOLD_PX;
      if (dragMoved || gestureMoved) {
        this.suppressClickUntil = this.time.now + 120;
      }
      if (!this.activeScrollDrag || this.activeScrollDrag.pointerId === pointer.id) {
        this.activeScrollDrag = undefined;
      }
      if (!this.pointerGesture || this.pointerGesture.pointerId === pointer.id) {
        this.pointerGesture = undefined;
      }
    };
    this.input.on('pointerup', finishScrollDrag);
    this.input.on('pointerupoutside', finishScrollDrag);
  }

  private shouldSuppressScrollTap(pointer: Phaser.Input.Pointer): boolean {
    if (this.starting || this.devModeOpen || this.time.now < this.suppressClickUntil) return true;
    // Require a matching pointerdown that started on this exact UI view (blocks lingering
    // pointerup releases from closing Dev Mode, returning from another scene, or switching sub-screens).
    if (
      !this.pointerGesture ||
      this.pointerGesture.pointerId !== pointer.id ||
      this.pointerGesture.uiGeneration !== this.uiGeneration
    ) {
      return true;
    }
    const threshold = TitleScene.SCROLL_TAP_THRESHOLD_PX;
    if (this.activeScrollDrag && this.activeScrollDrag.pointerId === pointer.id) {
      if (this.activeScrollDrag.moved || this.activeScrollDrag.totalTravel > threshold) {
        return true;
      }
    }
    if (this.pointerGesture.totalTravel > threshold) {
      return true;
    }
    if (Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) > threshold) {
      return true;
    }
    return false;
  }

  private moveSelection(delta: number, isVertical: boolean): void {
    if (this.starting) return;
    gameAudio.playMove();

    if (this.subScreen === 'speedrun_setup') {
      if (isVertical) {
        const rows: readonly ('mode' | 'grade' | 'difficulty' | 'start')[] = [
          'mode',
          'grade',
          'difficulty',
          'start',
        ];
        const isPortrait = this.scale.height > this.scale.width * 1.05;
        if (isPortrait && this.speedrunFocusRow === 'mode') {
          const next = this.selectedSpeedrunIdx + delta;
          if (next < 0) {
            this.speedrunFocusRow = 'start';
          } else if (next >= SPEEDRUN_OPTIONS.length) {
            this.speedrunFocusRow = 'grade';
          } else {
            this.selectedSpeedrunIdx = next;
          }
        } else {
          const curIdx = rows.indexOf(this.speedrunFocusRow);
          this.speedrunFocusRow = rows[(curIdx + delta + rows.length) % rows.length];
        }
      } else {
        if (this.speedrunFocusRow === 'grade') {
          this.selectedSkillIdx =
            (this.selectedSkillIdx + delta + GRADE_LEVELS.length) % GRADE_LEVELS.length;
        } else if (this.speedrunFocusRow === 'difficulty') {
          this.selectedDifficultyIdx =
            (this.selectedDifficultyIdx + delta + DIFFICULTY_LEVELS.length) %
            DIFFICULTY_LEVELS.length;
        } else if (this.speedrunFocusRow === 'mode') {
          this.selectedSpeedrunIdx =
            (this.selectedSpeedrunIdx + delta + SPEEDRUN_OPTIONS.length) % SPEEDRUN_OPTIONS.length;
        }
      }
      this.ensureActiveSpeedrunFocusVisible();
      this.refreshSelectionVisuals();
      this.pushState();
      return;
    }

    if (this.subScreen === 'theme_select') {
      const isPortrait = this.scale.height > this.scale.width * 1.05;
      if (this.themeFocusRow === 'gender') {
        if (isVertical) {
          this.themeFocusRow = delta > 0 ? 'name' : 'themes';
        } else {
          this.selectedGenderIdx = (this.selectedGenderIdx + delta + 2) % 2;
        }
      } else if (this.themeFocusRow === 'name') {
        if (isVertical) {
          this.themeFocusRow = delta > 0 ? 'themes' : 'gender';
        } else {
          cycleKnightTitle(delta);
          gameAudio.playGem();
        }
      } else if (isVertical) {
        const step = isPortrait ? delta * 2 : delta * 3;
        const next = this.selectedThemeIdx + step;
        if (next < 0) {
          this.themeFocusRow = 'name';
        } else if (next >= THEME_SKINS.length) {
          this.themeFocusRow = 'gender';
        } else {
          this.selectedThemeIdx = next;
        }
      } else {
        this.selectedThemeIdx =
          (this.selectedThemeIdx + delta + THEME_SKINS.length) % THEME_SKINS.length;
      }
      this.ensureActiveThemeFocusVisible();
      this.refreshSelectionVisuals();
      this.pushState();
      return;
    }

    if (
      this.subScreen === 'tower_setup' ||
      this.subScreen === 'skill' ||
      this.subScreen === 'practice'
    ) {
      const isPortrait = this.scale.height > this.scale.width * 1.05;
      const isSkillTypes = this.subScreen === 'skill';
      const hasTopicFilter = this.subScreen === 'practice';
      const itemCount = isSkillTypes ? SKILL_FLOORS.length : GRADE_LEVELS.length;
      const cols = isPortrait ? 2 : isSkillTypes ? 4 : 3;
      const curIdx = isSkillTypes ? this.selectedSkillTypeIdx : this.selectedSkillIdx;
      const chipCount = TOWER_PROBLEM_TYPES.length + 1;

      if (isVertical) {
        if (this.practiceFocusRow === 'skills') {
          const next = curIdx + delta * cols;
          if (next >= itemCount) {
            this.practiceFocusRow = hasTopicFilter ? 'topics' : 'tier';
          } else if (next < 0) {
            this.practiceFocusRow = 'start';
          } else if (isSkillTypes) {
            this.selectedSkillTypeIdx = next;
          } else {
            this.selectedSkillIdx = next;
          }
        } else if (this.practiceFocusRow === 'topics') {
          this.practiceFocusRow = delta > 0 ? 'tier' : 'skills';
        } else if (this.practiceFocusRow === 'tier') {
          this.practiceFocusRow = delta > 0 ? 'start' : hasTopicFilter ? 'topics' : 'skills';
        } else {
          this.practiceFocusRow = delta > 0 ? 'skills' : 'tier';
        }
      } else {
        if (this.practiceFocusRow === 'skills') {
          const next = (curIdx + delta + itemCount) % itemCount;
          if (isSkillTypes) this.selectedSkillTypeIdx = next;
          else this.selectedSkillIdx = next;
        } else if (hasTopicFilter && this.practiceFocusRow === 'topics') {
          this.selectedTopicChipIdx = (this.selectedTopicChipIdx + delta + chipCount) % chipCount;
        } else if (this.practiceFocusRow === 'tier') {
          this.selectedDifficultyIdx =
            (this.selectedDifficultyIdx + delta + DIFFICULTY_LEVELS.length) % DIFFICULTY_LEVELS.length;
        }
      }
      if (this.practiceFocusRow === 'skills') {
        this.ensureSkillCardVisible(isSkillTypes ? this.selectedSkillTypeIdx : this.selectedSkillIdx);
      } else if (hasTopicFilter && this.practiceFocusRow === 'topics') {
        this.ensureTopicChipVisible(this.selectedTopicChipIdx);
      }
      this.refreshSelectionVisuals();
      this.pushState();
      return;
    }

    // Main title screen (0..2 top mode cards, 3 = Practice Nook, 4 = Treasure Room)
    const isPortrait = this.scale.height > this.scale.width * 1.05;
    if (!isPortrait && isVertical) {
      if (this.selectedModeIdx < 3) {
        this.selectedModeIdx = this.selectedModeIdx === 0 ? PRACTICE_NOOK_IDX : TREASURE_ROOM_IDX;
      } else {
        this.selectedModeIdx = this.selectedModeIdx === PRACTICE_NOOK_IDX ? 0 : 2;
      }
    } else {
      this.selectedModeIdx = (this.selectedModeIdx + delta + TOTAL_TITLE_OPTIONS) % TOTAL_TITLE_OPTIONS;
    }
    this.ensurePageItemVisible(this.selectedModeIdx);
    this.refreshSelectionVisuals();
    this.pushState();
  }

  private confirmSelection(isEnterKey = false): void {
    if (this.starting) return;
    const chosenGrade = (GRADE_LEVELS[this.selectedSkillIdx]?.id ?? 1) as GradeLevelId;
    const chosenSkill = (SKILL_FLOORS[this.selectedSkillTypeIdx]?.id ?? 'addition') as SkillFloorId;
    const chosenDiff = (DIFFICULTY_LEVELS[this.selectedDifficultyIdx]?.id ?? 'knight') as DifficultyId;

    if (this.subScreen === 'tower_setup') {
      if (this.practiceFocusRow === 'skills' && !isEnterKey) {
        this.practiceFocusRow = 'tier';
        this.refreshSelectionVisuals();
        this.pushState();
        return;
      }
      gameAudio.playConfirm();
      this.launchMode(
        'tower',
        'addition',
        null,
        undefined,
        'classic',
        undefined,
        chosenGrade,
        chosenDiff,
      );
      return;
    }

    if (this.subScreen === 'speedrun_setup') {
      const opt = SPEEDRUN_OPTIONS[this.selectedSpeedrunIdx] ?? SPEEDRUN_OPTIONS[0];
      gameAudio.playConfirm();
      this.launchMode('speedrun', 'addition', null, undefined, opt.variant, undefined, chosenGrade, chosenDiff);
      return;
    }

    if (this.subScreen === 'theme_select') {
      if (this.themeFocusRow === 'gender') {
        const chosenGender: HeroGender = this.selectedGenderIdx === 1 ? 'girl' : 'boy';
        gameAudio.playGem();
        this.applyHeroGenderLive(chosenGender);
        return;
      }
      if (this.themeFocusRow === 'name') {
        cycleKnightTitle(1);
        gameAudio.playGem();
        this.refreshSelectionVisuals();
        this.pushState();
        return;
      }
      const theme = THEME_SKINS[this.selectedThemeIdx] ?? THEME_SKINS[0];
      gameAudio.playGem();
      this.applyThemeLive(theme.id);
      return;
    }

    gameAudio.playConfirm();

    if (this.subScreen === 'skill') {
      if (this.practiceFocusRow === 'skills' && !isEnterKey) {
        this.practiceFocusRow = 'tier';
        this.refreshSelectionVisuals();
        this.pushState();
        return;
      }
      this.launchMode('skill', chosenSkill, null, undefined, 'classic', undefined, chosenGrade, chosenDiff);
      return;
    }

    if (this.subScreen === 'practice') {
      if (this.practiceFocusRow === 'topics' && !isEnterKey) {
        this.toggleTopicChip(this.selectedTopicChipIdx);
        return;
      }
      if (this.practiceFocusRow === 'skills' && !isEnterKey) {
        this.practiceFocusRow = 'tier';
        this.refreshSelectionVisuals();
        this.pushState();
        return;
      }
      this.launchMode(
        'practice',
        'addition',
        null,
        this.getEnabledSkillsForLaunch(),
        'classic',
        undefined,
        chosenGrade,
        chosenDiff,
      );
      return;
    }

    if (this.selectedModeIdx === PRACTICE_NOOK_IDX) {
      this.suppressClickUntil = this.time.now + 220;
      this.subScreen = 'practice';
      this.practiceFocusRow = 'skills';
      this.rebuildUI();
      this.pushState();
      return;
    }

    if (this.selectedModeIdx === TREASURE_ROOM_IDX) {
      this.openTreasureRoom();
      return;
    }

    const card = MODE_CARDS[this.selectedModeIdx];
    if (card.mode === 'tower') {
      this.suppressClickUntil = this.time.now + 220;
      this.subScreen = 'tower_setup';
      this.practiceFocusRow = 'skills';
      this.rebuildUI();
      this.pushState();
    } else if (card.mode === 'skill') {
      this.suppressClickUntil = this.time.now + 220;
      this.subScreen = 'skill';
      this.practiceFocusRow = 'skills';
      this.rebuildUI();
      this.pushState();
    } else if (card.mode === 'speedrun') {
      this.suppressClickUntil = this.time.now + 220;
      this.subScreen = 'speedrun_setup';
      this.speedrunFocusRow = 'mode';
      this.rebuildUI();
      this.pushState();
    } else {
      this.launchMode(card.mode, 'addition', null, undefined, 'classic', undefined, chosenGrade, chosenDiff);
    }
  }

  public openTreasureRoom(tab: 'collection' | 'shop' | 'leaderboard' = 'collection'): void {
    if (this.starting) return;
    this.starting = true;
    gameAudio.startBgm();
    this.scene.start('TreasureRoomScene', { tab });
  }

  public openStickerAlbum(): void {
    if (this.starting) return;
    this.starting = true;
    gameAudio.startBgm();
    this.scene.start('StickerAlbumScene', { returnTo: 'title' });
  }

  private launchMode(
    mode: GameMode,
    skillFloor: SkillFloorId = 'addition',
    lockedTier: number | null = null,
    enabledSkills?: SkillFloorId[],
    speedrunVariant: SpeedrunVariant = 'classic',
    enabledGrades?: number[],
    gradeLevel?: GradeLevelId,
    difficulty?: DifficultyId,
  ): void {
    if (this.starting) return;
    this.starting = true;
    gameAudio.startBgm();
    this.scene.start('GameScene', {
      mode,
      skillFloor,
      lockedTier,
      enabledSkills,
      speedrunVariant,
      enabledGrades,
      gradeLevel: gradeLevel ?? ((GRADE_LEVELS[this.selectedSkillIdx]?.id ?? 1) as GradeLevelId),
      difficulty: difficulty ?? ((DIFFICULTY_LEVELS[this.selectedDifficultyIdx]?.id ?? 'knight') as DifficultyId),
    });
  }

  private updateMuteBtnLabel(muted = gameAudio.isMuted()): void {
    if (this.muteBtnBg && this.muteBtnRect) {
      const { x, y, w, h } = this.muteBtnRect;
      this.muteBtnBg.clear();
      this.muteBtnBg.fillStyle(muted ? 0x632228 : 0x4a2e19, muted ? 0.96 : 0.92);
      this.muteBtnBg.fillRoundedRect(x - w / 2, y - h / 2, w, h, 14);
      this.muteBtnBg.lineStyle(2.5, muted ? 0xff7b72 : 0xffd54f, 1);
      this.muteBtnBg.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 14);
    }
    if (!this.muteBtnText) return;
    const useIconMute = isCompactMuteViewport(this.scale.width, this.scale.height);
    this.muteBtnText.setText(
      useIconMute ? (muted ? '🔇' : '🔊') : muted ? '🔇 Muted (S)' : '🔊 Sound (S)',
    );
  }

  private toggleMute(): void {
    const muted = gameAudio.toggleMute();
    recordProgress({ muted });
    this.updateMuteBtnLabel(muted);
  }

  public triggerKnightTap(): boolean {
    return playKnightTapQuirk(this, this.knight, this.fxLayer, {
      canTrigger: () => !this.starting && this.knight.visible,
      getBaseTransform: () => ({ ...this.knightBase }),
      onCompleteReturnToIdle: () => !this.starting,
      fxDepth: 28,
    });
  }

  public triggerPetTap(): boolean {
    if (this.starting || !this.knight?.visible) return false;
    return triggerHeroPetTap(this.knight);
  }

  private rebuildUI(): void {
    if (this.skillGridScroll) {
      this.skillGridScroll.contentContainer.clearMask(true);
      this.skillGridScroll.maskGfx.destroy();
      this.skillGridScroll = undefined;
    }
    if (this.pageScroll) {
      this.pageScroll.contentContainer.clearMask(true);
      this.pageScroll.maskGfx.destroy();
      this.pageScroll = undefined;
    }
    if (this.topicBarScroll) {
      this.topicBarScroll.contentContainer.clearMask(true);
      this.topicBarScroll.maskGfx.destroy();
      this.topicBarScroll = undefined;
    }
    this.topicChipContainers = [];
    this.topicStripBg = undefined;
    this.topicStripRect = undefined;
    this.topicCountLabel = undefined;
    this.activeScrollDrag = undefined;
    this.pointerGesture = undefined;
    this.uiGeneration += 1;

    this.uiRoot.removeAll(true);
    this.modeContainers = [];
    this.speedrunContainers = [];
    this.speedrunGradeContainers = [];
    this.speedrunGradeStripBg = undefined;
    this.speedrunGradeStripRect = undefined;
    this.themeContainers = [];
    this.themeGenderContainers = [];
    this.themeGenderStripBg = undefined;
    this.themeGenderStripRect = undefined;
    this.themeNameStripBg = undefined;
    this.themeNameStripRect = undefined;
    this.themeNamePill = undefined;
    this.themeNameLabel = undefined;
    this.practiceBtnContainer = undefined;
    this.treasureBtnContainer = undefined;
    this.skillContainers = [];
    this.difficultyContainers = [];
    this.practiceTierStripBg = undefined;
    this.practiceTierStripRect = undefined;
    this.practiceStartBtn = undefined;
    this.hintText = undefined;
    this.muteBtnBg = undefined;
    this.muteBtnRect = undefined;

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const isShortLandscape = !isPortrait && h < 500;
    const isCompact = w < 700 || h < 480;
    const useIconMute = isCompactMuteViewport(w, h);
    const save = getSave();
    const activeThemeDef = getThemeSkinDef(save.activeTheme);

    // Position Cardboard Hero nicely on the wooden floor
    const floorY = isPortrait ? h * 0.955 : isShortLandscape ? h * 0.92 : h * 0.91;
    const knightScale = isPortrait
      ? Phaser.Math.Clamp(h / 1150, 0.46, 0.64)
      : isShortLandscape
        ? Phaser.Math.Clamp(h / 820, 0.42, 0.54)
        : Phaser.Math.Clamp(h / 720, 0.56, 1.02);
    const knightX = isPortrait
      ? w * 0.14
      : isShortLandscape
        ? Math.max(46, Math.min(68, w * 0.068))
        : w * 0.085;
    this.knightBase = { x: knightX, y: floorY, scale: knightScale };
    if (!this.knight.getData('tapBusy')) {
      this.knight.setPosition(knightX, floorY);
      this.knight.setScale(knightScale);
      this.knight.setAngle(0);
    }
    this.knight.setDepth(22);
    this.knight.setVisible(this.subScreen === 'main' || this.subScreen === 'theme_select' || !isPortrait);

    const gemPositions = [
      [w * 0.08, h * 0.25],
      [w * 0.91, h * 0.24],
      [w * 0.87, h * 0.78],
      [w * 0.25, h * 0.78],
    ];
    const gemScale = Phaser.Math.Clamp(Math.min(w, h) / 2600, 0.14, 0.26);
    this.floatingGems.forEach((g, idx) => {
      g.setPosition(gemPositions[idx][0], gemPositions[idx][1]);
      g.setScale(gemScale);
    });

    // Top-right HUD pills: Sound & Fullscreen
    const topY = isShortLandscape ? 22 : Math.max(24, h * 0.055);
    const pillH = isShortLandscape ? 34 : 38;
    const fsW = useIconMute ? 38 : 42;
    const muteW = useIconMute ? 40 : 124;
    const topRightGap = useIconMute ? 6 : 10;
    const leftMargin = isPortrait ? 12 : 16;
    const rightMargin = isPortrait ? 12 : 16;
    const fsX = w - rightMargin - fsW / 2;
    const muteX = fsX - fsW / 2 - topRightGap - muteW / 2;

    // Top-left cluster: Back button on sub-screens, followed by Theme switcher pill
    let topLeftCursor = leftMargin;
    if (this.subScreen !== 'main') {
      const backW = isPortrait ? 78 : useIconMute ? 84 : 124;
      const backX = topLeftCursor + backW / 2;
      const backBg = this.add.graphics();
      backBg.fillStyle(0x6d4c41, 0.95);
      backBg.fillRoundedRect(backX - backW / 2, topY - pillH / 2, backW, pillH, 14);
      backBg.lineStyle(2.5, 0xffd54f, 1);
      backBg.strokeRoundedRect(backX - backW / 2, topY - pillH / 2, backW, pillH, 14);
      this.uiRoot.add(backBg);

      this.uiRoot.add(
        this.add
          .text(backX, topY, isPortrait || useIconMute ? '← Back' : '← Back (ESC)', {
            fontFamily: '"Varela Round", sans-serif',
            fontSize: '14px',
            color: '#fff8e1',
          })
          .setOrigin(0.5),
      );
      this.uiRoot.add(
        this.add
          .zone(backX, topY, Math.max(backW, 44), Math.max(pillH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
            if (this.starting || this.devModeOpen || this.time.now < this.suppressClickUntil) return;
            ev.stopPropagation();
            gameAudio.playMove();
            this.suppressClickUntil = this.time.now + 220;
            this.subScreen = 'main';
            this.rebuildUI();
            this.pushState();
          }),
      );
      topLeftCursor += backW + (isPortrait ? 6 : 10);
    }

    if (this.subScreen !== 'theme_select') {
      const themeW =
        this.subScreen === 'main'
          ? isPortrait
            ? 92
            : isCompact
              ? 116
              : 158
          : isPortrait
            ? 82
            : isCompact
              ? 108
              : 148;
      const themeX = topLeftCursor + themeW / 2;
      const themeBg = this.add.graphics();
      themeBg.fillStyle(activeThemeDef.border, 0.94);
      themeBg.fillRoundedRect(themeX - themeW / 2, topY - pillH / 2, themeW, pillH, 14);
      themeBg.lineStyle(2.5, activeThemeDef.accent, 1);
      themeBg.strokeRoundedRect(themeX - themeW / 2, topY - pillH / 2, themeW, pillH, 14);
      this.uiRoot.add(themeBg);

      const themeLabel = isPortrait
        ? `${activeThemeDef.icon} Theme`
        : useIconMute
          ? `${activeThemeDef.icon} ${activeThemeDef.shortName}`
          : `${activeThemeDef.icon} ${activeThemeDef.shortName} (T)`;
      const themeTxt = this.add
        .text(themeX, topY, themeLabel, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '13px' : '15px',
          color: '#fff8e1',
        })
        .setOrigin(0.5);
      if (themeTxt.width > themeW - 12) themeTxt.setScale((themeW - 12) / themeTxt.width);
      this.uiRoot.add(themeTxt);

      this.uiRoot.add(
        this.add
          .zone(themeX, topY, Math.max(themeW, 44), Math.max(pillH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
            if (this.starting || this.devModeOpen || this.time.now < this.suppressClickUntil) return;
            ev.stopPropagation();
            gameAudio.playConfirm();
            this.suppressClickUntil = this.time.now + 220;
            this.subScreen = 'theme_select';
            this.themeFocusRow = 'themes';
            this.selectedGenderIdx = getHeroGender() === 'girl' ? 1 : 0;
            this.rebuildUI();
            this.pushState();
          }),
      );
    }

    // Fullscreen toggle button (top-right corner)
    createFullscreenButton(this, {
      x: fsX,
      y: topY,
      w: fsW,
      h: pillH,
      radius: 14,
      hitW: Math.min(44, fsW + topRightGap),
      hitH: 44,
      container: this.uiRoot,
    });

    this.muteBtnBg = this.add.graphics();
    this.muteBtnRect = { x: muteX, y: topY, w: muteW, h: pillH };
    this.uiRoot.add(this.muteBtnBg);

    this.muteBtnText = this.add
      .text(muteX, topY, '', {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: useIconMute ? '18px' : '14.5px',
        color: '#fff6dc',
      })
      .setOrigin(0.5);
    this.uiRoot.add(this.muteBtnText);
    this.updateMuteBtnLabel(gameAudio.isMuted());

    this.uiRoot.add(
      bindMuteButtonWithDebugLongPress(
        this,
        this.add.zone(muteX, topY, Math.max(muteW, 42), Math.max(pillH, 44)),
        () => this.toggleMute(),
      ),
    );

    // Title Banner (on short mobile landscape setup screens, tuck single-line title cleanly between top pills)
    const isSetupShortLandscape = isShortLandscape && this.subScreen !== 'main';
    const setupTitleTuckMinW = this.subScreen === 'theme_select' ? 660 : 800;
    const titleY = isPortrait
      ? h * 0.135
      : isSetupShortLandscape
        ? w < setupTitleTuckMinW
          ? 52
          : 30
        : isShortLandscape
          ? Math.max(66, h * 0.17)
          : isCompact
            ? Math.max(82, h * 0.21)
            : h * 0.155;
    const titleSize = isPortrait
      ? Math.min(32, Math.max(22, Math.floor(w * 0.068)))
      : isSetupShortLandscape
        ? Math.min(26, Math.max(20, Math.floor(w * 0.03)))
        : isCompact
          ? Math.min(34, Math.max(24, Math.floor(w * 0.036)))
          : Math.min(50, Math.max(26, Math.floor(w * 0.04)));

    const titleCopy =
      this.subScreen === 'tower_setup'
        ? 'Tower Climb Setup'
        : this.subScreen === 'speedrun_setup'
          ? 'Speed-Run Challenge'
          : this.subScreen === 'theme_select'
            ? 'World Theme & Skins'
            : this.subScreen === 'skill'
              ? 'Skill Floors Setup'
              : this.subScreen === 'practice'
                ? "Gargoyle's Practice Nook"
                : "Cardboard Knight's\nMath Quest";

    const titleText = this.add
      .text(w / 2, titleY, titleCopy, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: `${titleSize}px`,
        color: '#fff4c2',
        stroke: '#5a3114',
        strokeThickness: Math.max(5, Math.round(titleSize * 0.18)),
        align: 'center',
        lineSpacing: -4,
      })
      .setOrigin(0.5);
    if (this.subScreen === 'main') {
      titleText.setInteractive({ useHandCursor: false }).on('pointerdown', () => {
        if (this.starting || this.devModeOpen || this.time.now < this.suppressClickUntil) return;
        const now = this.time.now;
        if (now - this.titleSecretLastTap > 2500) {
          this.titleSecretTapCount = 1;
        } else {
          this.titleSecretTapCount += 1;
        }
        this.titleSecretLastTap = now;
        if (this.titleSecretTapCount >= 5) {
          this.titleSecretTapCount = 0;
          gameAudio.playConfirm();
          this.toggleDevMode();
        }
      });
    }
    this.uiRoot.add(titleText);

    const subtitleY = titleY + titleText.height / 2 + (isSetupShortLandscape ? 11 : isCompact ? 10 : 12);
    const subtitleCopy =
      this.subScreen === 'tower_setup'
        ? 'Pick a Grade (K–G8) & Difficulty Rank · 30 Rooms Mixing All Grade Math & 3 Bosses!'
        : this.subScreen === 'speedrun_setup'
          ? 'Choose Classic 60s or Time Bonus (+3s per correct answer)!'
          : this.subScreen === 'theme_select'
            ? 'Pick a Storybook Hero & World — Changes Hero, Castle Halls & Doors!'
            : this.subScreen === 'skill'
              ? 'Pick ONE Math Type & Difficulty Rank · 20 Rooms Focused on That Skill!'
              : this.subScreen === 'practice'
                ? 'Untimed & Pressure-Free · Press H Anytime for a Friendly Gargoyle Hint!'
                : `A Storybook Math Adventure  •  ${activeThemeDef.icon} ${activeThemeDef.worldName}`;

    const subText = this.add
      .text(w / 2, subtitleY, subtitleCopy, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: `${isPortrait ? 12.5 : isSetupShortLandscape ? 12.5 : isCompact ? 13.5 : 16}px`,
        color: '#fff8e1',
        backgroundColor: '#5c381fdd',
        padding: { x: 12, y: isSetupShortLandscape ? 3 : 5 },
      })
      .setOrigin(0.5);
    if (subText.width > w - 24) subText.setScale((w - 24) / subText.width);
    this.uiRoot.add(subText);

    const subTopGap = isSetupShortLandscape ? 16 : 22;
    if (this.subScreen === 'tower_setup') {
      this.buildTowerSetup(w, h, subtitleY + subTopGap, isPortrait, isCompact);
    } else if (this.subScreen === 'speedrun_setup') {
      this.buildSpeedrunSetup(w, h, subtitleY + subTopGap, isPortrait, isCompact);
    } else if (this.subScreen === 'theme_select') {
      this.buildThemePicker(w, h, subtitleY + subTopGap, isPortrait, isCompact);
    } else if (this.subScreen === 'skill') {
      this.buildSkillPicker(w, h, subtitleY + subTopGap, isPortrait, isCompact);
    } else if (this.subScreen === 'practice') {
      this.buildPracticePicker(w, h, subtitleY + subTopGap, isPortrait, isCompact);
    } else {
      this.buildModeCards(w, h, subtitleY + (isShortLandscape ? 14 : 24), isPortrait, isCompact);
    }

    // Bottom control hint bar (device-aware)
    const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    const hintMsg =
      this.subScreen === 'tower_setup'
        ? isCoarse
          ? 'Pick a Grade (K–G8) & Rank, then tap Start 30-Room Climb!'
          : '← → ↑ ↓ Pick Grade & Rank  •  SPACE Start Climb  •  1-3 Quick Rank  •  ESC Back'
        : this.subScreen === 'speedrun_setup'
          ? isCoarse
            ? 'Pick Mode, Grade & Rank, then tap Start Speed-Run!'
            : '← → Pick Mode  •  TAB / ↑ ↓ Grade & Rank  •  SPACE / ENTER Start  •  ESC Back'
          : this.subScreen === 'theme_select'
            ? isCoarse
              ? 'Tap Hero Style, Hero Name, or any Theme Skin to apply right away!'
              : '← → ↑ ↓ Navigate  •  TAB Style/Name/Themes  •  SPACE Select  •  ESC Back'
            : this.subScreen === 'skill'
              ? isCoarse
                ? 'Pick a Math Type & Rank, then tap Start 20 Rooms!'
                : '← → ↑ ↓ Pick Skill & Rank  •  SPACE Start  •  1-3 Quick Rank  •  ESC Back'
              : this.subScreen === 'practice'
                ? isCoarse
                  ? 'Pick a Grade & Rank, then tap Start Practice!'
                  : '← → ↑ ↓ Pick Grade & Rank  •  SPACE Start Practice  •  1-3 Quick Rank  •  ESC Back'
                : isCoarse
                  ? 'Tap a Quest Card, 🎨 Theme, Practice Nook, or Treasure Room!'
                  : '← → ↑ ↓ Choose Mode  •  SPACE Start  •  T Themes  •  G Hero  •  S Sound  •  F Fullscreen';

    const hintY = isShortLandscape ? h - 13 : h - 18;
    const hintText = this.add
      .text(w / 2, hintY, hintMsg, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: `${isPortrait ? 11.5 : isShortLandscape ? 12 : 13.5}px`,
        color: '#fff8e1',
        backgroundColor: '#3a2214cc',
        padding: { x: 14, y: isShortLandscape ? 3 : 4 },
      })
      .setOrigin(0.5);
    if (hintText.width > w - 16) hintText.setScale((w - 16) / hintText.width);
    this.hintText = hintText;
    this.uiRoot.add(hintText);

    this.refreshSelectionVisuals();
    if (this.devModeOpen) {
      this.rebuildDevModal();
    }
  }

  private setPageScrollY(nextY: number): void {
    const vp = this.pageScroll;
    if (!vp) return;
    vp.scrollY = Phaser.Math.Clamp(nextY, 0, vp.maxScrollY);
    vp.contentContainer.y = -vp.scrollY;
    this.drawPageScrollbar();
  }

  private drawVerticalScrollbar(vp?: {
    scrollbarGfx?: Phaser.GameObjects.Graphics;
    maxScrollY: number;
    trackX: number;
    trackY: number;
    trackW: number;
    trackH: number;
    height: number;
    contentH: number;
    scrollY: number;
  }): void {
    if (!vp || !vp.scrollbarGfx || vp.maxScrollY <= 0) return;
    const g = vp.scrollbarGfx;
    g.clear();
    g.fillStyle(0x3a2416, 0.72);
    g.fillRoundedRect(vp.trackX, vp.trackY, vp.trackW, vp.trackH, 5);
    g.lineStyle(1.5, 0x8d5524, 0.9);
    g.strokeRoundedRect(vp.trackX, vp.trackY, vp.trackW, vp.trackH, 5);
    const thumbH = Math.max(26, Math.round((vp.height / vp.contentH) * vp.trackH));
    const ratio = vp.maxScrollY > 0 ? vp.scrollY / vp.maxScrollY : 0;
    const thumbY = vp.trackY + ratio * (vp.trackH - thumbH);
    g.fillStyle(0xffca28, 0.98);
    g.fillRoundedRect(vp.trackX + 1.5, thumbY + 1, vp.trackW - 3, thumbH - 2, 4);
    g.lineStyle(1.5, 0x5a3114, 0.95);
    g.strokeRoundedRect(vp.trackX + 1.5, thumbY + 1, vp.trackW - 3, thumbH - 2, 4);
  }

  private drawPageScrollbar(): void {
    this.drawVerticalScrollbar(this.pageScroll);
  }

  private ensurePageItemVisible(idx: number): void {
    const vp = this.pageScroll;
    if (!vp || vp.maxScrollY <= 0) return;
    const rect = vp.itemRects[idx];
    if (!rect) return;
    const pad = 8;
    if (rect.top - pad < vp.scrollY) {
      this.setPageScrollY(rect.top - pad);
    } else if (rect.bottom + pad > vp.scrollY + vp.height) {
      this.setPageScrollY(rect.bottom + pad - vp.height);
    }
  }

  private ensureActiveSpeedrunFocusVisible(): void {
    const rowMap: Record<'mode' | 'grade' | 'difficulty' | 'start', number> = {
      mode: 0,
      grade: 1,
      difficulty: 2,
      start: 3,
    };
    this.ensurePageItemVisible(rowMap[this.speedrunFocusRow] ?? 0);
  }

  private ensureActiveThemeFocusVisible(): void {
    if (this.themeFocusRow === 'gender') {
      this.ensurePageItemVisible(0);
    } else if (this.themeFocusRow === 'name') {
      this.ensurePageItemVisible(1);
    } else {
      this.ensurePageItemVisible(2 + this.selectedThemeIdx);
    }
  }

  private attachPageScrollViewport(opts: {
    viewLeft: number;
    topBound: number;
    gridW: number;
    viewH: number;
    contentH: number;
    contentContainer: Phaser.GameObjects.Container;
    itemRects: { top: number; bottom: number }[];
    initialFocusIdx: number;
  }): void {
    const { viewLeft, topBound, gridW, viewH, contentH, contentContainer, itemRects, initialFocusIdx } = opts;
    const maskGfx = this.make.graphics({ x: 0, y: 0 }, false);
    maskGfx.fillStyle(0xffffff, 1);
    maskGfx.fillRect(viewLeft - 6, topBound - 4, gridW + 12, viewH + 8);
    contentContainer.setMask(maskGfx.createGeometryMask());

    const maxScrollY = Math.max(0, contentH - viewH);
    const trackW = 10;
    const trackX = viewLeft + gridW + 6;
    const trackY = topBound + 4;
    const trackH = Math.max(32, viewH - 8);
    const scrollbarGfx = this.add.graphics();
    this.uiRoot.add(scrollbarGfx);

    this.pageScroll = {
      left: viewLeft,
      top: topBound,
      width: gridW,
      height: viewH,
      contentH,
      scrollY: 0,
      maxScrollY,
      contentContainer,
      maskGfx,
      scrollbarGfx,
      trackX,
      trackY,
      trackW,
      trackH,
      itemRects,
    };
    this.ensurePageItemVisible(initialFocusIdx);
    this.drawPageScrollbar();
  }

  private buildModeCards(
    w: number,
    h: number,
    topBound: number,
    isPortrait: boolean,
    isCompact: boolean,
  ): void {
    const isShortLandscape = !isPortrait && h < 500;
    const bottomBound = isPortrait ? h - 98 : isShortLandscape ? h - 30 : h - 42;
    const viewH = Math.max(96, bottomBound - topBound);
    const padTop = 6;
    const padBottom = 8;

    const contentContainer = this.add.container(0, 0);
    this.uiRoot.add(contentContainer);

    if (isPortrait) {
      const rawW = Math.min(344, w - 28);
      const bannerH = 52;
      const gapY = h < 720 ? 10 : 12;
      const fitCardH = Math.floor((viewH - padTop - padBottom - bannerH * 2 - gapY * 4) / 3);
      const minCardH = 88;
      const cardH = fitCardH >= minCardH ? Math.min(112, fitCardH) : minCardH;
      const contentH = padTop + cardH * 3 + bannerH * 2 + gapY * 4 + padBottom;
      const needsScroll = contentH > viewH + 2;
      const scrollGutter = needsScroll ? 18 : 0;
      const cardW = rawW - scrollGutter;
      const viewLeft = w / 2 - rawW / 2;
      const centerX = viewLeft + cardW / 2;
      const clipBounds = needsScroll ? { top: topBound, bottom: topBound + viewH } : undefined;
      const startY =
        topBound + (needsScroll ? padTop : Math.max(padTop, (viewH - contentH) / 2 + padTop)) + cardH / 2;

      const itemRects: { top: number; bottom: number }[] = [];

      MODE_CARDS.forEach((def, idx) => {
        const cy = startY + idx * (cardH + gapY);
        const container = this.createModeCard(def, idx, centerX, cy, cardW, cardH, true, clipBounds);
        this.modeContainers.push(container);
        contentContainer.add(container);
        itemRects.push({ top: cy - cardH / 2 - topBound, bottom: cy + cardH / 2 - topBound });
      });

      const practiceY = startY + 2 * (cardH + gapY) + cardH / 2 + gapY + bannerH / 2;
      this.practiceBtnContainer = this.createPracticeNookButton(centerX, practiceY, cardW, bannerH, true, clipBounds);
      contentContainer.add(this.practiceBtnContainer);
      itemRects.push({ top: practiceY - bannerH / 2 - topBound, bottom: practiceY + bannerH / 2 - topBound });

      const treasureY = practiceY + bannerH + gapY;
      this.treasureBtnContainer = this.createTreasureRoomButton(centerX, treasureY, cardW, bannerH, true, clipBounds);
      contentContainer.add(this.treasureBtnContainer);
      itemRects.push({ top: treasureY - bannerH / 2 - topBound, bottom: treasureY + bannerH / 2 - topBound });

      if (needsScroll) {
        this.attachPageScrollViewport({
          viewLeft,
          topBound,
          gridW: cardW,
          viewH,
          contentH,
          contentContainer,
          itemRects,
          initialFocusIdx: this.selectedModeIdx,
        });
      }
    } else {
      const gap = isCompact ? 14 : 24;
      const rowGap = isCompact ? 14 : 22;
      const narrowLandscape = w < 960;
      const leftMargin = narrowLandscape ? 120 : 110;
      const rightMargin = narrowLandscape ? 16 : 110;
      const rawUsableW = Math.min(856, Math.max(320, w - leftMargin - rightMargin));
      const baseCenterX = narrowLandscape ? leftMargin + rawUsableW / 2 : w / 2;
      const bottomRowH = isCompact ? 48 : 58;
      const minCardH = isShortLandscape ? 118 : 132;
      const fitCardH = Math.floor(viewH - padTop - padBottom - rowGap - bottomRowH);
      const cardH = fitCardH >= minCardH ? Math.min(188, fitCardH) : minCardH;
      const contentH = padTop + cardH + rowGap + bottomRowH + padBottom;
      const needsScroll = contentH > viewH + 2;
      const scrollGutter = needsScroll ? 18 : 0;
      const usableW = rawUsableW - scrollGutter;
      const viewLeft = baseCenterX - rawUsableW / 2;
      const centerX = viewLeft + usableW / 2;
      const cardW = Math.floor((usableW - gap * 2) / 3);
      const clipBounds = needsScroll ? { top: topBound, bottom: topBound + viewH } : undefined;
      const cy =
        topBound + (needsScroll ? padTop : Math.max(padTop, (viewH - contentH) / 2 + padTop)) + cardH / 2;
      const startX = centerX - (cardW + gap);

      const itemRects: { top: number; bottom: number }[] = [];

      MODE_CARDS.forEach((def, idx) => {
        const cx = startX + idx * (cardW + gap);
        const container = this.createModeCard(def, idx, cx, cy, cardW, cardH, false, clipBounds);
        this.modeContainers.push(container);
        contentContainer.add(container);
        itemRects.push({ top: cy - cardH / 2 - topBound, bottom: cy + cardH / 2 - topBound });
      });

      // Side-by-side bottom row: Gargoyle's Practice Nook (left) + Treasure Room & Shop (right)
      const bottomGap = isCompact ? 14 : 22;
      const bottomBtnW = Math.floor((usableW - bottomGap) / 2);
      const bottomY = cy + cardH / 2 + rowGap + bottomRowH / 2;

      this.practiceBtnContainer = this.createPracticeNookButton(
        centerX - bottomBtnW / 2 - bottomGap / 2,
        bottomY,
        bottomBtnW,
        bottomRowH,
        false,
        clipBounds,
      );
      contentContainer.add(this.practiceBtnContainer);
      itemRects.push({ top: bottomY - bottomRowH / 2 - topBound, bottom: bottomY + bottomRowH / 2 - topBound });

      this.treasureBtnContainer = this.createTreasureRoomButton(
        centerX + bottomBtnW / 2 + bottomGap / 2,
        bottomY,
        bottomBtnW,
        bottomRowH,
        false,
        clipBounds,
      );
      contentContainer.add(this.treasureBtnContainer);
      itemRects.push({ top: bottomY - bottomRowH / 2 - topBound, bottom: bottomY + bottomRowH / 2 - topBound });

      if (needsScroll) {
        this.attachPageScrollViewport({
          viewLeft,
          topBound,
          gridW: usableW,
          viewH,
          contentH,
          contentContainer,
          itemRects,
          initialFocusIdx: this.selectedModeIdx,
        });
      }
    }
  }

  private createPracticeNookButton(
    cx: number,
    cy: number,
    btnW: number,
    btnH: number,
    isPortrait: boolean,
    clipBounds?: { top: number; bottom: number },
  ): Phaser.GameObjects.Container {
    const c = this.add.container(cx, cy);

    const glow = this.add.graphics().setName('glow');
    glow.fillStyle(0x80deea, 0.34);
    glow.fillRoundedRect(-btnW / 2 - 5, -btnH / 2 - 5, btnW + 10, btnH + 10, 19);
    glow.lineStyle(3.5, 0xb2ebf2, 1);
    glow.strokeRoundedRect(-btnW / 2 - 3.5, -btnH / 2 - 3.5, btnW + 7, btnH + 7, 18);
    c.add(glow);

    const bg = this.add.graphics();
    bg.fillStyle(0x284b52, 0.96);
    bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);
    bg.fillStyle(0x26c6da, 0.2);
    bg.fillRoundedRect(-btnW / 2 + 3, -btnH / 2 + 3, btnW - 6, btnH / 2 - 2, {
      tl: 13,
      tr: 13,
      bl: 0,
      br: 0,
    });
    bg.lineStyle(3.5, 0x4dd0e1, 1);
    bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);
    c.add(bg);

    // Friendly Gargoyle icon
    const gargIcon = this.add
      .image(-btnW / 2 + 32, 2, 'gargoyle_static')
      .setOrigin(0.5, 0.55)
      .setScale((btnH * 0.78) / 220);
    c.add(gargIcon);

    const title = this.add
      .text(-btnW / 2 + 60, -8, "Gargoyle's Practice Nook", {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '17px' : '19px',
        color: '#e0f7fa',
        stroke: '#1b3136',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);
    const maxW = btnW - 72;
    if (title.width > maxW) title.setScale(maxW / title.width);
    c.add(title);

    const sub = this.add
      .text(-btnW / 2 + 60, 12, 'Untimed Practice  •  Pick Grade (K–G8) & Rank  •  Free Hints!', {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isPortrait ? '11px' : '12.5px',
        color: '#b2ebf2',
      })
      .setOrigin(0, 0.5);
    if (sub.width > maxW) sub.setScale(maxW / sub.width);
    c.add(sub);

    c.add(
      this.add
        .zone(0, 0, Math.max(btnW, 44), Math.max(btnH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => {
          if (this.activeScrollDrag?.moved) return;
          if (this.selectedModeIdx !== PRACTICE_NOOK_IDX) {
            this.selectedModeIdx = PRACTICE_NOOK_IDX;
            this.refreshSelectionVisuals();
            this.pushState();
          }
        })
        .on('pointerup', (pointer: Phaser.Input.Pointer) => {
          if (this.shouldSuppressScrollTap(pointer)) return;
          if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
          this.selectedModeIdx = PRACTICE_NOOK_IDX;
          this.refreshSelectionVisuals();
          this.confirmSelection();
        }),
    );

    return c;
  }

  private createTreasureRoomButton(
    cx: number,
    cy: number,
    btnW: number,
    btnH: number,
    isPortrait: boolean,
    clipBounds?: { top: number; bottom: number },
  ): Phaser.GameObjects.Container {
    const save = getSave();
    const c = this.add.container(cx, cy);

    const glow = this.add.graphics().setName('glow');
    glow.fillStyle(0xffe082, 0.34);
    glow.fillRoundedRect(-btnW / 2 - 5, -btnH / 2 - 5, btnW + 10, btnH + 10, 19);
    glow.lineStyle(3.5, 0xfff59d, 1);
    glow.strokeRoundedRect(-btnW / 2 - 3.5, -btnH / 2 - 3.5, btnW + 7, btnH + 7, 18);
    c.add(glow);

    const bg = this.add.graphics();
    bg.fillStyle(0x5a3418, 0.96);
    bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);
    bg.fillStyle(0xffb300, 0.22);
    bg.fillRoundedRect(-btnW / 2 + 3, -btnH / 2 + 3, btnW - 6, btnH / 2 - 2, {
      tl: 13,
      tr: 13,
      bl: 0,
      br: 0,
    });
    bg.lineStyle(3.5, 0xffca28, 1);
    bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);
    c.add(bg);

    const chestScale = (btnH * 0.85) / 256;
    const chest = this.add
      .image(-btnW / 2 + 32, 4, 'collectibles_tower', 2)
      .setOrigin(0.5, 0.76)
      .setScale(chestScale);
    c.add(chest);

    const maxW = btnW - 72;
    const title = this.add
      .text(-btnW / 2 + 60, -8, 'Treasure Room & Shop', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '17px' : '19px',
        color: '#fff4c2',
        stroke: '#3e2723',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);
    if (title.width > maxW) title.setScale(maxW / title.width);
    c.add(title);

    const sub = this.add
      .text(
        -btnW / 2 + 60,
        12,
        `★ ${save.totalGems} Gems  •  Pet & Trinket Shop & ${save.collectibles.length}/${COLLECTIBLES.length} Items`,
        {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: isPortrait ? '11px' : '12.5px',
          color: '#ffe082',
        },
      )
      .setOrigin(0, 0.5);
    if (sub.width > maxW) sub.setScale(maxW / sub.width);
    c.add(sub);

    c.add(
      this.add
        .zone(0, 0, Math.max(btnW, 44), Math.max(btnH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => {
          if (this.activeScrollDrag?.moved) return;
          if (this.selectedModeIdx !== TREASURE_ROOM_IDX) {
            this.selectedModeIdx = TREASURE_ROOM_IDX;
            this.refreshSelectionVisuals();
            this.pushState();
          }
        })
        .on('pointerup', (pointer: Phaser.Input.Pointer) => {
          if (this.shouldSuppressScrollTap(pointer)) return;
          if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
          this.selectedModeIdx = TREASURE_ROOM_IDX;
          this.refreshSelectionVisuals();
          this.confirmSelection();
        }),
    );

    return c;
  }

  private createModeCard(
    def: ModeCardDef,
    idx: number,
    cx: number,
    cy: number,
    cardW: number,
    cardH: number,
    compactRow: boolean,
    clipBounds?: { top: number; bottom: number },
  ): Phaser.GameObjects.Container {
    const c = this.add.container(cx, cy);

    const glow = this.add.graphics().setName('glow');
    glow.fillStyle(0xffe082, 0.32);
    glow.fillRoundedRect(-cardW / 2 - 5, -cardH / 2 - 5, cardW + 10, cardH + 10, 21);
    glow.lineStyle(3.5, 0xfff59d, 1);
    glow.strokeRoundedRect(-cardW / 2 - 3.5, -cardH / 2 - 3.5, cardW + 7, cardH + 7, 20);
    c.add(glow);

    const bg = this.add.graphics();
    bg.fillStyle(0xfff7e2, 0.97);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 18);
    const ribbonH = compactRow ? (cardH < 96 ? 26 : 28) : 42;
    bg.fillStyle(def.accent, 1);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, ribbonH, { tl: 18, tr: 18, bl: 0, br: 0 });
    bg.lineStyle(4, def.border, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 18);
    c.add(bg);

    c.add(
      this.add
        .text(0, -cardH / 2 + ribbonH / 2, def.badge, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: compactRow ? '14px' : '16px',
          color: '#ffffff',
          stroke: '#3e2723',
          strokeThickness: 3,
        })
        .setOrigin(0.5),
    );

    const isTight = compactRow || cardH < 166;
    const bodyTop = -cardH / 2 + ribbonH;
    const bodyBottom = cardH / 2 - (isTight ? 6 : 26);
    const bodyH = Math.max(40, bodyBottom - bodyTop);
    const titleY = compactRow ? bodyTop + bodyH * 0.27 : isTight ? -6 : -14;
    const subY = compactRow ? bodyTop + bodyH * 0.7 : isTight ? 26 : 26;

    const titleTxt = this.add
      .text(0, titleY, def.title, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: compactRow ? (cardH < 96 ? '19px' : '21px') : cardW < 230 || isTight ? '22px' : '27px',
        color: '#4a2c18',
      })
      .setOrigin(0.5);
    c.add(titleTxt);

    const subTxt = this.add
      .text(0, subY, def.subtitle, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: compactRow ? (cardH < 96 ? '11.5px' : '12px') : isTight ? '12px' : cardW < 230 ? '13px' : '14.5px',
        color: '#5d4037',
        align: 'center',
        lineSpacing: compactRow && cardH < 96 ? 1 : 2,
        wordWrap: { width: cardW - 22 },
      })
      .setOrigin(0.5);
    const maxSubBottom = cardH / 2 - (isTight ? 7 : 26);
    if (subTxt.y + subTxt.displayHeight / 2 > maxSubBottom) {
      const availSubH = Math.max(20, (maxSubBottom - subTxt.y) * 2);
      const scale = Math.min(1, availSubH / Math.max(1, subTxt.height));
      subTxt.setScale(scale);
    }
    c.add(subTxt);

    c.add(
      this.add
        .text(0, cardH / 2 - 15, '▶ PRESS SPACE ◀', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '14px',
          color: '#d84315',
        })
        .setOrigin(0.5)
        .setName(isTight ? 'arrow_hidden' : 'arrow')
        .setVisible(!isTight),
    );

    c.add(
      this.add
        .zone(0, 0, cardW, cardH)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => {
          if (this.activeScrollDrag?.moved) return;
          if (this.selectedModeIdx !== idx) {
            this.selectedModeIdx = idx;
            this.refreshSelectionVisuals();
            this.pushState();
          }
        })
        .on('pointerup', (pointer: Phaser.Input.Pointer) => {
          if (this.shouldSuppressScrollTap(pointer)) return;
          if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
          this.selectedModeIdx = idx;
          this.refreshSelectionVisuals();
          this.confirmSelection();
        }),
    );

    return c;
  }

  private getSetupHorizontalBounds(
    w: number,
    h: number,
    isPortrait: boolean,
    maxUsableW: number,
  ): { centerX: number; usableW: number } {
    if (isPortrait) {
      return { centerX: w / 2, usableW: Math.min(maxUsableW, w - 24) };
    }
    const isShortLandscape = h < 500;
    const knightReserve = isShortLandscape ? 108 : w < 1060 ? 124 : 110;
    const rightMargin = isShortLandscape || w < 1060 ? 20 : 110;
    const usableW = Math.min(maxUsableW, Math.max(320, w - knightReserve - rightMargin));
    const minCenterX = knightReserve + usableW / 2;
    const preferredCenterX = w >= 1060 ? w / 2 : Math.max(w / 2, minCenterX);
    const centerX = Math.min(preferredCenterX, w - rightMargin - usableW / 2);
    return { centerX, usableW };
  }

  private buildDifficultyRankStrip(
    centerX: number,
    centerY: number,
    stripW: number,
    stripH: number,
    isPortrait: boolean,
    accentBorder = 0x4dd0e1,
    onSelect?: (idx: number) => void,
    parentContainer: Phaser.GameObjects.Container = this.uiRoot,
    clipBounds?: { top: number; bottom: number },
  ): void {
    const stripBg = this.add.graphics();
    this.practiceTierStripBg = stripBg;
    this.practiceTierStripRect = {
      x: centerX - stripW / 2,
      y: centerY - stripH / 2,
      w: stripW,
      h: stripH,
    };
    stripBg.fillStyle(0x2c1c12, 0.88);
    stripBg.fillRoundedRect(centerX - stripW / 2, centerY - stripH / 2, stripW, stripH, 16);
    stripBg.lineStyle(2.5, accentBorder, 0.9);
    stripBg.strokeRoundedRect(centerX - stripW / 2, centerY - stripH / 2, stripW, stripH, 16);
    parentContainer.add(stripBg);

    const compactTwoRow = isPortrait && stripH >= 56;
    const compactHeight = !isPortrait && stripH < 44;
    const labelY = compactTwoRow ? centerY - 16 : centerY;
    const pillsY = compactTwoRow ? centerY + 11 : centerY;
    const labelReserve = compactHeight ? 132 : 142;

    if (compactTwoRow || !isPortrait) {
      parentContainer.add(
        this.add
          .text(
            compactTwoRow ? centerX : centerX - stripW / 2 + 14,
            labelY,
            'Difficulty Rank:',
            {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: isPortrait ? '13px' : compactHeight ? '13.5px' : '15px',
              color: '#ffe082',
            },
          )
          .setOrigin(compactTwoRow ? 0.5 : 0, 0.5),
      );
    }

    const pillsAreaW = isPortrait ? stripW - 16 : stripW - labelReserve - 12;
    const pillsStartX = isPortrait ? centerX - pillsAreaW / 2 : centerX - stripW / 2 + labelReserve;
    const pillGap = isPortrait ? 6 : 8;
    const pillW = Math.floor(
      (pillsAreaW - pillGap * (DIFFICULTY_LEVELS.length - 1)) / DIFFICULTY_LEVELS.length,
    );
    const pillH = compactTwoRow ? 30 : Math.min(34, stripH - 8);

    DIFFICULTY_LEVELS.forEach((opt, idx) => {
      const px = pillsStartX + idx * (pillW + pillGap) + pillW / 2;
      const c = this.add.container(px, pillsY);

      const glow = this.add.graphics().setName('glow');
      glow.lineStyle(3, 0xfff59d, 1);
      glow.strokeRoundedRect(-pillW / 2 - 3, -pillH / 2 - 3, pillW + 6, pillH + 6, 11);
      c.add(glow);

      const bg = this.add.graphics().setName('bg');
      c.add(bg);
      c.setData('pillSize', { w: pillW, h: pillH });
      c.setData('diffColor', opt.color);

      const labelStr = isPortrait || pillW < 146 ? opt.shortLabel : opt.cutesyLabel;
      const txt = this.add
        .text(0, 0, labelStr, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '12.5px' : compactHeight ? '13px' : '14px',
          color: '#ffffff',
          stroke: '#2c1c12',
          strokeThickness: 2.5,
        })
        .setOrigin(0.5)
        .setName('lbl');
      if (txt.width > pillW - 10) txt.setScale((pillW - 10) / txt.width);
      c.add(txt);

      c.add(
        this.add
          .zone(0, 0, Math.max(pillW, 44), Math.max(pillH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (this.shouldSuppressScrollTap(pointer)) return;
            if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
            gameAudio.playMove();
            this.selectedDifficultyIdx = idx;
            onSelect?.(idx);
            this.refreshSelectionVisuals();
            this.pushState();
          }),
      );

      this.difficultyContainers.push(c);
      parentContainer.add(c);
    });
  }

  private buildSkillPicker(
    w: number,
    h: number,
    topBound: number,
    isPortrait: boolean,
    isCompact: boolean,
  ): void {
    this.buildSkillTypeAndDifficultyPicker(w, h, topBound, isPortrait, isCompact);
  }

  private buildPracticePicker(
    w: number,
    h: number,
    topBound: number,
    isPortrait: boolean,
    isCompact: boolean,
  ): void {
    this.buildGradeAndDifficultyPicker(w, h, topBound, isPortrait, isCompact, 'practice');
  }

  private buildSkillTypeAndDifficultyPicker(
    w: number,
    h: number,
    topBound: number,
    isPortrait: boolean,
    isCompact: boolean,
  ): void {
    const isShortLandscape = !isPortrait && h < 500;
    const bottomBound = isShortLandscape ? h - 30 : h - 42;
    const actionH = isShortLandscape ? 38 : 44;
    const tierRowH = isPortrait ? 60 : isShortLandscape ? 40 : 50;
    const actionGap = isShortLandscape ? 8 : 10;
    const cardsGapBottom = isShortLandscape ? 10 : 12;
    const actionY = bottomBound - actionH / 2;
    const tierY = actionY - actionH / 2 - actionGap - tierRowH / 2;
    const cardsBottom = tierY - tierRowH / 2 - cardsGapBottom;
    const viewH = Math.max(96, cardsBottom - topBound);

    const { centerX, usableW: rawGridW } = this.getSetupHorizontalBounds(
      w,
      h,
      isPortrait,
      isPortrait ? 354 : 880,
    );

    const cols = isPortrait ? 2 : 4;
    const gapX = isPortrait ? 10 : isShortLandscape ? 12 : isCompact ? 14 : 16;
    const gapY = isPortrait ? 10 : isShortLandscape ? 10 : isCompact ? 12 : 14;
    const padTop = 6;
    const padBottom = 8;
    const cardH = isPortrait ? 78 : isShortLandscape ? 66 : isCompact ? 82 : 94;
    const rows = Math.ceil(SKILL_FLOORS.length / cols);
    const contentH = padTop + rows * cardH + (rows - 1) * gapY + padBottom;
    const needsScroll = contentH > viewH + 2;
    const scrollGutter = needsScroll ? 18 : 0;
    const gridW = rawGridW - scrollGutter;
    const viewLeft = centerX - rawGridW / 2;
    const gridCenterX = viewLeft + gridW / 2;
    const cardW = isPortrait
      ? Math.floor((gridW - gapX) / 2)
      : Math.min(204, Math.floor((gridW - gapX * (cols - 1)) / cols));

    const contentContainer = this.add.container(0, 0);
    this.uiRoot.add(contentContainer);

    const itemRects: { top: number; bottom: number }[] = [];
    const startY = topBound + (needsScroll ? padTop : Math.max(padTop, (viewH - contentH) / 2 + padTop)) + cardH / 2;

    SKILL_FLOORS.forEach((skill, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const itemsInThisRow = row === rows - 1 ? SKILL_FLOORS.length - row * cols : cols;
      const cx = gridCenterX + (col - (itemsInThisRow - 1) / 2) * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);
      const c = this.createSkillTypeCard(
        skill,
        idx,
        cx,
        cy,
        cardW,
        cardH,
        isPortrait || isCompact || isShortLandscape,
        topBound,
        topBound + viewH,
      );
      this.skillContainers.push(c);
      contentContainer.add(c);
      itemRects.push({
        top: cy - cardH / 2 - topBound,
        bottom: cy + cardH / 2 - topBound,
      });
    });

    const maskGfx = this.make.graphics({ x: 0, y: 0 }, false);
    maskGfx.fillStyle(0xffffff, 1);
    maskGfx.fillRect(viewLeft - 6, topBound - 4, gridW + 12, viewH + 8);
    contentContainer.setMask(maskGfx.createGeometryMask());

    const maxScrollY = Math.max(0, contentH - viewH);
    const trackW = 10;
    const trackX = viewLeft + gridW + 6;
    const trackY = topBound + 4;
    const trackH = Math.max(32, viewH - 8);
    let scrollbarGfx: Phaser.GameObjects.Graphics | undefined;
    if (needsScroll) {
      scrollbarGfx = this.add.graphics();
      this.uiRoot.add(scrollbarGfx);
    }

    this.skillGridScroll = {
      left: viewLeft,
      top: topBound,
      width: gridW,
      height: viewH,
      contentH,
      scrollY: 0,
      maxScrollY,
      contentContainer,
      maskGfx,
      scrollbarGfx,
      trackX,
      trackY,
      trackW,
      trackH,
      itemRects,
    };
    this.ensureSkillCardVisible(this.selectedSkillTypeIdx);
    this.drawSkillGridScrollbar();

    const stripW = isPortrait ? rawGridW : Math.min(760, rawGridW);
    this.buildDifficultyRankStrip(centerX, tierY, stripW, tierRowH, isPortrait, 0x42a5f5, () => {
      this.practiceFocusRow = 'tier';
    });

    this.buildPickerActionRow(centerX, actionY, actionH, isPortrait, 'skill');
  }

  private createSkillTypeCard(
    skill: SkillFloorInfo,
    idx: number,
    cx: number,
    cy: number,
    cardW: number,
    cardH: number,
    compact: boolean,
    clipTop?: number,
    clipBottom?: number,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(cx, cy);

    const glow = this.add.graphics().setName('glow');
    glow.fillStyle(0xffe082, 0.32);
    glow.fillRoundedRect(-cardW / 2 - 4.5, -cardH / 2 - 4.5, cardW + 9, cardH + 9, 17);
    glow.lineStyle(3.5, 0xfff59d, 1);
    glow.strokeRoundedRect(-cardW / 2 - 3.5, -cardH / 2 - 3.5, cardW + 7, cardH + 7, 16);
    c.add(glow);

    const ribbonH = cardH < 68 ? 20 : compact ? 22 : 26;
    const bg = this.add.graphics();
    bg.fillStyle(0xfff7e2, 0.97);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 14);
    bg.fillStyle(skill.color, 1);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, ribbonH, { tl: 14, tr: 14, bl: 0, br: 0 });
    bg.lineStyle(3, 0x4e342e, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 14);
    c.add(bg);

    c.add(
      this.add
        .text(0, -cardH / 2 + ribbonH / 2, skill.badge, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: compact ? '13px' : '14.5px',
          color: '#ffffff',
          stroke: '#3e2723',
          strokeThickness: 2.5,
        })
        .setOrigin(0.5),
    );

    const bodyTop = -cardH / 2 + ribbonH;
    const bodyH = cardH - ribbonH - 4;
    const showSub = cardH >= 74;
    const nameY = showSub ? bodyTop + bodyH * 0.36 : bodyTop + bodyH * 0.52;

    const name = this.add
      .text(0, nameY, compact ? skill.shortName : skill.name, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: compact ? '16px' : '18px',
        color: '#4a2c18',
      })
      .setOrigin(0.5);
    if (name.width > cardW - 14) name.setScale((cardW - 14) / name.width);
    c.add(name);

    if (showSub) {
      const subY = bodyTop + bodyH * 0.74;
      const sub = this.add
        .text(0, subY, skill.subtitle, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: compact ? '10px' : '11.5px',
          color: '#5d4037',
          align: 'center',
          wordWrap: { width: cardW - 14 },
        })
        .setOrigin(0.5);
      const maxSubW = cardW - 12;
      const maxSubH = Math.max(12, bodyH * 0.44);
      const subScale = Math.min(
        1,
        sub.width > maxSubW ? maxSubW / sub.width : 1,
        sub.height > maxSubH ? maxSubH / sub.height : 1,
      );
      if (subScale < 1) sub.setScale(subScale);
      c.add(sub);
    }

    const badge = this.add
      .text(cardW / 2 - 12, -cardH / 2 + ribbonH / 2, '✓', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: '15px',
        color: '#fff59d',
        stroke: '#1b5e20',
        strokeThickness: 3.5,
      })
      .setOrigin(0.5)
      .setName('chosen_badge')
      .setVisible(false);
    c.add(badge);

    c.add(
      this.add
        .zone(0, 0, Math.max(cardW, 44), Math.max(cardH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => {
          if (this.activeScrollDrag?.moved) return;
          if (this.selectedSkillTypeIdx !== idx) c.setScale(1.0);
        })
        .on('pointerout', () => {
          if (this.selectedSkillTypeIdx !== idx) c.setScale(0.97);
        })
        .on('pointerup', (pointer: Phaser.Input.Pointer) => {
          if (this.shouldSuppressScrollTap(pointer)) return;
          if (clipTop !== undefined && clipBottom !== undefined) {
            if (pointer.y < clipTop || pointer.y > clipBottom) return;
          }
          gameAudio.playMove();
          this.selectedSkillTypeIdx = idx;
          this.practiceFocusRow = 'skills';
          this.ensureSkillCardVisible(idx);
          this.refreshSelectionVisuals();
          this.pushState();
        }),
    );

    return c;
  }

  private setSkillGridScrollY(nextY: number): void {
    const vp = this.skillGridScroll;
    if (!vp) return;
    vp.scrollY = Phaser.Math.Clamp(nextY, 0, vp.maxScrollY);
    vp.contentContainer.y = -vp.scrollY;
    this.drawSkillGridScrollbar();
  }

  private drawSkillGridScrollbar(): void {
    this.drawVerticalScrollbar(this.skillGridScroll);
  }

  private ensureSkillCardVisible(idx: number): void {
    const vp = this.skillGridScroll;
    if (!vp || vp.maxScrollY <= 0) return;
    const rect = vp.itemRects[idx];
    if (!rect) return;
    const pad = 8;
    if (rect.top - pad < vp.scrollY) {
      this.setSkillGridScrollY(rect.top - pad);
    } else if (rect.bottom + pad > vp.scrollY + vp.height) {
      this.setSkillGridScrollY(rect.bottom + pad - vp.height);
    }
  }

  private getEnabledSkillsForLaunch(): SkillFloorId[] | undefined {
    if (this.enabledTopicIds.size === 0 || this.enabledTopicIds.size >= TOWER_PROBLEM_TYPES.length) {
      return undefined;
    }
    return TOWER_PROBLEM_TYPES.filter((t) => this.enabledTopicIds.has(t.id)).map((t) => t.id);
  }

  private toggleTopicChip(chipIdx: number): void {
    gameAudio.playMove();
    if (chipIdx === 0) {
      // "All" chip: enable all 10 topics
      this.enabledTopicIds = new Set(TOWER_PROBLEM_TYPES.map((t) => t.id));
    } else {
      const topic = TOWER_PROBLEM_TYPES[chipIdx - 1];
      if (!topic) return;
      if (this.enabledTopicIds.has(topic.id)) {
        // Keep at least 1 topic enabled
        if (this.enabledTopicIds.size > 1) {
          this.enabledTopicIds.delete(topic.id);
        }
      } else {
        this.enabledTopicIds.add(topic.id);
      }
    }
    this.refreshSelectionVisuals();
    this.pushState();
  }

  private setTopicBarScrollX(nextX: number): void {
    const vp = this.topicBarScroll;
    if (!vp) return;
    vp.scrollX = Phaser.Math.Clamp(nextX, 0, vp.maxScrollX);
    vp.contentContainer.x = -vp.scrollX;
    this.drawTopicBarScrollbar();
  }

  private drawTopicBarScrollbar(): void {
    const vp = this.topicBarScroll;
    if (!vp || !vp.scrollbarGfx || vp.maxScrollX <= 0) return;
    const g = vp.scrollbarGfx;
    g.clear();
    g.fillStyle(0x2a180d, 0.78);
    g.fillRoundedRect(vp.trackX, vp.trackY, vp.trackW, vp.trackH, 4);
    g.lineStyle(1, 0x8d5524, 0.85);
    g.strokeRoundedRect(vp.trackX, vp.trackY, vp.trackW, vp.trackH, 4);
    const thumbW = Math.max(30, Math.round((vp.width / vp.contentW) * vp.trackW));
    const ratio = vp.maxScrollX > 0 ? vp.scrollX / vp.maxScrollX : 0;
    const thumbX = vp.trackX + ratio * (vp.trackW - thumbW);
    g.fillStyle(0xffca28, 0.98);
    g.fillRoundedRect(thumbX + 1, vp.trackY + 1, thumbW - 2, vp.trackH - 2, 3.5);
  }

  private ensureTopicChipVisible(chipIdx: number): void {
    const vp = this.topicBarScroll;
    if (!vp || vp.maxScrollX <= 0) return;
    const rect = vp.itemRects[chipIdx];
    if (!rect) return;
    const pad = 10;
    if (rect.left - pad < vp.scrollX) {
      this.setTopicBarScrollX(rect.left - pad);
    } else if (rect.right + pad > vp.scrollX + vp.width) {
      this.setTopicBarScrollX(rect.right + pad - vp.width);
    }
  }

  private buildTopicFilterStrip(
    centerX: number,
    cy: number,
    stripW: number,
    stripH: number,
    isPortrait: boolean,
    accentHex: number,
  ): void {
    const rect = { x: centerX - stripW / 2, y: cy - stripH / 2, w: stripW, h: stripH };
    this.topicStripRect = rect;
    this.topicStripBg = this.add.graphics();
    this.uiRoot.add(this.topicStripBg);

    const compact = stripH < 52;
    const labelW = isPortrait ? 64 : 88;
    const padX = 10;
    const viewLeft = rect.x + padX + labelW;
    const viewW = Math.max(120, stripW - padX * 2 - labelW);
    const scrollBarH = 8;
    const chipH = Math.max(24, stripH - scrollBarH - 12);
    const chipCenterY = rect.y + 5 + chipH / 2;

    this.topicCountLabel = this.add
      .text(rect.x + padX + labelW / 2 - 4, chipCenterY, `Topics\n${this.enabledTopicIds.size}/${TOWER_PROBLEM_TYPES.length}`, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: compact ? '10.5px' : '11.5px',
        color: '#ffe082',
        align: 'center',
        lineSpacing: -2,
      })
      .setOrigin(0.5);
    this.uiRoot.add(this.topicCountLabel);

    const contentContainer = this.add.container(0, 0);
    this.uiRoot.add(contentContainer);

    const chipGap = 7;
    let curX = viewLeft + 2;
    const itemRects: { left: number; right: number }[] = [];

    const chipDefs: { id: SkillFloorId | 'all'; label: string; color: number }[] = [
      { id: 'all', label: `All (${TOWER_PROBLEM_TYPES.length})`, color: accentHex },
      ...TOWER_PROBLEM_TYPES.map((t) => ({ id: t.id, label: t.shortName, color: t.color })),
    ];

    chipDefs.forEach((chip, idx) => {
      const chipW = idx === 0 ? (compact ? 64 : 72) : Math.max(compact ? 66 : 76, chip.label.length * 8.2 + 24);
      const chipCenterX = curX + chipW / 2;
      const c = this.add.container(chipCenterX, chipCenterY);

      const bg = this.add.graphics().setName('bg');
      c.add(bg);
      c.setData('chipW', chipW);
      c.setData('chipH', chipH);
      c.setData('chipColor', chip.color);
      c.setData('topicId', chip.id);

      const txt = this.add
        .text(0, 0, chip.label, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: compact ? '11.5px' : '12.5px',
          color: '#ffffff',
          stroke: '#3e2723',
          strokeThickness: 2.5,
        })
        .setOrigin(0.5)
        .setName('label');
      if (txt.width > chipW - 10) txt.setScale((chipW - 10) / txt.width);
      c.add(txt);

      c.add(
        this.add
          .zone(0, 0, Math.max(chipW, 44), Math.max(chipH, 36))
          .setInteractive({ useHandCursor: true })
          .on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (this.shouldSuppressScrollTap(pointer)) return;
            if (pointer.x < viewLeft || pointer.x > viewLeft + viewW) return;
            this.selectedTopicChipIdx = idx;
            this.practiceFocusRow = 'topics';
            this.toggleTopicChip(idx);
          }),
      );

      contentContainer.add(c);
      this.topicChipContainers.push(c);
      itemRects.push({
        left: curX - viewLeft,
        right: curX + chipW - viewLeft,
      });
      curX += chipW + chipGap;
    });

    const contentW = Math.max(viewW, curX - viewLeft + 2);
    const maxScrollX = Math.max(0, contentW - viewW);

    const maskGfx = this.make.graphics({ x: 0, y: 0 }, false);
    maskGfx.fillStyle(0xffffff, 1);
    maskGfx.fillRect(viewLeft - 2, rect.y + 2, viewW + 4, chipH + 8);
    contentContainer.setMask(maskGfx.createGeometryMask());

    const trackX = viewLeft;
    const trackY = rect.y + stripH - scrollBarH - 3;
    const trackW = viewW;
    const trackH = scrollBarH;
    let scrollbarGfx: Phaser.GameObjects.Graphics | undefined;
    if (maxScrollX > 0) {
      scrollbarGfx = this.add.graphics();
      this.uiRoot.add(scrollbarGfx);
    }

    this.topicBarScroll = {
      left: viewLeft,
      top: rect.y + 2,
      width: viewW,
      height: chipH + 8,
      contentW,
      scrollX: 0,
      maxScrollX,
      contentContainer,
      maskGfx,
      scrollbarGfx,
      trackX,
      trackY,
      trackW,
      trackH,
      itemRects,
    };
    this.ensureTopicChipVisible(this.selectedTopicChipIdx);
    this.drawTopicBarScrollbar();
  }

  private refreshTopicFilterStrip(focused: boolean, accentHex: number): void {
    if (this.topicStripBg && this.topicStripRect) {
      const r = this.topicStripRect;
      this.topicStripBg.clear();
      this.topicStripBg.fillStyle(0x3a2416, focused ? 0.94 : 0.82);
      this.topicStripBg.fillRoundedRect(r.x, r.y, r.w, r.h, 12);
      this.topicStripBg.lineStyle(focused ? 3 : 2, focused ? 0xfff59d : accentHex, focused ? 1 : 0.72);
      this.topicStripBg.strokeRoundedRect(r.x, r.y, r.w, r.h, 12);
    }
    if (this.topicCountLabel) {
      this.topicCountLabel.setText(`Topics\n${this.enabledTopicIds.size}/${TOWER_PROBLEM_TYPES.length}`);
    }
    const allEnabled = this.enabledTopicIds.size >= TOWER_PROBLEM_TYPES.length;
    this.topicChipContainers.forEach((c, idx) => {
      const bg = c.getByName('bg') as Phaser.GameObjects.Graphics | null;
      const lbl = c.getByName('label') as Phaser.GameObjects.Text | null;
      const chipW = (c.getData('chipW') as number) || 72;
      const chipH = (c.getData('chipH') as number) || 26;
      const chipColor = (c.getData('chipColor') as number) || 0x42a5f5;
      const topicId = c.getData('topicId') as SkillFloorId | 'all';
      const active = topicId === 'all' ? allEnabled : this.enabledTopicIds.has(topicId);
      const isCursor = focused && idx === this.selectedTopicChipIdx;

      if (bg) {
        bg.clear();
        bg.fillStyle(active ? chipColor : 0x5d4037, active ? 0.96 : 0.65);
        bg.fillRoundedRect(-chipW / 2, -chipH / 2, chipW, chipH, 9);
        bg.lineStyle(isCursor ? 3 : 1.8, isCursor ? 0xfff59d : active ? 0xfff8e1 : 0x8d6e63, 1);
        bg.strokeRoundedRect(-chipW / 2, -chipH / 2, chipW, chipH, 9);
      }
      if (lbl) {
        lbl.setAlpha(active ? 1 : 0.58);
      }
      c.setScale(isCursor ? 1.05 : 1);
    });
  }

  private buildGradeAndDifficultyPicker(
    w: number,
    h: number,
    topBound: number,
    isPortrait: boolean,
    isCompact: boolean,
    mode: 'tower' | 'practice',
  ): void {
    const isPractice = mode === 'practice';
    const isShortLandscape = !isPortrait && h < 500;
    const isUltraShort = isShortLandscape && h < 360;
    const bottomBound = isShortLandscape ? h - 26 : h - 40;
    const actionH = isUltraShort ? 34 : isShortLandscape ? 36 : 42;
    const tierRowH = isPortrait ? 58 : isUltraShort ? 34 : isShortLandscape ? 38 : 48;
    const topicStripH = isPractice ? (isPortrait ? 50 : isUltraShort ? 38 : isShortLandscape ? 42 : 48) : 0;
    const actionGap = isUltraShort ? 5 : isShortLandscape ? 6 : 9;
    const rowGap = isUltraShort ? 5 : isShortLandscape ? 6 : 9;
    const actionY = bottomBound - actionH / 2;
    const tierY = actionY - actionH / 2 - actionGap - tierRowH / 2;
    const topicY = tierY - tierRowH / 2 - rowGap - topicStripH / 2;
    const cardsBottom = isPractice
      ? topicY - topicStripH / 2 - rowGap
      : tierY - tierRowH / 2 - rowGap;
    const cardsAvailH = Math.max(66, cardsBottom - topBound);

    const { centerX, usableW: rawGridW } = this.getSetupHorizontalBounds(
      w,
      h,
      isPortrait,
      isPortrait ? 354 : 860,
    );

    const cols = isPortrait ? 2 : 3;
    const rows = Math.ceil(GRADE_LEVELS.length / cols);
    const gapX = isPortrait ? 10 : isShortLandscape ? 12 : isCompact ? 14 : 16;
    const gapY = isPortrait ? 10 : isShortLandscape ? 8 : isCompact ? 10 : 12;
    const padTop = 6;
    const padBottom = 8;
    const idealCardH = isPortrait ? 78 : isShortLandscape ? 62 : isCompact ? 76 : 86;
    const fitCardH = Math.floor((cardsAvailH - padTop - padBottom - gapY * (rows - 1)) / rows);
    const minReadableH = isPortrait ? 72 : isShortLandscape ? 58 : 68;
    const cardH = fitCardH >= minReadableH ? Math.min(idealCardH, fitCardH) : idealCardH;
    const contentH = padTop + rows * cardH + (rows - 1) * gapY + padBottom;
    const needsScroll = contentH > cardsAvailH + 2;
    const scrollGutter = needsScroll ? 18 : 0;
    const gridW = rawGridW - scrollGutter;
    const viewLeft = centerX - rawGridW / 2;
    const gridCenterX = viewLeft + gridW / 2;
    const cardW = isPortrait
      ? Math.floor((gridW - gapX) / 2)
      : Math.min(264, Math.floor((gridW - gapX * (cols - 1)) / cols));

    const contentContainer = this.add.container(0, 0);
    this.uiRoot.add(contentContainer);

    const itemRects: { top: number; bottom: number }[] = [];
    const startY =
      topBound +
      (needsScroll ? padTop : Math.max(padTop, (cardsAvailH - contentH) / 2 + padTop)) +
      cardH / 2;

    GRADE_LEVELS.forEach((grade, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const itemsInThisRow = row === rows - 1 ? GRADE_LEVELS.length - row * cols : cols;
      const cx = gridCenterX + (col - (itemsInThisRow - 1) / 2) * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);
      const c = this.createGradeCard(
        grade,
        idx,
        cx,
        cy,
        cardW,
        cardH,
        needsScroll ? topBound : undefined,
        needsScroll ? topBound + cardsAvailH : undefined,
      );
      this.skillContainers.push(c);
      contentContainer.add(c);
      itemRects.push({
        top: cy - cardH / 2 - topBound,
        bottom: cy + cardH / 2 - topBound,
      });
    });

    if (needsScroll) {
      const maskGfx = this.make.graphics({ x: 0, y: 0 }, false);
      maskGfx.fillStyle(0xffffff, 1);
      maskGfx.fillRect(viewLeft - 6, topBound - 4, gridW + 12, cardsAvailH + 8);
      contentContainer.setMask(maskGfx.createGeometryMask());

      const maxScrollY = Math.max(0, contentH - cardsAvailH);
      const trackW = 10;
      const trackX = viewLeft + gridW + 6;
      const trackY = topBound + 4;
      const trackH = Math.max(32, cardsAvailH - 8);
      const scrollbarGfx = this.add.graphics();
      this.uiRoot.add(scrollbarGfx);

      this.skillGridScroll = {
        left: viewLeft,
        top: topBound,
        width: gridW,
        height: cardsAvailH,
        contentH,
        scrollY: 0,
        maxScrollY,
        contentContainer,
        maskGfx,
        scrollbarGfx,
        trackX,
        trackY,
        trackW,
        trackH,
        itemRects,
      };
      this.ensureSkillCardVisible(this.selectedSkillIdx);
      this.drawSkillGridScrollbar();
    }

    // Horizontally scrollable 15-Topic Filter Strip (Practice Nook only)
    const stripW = isPortrait ? rawGridW : Math.min(780, rawGridW);
    if (isPractice) {
      this.buildTopicFilterStrip(
        centerX,
        topicY,
        stripW,
        topicStripH,
        isPortrait,
        0x4dd0e1,
      );
    }

    // Shared 3-Rank Difficulty Strip (Squire / Knight / Champion)
    this.buildDifficultyRankStrip(
      centerX,
      tierY,
      stripW,
      tierRowH,
      isPortrait,
      isPractice ? 0x4dd0e1 : 0xffd54f,
      () => {
        this.practiceFocusRow = 'tier';
      },
    );

    this.buildPickerActionRow(centerX, actionY, actionH, isPortrait, mode);
  }

  private buildPickerActionRow(
    centerX: number,
    actionY: number,
    actionH: number,
    isPortrait: boolean,
    mode: 'tower' | 'skill' | 'practice' | 'speedrun',
    parentContainer: Phaser.GameObjects.Container = this.uiRoot,
    clipBounds?: { top: number; bottom: number },
  ): void {
    const compactBtn = !isPortrait && actionH < 42;
    const startW = isPortrait ? 248 : compactBtn ? 264 : 284;
    const startX = centerX;

    const startC = this.add.container(startX, actionY);
    const startGlow = this.add.graphics().setName('glow');
    startGlow.lineStyle(4, 0xfff59d, 1);
    startGlow.strokeRoundedRect(-startW / 2 - 4, -actionH / 2 - 4, startW + 8, actionH + 8, 16);
    startC.add(startGlow);

    const fillHex =
      mode === 'practice'
        ? 0x26a69a
        : mode === 'tower'
          ? 0xff8f00
          : mode === 'speedrun'
            ? 0xab47bc
            : 0x1e88e5;
    const borderHex =
      mode === 'practice'
        ? 0x004d40
        : mode === 'tower'
          ? 0x5d2906
          : mode === 'speedrun'
            ? 0x4a235a
            : 0x0d47a1;
    const strokeStr =
      mode === 'practice'
        ? '#004d40'
        : mode === 'tower'
          ? '#4e2204'
          : mode === 'speedrun'
            ? '#4a235a'
            : '#0d47a1';

    const startBg = this.add.graphics();
    startBg.fillStyle(fillHex, 1);
    startBg.fillRoundedRect(-startW / 2, -actionH / 2, startW, actionH, 14);
    startBg.lineStyle(3, borderHex, 1);
    startBg.strokeRoundedRect(-startW / 2, -actionH / 2, startW, actionH, 14);
    startC.add(startBg);

    const startLabel =
      mode === 'practice'
        ? isPortrait
          ? '🪨 Start Practice!'
          : '🪨 Start Practice (SPACE)'
        : mode === 'tower'
          ? isPortrait
            ? '🏰 Start 30 Rooms!'
            : '🏰 Start 30-Room Climb! (SPACE)'
          : mode === 'speedrun'
            ? isPortrait
              ? '⚡ Start Speed-Run!'
              : '⚡ Start Speed-Run (SPACE)'
            : isPortrait
              ? '🎯 Start 20 Rooms!'
              : '🎯 Start 20-Room Floor (SPACE)';

    const startTxt = this.add
      .text(0, 0, startLabel, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '16px' : compactBtn ? '16px' : '17.5px',
        color: '#ffffff',
        stroke: strokeStr,
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    if (startTxt.width > startW - 14) startTxt.setScale((startW - 14) / startTxt.width);
    startC.add(startTxt);

    startC.add(
      this.add
        .zone(0, 0, Math.max(startW, 44), Math.max(actionH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => {
          if (this.activeScrollDrag?.moved) return;
          const isFocused =
            mode === 'speedrun'
              ? this.speedrunFocusRow === 'start'
              : this.practiceFocusRow === 'start';
          if (!isFocused) {
            startC.setScale(1.03);
          }
        })
        .on('pointerout', () => {
          const isFocused =
            mode === 'speedrun'
              ? this.speedrunFocusRow === 'start'
              : this.practiceFocusRow === 'start';
          if (!isFocused) {
            startC.setScale(1);
          }
        })
        .on('pointerup', (pointer: Phaser.Input.Pointer) => {
          if (this.shouldSuppressScrollTap(pointer)) return;
          if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
          if (mode === 'speedrun') {
            this.speedrunFocusRow = 'start';
          } else {
            this.practiceFocusRow = 'start';
          }
          this.confirmSelection(true);
        }),
    );
    this.practiceStartBtn = startC;
    parentContainer.add(startC);
  }

  private createGradeCard(
    grade: GradeLevelInfo,
    idx: number,
    cx: number,
    cy: number,
    cardW: number,
    cardH: number,
    clipTop?: number,
    clipBottom?: number,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(cx, cy);

    const glow = this.add.graphics().setName('glow');
    glow.fillStyle(0xffe082, 0.32);
    glow.fillRoundedRect(-cardW / 2 - 4.5, -cardH / 2 - 4.5, cardW + 9, cardH + 9, 17);
    glow.lineStyle(3.5, 0xfff59d, 1);
    glow.strokeRoundedRect(-cardW / 2 - 3.5, -cardH / 2 - 3.5, cardW + 7, cardH + 7, 16);
    c.add(glow);

    const ribbonH = cardH < 74 ? 21 : cardH < 92 ? 24 : 28;
    const bg = this.add.graphics();
    bg.fillStyle(0xfff7e2, 0.97);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 15);
    bg.fillStyle(grade.color, 1);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, ribbonH, { tl: 15, tr: 15, bl: 0, br: 0 });
    bg.lineStyle(3.5, 0x4e342e, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 15);
    c.add(bg);

    c.add(
      this.add
        .text(0, -cardH / 2 + ribbonH / 2, grade.badge, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: cardH < 74 ? '13.5px' : '15px',
          color: '#ffffff',
          stroke: '#3e2723',
          strokeThickness: 3,
        })
        .setOrigin(0.5),
    );

    // Proportionally distribute title & subtitle within the card body below the ribbon so subtitle never clips
    const bodyTop = -cardH / 2 + ribbonH;
    const bodyH = cardH - ribbonH - 4;
    const nameY = bodyTop + bodyH * 0.34;
    const subY = bodyTop + bodyH * 0.74;

    const name = this.add
      .text(0, nameY, grade.label, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: cardH < 74 || cardW < 180 ? '17px' : cardH < 92 ? '19.5px' : '22px',
        color: '#4a2c18',
      })
      .setOrigin(0.5);
    if (name.width > cardW - 14) name.setScale((cardW - 14) / name.width);
    c.add(name);

    const sub = this.add
      .text(0, subY, grade.subtitle, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: cardH < 74 || cardW < 180 ? '10px' : cardH < 92 ? '11.5px' : '12.5px',
        color: '#5d4037',
        align: 'center',
        wordWrap: { width: cardW - 16 },
      })
      .setOrigin(0.5);
    const maxSubW = cardW - 14;
    const maxSubH = Math.max(12, bodyH * 0.46);
    const subScale = Math.min(
      1,
      sub.width > maxSubW ? maxSubW / sub.width : 1,
      sub.height > maxSubH ? maxSubH / sub.height : 1,
    );
    if (subScale < 1) sub.setScale(subScale);
    c.add(sub);

    const badge = this.add
      .text(cardW / 2 - 14, -cardH / 2 + ribbonH / 2, '✓', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: cardH < 74 ? '14px' : '16px',
        color: '#fff59d',
        stroke: '#1b5e20',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setName('chosen_badge')
      .setVisible(false);
    c.add(badge);

    const hitZone = this.add
      .zone(0, 0, cardW, cardH)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => {
        if (this.activeScrollDrag?.moved) return;
        if (this.selectedSkillIdx !== idx) {
          c.setScale(1.0);
        }
      })
      .on('pointerout', () => {
        if (this.selectedSkillIdx !== idx) {
          c.setScale(0.96);
        }
      })
      .on('pointerup', (pointer: Phaser.Input.Pointer) => {
        if (this.shouldSuppressScrollTap(pointer)) return;
        if (clipTop !== undefined && clipBottom !== undefined) {
          if (pointer.y < clipTop || pointer.y > clipBottom) return;
        }
        gameAudio.playMove();
        this.selectedSkillIdx = idx;
        this.practiceFocusRow = 'skills';
        this.ensureSkillCardVisible(idx);
        this.refreshSelectionVisuals();
        this.pushState();
      });
    c.add(hitZone);

    return c;
  }

  private buildTowerSetup(
    w: number,
    h: number,
    topBound: number,
    isPortrait: boolean,
    isCompact: boolean,
  ): void {
    this.buildGradeAndDifficultyPicker(w, h, topBound, isPortrait, isCompact, 'tower');
  }

  private refreshSelectionVisuals(): void {
    this.modeContainers.forEach((c, idx) => {
      const selected = this.subScreen === 'main' && idx === this.selectedModeIdx;
      const glow = c.getByName('glow') as Phaser.GameObjects.Graphics | null;
      const arrow = c.getByName('arrow') as Phaser.GameObjects.Text | null;
      if (glow) glow.setVisible(selected);
      if (arrow) arrow.setVisible(selected);
      c.setScale(selected ? 1.03 : 0.98);
    });

    if (this.practiceBtnContainer) {
      const selected = this.subScreen === 'main' && this.selectedModeIdx === PRACTICE_NOOK_IDX;
      const glow = this.practiceBtnContainer.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(selected);
      this.practiceBtnContainer.setScale(selected ? 1.025 : 0.985);
    }

    if (this.treasureBtnContainer) {
      const selected = this.subScreen === 'main' && this.selectedModeIdx === TREASURE_ROOM_IDX;
      const glow = this.treasureBtnContainer.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(selected);
      this.treasureBtnContainer.setScale(selected ? 1.025 : 0.985);
    }

    if (
      this.subScreen === 'tower_setup' ||
      this.subScreen === 'skill' ||
      this.subScreen === 'practice'
    ) {
      const isSkillTypes = this.subScreen === 'skill';
      const activeIdx = isSkillTypes ? this.selectedSkillTypeIdx : this.selectedSkillIdx;

      this.skillContainers.forEach((c, idx) => {
        const selected = idx === activeIdx;
        const focused = selected && this.practiceFocusRow === 'skills';
        const glow = c.getByName('glow') as Phaser.GameObjects.Graphics | null;
        const badge = c.getByName('chosen_badge') as Phaser.GameObjects.Text | null;
        if (glow) {
          glow.setVisible(selected);
          glow.setAlpha(focused ? 1 : 0.45);
        }
        if (badge) badge.setVisible(selected);
        c.setScale(focused ? 1.035 : selected ? 1.01 : 0.97);
      });

      if (this.subScreen === 'practice') {
        this.refreshTopicFilterStrip(
          this.practiceFocusRow === 'topics',
          0x4dd0e1,
        );
      }

      this.refreshDifficultyPills(this.practiceFocusRow === 'tier');

      if (this.practiceStartBtn) {
        const focused = this.practiceFocusRow === 'start';
        const glow = this.practiceStartBtn.getByName('glow') as Phaser.GameObjects.Graphics | null;
        if (glow) glow.setVisible(focused);
        this.practiceStartBtn.setScale(focused ? 1.04 : 1);
      }

      const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
      if (this.hintText && !isCoarse) {
        const pickWhat = isSkillTypes ? 'Math Type' : 'Grade (K–G8)';
        const actionName =
          this.subScreen === 'practice'
            ? 'Practice'
            : this.subScreen === 'tower_setup'
              ? 'Tower Climb'
              : 'Skill Floor';
        const nextHint =
          this.practiceFocusRow === 'skills'
            ? `← → ↑ ↓ Pick ${pickWhat}  •  TAB Switch Row  •  SPACE Next  •  1-3 Quick Rank  •  ESC Back`
            : this.practiceFocusRow === 'topics'
              ? `← → Scroll Topics  •  SPACE Toggle Topic  •  ENTER Start ${actionName}!  •  ESC Back`
              : this.practiceFocusRow === 'tier'
                ? `← → Pick Difficulty Rank  •  SPACE Start ${actionName}!  •  ↑ Back Row  •  ESC Back`
                : `SPACE Start ${actionName}!  •  ↑ Change Rank  •  TAB Switch Row  •  ESC Back`;
        this.hintText.setText(nextHint).setScale(1);
        const maxHintW = this.scale.width - 16;
        if (this.hintText.width > maxHintW) {
          this.hintText.setScale(maxHintW / this.hintText.width);
        }
      }
    } else if (this.subScreen === 'speedrun_setup') {
      const modeFocused = this.speedrunFocusRow === 'mode';
      const gradeFocused = this.speedrunFocusRow === 'grade';
      const diffFocused = this.speedrunFocusRow === 'difficulty';

      this.speedrunContainers.forEach((c, idx) => {
        const selected = idx === this.selectedSpeedrunIdx;
        const focused = selected && modeFocused;
        const glow = c.getByName('glow') as Phaser.GameObjects.Graphics | null;
        const arrow = c.getByName('arrow') as Phaser.GameObjects.Text | null;
        const badge = c.getByName('chosen_badge') as Phaser.GameObjects.Text | null;
        if (glow) {
          glow.setVisible(selected);
          glow.setAlpha(focused ? 1 : 0.45);
        }
        if (arrow) arrow.setVisible(selected);
        if (badge) badge.setVisible(selected);
        c.setScale(focused ? 1.035 : selected ? 1.01 : 0.97);
      });

      if (this.speedrunGradeStripBg && this.speedrunGradeStripRect) {
        const r = this.speedrunGradeStripRect;
        this.speedrunGradeStripBg.clear();
        this.speedrunGradeStripBg.fillStyle(0x2c1c12, gradeFocused ? 0.94 : 0.86);
        this.speedrunGradeStripBg.fillRoundedRect(r.x, r.y, r.w, r.h, 14);
        this.speedrunGradeStripBg.lineStyle(
          gradeFocused ? 3.5 : 2.5,
          gradeFocused ? 0xfff59d : 0xce93d8,
          gradeFocused ? 1 : 0.85,
        );
        this.speedrunGradeStripBg.strokeRoundedRect(r.x, r.y, r.w, r.h, 14);
      }

      this.speedrunGradeContainers.forEach((gc, idx) => {
        const active = idx === this.selectedSkillIdx;
        const focused = active && gradeFocused;
        const glow = gc.getByName('glow') as Phaser.GameObjects.Graphics | null;
        const bg = gc.getByName('bg') as Phaser.GameObjects.Graphics | null;
        const sz = gc.getData('pillSize') as { w: number; h: number } | undefined;
        const col = (gc.getData('gradeColor') as number) ?? 0x42a5f5;
        if (glow) glow.setVisible(focused);
        if (bg && sz) {
          bg.clear();
          bg.fillStyle(active ? col : 0x4e3729, active ? 1 : 0.8);
          bg.fillRoundedRect(-sz.w / 2, -sz.h / 2, sz.w, sz.h, 9);
          bg.lineStyle(active ? 2.5 : 1.5, active ? 0xfff59d : 0x8d6e63, 1);
          bg.strokeRoundedRect(-sz.w / 2, -sz.h / 2, sz.w, sz.h, 9);
        }
        gc.setScale(focused ? 1.08 : active ? 1.03 : 0.96);
      });

      this.refreshDifficultyPills(diffFocused);

      if (this.practiceStartBtn) {
        const focused = this.speedrunFocusRow === 'start';
        const glow = this.practiceStartBtn.getByName('glow') as Phaser.GameObjects.Graphics | null;
        if (glow) glow.setVisible(focused);
        this.practiceStartBtn.setScale(focused ? 1.04 : 1);
      }

      const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
      if (this.hintText && !isCoarse) {
        const nextHint =
          this.speedrunFocusRow === 'mode'
            ? '← → Pick Mode  •  TAB / ↑ ↓ Grade & Rank  •  SPACE / ENTER Start  •  ESC Back'
            : this.speedrunFocusRow === 'grade'
              ? '← → Pick Grade (K–G8)  •  TAB / ↑ ↓ Switch Row  •  SPACE / ENTER Start  •  ESC Back'
              : this.speedrunFocusRow === 'difficulty'
                ? '← → Pick Difficulty Rank  •  TAB / ↑ ↓ Switch Row  •  SPACE / ENTER Start  •  ESC Back'
                : 'SPACE / ENTER Start Speed-Run!  •  ↑ Change Rank  •  TAB Switch Row  •  ESC Back';
        this.hintText.setText(nextHint).setScale(1);
        const maxHintW = this.scale.width - 16;
        if (this.hintText.width > maxHintW) {
          this.hintText.setScale(maxHintW / this.hintText.width);
        }
      }
    } else if (this.subScreen === 'theme_select') {
      const activeId = getActiveTheme();
      const activeGender = getHeroGender();
      const genderRowFocused = this.themeFocusRow === 'gender';
      const nameRowFocused = this.themeFocusRow === 'name';
      const themesRowFocused = this.themeFocusRow === 'themes';

      if (this.themeGenderStripBg && this.themeGenderStripRect) {
        const r = this.themeGenderStripRect;
        this.themeGenderStripBg.clear();
        this.themeGenderStripBg.fillStyle(0x2c1c12, genderRowFocused ? 0.96 : 0.88);
        this.themeGenderStripBg.fillRoundedRect(r.x, r.y, r.w, r.h, 15);
        this.themeGenderStripBg.lineStyle(
          genderRowFocused ? 3.5 : 2.5,
          genderRowFocused ? 0xfff59d : 0xffd54f,
          genderRowFocused ? 1 : 0.85,
        );
        this.themeGenderStripBg.strokeRoundedRect(r.x, r.y, r.w, r.h, 15);
      }

      if (this.themeNameStripBg && this.themeNameStripRect) {
        const r = this.themeNameStripRect;
        this.themeNameStripBg.clear();
        this.themeNameStripBg.fillStyle(0x2c1c12, nameRowFocused ? 0.96 : 0.88);
        this.themeNameStripBg.fillRoundedRect(r.x, r.y, r.w, r.h, 15);
        this.themeNameStripBg.lineStyle(
          nameRowFocused ? 3.5 : 2.5,
          nameRowFocused ? 0xfff59d : 0x4dd0e1,
          nameRowFocused ? 1 : 0.85,
        );
        this.themeNameStripBg.strokeRoundedRect(r.x, r.y, r.w, r.h, 15);
      }

      if (this.themeNameLabel) {
        this.themeNameLabel.setText(`🏷️ ${getKnightTitle()}`);
      }
      if (this.themeNamePill) {
        const glow = this.themeNamePill.getByName('glow') as Phaser.GameObjects.Graphics | null;
        if (glow) glow.setVisible(nameRowFocused);
        this.themeNamePill.setScale(nameRowFocused ? 1.035 : 1);
      }

      this.themeGenderContainers.forEach((c, idx) => {
        const optId = c.getData('genderId') as HeroGender | undefined;
        const isActive = optId === activeGender;
        const isFocused = genderRowFocused && idx === this.selectedGenderIdx;
        const glow = c.getByName('glow') as Phaser.GameObjects.Graphics | null;
        if (glow) glow.setVisible(isFocused);
        c.setScale(isFocused ? 1.04 : isActive ? 1.01 : 0.97);
      });

      this.themeContainers.forEach((c, idx) => {
        const selected = themesRowFocused && idx === this.selectedThemeIdx;
        const glow = c.getByName('glow') as Phaser.GameObjects.Graphics | null;
        const status = c.getByName('status') as Phaser.GameObjects.Text | null;
        const def = THEME_SKINS[idx];
        const isActive = def?.id === activeId;
        if (glow) glow.setVisible(selected);
        if (status) {
          status.setText(isActive ? '✓ ACTIVE' : '');
          status.setVisible(isActive);
          status.setColor('#2e7d32');
        }
        c.setScale(selected ? 1.03 : 0.98);
      });
    }
  }

  private refreshDifficultyPills(rowFocused: boolean): void {
    if (this.practiceTierStripBg && this.practiceTierStripRect) {
      const r = this.practiceTierStripRect;
      this.practiceTierStripBg.clear();
      this.practiceTierStripBg.fillStyle(0x2c1c12, rowFocused ? 0.94 : 0.86);
      this.practiceTierStripBg.fillRoundedRect(r.x, r.y, r.w, r.h, 16);
      this.practiceTierStripBg.lineStyle(
        rowFocused ? 3.5 : 2.5,
        rowFocused ? 0xfff59d : 0xffd54f,
        rowFocused ? 1 : 0.85,
      );
      this.practiceTierStripBg.strokeRoundedRect(r.x, r.y, r.w, r.h, 16);
    }

    this.difficultyContainers.forEach((c, idx) => {
      const active = idx === this.selectedDifficultyIdx;
      const focused = active && rowFocused;
      const glow = c.getByName('glow') as Phaser.GameObjects.Graphics | null;
      const bg = c.getByName('bg') as Phaser.GameObjects.Graphics | null;
      const sz = c.getData('pillSize') as { w: number; h: number } | undefined;
      const diffColor = (c.getData('diffColor') as number) ?? 0xff9800;
      if (glow) glow.setVisible(focused);
      if (bg && sz) {
        bg.clear();
        bg.fillStyle(active ? diffColor : 0x4e3729, active ? 1 : 0.82);
        bg.fillRoundedRect(-sz.w / 2, -sz.h / 2, sz.w, sz.h, 9);
        bg.lineStyle(active ? 2.5 : 1.5, active ? 0xfff59d : 0x795548, 1);
        bg.strokeRoundedRect(-sz.w / 2, -sz.h / 2, sz.w, sz.h, 9);
      }
      c.setScale(focused ? 1.08 : active ? 1.03 : 0.96);
    });
  }

  private buildSpeedrunSetup(
    w: number,
    h: number,
    topBound: number,
    isPortrait: boolean,
    isCompact: boolean,
  ): void {
    const isShortLandscape = !isPortrait && h < 500;
    const { centerX: baseCenterX, usableW: rawUsableW } = this.getSetupHorizontalBounds(
      w,
      h,
      isPortrait,
      isPortrait ? 354 : 760,
    );
    const bottomBound = isShortLandscape ? h - 28 : h - 42;
    const viewH = Math.max(96, bottomBound - topBound);
    const padTop = 6;
    const padBottom = 8;

    const actionH = isShortLandscape ? 38 : 44;
    const gradeH = isPortrait ? 74 : isShortLandscape ? 38 : 46;
    const diffH = isPortrait ? 44 : isShortLandscape ? 38 : 46;
    const actionGap = isShortLandscape ? 8 : 12;
    const stripGap = isShortLandscape ? 6 : 8;
    const cardsGapBottom = isShortLandscape ? 8 : 12;
    const nonCardsH = padTop + cardsGapBottom + gradeH + stripGap + diffH + actionGap + actionH + padBottom;

    const portraitGap = 12;
    const minCardH = isPortrait ? 96 : 110;
    const fitCardH = isPortrait
      ? Math.floor((viewH - nonCardsH - portraitGap) / 2)
      : Math.floor(viewH - nonCardsH);
    const cardH = isPortrait
      ? fitCardH >= minCardH
        ? Math.min(110, fitCardH)
        : minCardH
      : fitCardH >= minCardH
        ? Math.min(176, fitCardH)
        : minCardH;
    const cardsBlockH = isPortrait ? cardH * 2 + portraitGap : cardH;
    const contentH = cardsBlockH + nonCardsH;
    const needsScroll = contentH > viewH + 2;
    const scrollGutter = needsScroll ? 18 : 0;
    const usableW = rawUsableW - scrollGutter;
    const viewLeft = baseCenterX - rawUsableW / 2;
    const centerX = viewLeft + usableW / 2;
    const stripW = usableW;
    const clipBounds = needsScroll ? { top: topBound, bottom: topBound + viewH } : undefined;

    const contentContainer = this.add.container(0, 0);
    this.uiRoot.add(contentContainer);

    const blockTop =
      topBound + (needsScroll ? padTop : Math.max(padTop, (viewH - contentH) / 2 + padTop));
    const cardsTop = blockTop;
    const gradeY = cardsTop + cardsBlockH + cardsGapBottom + gradeH / 2;
    const diffY = gradeY + gradeH / 2 + stripGap + diffH / 2;
    const actionY = diffY + diffH / 2 + actionGap + actionH / 2;

    if (isPortrait) {
      const cardW = Math.min(340, usableW);
      const startY = cardsTop + cardH / 2;

      SPEEDRUN_OPTIONS.forEach((opt, idx) => {
        const cy = startY + idx * (cardH + portraitGap);
        const c = this.createSpeedrunOptionCard(opt, idx, centerX, cy, cardW, cardH, true, clipBounds);
        this.speedrunContainers.push(c);
        contentContainer.add(c);
      });
    } else {
      const gap = isShortLandscape ? 14 : isCompact ? 20 : 28;
      const cardW = Math.min(340, Math.floor((Math.min(740, usableW) - gap) / 2));
      const cy = cardsTop + cardH / 2;

      SPEEDRUN_OPTIONS.forEach((opt, idx) => {
        const cx = centerX + (idx === 0 ? -cardW / 2 - gap / 2 : cardW / 2 + gap / 2);
        const c = this.createSpeedrunOptionCard(opt, idx, cx, cy, cardW, cardH, false, clipBounds);
        this.speedrunContainers.push(c);
        contentContainer.add(c);
      });
    }

    // Grade Level (K–G8) strip
    const gBg = this.add.graphics();
    this.speedrunGradeStripBg = gBg;
    this.speedrunGradeStripRect = {
      x: centerX - stripW / 2,
      y: gradeY - gradeH / 2,
      w: stripW,
      h: gradeH,
    };
    gBg.fillStyle(0x2c1c12, 0.88);
    gBg.fillRoundedRect(centerX - stripW / 2, gradeY - gradeH / 2, stripW, gradeH, 14);
    gBg.lineStyle(2.5, 0xce93d8, 0.9);
    gBg.strokeRoundedRect(centerX - stripW / 2, gradeY - gradeH / 2, stripW, gradeH, 14);
    contentContainer.add(gBg);

    const gLabelReserve = isShortLandscape ? 104 : 114;
    if (!isPortrait) {
      contentContainer.add(
        this.add
          .text(centerX - stripW / 2 + 12, gradeY, 'Grade Level:', {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isShortLandscape ? '13px' : '14.5px',
            color: '#ffe082',
          })
          .setOrigin(0, 0.5),
      );
    }

    const gAreaW = isPortrait ? stripW - 16 : stripW - gLabelReserve - 10;
    const gStartX = isPortrait ? centerX - gAreaW / 2 : centerX - stripW / 2 + gLabelReserve;
    const gGap = isPortrait ? 6 : 5;
    const topRowCount = isPortrait ? 5 : GRADE_LEVELS.length;
    const gPillW = Math.floor((gAreaW - gGap * (topRowCount - 1)) / topRowCount);
    const gPillH = isPortrait ? 28 : Math.min(32, gradeH - 8);

    GRADE_LEVELS.forEach((g, idx) => {
      let gx: number;
      let gy: number;
      if (isPortrait) {
        const isRow1 = idx < 5;
        const rowCount = isRow1 ? 5 : GRADE_LEVELS.length - 5;
        const col = isRow1 ? idx : idx - 5;
        const rowTotalW = rowCount * gPillW + (rowCount - 1) * gGap;
        const rowStartX = centerX - rowTotalW / 2;
        gx = rowStartX + col * (gPillW + gGap) + gPillW / 2;
        gy = gradeY + (isRow1 ? -17 : 17);
      } else {
        gx = gStartX + idx * (gPillW + gGap) + gPillW / 2;
        gy = gradeY;
      }
      const gc = this.add.container(gx, gy);
      const glow = this.add.graphics().setName('glow');
      glow.lineStyle(3, 0xfff59d, 1);
      glow.strokeRoundedRect(-gPillW / 2 - 3, -gPillH / 2 - 3, gPillW + 6, gPillH + 6, 11);
      glow.setVisible(false);
      gc.add(glow);

      const bg = this.add.graphics().setName('bg');
      gc.add(bg);
      gc.setData('pillSize', { w: gPillW, h: gPillH });
      gc.setData('gradeColor', g.color);
      gc.add(
        this.add
          .text(0, 0, g.shortLabel, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isPortrait ? '12.5px' : isShortLandscape ? '12px' : '13px',
            color: '#ffffff',
            stroke: '#2c1c12',
            strokeThickness: 2.5,
          })
          .setOrigin(0.5),
      );
      const pillHitW = Math.min(Math.max(gPillW, 44), gPillW + gGap);
      const pillHitH = Math.min(Math.max(gPillH, 34), isPortrait ? 34 : gradeH);
      gc.add(
        this.add
          .zone(0, 0, pillHitW, pillHitH)
          .setInteractive({ useHandCursor: true })
          .on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (this.shouldSuppressScrollTap(pointer)) return;
            if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
            gameAudio.playMove();
            this.selectedSkillIdx = idx;
            this.speedrunFocusRow = 'grade';
            this.ensureActiveSpeedrunFocusVisible();
            this.refreshSelectionVisuals();
            this.pushState();
          }),
      );
      this.speedrunGradeContainers.push(gc);
      contentContainer.add(gc);
    });

    // Difficulty Rank strip (Squire / Knight / Champion)
    this.buildDifficultyRankStrip(
      centerX,
      diffY,
      stripW,
      diffH,
      isPortrait,
      0xce93d8,
      () => {
        this.speedrunFocusRow = 'difficulty';
        this.ensureActiveSpeedrunFocusVisible();
      },
      contentContainer,
      clipBounds,
    );

    this.buildPickerActionRow(centerX, actionY, actionH, isPortrait, 'speedrun', contentContainer, clipBounds);

    if (needsScroll) {
      const itemRects = [
        { top: cardsTop - topBound, bottom: cardsTop + cardsBlockH - topBound },
        { top: gradeY - gradeH / 2 - topBound, bottom: gradeY + gradeH / 2 - topBound },
        { top: diffY - diffH / 2 - topBound, bottom: diffY + diffH / 2 - topBound },
        { top: actionY - actionH / 2 - topBound, bottom: actionY + actionH / 2 - topBound },
      ];
      const rowMap: Record<'mode' | 'grade' | 'difficulty' | 'start', number> = {
        mode: 0,
        grade: 1,
        difficulty: 2,
        start: 3,
      };
      this.attachPageScrollViewport({
        viewLeft,
        topBound,
        gridW: usableW,
        viewH,
        contentH,
        contentContainer,
        itemRects,
        initialFocusIdx: rowMap[this.speedrunFocusRow] ?? 0,
      });
    }
  }

  private createSpeedrunOptionCard(
    opt: SpeedrunOptionDef,
    idx: number,
    cx: number,
    cy: number,
    cardW: number,
    cardH: number,
    isPortrait: boolean,
    clipBounds?: { top: number; bottom: number },
  ): Phaser.GameObjects.Container {
    const c = this.add.container(cx, cy);

    const glow = this.add.graphics().setName('glow');
    glow.fillStyle(0xffe082, 0.34);
    glow.fillRoundedRect(-cardW / 2 - 5, -cardH / 2 - 5, cardW + 10, cardH + 10, 21);
    glow.lineStyle(3.5, 0xfff59d, 1);
    glow.strokeRoundedRect(-cardW / 2 - 3.5, -cardH / 2 - 3.5, cardW + 7, cardH + 7, 20);
    c.add(glow);

    const isCompactCard = isPortrait || cardH < 136;
    const ribbonH = cardH < 106 ? 26 : isCompactCard ? 31 : 40;
    const bg = this.add.graphics();
    bg.fillStyle(0xfff7e2, 0.97);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 18);
    bg.fillStyle(opt.accent, 1);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, ribbonH, { tl: 18, tr: 18, bl: 0, br: 0 });
    bg.lineStyle(4, opt.border, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 18);
    c.add(bg);

    c.add(
      this.add
        .text(0, -cardH / 2 + ribbonH / 2, opt.badge, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isCompactCard ? '14px' : '16px',
          color: '#ffffff',
          stroke: '#3e2723',
          strokeThickness: 3,
        })
        .setOrigin(0.5),
    );

    const badge = this.add
      .text(cardW / 2 - 16, -cardH / 2 + ribbonH / 2, '✓', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isCompactCard ? '15px' : '17px',
        color: '#fff59d',
        stroke: '#1b5e20',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setName('chosen_badge')
      .setVisible(false);
    c.add(badge);

    const bodyTop = -cardH / 2 + ribbonH;
    const bodyH = cardH - ribbonH - 6;
    const titleY = bodyTop + bodyH * 0.30;
    const subY = bodyTop + bodyH * 0.72;

    const titleTxt = this.add
      .text(0, titleY, opt.title, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: cardH < 106 ? '20px' : isCompactCard ? '22px' : '27px',
        color: '#4a2c18',
      })
      .setOrigin(0.5);
    if (titleTxt.width > cardW - 18) titleTxt.setScale((cardW - 18) / titleTxt.width);
    c.add(titleTxt);

    const subTxt = this.add
      .text(0, subY, opt.subtitle, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: cardH < 106 ? '11px' : isCompactCard ? '12.5px' : '14.5px',
        color: '#5d4037',
        align: 'center',
        lineSpacing: isCompactCard ? 1 : 3,
        wordWrap: { width: cardW - 22 },
      })
      .setOrigin(0.5);
    const maxSubW = cardW - 18;
    const maxSubH = Math.max(18, bodyH * 0.52);
    const subScale = Math.min(
      1,
      subTxt.width > maxSubW ? maxSubW / subTxt.width : 1,
      subTxt.height > maxSubH ? maxSubH / subTxt.height : 1,
    );
    if (subScale < 1) subTxt.setScale(subScale);
    c.add(subTxt);

    c.add(
      this.add
        .zone(0, 0, Math.max(cardW, 44), Math.max(cardH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => {
          if (this.activeScrollDrag?.moved) return;
          if (this.selectedSpeedrunIdx !== idx) {
            c.setScale(1.0);
          }
        })
        .on('pointerout', () => {
          if (this.selectedSpeedrunIdx !== idx) {
            c.setScale(0.97);
          }
        })
        .on('pointerup', (pointer: Phaser.Input.Pointer) => {
          if (this.shouldSuppressScrollTap(pointer)) return;
          if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
          gameAudio.playMove();
          this.selectedSpeedrunIdx = idx;
          this.speedrunFocusRow = 'mode';
          this.ensureActiveSpeedrunFocusVisible();
          this.refreshSelectionVisuals();
          this.pushState();
        }),
    );

    return c;
  }

  private buildThemePicker(
    w: number,
    h: number,
    topBound: number,
    isPortrait: boolean,
    isCompact: boolean,
  ): void {
    const isShortLandscape = !isPortrait && h < 500;
    const activeId = getActiveTheme();
    const activeGender = getHeroGender();
    const rawUsableW = isPortrait ? Math.min(358, w - 24) : Math.min(820, w - 140);
    const baseCenterX = isPortrait ? w / 2 : Math.max(w / 2, 130 + rawUsableW / 2);

    const bottomBound = isPortrait ? Math.min(h - 32, Math.floor(h * 0.91)) : isShortLandscape ? h - 28 : h - 38;
    const viewH = Math.max(96, bottomBound - topBound);
    const padTop = 6;
    const padBottom = 8;

    const toggleBarH = isPortrait ? 38 : isShortLandscape ? 32 : 40;
    const nameBarH = isPortrait ? 36 : isShortLandscape ? 32 : 38;
    const nameBarGap = isPortrait ? 6 : isShortLandscape ? 5 : 8;
    const cardsGapTop = isPortrait ? 10 : isShortLandscape ? 8 : 12;

    const cols = isPortrait ? 2 : 3;
    const rows = Math.ceil(THEME_SKINS.length / cols);
    const gapX = isPortrait ? 12 : isCompact ? 15 : 20;
    const gapY = isPortrait ? 12 : isShortLandscape ? 8 : isCompact ? 12 : 18;
    const nonCardsH =
      padTop + toggleBarH + nameBarGap + nameBarH + cardsGapTop + gapY * (rows - 1) + padBottom;
    const maxCardH = isPortrait ? 124 : isShortLandscape ? 94 : 138;
    const minCardH = isPortrait ? 96 : 82;
    const fitCardH = Math.floor((viewH - nonCardsH) / rows);
    const cardH = fitCardH >= minCardH ? Math.min(maxCardH, fitCardH) : minCardH;
    const contentH = nonCardsH + cardH * rows;
    const needsScroll = contentH > viewH + 2;
    const scrollGutter = needsScroll ? 18 : 0;
    const usableW = rawUsableW - scrollGutter;
    const viewLeft = baseCenterX - rawUsableW / 2;
    const centerX = viewLeft + usableW / 2;
    const clipBounds = needsScroll ? { top: topBound, bottom: topBound + viewH } : undefined;

    const contentContainer = this.add.container(0, 0);
    this.uiRoot.add(contentContainer);

    const blockTop =
      topBound + (needsScroll ? padTop : Math.max(padTop, (viewH - contentH) / 2 + padTop));

    // Hero Style (Boy / Girl) toggle bar right above the Hero Name bar & 6 theme cards
    const toggleBarY = blockTop + toggleBarH / 2;
    const toggleBarW = Math.min(usableW, isPortrait ? 358 : 500);

    const toggleBg = this.add.graphics();
    this.themeGenderStripBg = toggleBg;
    this.themeGenderStripRect = {
      x: centerX - toggleBarW / 2,
      y: toggleBarY - toggleBarH / 2,
      w: toggleBarW,
      h: toggleBarH,
    };
    contentContainer.add(toggleBg);

    const labelW = isPortrait ? 82 : 104;
    contentContainer.add(
      this.add
        .text(
          centerX - toggleBarW / 2 + (isPortrait ? 12 : 16),
          toggleBarY,
          isPortrait ? 'Hero:' : 'Hero Style:',
          {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isPortrait ? '13px' : isShortLandscape ? '13.5px' : '15px',
            color: '#ffe082',
          },
        )
        .setOrigin(0, 0.5),
    );

    const pillGap = 10;
    const pillsAvailW = toggleBarW - labelW - 20;
    const pillW = Math.floor((pillsAvailW - pillGap) / 2);
    const pillH = toggleBarH - (isShortLandscape ? 8 : 10);
    const pillsStartX = centerX - toggleBarW / 2 + labelW + 8;

    const genderOpts: { id: HeroGender; label: string; fill: number; border: number }[] = [
      { id: 'boy', label: '👦 Boy Hero', fill: 0x1976d2, border: 0x80d8ff },
      { id: 'girl', label: '👧 Girl Hero', fill: 0xc2185b, border: 0xff9ec7 },
    ];

    genderOpts.forEach((opt, idx) => {
      const px = pillsStartX + idx * (pillW + pillGap) + pillW / 2;
      const isSelected = activeGender === opt.id;
      const gc = this.add.container(px, toggleBarY);
      gc.setData('genderId', opt.id);

      const glow = this.add.graphics().setName('glow');
      glow.fillStyle(0xffe082, 0.45);
      glow.fillRoundedRect(-pillW / 2 - 4, -pillH / 2 - 4, pillW + 8, pillH + 8, 13);
      glow.lineStyle(3, 0xfff59d, 1);
      glow.strokeRoundedRect(-pillW / 2 - 3, -pillH / 2 - 3, pillW + 6, pillH + 6, 12);
      glow.setVisible(false);
      gc.add(glow);

      const pBg = this.add.graphics();
      pBg.fillStyle(isSelected ? opt.fill : 0x4e3729, isSelected ? 1 : 0.84);
      pBg.fillRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, 10);
      pBg.lineStyle(isSelected ? 3 : 1.5, isSelected ? 0xfff59d : 0x8d6e63, 1);
      pBg.strokeRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, 10);
      gc.add(pBg);

      const pTxt = this.add
        .text(0, 0, isSelected ? `✓ ${opt.label}` : opt.label, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '13px' : isShortLandscape ? '13px' : '14.5px',
          color: '#ffffff',
          stroke: '#2c1c12',
          strokeThickness: 2.5,
        })
        .setOrigin(0.5);
      if (pTxt.width > pillW - 10) pTxt.setScale((pillW - 10) / pTxt.width);
      gc.add(pTxt);

      gc.add(
        this.add
          .zone(0, 0, Math.max(pillW, 44), Math.max(pillH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerover', () => {
            if (this.activeScrollDrag?.moved) return;
            this.themeFocusRow = 'gender';
            this.selectedGenderIdx = idx;
            this.refreshSelectionVisuals();
          })
          .on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (this.shouldSuppressScrollTap(pointer)) return;
            if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
            this.themeFocusRow = 'gender';
            this.selectedGenderIdx = idx;
            if (getHeroGender() !== opt.id) {
              gameAudio.playGem();
              this.applyHeroGenderLive(opt.id);
            } else {
              this.refreshSelectionVisuals();
            }
          }),
      );

      this.themeGenderContainers.push(gc);
      contentContainer.add(gc);
    });

    // Hero Name ("Playing As") selector strip right below Hero Style
    const nameBarY = toggleBarY + toggleBarH / 2 + nameBarGap + nameBarH / 2;

    const nameStripBg = this.add.graphics();
    this.themeNameStripBg = nameStripBg;
    this.themeNameStripRect = {
      x: centerX - toggleBarW / 2,
      y: nameBarY - nameBarH / 2,
      w: toggleBarW,
      h: nameBarH,
    };
    contentContainer.add(nameStripBg);

    contentContainer.add(
      this.add
        .text(
          centerX - toggleBarW / 2 + (isPortrait ? 12 : 16),
          nameBarY,
          isPortrait ? 'Playing:' : 'Playing As:',
          {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isPortrait ? '13px' : isShortLandscape ? '13.5px' : '15px',
            color: '#80deea',
          },
        )
        .setOrigin(0, 0.5),
    );

    const arrowBtnW = isPortrait ? 34 : 38;
    const nameCtrlH = nameBarH - 8;
    const namePillW = Math.max(110, pillsAvailW - arrowBtnW * 2 - 12);
    const prevNameX = pillsStartX + arrowBtnW / 2;
    const namePillX = pillsStartX + arrowBtnW + 6 + namePillW / 2;
    const nextNameX = pillsStartX + arrowBtnW + 6 + namePillW + 6 + arrowBtnW / 2;

    const makeNameArrow = (ax: number, symbol: string, delta: number) => {
      const ac = this.add.container(ax, nameBarY);
      const abg = this.add.graphics();
      abg.fillStyle(0x37474f, 0.96);
      abg.fillRoundedRect(-arrowBtnW / 2, -nameCtrlH / 2, arrowBtnW, nameCtrlH, 9);
      abg.lineStyle(2, 0x4dd0e1, 0.95);
      abg.strokeRoundedRect(-arrowBtnW / 2, -nameCtrlH / 2, arrowBtnW, nameCtrlH, 9);
      ac.add(abg);
      ac.add(
        this.add
          .text(0, 0, symbol, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '14px',
            color: '#e0f7fa',
          })
          .setOrigin(0.5),
      );
      ac.add(
        this.add
          .zone(0, 0, Math.max(arrowBtnW, 44), Math.max(nameCtrlH, 40))
          .setInteractive({ useHandCursor: true })
          .on('pointerover', () => {
            if (this.activeScrollDrag?.moved) return;
            this.themeFocusRow = 'name';
            this.refreshSelectionVisuals();
          })
          .on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (this.shouldSuppressScrollTap(pointer)) return;
            if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
            this.themeFocusRow = 'name';
            cycleKnightTitle(delta);
            gameAudio.playGem();
            this.refreshSelectionVisuals();
            this.pushState();
          }),
      );
      contentContainer.add(ac);
    };

    makeNameArrow(prevNameX, '◀', -1);
    makeNameArrow(nextNameX, '▶', 1);

    const namePillC = this.add.container(namePillX, nameBarY);
    const nGlow = this.add.graphics().setName('glow');
    nGlow.fillStyle(0xffe082, 0.42);
    nGlow.fillRoundedRect(-namePillW / 2 - 4, -nameCtrlH / 2 - 4, namePillW + 8, nameCtrlH + 8, 12);
    nGlow.lineStyle(3, 0xfff59d, 1);
    nGlow.strokeRoundedRect(-namePillW / 2 - 3, -nameCtrlH / 2 - 3, namePillW + 6, nameCtrlH + 6, 11);
    nGlow.setVisible(false);
    namePillC.add(nGlow);

    const nBg = this.add.graphics();
    nBg.fillStyle(0x284b52, 0.98);
    nBg.fillRoundedRect(-namePillW / 2, -nameCtrlH / 2, namePillW, nameCtrlH, 9);
    nBg.lineStyle(2, 0x4dd0e1, 1);
    nBg.strokeRoundedRect(-namePillW / 2, -nameCtrlH / 2, namePillW, nameCtrlH, 9);
    namePillC.add(nBg);

    const nLbl = this.add
      .text(0, 0, `🏷️ ${getKnightTitle()}`, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '13.5px' : isShortLandscape ? '13.5px' : '15px',
        color: '#fff8e1',
        stroke: '#1b3136',
        strokeThickness: 2.5,
      })
      .setOrigin(0.5);
    if (nLbl.width > namePillW - 14) nLbl.setScale((namePillW - 14) / nLbl.width);
    namePillC.add(nLbl);

    namePillC.add(
      this.add
        .zone(0, 0, Math.max(namePillW, 44), Math.max(nameCtrlH, 40))
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => {
          if (this.activeScrollDrag?.moved) return;
          this.themeFocusRow = 'name';
          this.refreshSelectionVisuals();
        })
        .on('pointerup', (pointer: Phaser.Input.Pointer) => {
          if (this.shouldSuppressScrollTap(pointer)) return;
          if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
          this.themeFocusRow = 'name';
          cycleKnightTitle(1);
          gameAudio.playGem();
          this.refreshSelectionVisuals();
          this.pushState();
        }),
    );

    this.themeNamePill = namePillC;
    this.themeNameLabel = nLbl;
    contentContainer.add(namePillC);

    const cardsTopBound = nameBarY + nameBarH / 2 + cardsGapTop;
    const cardW = Math.floor((usableW - gapX * (cols - 1)) / cols);
    const startY = cardsTopBound + cardH / 2;

    const ribbonH = isPortrait ? 26 : isShortLandscape ? 22 : 30;
    const bodyTop = -cardH / 2 + ribbonH;
    const bodyBottom = cardH / 2;
    const statusPadBottom = isShortLandscape ? 9 : 11;
    const statusY = bodyBottom - statusPadBottom;
    const statusBandTop = statusY - (isShortLandscape ? 7 : 9);
    const nameY = bodyTop + (isPortrait ? 16 : isShortLandscape ? 12 : 19);
    const descTop = nameY + (isPortrait ? 12 : isShortLandscape ? 10 : 14);
    const descBottom = statusBandTop - (isShortLandscape ? 2 : 4);
    const descAvailH = Math.max(18, descBottom - descTop);
    const descCenterY = (descTop + descBottom) / 2;
    const showDesc = !isShortLandscape || cardH >= 74;

    const headerTexts: Phaser.GameObjects.Text[] = [];
    const nameTexts: Phaser.GameObjects.Text[] = [];
    const descTexts: Phaser.GameObjects.Text[] = [];
    const itemRects: { top: number; bottom: number }[] = [
      { top: toggleBarY - toggleBarH / 2 - topBound, bottom: toggleBarY + toggleBarH / 2 - topBound },
      { top: nameBarY - nameBarH / 2 - topBound, bottom: nameBarY + nameBarH / 2 - topBound },
    ];

    THEME_SKINS.forEach((def, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = centerX + (col - (cols - 1) / 2) * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);
      const isActive = def.id === activeId;

      const c = this.add.container(cx, cy);

      const glow = this.add.graphics().setName('glow');
      glow.fillStyle(0xffe082, 0.34);
      glow.fillRoundedRect(-cardW / 2 - 4.5, -cardH / 2 - 4.5, cardW + 9, cardH + 9, 17);
      glow.lineStyle(3.5, 0xfff59d, 1);
      glow.strokeRoundedRect(-cardW / 2 - 3.5, -cardH / 2 - 3.5, cardW + 7, cardH + 7, 16);
      c.add(glow);

      const bg = this.add.graphics();
      bg.fillStyle(isActive ? 0xfff8dc : 0xfff7e2, 0.97);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 15);
      bg.fillStyle(def.accent, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, ribbonH, { tl: 15, tr: 15, bl: 0, br: 0 });
      bg.lineStyle(isActive ? 4 : 3, isActive ? 0x43a047 : def.border, 1);
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 15);
      c.add(bg);

      const headerTxt = this.add
        .text(0, -cardH / 2 + ribbonH / 2, `${def.icon} ${def.worldName}`, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '12.5px' : isShortLandscape ? '12px' : '14.5px',
          color: '#ffffff',
          stroke: '#3e2723',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      headerTexts.push(headerTxt);
      c.add(headerTxt);

      const nameTxt = this.add
        .text(0, nameY, def.name, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '15.5px' : isShortLandscape ? '14.5px' : '18.5px',
          color: '#4a2c18',
        })
        .setOrigin(0.5);
      nameTexts.push(nameTxt);
      c.add(nameTxt);

      if (showDesc) {
        const descTxt = this.add
          .text(0, descCenterY, def.description, {
            fontFamily: '"Varela Round", sans-serif',
            fontSize: isPortrait ? '11px' : isShortLandscape ? '10px' : '12.5px',
            color: '#5d4037',
            align: 'center',
            lineSpacing: isShortLandscape ? 0 : 1,
            wordWrap: { width: cardW - 18 },
          })
          .setOrigin(0.5);
        descTexts.push(descTxt);
        c.add(descTxt);
      }

      const statusTxt = this.add
        .text(0, statusY, isActive ? '✓ ACTIVE' : '', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isShortLandscape ? '10.5px' : '12px',
          color: '#2e7d32',
        })
        .setOrigin(0.5)
        .setVisible(isActive)
        .setName('status');
      c.add(statusTxt);

      c.add(
        this.add
          .zone(0, 0, Math.max(cardW, 44), Math.max(cardH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerover', () => {
            if (this.activeScrollDrag?.moved) return;
            if (this.themeFocusRow !== 'themes' || this.selectedThemeIdx !== idx) {
              this.themeFocusRow = 'themes';
              this.selectedThemeIdx = idx;
              this.refreshSelectionVisuals();
            }
          })
          .on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (this.shouldSuppressScrollTap(pointer)) return;
            if (clipBounds && (pointer.y < clipBounds.top || pointer.y > clipBounds.bottom)) return;
            this.themeFocusRow = 'themes';
            this.selectedThemeIdx = idx;
            gameAudio.playGem();
            this.applyThemeLive(def.id);
          }),
      );

      this.themeContainers.push(c);
      contentContainer.add(c);
      itemRects.push({ top: cy - cardH / 2 - topBound, bottom: cy + cardH / 2 - topBound });
    });

    // Enforce identical text scale across all 6 cards so no card looks smaller or more cramped
    const maxHeaderW = Math.max(1, ...headerTexts.map((t) => t.width));
    const uniformHeaderScale = Math.min(1, (cardW - 14) / maxHeaderW);
    if (uniformHeaderScale < 1) {
      headerTexts.forEach((t) => t.setScale(uniformHeaderScale));
    }

    const maxNameW = Math.max(1, ...nameTexts.map((t) => t.width));
    const uniformNameScale = Math.min(1, (cardW - 16) / maxNameW);
    if (uniformNameScale < 1) {
      nameTexts.forEach((t) => t.setScale(uniformNameScale));
    }

    if (descTexts.length > 0) {
      const maxDescH = Math.max(1, ...descTexts.map((t) => t.height));
      const maxDescW = Math.max(1, ...descTexts.map((t) => t.width));
      const uniformDescScale = Math.min(1, descAvailH / maxDescH, (cardW - 16) / maxDescW);
      if (uniformDescScale < 1) {
        descTexts.forEach((t) => t.setScale(uniformDescScale));
      }
    }

    if (needsScroll) {
      const initialFocusIdx =
        this.themeFocusRow === 'gender'
          ? 0
          : this.themeFocusRow === 'name'
            ? 1
            : 2 + this.selectedThemeIdx;
      this.attachPageScrollViewport({
        viewLeft,
        topBound,
        gridW: usableW,
        viewH,
        contentH,
        contentContainer,
        itemRects,
        initialFocusIdx,
      });
    }
  }

  private pushState(): void {
    const safeModeIdx = Math.min(this.selectedModeIdx, MODE_CARDS.length - 1);
    const screen =
      this.subScreen === 'tower_setup'
        ? 'tower_setup'
        : this.subScreen === 'speedrun_setup'
          ? 'speedrun_setup'
          : this.subScreen === 'theme_select'
            ? 'theme_select'
            : this.subScreen === 'skill'
              ? 'skill_select'
              : this.subScreen === 'practice'
                ? 'practice_select'
                : 'title';
    const activeGrade = (GRADE_LEVELS[this.selectedSkillIdx]?.id ?? 1) as GradeLevelId;
    const activeDiff = (DIFFICULTY_LEVELS[this.selectedDifficultyIdx]?.id ?? 'knight') as DifficultyId;

    syncGameState({
      screen,
      mode:
        this.subScreen === 'tower_setup'
          ? 'tower'
          : this.subScreen === 'speedrun_setup'
            ? 'speedrun'
            : this.subScreen === 'practice'
              ? 'practice'
              : MODE_CARDS[safeModeIdx].mode,
      speedrunVariant: SPEEDRUN_OPTIONS[this.selectedSpeedrunIdx]?.variant ?? 'classic',
      activeTheme: getActiveTheme(),
      heroGender: getHeroGender(),
      skillFloor:
        this.subScreen === 'skill'
          ? ((SKILL_FLOORS[this.selectedSkillTypeIdx]?.id ?? 'counting') as SkillFloorId)
          : 'addition',
      gradeLevel: activeGrade,
      difficulty: activeDiff,
      enabledSkills: this.subScreen === 'practice' ? Array.from(this.enabledTopicIds) : undefined,
      score: 0,
      gems: getSave().totalGems,
      lives: 3,
      room: 0,
      totalRooms: TOWER_ROOMS,
      tier: GRADE_LEVELS[this.selectedSkillIdx]?.baseTier ?? 2,
      streak: 0,
      selectedChoice:
        this.subScreen === 'tower_setup' || this.subScreen === 'practice'
          ? this.selectedSkillIdx
          : this.subScreen === 'skill'
            ? this.selectedSkillTypeIdx
            : this.subScreen === 'speedrun_setup'
              ? this.selectedSpeedrunIdx
              : this.subScreen === 'theme_select'
                ? this.selectedThemeIdx
                : this.selectedModeIdx,
      wrongAttempts: 0,
      gargoyleActive: false,
      bossActive: false,
      bossName: null,
      bossHp: 0,
      bossMaxHp: 0,
      timeRemaining: 0,
      endingType: null,
      player: { x: Math.round(this.knight?.x ?? 0), y: Math.round(this.knight?.y ?? 0), state: 'idle' },
    });
  }

  public toggleDevMode(force?: boolean): void {
    const next = typeof force === 'boolean' ? force : !this.devModeOpen;
    this.devModeOpen = next;
    this.uiGeneration += 1;
    this.pointerGesture = undefined;
    this.activeScrollDrag = undefined;
    this.devModalDownBtnIdx = null;
    if (!this.devModalLayer) return;
    if (!next) {
      this.suppressClickUntil = this.time.now + 280;
      this.devModalLayer.removeAll(true);
      this.devModalLayer.setAlpha(1);
      this.devStatusText = undefined;
      this.devModalButtons = [];
      return;
    }
    if (queueCelebrationSprites(this) && !this.load.isLoading()) {
      this.load.start();
    }
    this.rebuildDevModal(false);
  }

  private moveDevModalFocus(delta: number, isVertical: boolean): void {
    const total = this.devModalButtons.length;
    if (total === 0) return;

    if (!isVertical) {
      this.devModalFocusIdx = (this.devModalFocusIdx + delta + total) % total;
    } else {
      const cur = this.devModalButtons[this.devModalFocusIdx] ?? this.devModalButtons[0];
      const rows = Array.from(new Set(this.devModalButtons.map((b) => b.row))).sort((a, b) => a - b);
      const curRowPos = Math.max(0, rows.indexOf(cur.row));
      const nextRow = rows[(curRowPos + delta + rows.length) % rows.length];
      let bestIdx = this.devModalFocusIdx;
      let bestDx = Infinity;
      this.devModalButtons.forEach((btn, idx) => {
        if (btn.row !== nextRow) return;
        const dx = Math.abs(btn.x - cur.x);
        if (dx < bestDx) {
          bestDx = dx;
          bestIdx = idx;
        }
      });
      this.devModalFocusIdx = bestIdx;
    }

    gameAudio.playMove();
    this.refreshDevModalFocusVisuals();
  }

  private activateDevModalFocus(): void {
    const btn = this.devModalButtons[this.devModalFocusIdx];
    if (!btn) return;
    btn.onClick();
  }

  private refreshDevModalFocusVisuals(): void {
    if (!this.devModalLayer?.active) return;
    this.devModalButtons.forEach((btn, idx) => {
      const focused = idx === this.devModalFocusIdx;
      btn.glow.setVisible(focused);
      btn.container.setScale(focused ? 1.045 : 1);
      if (focused) {
        this.devModalLayer?.bringToTop(btn.container);
      }
    });
  }

  private rebuildDevModal(preserveFocus = false): void {
    if (!this.devModalLayer || !this.scene.isActive()) return;
    this.devModalLayer.removeAll(true);
    this.devModalLayer.setAlpha(1);
    this.devModalButtons = [];
    this.devModalDownBtnIdx = null;

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const isShortLandscape = !isPortrait && h < 500;
    const isCompact = w < 700 || isShortLandscape;

    // Dim backdrop (consumes all pointer events behind the modal)
    const dim = this.add
      .rectangle(0, 0, w, h, 0x160e20, 0.74)
      .setOrigin(0, 0)
      .setInteractive()
      .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        this.devModalDownBtnIdx = null;
        ev.stopPropagation();
      })
      .on('pointerup', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        this.devModalDownBtnIdx = null;
        ev.stopPropagation();
      });
    this.devModalLayer.add(dim);

    const panelW = isPortrait
      ? Math.min(374, w - 16)
      : isShortLandscape
        ? Math.min(810, w - 20)
        : Math.min(820, w - 40);
    const panelH = isPortrait
      ? Math.min(760, h - 28)
      : isShortLandscape
        ? Math.min(376, h - 12)
        : Math.min(620, h - 28);
    const px = w / 2;
    const py = h / 2;

    const panelBg = this.add.graphics();
    panelBg.fillStyle(0x3a2416, 0.98);
    panelBg.fillRoundedRect(px - panelW / 2, py - panelH / 2, panelW, panelH, 20);
    panelBg.lineStyle(4, 0xffd54f, 1);
    panelBg.strokeRoundedRect(px - panelW / 2, py - panelH / 2, panelW, panelH, 20);
    this.devModalLayer.add(panelBg);

    const padX = isPortrait ? 16 : isShortLandscape ? 16 : 24;
    const innerW = panelW - padX * 2;
    const leftX = px - innerW / 2;
    const topY = py - panelH / 2;
    const headerY = topY + (isShortLandscape ? 20 : isPortrait ? 28 : 30);

    this.devModalLayer.add(
      this.add
        .text(leftX, headerY, '🛠️ Secret Developer Mode', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isShortLandscape ? '17px' : isPortrait ? '19px' : '23px',
          color: '#ffe082',
          stroke: '#24140a',
          strokeThickness: 4,
        })
        .setOrigin(0, 0.5),
    );

    const secFontSize = isShortLandscape ? '12.5px' : isPortrait ? '13.5px' : '15.5px';
    const btnFontSize = isShortLandscape ? '11.5px' : isPortrait ? '13px' : isCompact ? '13px' : '14.5px';
    const btnPadX = isShortLandscape ? 12 : 16;

    const makeDevBtn = (
      bx: number,
      by: number,
      bw: number,
      bh: number,
      label: string,
      fill: number,
      border: number,
      rowIdx: number,
      onClick: () => void,
      customFontSize?: string,
    ) => {
      const btnIndex = this.devModalButtons.length;
      const radius = isShortLandscape ? 8 : 11;
      const c = this.add.container(bx, by);

      const glow = this.add.graphics();
      glow.fillStyle(0xffe066, 0.35);
      glow.fillRoundedRect(-bw / 2 - 5, -bh / 2 - 5, bw + 10, bh + 10, radius + 4);
      glow.lineStyle(4, 0xfff59d, 1);
      glow.strokeRoundedRect(-bw / 2 - 4, -bh / 2 - 4, bw + 8, bh + 8, radius + 3);
      glow.setVisible(false);
      c.add(glow);

      const g = this.add.graphics();
      g.fillStyle(fill, 0.98);
      g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, radius);
      g.lineStyle(2, border, 1);
      g.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, radius);
      c.add(g);

      const t = this.add
        .text(0, 0, label, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: customFontSize ?? btnFontSize,
          color: '#ffffff',
          stroke: '#261409',
          strokeThickness: 2.5,
        })
        .setOrigin(0.5);
      const maxTextW = Math.max(40, bw - btnPadX);
      if (t.width > maxTextW) t.setScale(maxTextW / t.width);
      c.add(t);

      const hit = this.add
        .zone(0, 0, Math.max(bw, 44), Math.max(bh, 30))
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => {
          if (this.devModalFocusIdx !== btnIndex) {
            this.devModalFocusIdx = btnIndex;
            this.refreshDevModalFocusVisuals();
          }
        })
        .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
          ev.stopPropagation();
          this.devModalDownBtnIdx = btnIndex;
          this.devModalFocusIdx = btnIndex;
          this.refreshDevModalFocusVisuals();
        })
        .on('pointerup', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
          ev.stopPropagation();
          const matched = this.devModalDownBtnIdx === btnIndex;
          this.devModalDownBtnIdx = null;
          if (!matched || !this.devModeOpen) return;
          onClick();
        })
        .on('pointerout', () => {
          if (this.devModalDownBtnIdx === btnIndex) {
            this.devModalDownBtnIdx = null;
          }
        });
      c.add(hit);

      this.devModalLayer?.add(c);
      this.devModalButtons.push({
        x: bx,
        y: by,
        row: rowIdx,
        container: c,
        glow,
        onClick,
      });
    };

    // Close button (top-right, row 0)
    const closeW = isShortLandscape ? 72 : 84;
    const closeH = isShortLandscape ? 26 : 32;
    const closeX = px + panelW / 2 - padX - closeW / 2;
    makeDevBtn(
      closeX,
      headerY,
      closeW,
      closeH,
      '✕ Close',
      0x8d2b2b,
      0xffcdd2,
      0,
      () => {
        gameAudio.playMove();
        this.toggleDevMode(false);
      },
      isShortLandscape ? '12.5px' : '14.5px',
    );

    // Subtle divider below header
    const dividerY = headerY + (isShortLandscape ? 16 : 22);
    const divider = this.add.graphics();
    divider.lineStyle(1.5, 0xffd54f, 0.28);
    divider.lineBetween(leftX, dividerY, leftX + innerW, dividerY);
    this.devModalLayer.add(divider);

    // Compute guaranteed non-overlapping vertical rhythm that scales cleanly to panelH
    const footerH = isShortLandscape ? 26 : 36;
    const contentTop = dividerY + (isShortLandscape ? 12 : isPortrait ? 16 : 18);
    const contentBottom = py + panelH / 2 - footerH;
    const availContentH = Math.max(220, contentBottom - contentTop);

    const secRowsCount = isPortrait ? 11 : 7; // Portrait: Sec1 (2 stacked) + 3+3+3; Landscape: Sec1 (1) + 2+2+2
    const sGapX = isPortrait ? 8 : isShortLandscape ? 8 : 12;
    const sGapY = isShortLandscape ? 5 : isPortrait ? 8 : 10;
    const secHeaderH = isShortLandscape ? 18 : isPortrait ? 20 : 22;
    const headerToBtnGap = isShortLandscape ? 4 : isPortrait ? 7 : 8;
    const secAfterGap = isShortLandscape ? 10 : isPortrait ? 16 : 20;

    // Derive btnH from available height so content always breathes comfortably inside panelH
    const fixedOverhead =
      4 * (secHeaderH + headerToBtnGap) +
      3 * secAfterGap +
      (isPortrait ? 7 * sGapY : 3 * sGapY);
    const maxBtnH = isShortLandscape ? 26 : isPortrait ? 38 : 42;
    const minBtnH = isShortLandscape ? 22 : 30;
    const btnH = Phaser.Math.Clamp(
      Math.floor((availContentH - fixedOverhead) / secRowsCount),
      minBtnH,
      maxBtnH,
    );

    const addSectionHeader = (y: number, label: string, color: string) => {
      const hdr = this.add
        .text(leftX, y, label, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: secFontSize,
          color,
        })
        .setOrigin(0, 0.5);
      if (hdr.width > innerW) hdr.setScale(innerW / hdr.width);
      this.devModalLayer?.add(hdr);
    };

    let curY = contentTop + secHeaderH / 2;
    let logicalRow = 1;

    // 1. Achievements, Trophies & Stickers
    addSectionHeader(curY, '1. Achievements, Trophies & Stickers', '#ffd54f');
    curY += secHeaderH / 2 + headerToBtnGap + btnH / 2;

    const onUnlockAll = () => {
      const res = unlockAllForDevMode();
      gameAudio.playTowerFanfare();
      this.rebuildUI();
      if (this.devStatusText?.active) {
        this.devStatusText.setText(
          `✓ Unlocked ${res.collectibles} Trophies, ${res.stickers} Stickers & 6 Endings!`,
        );
      }
    };
    const onOpenTrophies = () => {
      gameAudio.playConfirm();
      this.toggleDevMode(false);
      this.openTreasureRoom('collection');
    };

    if (isPortrait) {
      // Full-width stacked buttons on portrait so the long Unlock All label stays crisp and uncramped
      makeDevBtn(
        px,
        curY,
        innerW,
        btnH,
        '🏆 Unlock All Trophies & Stickers (+500 ★)',
        0x2e7d32,
        0xa5d6a7,
        logicalRow,
        onUnlockAll,
      );
      logicalRow += 1;
      curY += btnH + sGapY;
      makeDevBtn(
        px,
        curY,
        innerW,
        btnH,
        '🏅 Open Trophies',
        0x8d5524,
        0xffd54f,
        logicalRow,
        onOpenTrophies,
      );
      logicalRow += 1;
    } else {
      const unlockW = Math.floor(innerW * 0.67);
      const roomW = innerW - unlockW - sGapX;
      makeDevBtn(
        leftX + unlockW / 2,
        curY,
        unlockW,
        btnH,
        '🏆 Unlock All Trophies & Stickers (+500 ★)',
        0x2e7d32,
        0xa5d6a7,
        logicalRow,
        onUnlockAll,
      );
      makeDevBtn(
        leftX + unlockW + sGapX + roomW / 2,
        curY,
        roomW,
        btnH,
        '🏅 Open Trophies',
        0x8d5524,
        0xffd54f,
        logicalRow,
        onOpenTrophies,
      );
      logicalRow += 1;
    }

    // 2. Trigger Any of the 6 Streak Celebrations
    curY += btnH / 2 + secAfterGap + secHeaderH / 2;
    addSectionHeader(curY, '2. Trigger Any Streak Celebration (Live Preview)', '#80deea');
    curY += secHeaderH / 2 + headerToBtnGap + btnH / 2;

    const streakDefs: { kind: StreakCelebrationKind; label: string; col: number }[] = [
      { kind: 'star_rain', label: '⭐ Star Rain', col: 0xef6c00 },
      { kind: 'chest_explosion', label: '🎁 Chest Burst', col: 0x8d4c1c },
      { kind: 'unicorn_rainbow', label: '🦄 Unicorn', col: 0xab47bc },
      { kind: 'magic_gems', label: '💎 Magic Gems', col: 0x00838f },
      { kind: 'friendly_dragon', label: '🐉 Friendly Dragon', col: 0x2e7d32 },
      { kind: 'clown_cartwheel', label: '🤡 Clown Cartwheel', col: 0xd81b60 },
    ];

    const sCols = isPortrait ? 2 : 3;
    const sBtnW = Math.floor((innerW - sGapX * (sCols - 1)) / sCols);
    const sRows = Math.ceil(streakDefs.length / sCols);

    streakDefs.forEach((item, idx) => {
      const col = idx % sCols;
      const row = Math.floor(idx / sCols);
      const bx = leftX + col * (sBtnW + sGapX) + sBtnW / 2;
      const by = curY + row * (btnH + sGapY);
      makeDevBtn(bx, by, sBtnW, btnH, item.label, item.col, 0xffe082, logicalRow + row, () => {
        gameAudio.playStreakCheer();
        if (this.devStatusText?.active) {
          this.devStatusText.setText(`✨ Playing: ${item.label}!`);
        }
        // Briefly dim the modal so the full celebration animation shines clearly across the room
        if (this.devModalLayer?.active) {
          this.tweens.killTweensOf(this.devModalLayer);
          this.devModalLayer.setAlpha(0.22);
          this.time.delayedCall(2200, () => {
            if (this.devModalLayer?.active && this.devModeOpen) {
              this.tweens.add({ targets: this.devModalLayer, alpha: 1, duration: 240 });
            }
          });
        }
        playStreakCelebration(this, this.fxLayer, 5, {
          knight: this.knight,
          floorY: this.knightBase.y,
          forceKind: item.kind,
        });
      });
    });
    logicalRow += sRows;

    // 3. Preview Any of the 6 Rooftop Endings
    curY += (sRows - 1) * (btnH + sGapY) + btnH / 2 + secAfterGap + secHeaderH / 2;
    addSectionHeader(curY, '3. Preview Any Rooftop Ending (6)', '#f48fb1');
    curY += secHeaderH / 2 + headerToBtnGap + btnH / 2;

    const endingDefs: { type: EndingType; label: string; col: number }[] = [
      { type: 'dragon', label: '🐉 Sleepy Dragon', col: 0x388e3c },
      { type: 'treasure', label: '💎 Treasure Room', col: 0xd84315 },
      { type: 'garden', label: '🌸 Royal Garden', col: 0xc2185b },
      { type: 'banquet', label: '🍰 Starlight Banquet', col: 0x7b1fa2 },
      { type: 'observatory', label: '🔭 Observatory', col: 0x1565c0 },
      { type: 'parade', label: '🐾 Pet Parade', col: 0x00796b },
    ];

    const eCols = isPortrait ? 2 : 3;
    const eBtnW = Math.floor((innerW - sGapX * (eCols - 1)) / eCols);
    const eRows = Math.ceil(endingDefs.length / eCols);

    endingDefs.forEach((item, idx) => {
      const col = idx % eCols;
      const row = Math.floor(idx / eCols);
      const bx = leftX + col * (eBtnW + sGapX) + eBtnW / 2;
      const by = curY + row * (btnH + sGapY);
      makeDevBtn(bx, by, eBtnW, btnH, item.label, item.col, 0xfff59d, logicalRow + row, () => {
        gameAudio.playVictory();
        this.toggleDevMode(false);
        window.game?.triggerEnding?.({ mode: 'tower', endingType: item.type });
      });
    });
    logicalRow += eRows;

    // 4. Preview Any Tower Miniboss (Room 10/20 Random Pool + Room 30 Dragon)
    curY += (eRows - 1) * (btnH + sGapY) + btnH / 2 + secAfterGap + secHeaderH / 2;
    addSectionHeader(curY, '4. Preview Any Tower Miniboss (6)', '#ffcc80');
    curY += secHeaderH / 2 + headerToBtnGap + btnH / 2;

    const bossDefs: { id: string; room: number; label: string; col: number }[] = [
      { id: 'tincan_troll', room: 10, label: '🛡️ Tin-Can Troll', col: 0x546e7a },
      { id: 'clockwork_owl', room: 10, label: '🦉 Clockwork Owl', col: 0xe65100 },
      { id: 'clockwork_golem', room: 10, label: '⚙️ Clockwork Golem', col: 0x00796b },
      { id: 'slime_jester', room: 20, label: '🃏 Slime Jester', col: 0x8e24aa },
      { id: 'frost_yeti', room: 20, label: '❄️ Frost Yeti', col: 0x0277bd },
      { id: 'cardboard_dragon', room: 30, label: '🐉 Dragon (Rm 30)', col: 0xc62828 },
    ];

    const bCols = isPortrait ? 2 : 3;
    const bBtnW = Math.floor((innerW - sGapX * (bCols - 1)) / bCols);

    bossDefs.forEach((item, idx) => {
      const col = idx % bCols;
      const row = Math.floor(idx / bCols);
      const bx = leftX + col * (bBtnW + sGapX) + bBtnW / 2;
      const by = curY + row * (btnH + sGapY);
      makeDevBtn(bx, by, bBtnW, btnH, item.label, item.col, 0xffe082, logicalRow + row, () => {
        gameAudio.playConfirm();
        this.toggleDevMode(false);
        this.scene.start('GameScene', {
          mode: 'tower',
          gradeLevel: (GRADE_LEVELS[this.selectedSkillIdx]?.id ?? 1) as GradeLevelId,
          difficulty: (DIFFICULTY_LEVELS[this.selectedDifficultyIdx]?.id ?? 'knight') as DifficultyId,
          previewRoom: item.room,
          previewBossId: item.id,
        });
      });
    });

    // Status feedback line at bottom of modal
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    const defaultTip = isTouch
      ? 'Tip: Open anytime with Shift+D or 5 taps on the Title!'
      : 'Arrows / Tab Move · Space / Enter Select · Esc Close · Shift+D Toggle';
    this.devStatusText = this.add
      .text(px, py + panelH / 2 - (isShortLandscape ? 13 : 18), defaultTip, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isShortLandscape ? '11px' : isPortrait ? '12px' : '13px',
        color: '#ffe082',
      })
      .setOrigin(0.5);
    if (this.devStatusText.width > innerW) {
      this.devStatusText.setScale(innerW / this.devStatusText.width);
    }
    this.devModalLayer.add(this.devStatusText);

    if (preserveFocus) {
      this.devModalFocusIdx = Phaser.Math.Clamp(
        this.devModalFocusIdx,
        0,
        Math.max(0, this.devModalButtons.length - 1),
      );
    } else {
      // Focus the first main action button (Unlock All) by default; Up/Shift+Tab reaches Close
      this.devModalFocusIdx = this.devModalButtons.length > 1 ? 1 : 0;
    }
    this.refreshDevModalFocusVisuals();
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.bgTile.tilePositionX += dt * 16;
    const frameScale = dt * 60;
    for (let idx = 0; idx < this.floatingGems.length; idx++) {
      const gem = this.floatingGems[idx];
      gem.y += Math.sin(time * 0.0025 + idx * 1.6) * 0.25 * frameScale;
      gem.rotation = Math.sin(time * 0.002 + idx) * 0.14;
    }
  }
}
