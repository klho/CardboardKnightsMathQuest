import Phaser from 'phaser';
import {
  SKILL_FLOORS,
  SKILL_ROOMS,
  TOWER_ROOMS,
  generateGradeProblem,
  generateSkillProblemForDifficulty,
  generateStackedAdditionProblem,
  generateStackedDivisionProblem,
  generateStackedMultiplicationProblem,
  generateStackedSubtractionProblem,
  getGradeDef,
  getTierGemReward,
  normalizeEnabledGrades,
} from '../math/problems';
import { gameAudio } from '../services/audio';
import { evaluateModeCollectibles } from '../data/collectibles';
import { STICKER_BY_ID, type StickerId } from '../data/stickers';
import type { HeroGender } from '../data/themes';
import {
  getActiveTheme,
  getHeroGender,
  getUnlockedStickers,
  pickNextEnding,
  recordCorrectAnswerForStickers,
  recordEndOfRunMastery,
  recordLeaderboardRun,
  recordProgress,
  setHeroGender,
  unlockCollectibles,
} from '../services/storage';
import { syncGameState } from '../stateBridge';
import type {
  CartesianGraphSpec,
  DifficultyId,
  GameMode,
  GradeLevelId,
  HintVisual,
  MathProblem,
  MeasurementDiagramSpec,
  ShapeDiagramSpec,
  SkillFloorId,
  SpeedrunVariant,
  StackedMathConfig,
  StackedOperator,
  StackedWorkRow,
} from '../types';
import { createPackedSprite, getAnimMeta } from '../utils/animHelper';
import {
  createStyledKnightSprite,
  getHeroStaticKey,
  playKnightAnim,
  prewarmKnightAnims,
  queueThemeHeroPacks,
} from '../utils/knightAppearance';
import { triggerHeroPetReaction, triggerHeroPetTap } from '../utils/heroTrinket';
import { bindMuteButtonWithDebugLongPress } from '../utils/muteButtonHelper';
import { createFullscreenButton } from '../utils/fullscreenHelper';
import {
  ensureQuirkAndCelebrationTextures,
  playDoorKnockQuirk,
  playKnightTapQuirk,
  playStreakCelebration,
  type StreakCelebrationKind,
} from '../utils/quirksAndCelebrations';
import {
  getThemeBgKey,
  getThemeDoorKey,
  queueCelebrationSprites,
  queueThemeBgAsset,
  queueThemeDoorAsset,
} from '../utils/themeWorldTextures';

const SPEEDRUN_SECONDS = 60;
const STREAK_SPARKLE_COLORS = [0xffd54f, 0xff7043, 0x4dd0e1, 0xba68c8, 0x81c784, 0xfff176];

interface MinibossDef {
  id: string;
  name: string;
  subtitle: string;
  texture: string;
  accent: number;
  hitQuips: string[];
  defeatMsg: string;
}

const MINIBOSS_POOL: MinibossDef[] = [
  {
    id: 'tincan_troll',
    name: 'Tin-Can Troll',
    subtitle: 'Bridge Guardian',
    texture: 'boss_tincan_troll',
    accent: 0x607d8b,
    hitQuips: ['Clang!', 'Bonk!', 'Tin-tastic!'],
    defeatMsg: 'Tin-Can Troll waves the white flag!',
  },
  {
    id: 'clockwork_owl',
    name: 'Clockwork Owl',
    subtitle: 'Gear-Keeper',
    texture: 'boss_clockwork_owl',
    accent: 0xef6c00,
    hitQuips: ['Whirrr!', 'Hoot-clank!', 'Springs!'],
    defeatMsg: 'Clockwork Owl winds down with a bow!',
  },
  {
    id: 'clockwork_golem',
    name: 'Clockwork Golem',
    subtitle: 'Stone-Gear Titan',
    texture: 'boss_clockwork_golem',
    accent: 0x26a69a,
    hitQuips: ['Clunk-clatter!', 'Rumble-tumble!', 'Gear-ific!'],
    defeatMsg: 'Clockwork Golem gives a gentle stone salute!',
  },
  {
    id: 'slime_jester',
    name: 'Royal Slime Jester',
    subtitle: 'Bouncy Trickster',
    texture: 'boss_slime_jester',
    accent: 0xab47bc,
    hitQuips: ['Boing-o!', 'Jingle-jangle!', 'Wobble-pop!'],
    defeatMsg: 'Royal Slime Jester tips his bell hat and bounces away!',
  },
  {
    id: 'frost_yeti',
    name: 'Frost Yeti',
    subtitle: 'Snowdrift Guardian',
    texture: 'boss_frost_yeti',
    accent: 0x29b6f6,
    hitQuips: ['Brrr-avo!', 'Snow-way!', 'Chilly wobble!'],
    defeatMsg: 'Frost Yeti chuckles warmly and bows!',
  },
];

const FINAL_BOSS_DEF: MinibossDef = {
  id: 'cardboard_dragon',
  name: 'Crowned Cardboard Dragon',
  subtitle: 'Spire Boss',
  texture: 'boss_cardboard_dragon',
  accent: 0xc62828,
  hitQuips: ['Paper puff!', 'Tape wobble!', 'Royal whoa!'],
  defeatMsg: 'Cardboard Dragon bows to the Star Knight!',
};

interface TierTheme {
  tier: number;
  realmName: string;
  doorTint: number;
  washColor: number;
  washAlpha: number;
  panelBg: number;
  panelBorder: number;
  badgeColor: number;
  moteColor: number;
}

const TIER_THEMES: TierTheme[] = [
  {
    tier: 1,
    realmName: 'Sunny Courtyard',
    doorTint: 0xffffff,
    washColor: 0xfff3c4,
    washAlpha: 0.06,
    panelBg: 0xfff7e2,
    panelBorder: 0x6d3b14,
    badgeColor: 0x4caf50,
    moteColor: 0xffe082,
  },
  {
    tier: 2,
    realmName: 'Azure Sky Gallery',
    doorTint: 0xd9f0ff,
    washColor: 0x29b6f6,
    washAlpha: 0.22,
    panelBg: 0xf2faff,
    panelBorder: 0x1b4f72,
    badgeColor: 0x0288d1,
    moteColor: 0x81d4fa,
  },
  {
    tier: 3,
    realmName: 'Amber Sunset Hall',
    doorTint: 0xffd7b0,
    washColor: 0xff8f00,
    washAlpha: 0.24,
    panelBg: 0xfff5e4,
    panelBorder: 0x8d3b0f,
    badgeColor: 0xf57c00,
    moteColor: 0xffcc80,
  },
  {
    tier: 4,
    realmName: 'Twilight Amethyst Keep',
    doorTint: 0xdfc8ff,
    washColor: 0x6a1b9a,
    washAlpha: 0.28,
    panelBg: 0xf8f1ff,
    panelBorder: 0x4a148c,
    badgeColor: 0x8e24aa,
    moteColor: 0xe1bee7,
  },
  {
    tier: 5,
    realmName: 'Starlight Spire',
    doorTint: 0xffc4cc,
    washColor: 0x880e4f,
    washAlpha: 0.3,
    panelBg: 0xfff2f3,
    panelBorder: 0x7f1d1d,
    badgeColor: 0xd32f2f,
    moteColor: 0xffd54f,
  },
  {
    tier: 6,
    realmName: 'Emerald Conservatory',
    doorTint: 0xcdf5e6,
    washColor: 0x00796b,
    washAlpha: 0.24,
    panelBg: 0xf0fbf7,
    panelBorder: 0x004d40,
    badgeColor: 0x00897b,
    moteColor: 0x80cbc4,
  },
  {
    tier: 7,
    realmName: 'Moonlit Sapphire Vault',
    doorTint: 0xc9e2ff,
    washColor: 0x1565c0,
    washAlpha: 0.28,
    panelBg: 0xf0f6ff,
    panelBorder: 0x0d47a1,
    badgeColor: 0x1e88e5,
    moteColor: 0x90caf9,
  },
  {
    tier: 8,
    realmName: 'Golden Crown Citadel',
    doorTint: 0xffecbd,
    washColor: 0xf9a825,
    washAlpha: 0.24,
    panelBg: 0xfffbeb,
    panelBorder: 0x8d4e00,
    badgeColor: 0xef6c00,
    moteColor: 0xffe082,
  },
  {
    tier: 9,
    realmName: 'Aurora Prism Belfry',
    doorTint: 0xfad2ef,
    washColor: 0xad1457,
    washAlpha: 0.27,
    panelBg: 0xfff2fa,
    panelBorder: 0x6a0f49,
    badgeColor: 0xc2185b,
    moteColor: 0xf48fb1,
  },
  {
    tier: 10,
    realmName: 'Celestial Star Summit',
    doorTint: 0xd4d9ff,
    washColor: 0x283593,
    washAlpha: 0.3,
    panelBg: 0xf2f4ff,
    panelBorder: 0x1a237e,
    badgeColor: 0x3949ab,
    moteColor: 0xffd54f,
  },
];

function getTierTheme(tier: number): TierTheme {
  const idx = Math.max(0, Math.round(tier) - 1) % TIER_THEMES.length;
  return TIER_THEMES[idx];
}

function isMilestoneStreak(streak: number): boolean {
  return streak === 3 || streak === 5 || (streak >= 10 && streak % 5 === 0);
}

interface GameSceneData {
  mode?: GameMode;
  skillFloor?: SkillFloorId;
  lockedTier?: number | null;
  enabledSkills?: SkillFloorId[];
  speedrunVariant?: SpeedrunVariant;
  enabledGrades?: number[];
  gradeLevel?: GradeLevelId;
  difficulty?: DifficultyId;
  previewRoom?: number;
  previewBossId?: string;
}

type StackedBoxRow = string;

interface StackedBoxRef {
  key: string;
  row: StackedBoxRow;
  col: number;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  txt: Phaser.GameObjects.Text;
  w: number;
  h: number;
  workKind?: StackedWorkRow['kind'];
  prefilledVal?: string;
}

export class GameScene extends Phaser.Scene {
  private mode: GameMode = 'tower';
  private speedrunVariant: SpeedrunVariant = 'classic';
  private skillFloor: SkillFloorId = 'addition';
  private gradeLevel: GradeLevelId = 1;
  private difficulty: DifficultyId = 'knight';
  private lockedTier: number | null = null;
  private enabledSkills?: SkillFloorId[];
  private enabledGrades?: number[];
  private initialPreviewRoom: number | null = null;
  private initialPreviewBossId?: string;

  private room = 1;
  private totalRooms = TOWER_ROOMS;
  private gemsEarned = 0;
  private score = 0;
  private streak = 0;
  private bestStreak = 0;
  private solvedCount = 0;

  // Adaptive difficulty pacing state
  private currentTier = 1;
  private appliedThemeTier = 1;
  private tierCleanStreak = 0;
  private tierStruggleCount = 0;
  private pendingTierNotice: { text: string; color: number } | null = null;
  private pendingTierTransition: { fromTier: number; toTier: number } | null = null;

  // Miniboss state (Rooms 10, 20, 30 in Tower Climb)
  private runMinibosses: Record<number, MinibossDef> = {};
  private activeBoss: MinibossDef | null = null;
  private activeBossRoom: number | null = null;
  private bossBaseScale = 1;
  private bossIdleTween?: Phaser.Tweens.Tween;
  private bossHp = 0;
  private bossMaxHp = 3;
  private bossHitIndex = 0; // 0, 1, 2 for the 3 problems needed to defeat a miniboss
  private minibossesDefeatedInRun = 0;
  private bossSprite?: Phaser.GameObjects.Image;
  private bossHudContainer?: Phaser.GameObjects.Container;
  private bossFlagContainer?: Phaser.GameObjects.Container;

  // Long-form stacked arithmetic state
  private stackedCarries: Record<number, string> = {};
  private stackedAnswers: Record<number, string> = {};
  private stackedWorkValues: Record<string, Record<number, string>> = {};
  private stackedRemainder = '';
  private stackedFocus: { row: StackedBoxRow; col: number } = { row: 'answer', col: 0 };
  private stackedBoxRefs: Map<string, StackedBoxRef> = new Map();
  private stackedErrorBoxes: Set<string> = new Set();

  private currentProblem!: MathProblem;
  private selectedChoice = 0;
  private typedAnswer = '';
  private wrongAttempts = 0;
  private totalWrongAttempts = 0;
  private gargoyleActive = false;
  private hintModalOpen = false;
  private hintBtnSecondRow = false;
  private phase: 'question' | 'hint' | 'celebrating' | 'walking' | 'transition' | 'finishing' = 'question';

  private timeRemaining = 0;
  private scrollVelocity = 0;

  // World display objects
  private bgTile!: Phaser.GameObjects.TileSprite;
  private bgAtmosphere!: Phaser.GameObjects.Rectangle;
  private ambientMotes: { obj: Phaser.GameObjects.Arc; vy: number; phase: number }[] = [];
  private door!: Phaser.GameObjects.Sprite;
  private doorBase = { x: 0, y: 0, scale: 1 };
  private knight!: Phaser.GameObjects.Sprite;
  private knightBase = { x: 0, y: 0, scale: 1 };
  private gargoyle!: Phaser.GameObjects.Sprite;

  // Containers
  private hudLayer!: Phaser.GameObjects.Container;
  private puzzleLayer!: Phaser.GameObjects.Container;
  private hintLayer!: Phaser.GameObjects.Container;
  private graphZoomLayer!: Phaser.GameObjects.Container;
  private fxLayer!: Phaser.GameObjects.Container;
  private celebrationLayer!: Phaser.GameObjects.Container;
  private transitionLayer!: Phaser.GameObjects.Container;

  private choiceContainers: Phaser.GameObjects.Container[] = [];
  private answerBoxContainer?: Phaser.GameObjects.Container;
  private answerBoxBg?: Phaser.GameObjects.Graphics;
  private answerBoxRect?: { w: number; h: number };
  private answerBoxText?: Phaser.GameObjects.Text;
  private keypadKeyContainers: Map<string, Phaser.GameObjects.Container> = new Map();
  private plotCursor: { x: number; y: number } = { x: 0, y: 0 };
  private plotMarkerContainer?: Phaser.GameObjects.Container;
  private plotReadoutText?: Phaser.GameObjects.Text;
  private plotGridMetrics?: {
    originX: number;
    originY: number;
    stepX: number;
    stepY: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  private graphZoomOpen = false;
  private zoomPlotMarkerContainer?: Phaser.GameObjects.Container;
  private zoomPlotReadoutText?: Phaser.GameObjects.Text;
  private zoomPlotGridMetrics?: {
    originX: number;
    originY: number;
    stepX: number;
    stepY: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  private feedbackText?: Phaser.GameObjects.Text;
  private timerBarFill?: Phaser.GameObjects.Graphics;
  private timerLabel?: Phaser.GameObjects.Text;
  private hudGemText?: Phaser.GameObjects.Text;
  private hudRoomText?: Phaser.GameObjects.Text;
  private hudRoomMaxTextW = 0;
  private hudStreakContainer?: Phaser.GameObjects.Container;
  private hudStreakBg?: Phaser.GameObjects.Graphics;
  private hudStreakText?: Phaser.GameObjects.Text;
  private muteBtnBg?: Phaser.GameObjects.Graphics;
  private muteBtnRect?: { x: number; y: number; w: number; h: number };
  private muteLabel?: Phaser.GameObjects.Text;

  private onResizeBound?: () => void;
  private onHeroLoadCompleteBound?: () => void;
  private atmosphereTween?: Phaser.Tweens.Tween;

  constructor() {
    super({ key: 'GameScene' });
  }

  private assignRunMinibosses(): void {
    const pool = [...MINIBOSS_POOL];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.runMinibosses = {
      10: pool[0],
      20: pool[1],
      30: FINAL_BOSS_DEF,
    };
  }

  private getMinibossForRoom(room: number): MinibossDef | null {
    return this.mode === 'tower' ? (this.runMinibosses[room] ?? null) : null;
  }

  init(data?: GameSceneData): void {
    this.mode = data?.mode ?? 'tower';
    this.speedrunVariant =
      data?.mode === 'speedrun' && data?.speedrunVariant === 'time_bonus' ? 'time_bonus' : 'classic';
    this.skillFloor = data?.skillFloor ?? 'addition';
    this.gradeLevel =
      typeof data?.gradeLevel === 'number' && data.gradeLevel >= 0 && data.gradeLevel <= 8
        ? (Math.round(data.gradeLevel) as GradeLevelId)
        : this.mode === 'speedrun'
          ? 2
          : 1;
    this.difficulty =
      data?.difficulty === 'squire' || data?.difficulty === 'champion' ? data.difficulty : 'knight';
    this.lockedTier =
      this.mode === 'practice' && typeof data?.lockedTier === 'number'
        ? Phaser.Math.Clamp(Math.round(data.lockedTier), 1, 5)
        : null;
    this.enabledSkills =
      this.mode !== 'skill' && Array.isArray(data?.enabledSkills) && data.enabledSkills.length > 0
        ? [...data.enabledSkills]
        : undefined;
    this.enabledGrades =
      this.mode === 'tower' && Array.isArray(data?.enabledGrades) && data.enabledGrades.length > 0
        ? normalizeEnabledGrades(data.enabledGrades)
        : undefined;
    this.initialPreviewRoom =
      typeof data?.previewRoom === 'number' && data.previewRoom >= 1 ? Math.round(data.previewRoom) : null;
    this.initialPreviewBossId = typeof data?.previewBossId === 'string' ? data.previewBossId : undefined;
    this.room = 1;
    this.totalRooms =
      this.mode === 'tower' ? TOWER_ROOMS : this.mode === 'skill' ? SKILL_ROOMS : 99;
    this.gemsEarned = 0;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.solvedCount = 0;
    this.currentTier =
      this.mode === 'practice' && this.lockedTier !== null ? this.lockedTier : 1;
    this.appliedThemeTier = this.currentTier;
    this.tierCleanStreak = 0;
    this.tierStruggleCount = 0;
    this.pendingTierNotice = null;
    this.pendingTierTransition = null;
    this.assignRunMinibosses();
    this.activeBoss = null;
    this.activeBossRoom = null;
    this.bossBaseScale = 1;
    this.bossIdleTween = undefined;
    this.bossHp = 0;
    this.bossMaxHp = 3;
    this.bossHitIndex = 0;
    this.minibossesDefeatedInRun = 0;
    this.bossSprite = undefined;
    this.bossHudContainer = undefined;
    this.bossFlagContainer = undefined;
    this.stackedCarries = {};
    this.stackedAnswers = {};
    this.stackedWorkValues = {};
    this.stackedRemainder = '';
    this.stackedFocus = { row: 'answer', col: 0 };
    this.stackedBoxRefs = new Map();
    this.stackedErrorBoxes = new Set();
    this.selectedChoice = 0;
    this.typedAnswer = '';
    this.wrongAttempts = 0;
    this.totalWrongAttempts = 0;
    this.gargoyleActive = this.mode === 'practice';
    this.hintModalOpen = false;
    this.hintBtnSecondRow = false;
    this.phase = 'question';
    this.timeRemaining = this.mode === 'speedrun' ? SPEEDRUN_SECONDS : 0;
    this.scrollVelocity = 0;
  }

  private queueGameSceneExtraImages(): boolean {
    const gameImages: readonly [string, string][] = [
      ['tier_stairway', 'assets/sprites/tier_stairway.png'],
      ['boss_tincan_troll', 'assets/sprites/boss_tincan_troll.png'],
      ['boss_clockwork_owl', 'assets/sprites/boss_clockwork_owl.png'],
      ['boss_clockwork_golem', 'assets/sprites/boss_clockwork_golem.png'],
      ['boss_slime_jester', 'assets/sprites/boss_slime_jester.png'],
      ['boss_frost_yeti', 'assets/sprites/boss_frost_yeti.png'],
      ['boss_cardboard_dragon', 'assets/sprites/boss_cardboard_dragon.png'],
    ];
    let queued = queueCelebrationSprites(this);
    for (const [key, url] of gameImages) {
      if (!this.textures.exists(key)) {
        this.load.image(key, url);
        queued = true;
      }
    }
    return queued;
  }

  preload(): void {
    const activeTheme = getActiveTheme();
    queueThemeBgAsset(this, activeTheme);
    queueThemeDoorAsset(this, activeTheme);
    queueThemeHeroPacks(this, activeTheme);
    if (this.initialPreviewRoom !== null) {
      this.queueGameSceneExtraImages();
    }
  }

  create(): void {
    if (this.initialPreviewRoom === null && this.queueGameSceneExtraImages()) {
      this.load.start();
    }
    const { width, height } = this.scale;
    this.ensureStreakSparkleTextures();
    ensureQuirkAndCelebrationTextures(this);

    const activeTheme = getActiveTheme();
    const bgKey = getThemeBgKey(this, activeTheme);
    const doorKey = getThemeDoorKey(this, activeTheme);

    this.bgTile = this.add.tileSprite(0, 0, width, height, bgKey).setOrigin(0, 0).setDepth(0);
    this.updateBgScale(width, height);

    // Atmospheric color-scheme overlay & floating motes that shift as difficulty tiers progress
    const initialTheme = getTierTheme(this.currentTier);
    this.bgAtmosphere = this.add
      .rectangle(0, 0, width, height, initialTheme.washColor, initialTheme.washAlpha)
      .setOrigin(0, 0)
      .setDepth(1);

    this.ambientMotes = [];
    for (let i = 0; i < 14; i++) {
      const mote = this.add
        .circle(Math.random() * width, Math.random() * height * 0.85, 2 + Math.random() * 2.5, initialTheme.moteColor, 0.45)
        .setDepth(2);
      this.ambientMotes.push({
        obj: mote,
        vy: 8 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Castle / Theme door (closed = frame 0, open = frame 1) — clickable when locked for a playful knock!
    this.door = this.add.sprite(0, 0, doorKey, 0).setOrigin(0.5, 1.0).setDepth(4);
    this.door.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      this.triggerDoorKnock();
    });

    // Friendly stone gargoyle (always visible in Practice Nook; otherwise appears after 2 misses)
    this.gargoyle = createPackedSprite(this, 0, 0, 'gargoyle_idle', 'gargoyle_static');
    this.gargoyle.setDepth(6).setVisible(this.mode === 'practice');

    // Cardboard Knight wearing equipped Dress-Up Shop cosmetics — clickable for a playful hop!
    prewarmKnightAnims(this);
    this.knight = createStyledKnightSprite(this, 0, 0, 'knight_idle');
    this.knight.setDepth(7);
    this.knight.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      this.triggerKnightTap();
    });

    // UI layers (celebrationLayer sits at depth 18 so streak animations never obscure the math panel)
    this.fxLayer = this.add.container(0, 0).setDepth(15);
    this.celebrationLayer = this.add.container(0, 0).setDepth(18);
    this.puzzleLayer = this.add.container(0, 0).setDepth(20);
    this.hudLayer = this.add.container(0, 0).setDepth(30);
    this.transitionLayer = this.add.container(0, 0).setDepth(38).setVisible(false);
    this.hintLayer = this.add.container(0, 0).setDepth(40).setVisible(false);
    this.graphZoomLayer = this.add.container(0, 0).setDepth(45).setVisible(false);
    this.graphZoomOpen = false;

    this.applyTierTheme(this.currentTier, false);
    this.layoutWorld();
    this.buildHUD();
    if (this.initialPreviewRoom !== null) {
      this.jumpToRoomForPreview(this.initialPreviewRoom, 0, this.initialPreviewBossId);
    } else {
      this.loadNextProblem();
    }
    this.bindInput();

    let lastResizeW = Math.round(this.scale.width);
    let lastResizeH = Math.round(this.scale.height);
    this.onResizeBound = () => {
      if (!this.scene.isActive()) return;
      const rw = Math.round(this.scale.width);
      const rh = Math.round(this.scale.height);
      if (rw === lastResizeW && rh === lastResizeH) return;
      lastResizeW = rw;
      lastResizeH = rh;
      this.updateBgScale(this.scale.width, this.scale.height);
      this.bgAtmosphere.setSize(this.scale.width, this.scale.height);
      this.layoutWorld();
      this.buildHUD();
      if (this.phase !== 'transition') {
        this.renderProblemUI();
      }
      if (this.hintModalOpen) {
        this.renderHintModal();
      }
      if (this.graphZoomOpen) {
        this.renderGraphZoomModal();
      }
    };
    this.scale.on('resize', this.onResizeBound);
    const unsubMute = gameAudio.onMuteChange((muted) => {
      if (this.scene.isActive()) {
        this.updateMuteVisual(muted);
      }
    });
    this.events.once('shutdown', () => {
      unsubMute();
      gameAudio.setBgmTrack('bgm');
      if (this.onHeroLoadCompleteBound) {
        this.load.off(Phaser.Loader.Events.COMPLETE, this.onHeroLoadCompleteBound);
        this.onHeroLoadCompleteBound = undefined;
      }
      if (this.atmosphereTween) {
        this.atmosphereTween.stop();
        this.atmosphereTween = undefined;
      }
      if (this.bossIdleTween) {
        this.bossIdleTween.stop();
        this.bossIdleTween = undefined;
      }
      this.tweens.killAll();
      this.ambientMotes = [];
      if (this.onResizeBound) {
        this.scale.off('resize', this.onResizeBound);
      }
    });

    gameAudio.startBgm();
    this.pushState();
  }

  private applyTierTheme(tier: number, animate: boolean): void {
    const theme = getTierTheme(tier);
    const prevTheme = getTierTheme(this.appliedThemeTier);
    this.appliedThemeTier = tier;

    if (this.atmosphereTween) {
      this.atmosphereTween.stop();
      this.atmosphereTween = undefined;
    }

    if (!animate) {
      this.bgAtmosphere.setFillStyle(theme.washColor, theme.washAlpha);
      for (const m of this.ambientMotes) {
        m.obj.setFillStyle(theme.moteColor, 0.48);
      }
      return;
    }

    const fromR = (prevTheme.washColor >> 16) & 0xff;
    const fromG = (prevTheme.washColor >> 8) & 0xff;
    const fromB = prevTheme.washColor & 0xff;
    const toR = (theme.washColor >> 16) & 0xff;
    const toG = (theme.washColor >> 8) & 0xff;
    const toB = theme.washColor & 0xff;
    const fromAlpha = prevTheme.washAlpha;
    const toAlpha = theme.washAlpha;

    this.atmosphereTween = this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 480,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        if (!this.bgAtmosphere?.active) return;
        const frac = tw.getValue() ?? 0;
        const r = Math.round(fromR + (toR - fromR) * frac);
        const g = Math.round(fromG + (toG - fromG) * frac);
        const b = Math.round(fromB + (toB - fromB) * frac);
        const washHex = (r << 16) | (g << 8) | b;
        const washAlpha = fromAlpha + (toAlpha - fromAlpha) * frac;
        this.bgAtmosphere.setFillStyle(washHex, washAlpha);
      },
      onComplete: () => {
        this.atmosphereTween = undefined;
      },
    });

    for (const m of this.ambientMotes) {
      m.obj.setFillStyle(theme.moteColor, 0.52);
    }
  }

  private showTierTransitionBanner(text: string, color: number): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const bannerY = isPortrait ? Math.max(68, h * 0.082) : Math.max(42, h * 0.056);
    const container = this.add.container(w / 2, bannerY - 14).setDepth(35).setAlpha(0);

    const lbl = this.add
      .text(0, 0, text, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: w < 640 ? '15px' : '19px',
        color: '#ffffff',
        stroke: '#3e2723',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const pillW = Math.min(w - 28, lbl.width + 34);
    const pillH = 38;
    const bg = this.add.graphics();
    bg.fillStyle(color, 0.96);
    bg.fillRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, 16);
    bg.lineStyle(3, 0xfff59d, 1);
    bg.strokeRoundedRect(-pillW / 2, -pillH / 2, pillW, pillH, 16);

    container.add(bg);
    container.add(lbl);
    if (lbl.width > pillW - 20) {
      lbl.setScale((pillW - 20) / lbl.width);
    }

    this.tweens.add({
      targets: container,
      y: bannerY,
      alpha: 1,
      duration: 280,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(1550, () => {
          if (!this.scene.isActive()) return;
          this.tweens.add({
            targets: container,
            y: bannerY - 22,
            alpha: 0,
            duration: 320,
            ease: 'Quad.easeIn',
            onComplete: () => container.destroy(),
          });
        });
      },
    });
  }

  private updateBgScale(w: number, h: number): void {
    const texKey = this.bgTile?.texture?.key || 'bg_castle';
    const tex = this.textures.get(texKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
    const srcH = (tex as HTMLImageElement)?.naturalHeight || tex?.height || 1024;
    const scale = h / srcH;
    this.bgTile.setSize(w, h);
    this.bgTile.setTileScale(scale, scale);
  }

  private getFloorY(): number {
    return this.scale.height * 0.9;
  }

  private layoutWorld(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const floorY = this.getFloorY();
    const charScale = Phaser.Math.Clamp(h / 720, 0.56, 1.12);

    // Door on the right side
    const doorScale = Phaser.Math.Clamp((h * 0.34) / 320, 0.42, 0.88);
    const doorX = isPortrait ? w * 0.8 : w * 0.83;
    const doorY = floorY + 4;
    this.doorBase = { x: doorX, y: doorY, scale: doorScale };
    this.door.setScale(doorScale);
    this.door.setPosition(doorX, doorY);
    this.door.setAngle(0);

    // Knight on the left side (unless walking)
    const knightX = isPortrait ? w * 0.22 : w * 0.2;
    this.knightBase = { x: knightX, y: floorY, scale: charScale };
    if (this.phase !== 'walking') {
      if (!this.knight.getData('tapBusy')) {
        this.knight.setPosition(knightX, floorY);
        this.knight.setScale(charScale);
        this.knight.setAngle(0);
      }
    } else {
      this.knight.y = floorY;
      this.knight.setScale(charScale);
    }

    // Gargoyle perched beside the door
    this.gargoyle.setScale(charScale * 0.92);
    this.gargoyle.setPosition(
      this.door.x - (isPortrait ? 85 : 135) * charScale,
      floorY,
    );

    // Miniboss stands proudly guarding the castle door!
    if (this.bossSprite && this.bossSprite.active) {
      const bossScale = charScale * (isPortrait ? 0.56 : 0.64);
      const bossX = isPortrait ? w * 0.72 : w * 0.74;
      this.bossBaseScale = bossScale;
      this.bossSprite.setScale(bossScale);
      this.bossSprite.setPosition(bossX, floorY + 2);
      if (this.bossIdleTween) {
        this.startBossIdleTween();
      }
      if (this.bossHudContainer && this.bossHudContainer.active) {
        this.bossHudContainer.setPosition(bossX, floorY - 315 * bossScale - 18);
      }
      if (this.bossFlagContainer && this.bossFlagContainer.active) {
        this.bossFlagContainer.setPosition(bossX - 52 * bossScale, floorY - 190 * bossScale);
      }
    }
  }

  private bindInput(): void {
    this.input.keyboard?.on('keydown-LEFT', () => {
      if (this.phase === 'question' && this.currentProblem?.inputMode === 'stacked') {
        this.moveStackedFocus(-1, 0);
        return;
      }
      if (this.phase === 'question' && this.currentProblem?.inputMode === 'plot') {
        this.movePlotCursor(-1, 0);
        return;
      }
      this.moveChoice(-1);
    });
    this.input.keyboard?.on('keydown-UP', () => {
      if (this.phase === 'question' && this.currentProblem?.inputMode === 'stacked') {
        this.moveStackedFocus(0, -1);
        return;
      }
      if (this.phase === 'question' && this.currentProblem?.inputMode === 'plot') {
        this.movePlotCursor(0, 1);
        return;
      }
      this.moveChoice(-1);
    });
    this.input.keyboard?.on('keydown-RIGHT', () => {
      if (this.phase === 'question' && this.currentProblem?.inputMode === 'stacked') {
        this.moveStackedFocus(1, 0);
        return;
      }
      if (this.phase === 'question' && this.currentProblem?.inputMode === 'plot') {
        this.movePlotCursor(1, 0);
        return;
      }
      this.moveChoice(1);
    });
    this.input.keyboard?.on('keydown-DOWN', () => {
      if (this.phase === 'question' && this.currentProblem?.inputMode === 'stacked') {
        this.moveStackedFocus(0, 1);
        return;
      }
      if (this.phase === 'question' && this.currentProblem?.inputMode === 'plot') {
        this.movePlotCursor(0, -1);
        return;
      }
      this.moveChoice(1);
    });
    this.input.keyboard?.on('keydown-TAB', (ev: KeyboardEvent) => {
      if (this.phase !== 'question' || this.currentProblem?.inputMode !== 'stacked') return;
      ev.preventDefault();
      this.stepStackedFocusOrder(ev.shiftKey ? -1 : 1);
    });
    this.input.keyboard?.on('keydown-SPACE', (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      ev.preventDefault();
      this.handleConfirm();
    });
    this.input.keyboard?.on('keydown-ENTER', (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      ev.preventDefault();
      this.handleConfirm();
    });
    this.input.keyboard?.on('keydown', (ev: KeyboardEvent) => {
      if (this.phase !== 'question') return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const mode = this.currentProblem?.inputMode;
      if (mode === 'keypad') {
        if (/^[0-9]$/.test(ev.key)) {
          ev.preventDefault();
          this.appendKeypadDigit(ev.key);
        } else if (ev.key === 'Backspace' || ev.key === 'Delete') {
          ev.preventDefault();
          this.backspaceKeypadDigit();
        }
      } else if (mode === 'stacked') {
        if (/^[0-9]$/.test(ev.key)) {
          ev.preventDefault();
          this.enterStackedDigit(ev.key);
        } else if (ev.key === 'Backspace' || ev.key === 'Delete') {
          ev.preventDefault();
          this.backspaceStackedDigit();
        }
      }
    });
    this.input.keyboard?.on('keydown-H', () => {
      if (this.mode === 'practice') {
        if (this.hintModalOpen) {
          this.closeHintModal();
        } else if (this.phase === 'question') {
          this.showGargoyleHint(true);
        }
      }
    });
    this.input.keyboard?.on('keydown-Z', (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      if (this.graphZoomOpen) {
        this.closeGraphZoom();
      } else if (this.phase === 'question' && this.currentProblem?.visualGraph) {
        this.openGraphZoom();
      }
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.graphZoomOpen) {
        this.closeGraphZoom();
      } else if (this.hintModalOpen) {
        this.closeHintModal();
      } else {
        gameAudio.playMove();
        this.scene.start('TitleScene');
      }
    });
  }

  public applyHeroGenderLive(gender: HeroGender): void {
    setHeroGender(gender);
    if (!this.scene.isActive() || !this.knight?.active) return;
    const themeId = getActiveTheme();
    const desiredAnim: 'knight_idle' | 'knight_walk' =
      this.phase === 'walking' ? 'knight_walk' : 'knight_idle';
    if (queueThemeHeroPacks(this, themeId, gender)) {
      const staticKey = getHeroStaticKey(themeId, gender);
      if (this.textures.exists(staticKey)) {
        this.knight.stop();
        this.knight.setTexture(staticKey).setOrigin(0.5, 1.0);
      }
      if (this.onHeroLoadCompleteBound) {
        this.load.off(Phaser.Loader.Events.COMPLETE, this.onHeroLoadCompleteBound);
      }
      this.onHeroLoadCompleteBound = () => {
        this.onHeroLoadCompleteBound = undefined;
        if (
          this.scene.isActive() &&
          this.knight?.active &&
          getActiveTheme() === themeId &&
          getHeroGender() === gender
        ) {
          prewarmKnightAnims(this, themeId, gender);
          const animNow: 'knight_idle' | 'knight_walk' =
            this.phase === 'walking' ? 'knight_walk' : 'knight_idle';
          playKnightAnim(this, this.knight, animNow, false, 1, undefined, themeId, gender);
        }
      };
      this.load.once(Phaser.Loader.Events.COMPLETE, this.onHeroLoadCompleteBound);
      if (!this.load.isLoading()) {
        this.load.start();
      }
    } else {
      prewarmKnightAnims(this, themeId, gender);
      playKnightAnim(this, this.knight, desiredAnim, false, 1, undefined, themeId, gender);
    }
    this.pushState();
  }

  private moveChoice(delta: number): void {
    if (this.phase !== 'question' || this.graphZoomOpen) return;
    if (
      this.currentProblem?.inputMode === 'keypad' ||
      this.currentProblem?.inputMode === 'stacked' ||
      this.currentProblem?.inputMode === 'plot'
    ) {
      return;
    }
    gameAudio.playMove();
    const count = this.currentProblem.choices.length;
    this.selectedChoice = (this.selectedChoice + delta + count) % count;
    this.refreshChoiceHighlights();
    this.pushState();
  }

  private handleConfirm(): void {
    if (this.graphZoomOpen) {
      if (this.currentProblem?.inputMode === 'plot') {
        this.submitPlotAnswer();
      } else {
        this.closeGraphZoom();
      }
      return;
    }
    if (this.phase === 'hint') {
      this.closeHintModal();
      return;
    }
    if (this.phase !== 'question') return;
    if (this.currentProblem?.inputMode === 'keypad') {
      this.pulseKeypadKey('ENTER');
      this.submitKeypadAnswer();
      return;
    }
    if (this.currentProblem?.inputMode === 'stacked') {
      this.pulseKeypadKey('ENTER');
      this.submitStackedAnswer();
      return;
    }
    if (this.currentProblem?.inputMode === 'plot') {
      this.submitPlotAnswer();
      return;
    }
    this.submitChoice(this.selectedChoice);
  }

  private updateMuteVisual(muted = gameAudio.isMuted()): void {
    if (this.muteBtnBg && this.muteBtnRect) {
      const { x, y, w, h } = this.muteBtnRect;
      this.muteBtnBg.clear();
      this.muteBtnBg.fillStyle(muted ? 0x632228 : 0x4a2e19, muted ? 0.96 : 0.92);
      this.muteBtnBg.fillRoundedRect(x - w / 2, y - h / 2, w, h, 12);
      this.muteBtnBg.lineStyle(2.5, muted ? 0xff7b72 : 0xffd54f, 1);
      this.muteBtnBg.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 12);
    }
    if (this.muteLabel) {
      this.muteLabel.setText(muted ? '🔇' : '🔊');
    }
  }

  private toggleMute(): void {
    const muted = gameAudio.toggleMute();
    recordProgress({ muted });
    this.updateMuteVisual(muted);
  }

  private buildHUD(): void {
    this.hudLayer.removeAll(true);
    this.hudStreakContainer = undefined;
    this.hudStreakBg = undefined;
    this.hudStreakText = undefined;
    this.timerBarFill = undefined;
    this.timerLabel = undefined;
    this.muteBtnBg = undefined;
    this.muteBtnRect = undefined;
    this.hintBtnSecondRow = false;

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const isCompact = w < 640;
    const topY = Math.max(26, h * 0.052);
    const pillH = 38;

    // Right side buttons: Mute & Fullscreen
    const btnSize = isCompact ? 34 : 40;
    const btnGap = isCompact ? 6 : 10;
    const leftMargin = isCompact ? 10 : 16;
    const rightMargin = isCompact ? 10 : 16;
    const fsX = w - rightMargin - btnSize / 2;
    const muteX = fsX - btnSize - btnGap;
    const btnHitW = isCompact ? Math.min(44, btnSize + btnGap) : 44;

    // Fullscreen toggle button
    createFullscreenButton(this, {
      x: fsX,
      y: topY,
      w: btnSize,
      h: pillH,
      radius: 12,
      hitW: btnHitW,
      hitH: 44,
      container: this.hudLayer,
    });

    // Mute button
    this.muteBtnBg = this.add.graphics();
    this.muteBtnRect = { x: muteX, y: topY, w: btnSize, h: pillH };
    this.hudLayer.add(this.muteBtnBg);

    this.muteLabel = this.add
      .text(muteX, topY, '', {
        fontSize: isCompact ? '16px' : '18px',
      })
      .setOrigin(0.5);
    this.hudLayer.add(this.muteLabel);
    this.updateMuteVisual(gameAudio.isMuted());

    this.hudLayer.add(
      bindMuteButtonWithDebugLongPress(
        this,
        this.add.zone(muteX, topY, btnHitW, 44),
        () => this.toggleMute(),
      ),
    );

    // Top-left Home / Menu button
    const menuX = leftMargin + btnSize / 2;
    const menuBg = this.add.graphics();
    menuBg.fillStyle(0x4a2e19, 0.92);
    menuBg.fillRoundedRect(menuX - btnSize / 2, topY - pillH / 2, btnSize, pillH, 12);
    menuBg.lineStyle(2.5, 0xffd54f, 1);
    menuBg.strokeRoundedRect(menuX - btnSize / 2, topY - pillH / 2, btnSize, pillH, 12);
    this.hudLayer.add(menuBg);

    this.hudLayer.add(
      this.add
        .text(menuX, topY, '🏠', { fontSize: isCompact ? '16px' : '18px' })
        .setOrigin(0.5),
    );
    this.hudLayer.add(
      this.add
        .zone(menuX, topY, btnHitW, 44)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          gameAudio.playMove();
          this.scene.start('TitleScene');
        }),
    );

    // Room / Mode Pill & Gems Pill cleanly following the top-left Home button
    const roomLeft = menuX + btnSize / 2 + btnGap;
    const pillGap = isCompact ? 6 : 8;
    const gemPillW = isCompact ? 66 : 104;
    const maxCompactRoomW = Math.max(88, muteX - btnSize / 2 - 8 - roomLeft - gemPillW - pillGap);
    const roomPillW = isCompact ? Math.min(118, maxCompactRoomW) : 156;
    this.hudRoomMaxTextW = roomPillW - 22;
    const roomX = roomLeft + roomPillW / 2;
    const roomBg = this.add.graphics();
    roomBg.fillStyle(0x3e2723, 0.92);
    roomBg.fillRoundedRect(roomX - roomPillW / 2, topY - pillH / 2, roomPillW, pillH, 14);
    roomBg.lineStyle(2.5, 0xffca28, 1);
    roomBg.strokeRoundedRect(roomX - roomPillW / 2, topY - pillH / 2, roomPillW, pillH, 14);
    this.hudLayer.add(roomBg);

    this.hudRoomText = this.add
      .text(roomX, topY, this.getRoomLabel(), {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isCompact ? '14px' : '17px',
        color: '#fff3c4',
      })
      .setOrigin(0.5);
    this.fitHudRoomText();
    this.hudLayer.add(this.hudRoomText);

    // Gems Pill
    const gemX = roomX + roomPillW / 2 + pillGap + gemPillW / 2;
    const gemBg = this.add.graphics();
    gemBg.fillStyle(0x3e2723, 0.92);
    gemBg.fillRoundedRect(gemX - gemPillW / 2, topY - pillH / 2, gemPillW, pillH, 14);
    gemBg.lineStyle(2.5, 0xffca28, 1);
    gemBg.strokeRoundedRect(gemX - gemPillW / 2, topY - pillH / 2, gemPillW, pillH, 14);
    this.hudLayer.add(gemBg);

    const gemIcon = this.add.image(gemX - gemPillW / 2 + 19, topY, 'star_gem').setScale(0.11);
    this.hudLayer.add(gemIcon);

    this.hudGemText = this.add
      .text(gemX + 10, topY, `${this.gemsEarned}`, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isCompact ? '16px' : '19px',
        color: '#ffe082',
      })
      .setOrigin(0.5);
    this.hudLayer.add(this.hudGemText);

    const leftRow1End = gemX + gemPillW / 2;
    let rightMostBound = muteX - btnSize / 2 - 10;
    let hintSecondRowLeftEdge = w - 16;

    // On-demand Gargoyle Hint button in Practice Nook mode!
    if (this.mode === 'practice') {
      const inlineHintW = isCompact ? 96 : 124;
      const fitsInline = !isPortrait && leftRow1End + 10 + inlineHintW <= rightMostBound;

      const hintW = fitsInline ? inlineHintW : 104;
      const hintH = fitsInline ? pillH : 34;
      const hintX = fitsInline ? rightMostBound - hintW / 2 : w - 16 - hintW / 2;
      const hintY = fitsInline ? topY : topY + pillH / 2 + 23;

      if (fitsInline) {
        rightMostBound = hintX - hintW / 2 - 10;
      } else {
        this.hintBtnSecondRow = true;
        hintSecondRowLeftEdge = hintX - hintW / 2;
      }

      const hintBg = this.add.graphics();
      hintBg.fillStyle(0x00796b, 0.96);
      hintBg.fillRoundedRect(hintX - hintW / 2, hintY - hintH / 2, hintW, hintH, 12);
      hintBg.lineStyle(2.5, 0x80deea, 1);
      hintBg.strokeRoundedRect(hintX - hintW / 2, hintY - hintH / 2, hintW, hintH, 12);
      this.hudLayer.add(hintBg);

      this.hudLayer.add(
        this.add
          .text(hintX, hintY, fitsInline && !isCompact ? '🪨 Hint (H)' : '🪨 Hint', {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: fitsInline && !isCompact ? '16px' : '15px',
            color: '#ffffff',
            stroke: '#004d40',
            strokeThickness: 3,
          })
          .setOrigin(0.5),
      );

      this.hudLayer.add(
        this.add
          .zone(hintX, hintY, Math.max(hintW, 44), Math.max(hintH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => {
            if (this.hintModalOpen) {
              this.closeHintModal();
            } else if (this.phase === 'question') {
              this.showGargoyleHint(true);
            }
          }),
      );
    }

    // Speed-Run Relaxed Timer Bar
    let timerLeftEdge = rightMostBound;
    if (this.mode === 'speedrun') {
      const barW = Math.min(200, w * 0.36);
      const barX = isPortrait ? w / 2 : Math.min(rightMostBound - barW / 2 - 4, w * 0.68);
      const barY = isPortrait ? topY + 36 : topY;
      timerLeftEdge = barX - barW / 2 - 10;

      const tBg = this.add.graphics();
      tBg.fillStyle(0x3a2214, 0.92);
      tBg.fillRoundedRect(barX - barW / 2, barY - 14, barW, 28, 12);
      tBg.lineStyle(2.5, 0xce93d8, 1);
      tBg.strokeRoundedRect(barX - barW / 2, barY - 14, barW, 28, 12);
      this.hudLayer.add(tBg);

      this.timerBarFill = this.add.graphics();
      this.timerBarFill.setData('barRect', { x: barX - barW / 2 + 3, y: barY - 11, w: barW - 6, h: 22 });
      this.hudLayer.add(this.timerBarFill);

      this.timerLabel = this.add
        .text(barX, barY, `${Math.ceil(this.timeRemaining)}s`, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '16px',
          color: '#ffffff',
          stroke: '#3a1c4a',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      this.hudLayer.add(this.timerLabel);
      this.refreshTimerBar();
    }

    // Cheerful Pill-Backed Streak Celebration Badge (shown when streak >= 2)
    const canFitInline = !isPortrait && !this.hintBtnSecondRow && timerLeftEdge - leftRow1End >= 134;
    const streakX = canFitInline
      ? leftRow1End + 72
      : this.hintBtnSecondRow
        ? Math.max(76, (hintSecondRowLeftEdge - 10) / 2)
        : w / 2;
    const streakY = canFitInline
      ? topY
      : this.hintBtnSecondRow
        ? topY + pillH / 2 + 23
        : isPortrait && this.mode === 'speedrun'
          ? topY + 66
          : topY + 34;

    const sc = this.add.container(streakX, streakY).setVisible(false);
    const sBg = this.add.graphics();
    sc.add(sBg);
    const sTxt = this.add
      .text(0, 0, '', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isCompact ? '14px' : '16px',
        color: '#ffffff',
        stroke: '#4a2c18',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    sc.add(sTxt);
    this.hudLayer.add(sc);
    this.hudStreakContainer = sc;
    this.hudStreakBg = sBg;
    this.hudStreakText = sTxt;

    this.refreshHudCounters(false);
  }

  private getRoomLabel(): string {
    const gradeShort = getGradeDef(this.gradeLevel).shortLabel;
    if (this.mode === 'speedrun' || this.mode === 'practice') {
      return `${gradeShort} · ${this.solvedCount}`;
    }
    if (this.mode === 'skill') {
      const skillShort = SKILL_FLOORS.find((s) => s.id === this.skillFloor)?.shortName ?? 'Skill';
      return `${skillShort} · ${this.room}/${this.totalRooms}`;
    }
    return `${gradeShort} · ${this.room}/${this.totalRooms}`;
  }

  private fitHudRoomText(): void {
    if (!this.hudRoomText) return;
    this.hudRoomText.setScale(1);
    if (this.hudRoomMaxTextW > 0 && this.hudRoomText.width > this.hudRoomMaxTextW) {
      this.hudRoomText.setScale(this.hudRoomMaxTextW / this.hudRoomText.width);
    }
  }

  private refreshHudCounters(animateStreak = false): void {
    if (this.hudRoomText) {
      this.hudRoomText.setText(this.getRoomLabel());
      this.fitHudRoomText();
    }
    if (this.hudGemText) this.hudGemText.setText(`${this.gemsEarned}`);

    if (this.hudStreakContainer && this.hudStreakBg && this.hudStreakText) {
      if (this.streak >= 2) {
        const icon =
          this.streak >= 10 ? '👑' : this.streak >= 5 ? '🌟' : this.streak >= 3 ? '🔥' : '⭐';
        const pillColor =
          this.streak >= 10
            ? 0xab47bc
            : this.streak >= 5
              ? 0xff7043
              : this.streak >= 3
                ? 0xffa726
                : 0xfbc02d;
        const borderColor = this.streak >= 5 ? 0xfff59d : 0x5a2b0c;

        this.hudStreakText.setText(`${icon} ${this.streak}x Streak!`);
        const pw = Math.max(114, this.hudStreakText.width + 24);
        const ph = 30;
        this.hudStreakBg.clear();
        this.hudStreakBg.fillStyle(pillColor, 0.96);
        this.hudStreakBg.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 14);
        this.hudStreakBg.lineStyle(2.5, borderColor, 1);
        this.hudStreakBg.strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 14);

        this.hudStreakContainer.setVisible(true).setAlpha(1);
        if (animateStreak) {
          this.tweens.killTweensOf(this.hudStreakContainer);
          this.hudStreakContainer.setScale(0.75);
          this.tweens.add({
            targets: this.hudStreakContainer,
            scale: isMilestoneStreak(this.streak) ? 1.16 : 1.04,
            duration: 180,
            yoyo: true,
            ease: 'Back.easeOut',
            onComplete: () => {
              if (this.hudStreakContainer?.active) this.hudStreakContainer.setScale(1);
            },
          });
        }
      } else if (this.hudStreakContainer.visible) {
        if (animateStreak) {
          // Gentle fade-out when streak resets on a miss (no harshness)
          this.tweens.killTweensOf(this.hudStreakContainer);
          this.tweens.add({
            targets: this.hudStreakContainer,
            alpha: 0,
            scale: 0.85,
            duration: 240,
            ease: 'Quad.easeOut',
            onComplete: () => {
              if (this.hudStreakContainer?.active && this.streak < 2) {
                this.hudStreakContainer.setVisible(false).setScale(1).setAlpha(1);
              }
            },
          });
        } else {
          this.hudStreakContainer.setVisible(false);
        }
      }
    }
  }

  private refreshTimerBar(): void {
    if (!this.timerBarFill || !this.timerLabel) return;
    const rect = this.timerBarFill.getData('barRect') as { x: number; y: number; w: number; h: number };
    const ratio = Phaser.Math.Clamp(this.timeRemaining / SPEEDRUN_SECONDS, 0, 1);
    const fillW = Math.round(Math.max(8, rect.w * ratio));
    const color =
      this.speedrunVariant === 'time_bonus'
        ? ratio > 0.35
          ? 0x26a69a
          : ratio > 0.18
            ? 0xffa726
            : 0xef5350
        : ratio > 0.35
          ? 0xab47bc
          : ratio > 0.18
            ? 0xffa726
            : 0xef5350;
    const prevW = this.timerBarFill.getData('lastFillW') as number | undefined;
    const prevColor = this.timerBarFill.getData('lastColor') as number | undefined;
    if (prevW !== fillW || prevColor !== color) {
      this.timerBarFill.clear();
      this.timerBarFill.fillStyle(color, 1);
      this.timerBarFill.fillRoundedRect(rect.x, rect.y, fillW, rect.h, 9);
      this.timerBarFill.setData('lastFillW', fillW);
      this.timerBarFill.setData('lastColor', color);
    }
    const secs = Math.ceil(Math.max(0, this.timeRemaining));
    if (this.timerLabel.getData('lastSec') !== secs) {
      const icon = this.speedrunVariant === 'time_bonus' ? '⚡' : '⏳';
      this.timerLabel.setText(`${icon} ${secs}s`);
      this.timerLabel.setData('lastSec', secs);
    }
  }

  private showTimeBonusPopup(secondsAdded: number): void {
    const tx = this.timerLabel ? this.timerLabel.x + 48 : this.scale.width * 0.65;
    const ty = this.timerLabel ? this.timerLabel.y + 18 : 54;
    const popup = this.add
      .text(tx, ty, `+${secondsAdded}s!`, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: '22px',
        color: '#b9f6ca',
        stroke: '#1b5e20',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(36)
      .setScale(0.6);

    if (this.timerLabel) {
      this.tweens.killTweensOf(this.timerLabel);
      this.timerLabel.setScale(1.22);
      this.tweens.add({
        targets: this.timerLabel,
        scale: 1,
        duration: 220,
        ease: 'Back.easeOut',
      });
    }

    this.tweens.add({
      targets: popup,
      y: ty - 34,
      scale: 1.08,
      alpha: { from: 1, to: 0 },
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => popup.destroy(),
    });
  }

  private loadNextProblem(isFreshRoom = true): void {
    // Check if entering a Tower Climb miniboss room (Rooms 10, 20, 30)
    const bossDef = this.getMinibossForRoom(this.room);
    if (bossDef) {
      if (isFreshRoom || this.activeBossRoom !== this.room) {
        this.activeBoss = bossDef;
        this.activeBossRoom = this.room;
        this.bossMaxHp = 3;
        this.bossHp = 3;
        this.bossHitIndex = 0;
        this.spawnMiniboss(bossDef);
      }
    } else if (this.activeBoss) {
      this.clearMinibossDisplay();
      this.activeBoss = null;
      this.activeBossRoom = null;
      this.bossHp = 0;
      this.bossHitIndex = 0;
      gameAudio.setBgmTrack('bgm');
    }

    if (this.mode === 'tower') {
      const roomGrade = this.gradeLevel;
      if (this.activeBoss) {
        if (this.room === 30 && roomGrade >= 2 && this.difficulty !== 'squire') {
          if (this.bossHitIndex === 2 && roomGrade >= 4) {
            const epicTier = Math.max(4, this.currentTier);
            const epicPick = Math.floor(Math.random() * 4);
            if (epicPick === 0) {
              this.currentProblem = generateStackedAdditionProblem(3, epicTier);
            } else if (epicPick === 1) {
              this.currentProblem = generateStackedSubtractionProblem(3, epicTier);
            } else if (epicPick === 2) {
              this.currentProblem = generateStackedMultiplicationProblem('2x2', epicTier);
            } else {
              this.currentProblem = generateStackedDivisionProblem(
                Math.random() < 0.55 ? '3d_exact' : '2d_rem',
                epicTier,
              );
            }
          } else if (this.bossHitIndex === 1 || this.bossHitIndex === 2) {
            const midTier = Math.max(3, this.currentTier);
            if (roomGrade <= 2) {
              this.currentProblem =
                Math.random() < 0.5
                  ? generateStackedAdditionProblem(2, midTier)
                  : generateStackedSubtractionProblem(2, midTier);
            } else {
              const midPick = Math.floor(Math.random() * 4);
              if (midPick === 0) {
                this.currentProblem = generateStackedAdditionProblem(2, midTier);
              } else if (midPick === 1) {
                this.currentProblem = generateStackedSubtractionProblem(2, midTier);
              } else if (midPick === 2) {
                this.currentProblem = generateStackedMultiplicationProblem('2x1', midTier);
              } else {
                this.currentProblem = generateStackedDivisionProblem('2d_exact', midTier);
              }
            }
          } else {
            this.currentProblem = generateGradeProblem(roomGrade, this.difficulty, {
              room: this.room + this.bossHitIndex,
              enabledSkills: this.enabledSkills,
              adaptiveTier: this.currentTier,
            });
          }
        } else if (
          this.room === 20 &&
          this.bossHitIndex === 2 &&
          roomGrade >= 2 &&
          this.difficulty !== 'squire'
        ) {
          const midTier = Math.max(3, this.currentTier);
          if (roomGrade <= 2) {
            this.currentProblem =
              Math.random() < 0.5
                ? generateStackedAdditionProblem(2, midTier)
                : generateStackedSubtractionProblem(2, midTier);
          } else {
            const midPick = Math.floor(Math.random() * 4);
            if (midPick === 0) {
              this.currentProblem = generateStackedAdditionProblem(2, midTier);
            } else if (midPick === 1) {
              this.currentProblem = generateStackedSubtractionProblem(2, midTier);
            } else if (midPick === 2) {
              this.currentProblem = generateStackedMultiplicationProblem('2x1', midTier);
            } else {
              this.currentProblem = generateStackedDivisionProblem('2d_exact', midTier);
            }
          }
        } else {
          this.currentProblem = generateGradeProblem(roomGrade, this.difficulty, {
            room: this.room + this.bossHitIndex,
            enabledSkills: this.enabledSkills,
            adaptiveTier: this.currentTier,
          });
        }
        this.currentProblem.stageLabel = `⚔️ ${this.activeBoss.name} · Hit ${this.bossHitIndex + 1}/3`;
      } else {
        this.currentProblem = generateGradeProblem(roomGrade, this.difficulty, {
          room: this.room,
          enabledSkills: this.enabledSkills,
          adaptiveTier: this.currentTier,
        });
      }
    } else if (this.mode === 'skill') {
      this.currentProblem = generateSkillProblemForDifficulty(
        this.skillFloor,
        this.difficulty,
        this.room,
        this.currentTier,
      );
    } else if (this.mode === 'practice') {
      this.currentProblem = generateGradeProblem(this.gradeLevel, this.difficulty, {
        room: this.solvedCount + 1,
        enabledSkills: this.enabledSkills,
        prefixLabel: 'Practice',
        adaptiveTier: this.lockedTier ?? this.currentTier,
      });
    } else {
      this.currentProblem = generateGradeProblem(this.gradeLevel, this.difficulty, {
        room: this.solvedCount + 1,
        enabledSkills: this.enabledSkills,
        prefixLabel: 'Speed-Run',
        adaptiveTier: this.currentTier,
      });
    }

    if (this.currentProblem.tier !== this.appliedThemeTier) {
      this.applyTierTheme(this.currentProblem.tier, true);
    }

    if (this.pendingTierNotice) {
      this.showTierTransitionBanner(this.pendingTierNotice.text, this.pendingTierNotice.color);
      this.pendingTierNotice = null;
    }

    this.selectedChoice = 0;
    this.typedAnswer = '';
    this.wrongAttempts = 0;
    this.gargoyleActive = this.mode === 'practice';
    this.hintModalOpen = false;
    this.closeGraphZoom();
    this.phase = 'question';

    this.initStackedState();

    this.door.setFrame(0);
    this.gargoyle.setVisible(this.mode === 'practice').setAlpha(1);
    this.hintLayer.setVisible(false);
    playKnightAnim(this, this.knight, 'knight_idle', true, 1);

    this.refreshHudCounters(false);
    this.renderProblemUI();
    this.pushState();
  }

  private getStackedAnswerColumns(st: StackedMathConfig): number[] {
    if (st.answerColumns && st.answerColumns.length > 0) {
      return st.answerColumns;
    }
    return Array.from({ length: st.columns }, (_, i) => i);
  }

  private initStackedState(): void {
    this.stackedCarries = {};
    this.stackedAnswers = {};
    this.stackedWorkValues = {};
    this.stackedRemainder = '';
    this.stackedErrorBoxes.clear();
    if (this.currentProblem?.inputMode === 'stacked' && this.currentProblem.stacked) {
      const st = this.currentProblem.stacked;
      for (const col of st.carryColumns) {
        this.stackedCarries[col] = '';
      }
      const answerCols = this.getStackedAnswerColumns(st);
      for (const col of answerCols) {
        this.stackedAnswers[col] = '';
      }
      if (st.workRows && st.workRows.length > 0) {
        for (const wr of st.workRows) {
          this.stackedWorkValues[wr.id] = {};
          for (const col of wr.cols) {
            this.stackedWorkValues[wr.id][col] = wr.prefilled?.[col] ?? '';
          }
        }
      }
      // Natural starting box:
      // - 2x2 multiplication starts at ones place of the first partial-product row
      // - Long division starts at the leftmost quotient box
      // - Other stacked problems (+, −, 2x1 ×) start at the rightmost answer box
      if (st.operator === '×' && st.workRows && st.workRows.length > 0) {
        const firstRow = st.workRows[0];
        this.stackedFocus = {
          row: firstRow.id,
          col: firstRow.cols[firstRow.cols.length - 1] ?? 0,
        };
      } else {
        const startCol = st.operator === '÷' ? answerCols[0] : answerCols[answerCols.length - 1];
        this.stackedFocus = { row: 'answer', col: startCol ?? 0 };
      }
    }
  }

  public setStackedProblemForPreview(operator: StackedOperator, variant?: string): boolean {
    const tier = Math.max(3, this.currentTier);
    if (operator === '+') {
      const digits: 2 | 3 = variant === '3' ? 3 : 2;
      this.currentProblem = generateStackedAdditionProblem(digits, tier);
    } else if (operator === '−') {
      const digits: 2 | 3 = variant === '3' ? 3 : 2;
      this.currentProblem = generateStackedSubtractionProblem(digits, tier);
    } else if (operator === '×') {
      const v: '2x1' | '2x2' = variant === '2x2' ? '2x2' : '2x1';
      this.currentProblem = generateStackedMultiplicationProblem(v, tier);
    } else {
      const v: '2d_exact' | '3d_exact' | '2d_rem' =
        variant === '3d_exact' || variant === '2d_rem' ? variant : '2d_exact';
      this.currentProblem = generateStackedDivisionProblem(v, tier);
    }
    this.selectedChoice = 0;
    this.typedAnswer = '';
    this.wrongAttempts = 0;
    this.hintModalOpen = false;
    this.phase = 'question';
    this.initStackedState();
    this.renderProblemUI();
    this.pushState();
    return true;
  }

  public setTierForPreview(tier: number): void {
    this.currentTier = Math.max(1, Math.round(tier));
    this.tierCleanStreak = 0;
    this.tierStruggleCount = 0;
    this.applyTierTheme(this.currentTier, false);
    this.loadNextProblem();
  }

  public jumpToRoomForPreview(room: number, bossHitIndex = 0, bossId?: string): void {
    this.room = Phaser.Math.Clamp(Math.round(room), 1, this.totalRooms);
    const desiredTier = Math.max(1, Math.floor((this.room - 1) / 3) + 1);
    this.currentTier = desiredTier;
    this.applyTierTheme(this.currentTier, false);
    this.clearMinibossDisplay();
    this.activeBoss = null;
    this.activeBossRoom = null;
    if (bossId && this.mode === 'tower' && (this.room === 10 || this.room === 20)) {
      const override = MINIBOSS_POOL.find((b) => b.id === bossId);
      if (override) {
        this.runMinibosses[this.room] = override;
      }
    }
    const bossDef = this.getMinibossForRoom(this.room);
    if (bossDef) {
      this.activeBoss = bossDef;
      this.activeBossRoom = this.room;
      this.bossMaxHp = 3;
      this.bossHitIndex = Phaser.Math.Clamp(Math.round(bossHitIndex), 0, 2);
      this.bossHp = 3 - this.bossHitIndex;
      this.spawnMiniboss(bossDef);
      this.loadNextProblem(false);
    } else {
      this.loadNextProblem(true);
    }
  }

  public triggerTierTransitionForPreview(toTier: number): void {
    const clamped = Math.max(2, Math.round(toTier));
    this.currentTier = clamped;
    this.playStairsTierTransition(clamped, () => {
      this.loadNextProblem(false);
    });
  }

  public triggerKnightTap(): boolean {
    return playKnightTapQuirk(this, this.knight, this.fxLayer, {
      canTrigger: () =>
        !this.hintModalOpen &&
        (this.phase === 'question' || this.phase === 'celebrating'),
      getBaseTransform: () => ({ ...this.knightBase }),
      onCompleteReturnToIdle: () => this.phase === 'question',
      fxDepth: 16,
    });
  }

  public triggerPetTap(): boolean {
    if (this.hintModalOpen || (this.phase !== 'question' && this.phase !== 'celebrating')) {
      return false;
    }
    return triggerHeroPetTap(this.knight);
  }

  public triggerDoorKnock(): boolean {
    return playDoorKnockQuirk(this, this.door, this.fxLayer, {
      canTrigger: () => !this.hintModalOpen && this.phase === 'question',
      getBaseTransform: () => ({ ...this.doorBase }),
    });
  }

  public triggerStreakCelebrationForPreview(kind?: string, streak = 5): StreakCelebrationKind {
    const forceKind = (
      kind === 'star_rain' ||
      kind === 'chest_explosion' ||
      kind === 'unicorn_rainbow' ||
      kind === 'magic_gems' ||
      kind === 'friendly_dragon' ||
      kind === 'clown_cartwheel'
        ? kind
        : undefined
    ) as StreakCelebrationKind | undefined;
    const chosen = playStreakCelebration(this, this.celebrationLayer, streak, {
      knight: this.knight,
      floorY: this.getFloorY(),
      forceKind,
    });
    this.showStreakMilestoneBanner(streak);
    return chosen;
  }

  private renderProblemUI(): void {
    this.puzzleLayer.removeAll(true);
    this.choiceContainers = [];
    this.answerBoxContainer = undefined;
    this.answerBoxBg = undefined;
    this.answerBoxRect = undefined;
    this.answerBoxText = undefined;
    this.keypadKeyContainers.clear();
    this.stackedBoxRefs.clear();
    this.plotMarkerContainer = undefined;
    this.plotReadoutText = undefined;
    this.plotGridMetrics = undefined;

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const isCompact = w < 640 || h < 450;
    const theme = getTierTheme(this.currentProblem.tier);
    const isKeypad = this.currentProblem.inputMode === 'keypad';
    const isStacked = this.currentProblem.inputMode === 'stacked' && Boolean(this.currentProblem.stacked);
    const isPlot = this.currentProblem.inputMode === 'plot' && Boolean(this.currentProblem.visualGraph);

    // Parchment Scroll Panel sits in the upper-middle, well above the characters on the wooden floor
    const panelW = isPortrait
      ? Math.min(358, w - 22)
      : isKeypad || isStacked
        ? isCompact
          ? Math.min(590, w - 32)
          : Math.min(660, w - 36)
        : Math.min(600, w * 0.6);
    const hasVisualStars = Boolean(this.currentProblem.visualCount);
    const hasVisualGraph = Boolean(this.currentProblem.visualGraph);
    const hasVisualDiagram = Boolean(
      this.currentProblem.visualShape || this.currentProblem.visualMeasurement || hasVisualGraph,
    );
    const workRowCount = this.currentProblem.stacked?.workRows?.length ?? 0;
    const hasWorkRows = isStacked && workRowCount > 0;
    const exprLineCount = this.currentProblem.expression.split('\n').length;
    const isMultiLineExpr = exprLineCount > 1;
    const panelH = isStacked
      ? hasWorkRows
        ? isPortrait
          ? workRowCount >= 5
            ? Math.min(452, Math.floor(h * 0.54))
            : Math.min(448, Math.floor(h * 0.535))
          : isCompact
            ? Math.min(242, Math.floor(h * 0.62))
            : workRowCount >= 5
              ? 364
              : 336
        : isPortrait
          ? Math.min(392, Math.floor(h * 0.48))
          : isCompact
            ? 206
            : 268
      : isKeypad
        ? isPortrait
          ? isMultiLineExpr
            ? Math.min(368, Math.floor(h * 0.46))
            : 338
          : isCompact
            ? isMultiLineExpr
              ? Math.min(194, Math.floor(h * 0.5))
              : 176
            : isMultiLineExpr
              ? 254
              : 238
        : hasVisualGraph
          ? isPortrait
            ? Math.min(378, Math.floor(h * 0.47))
            : isCompact
              ? Math.min(256, Math.floor(h * 0.66))
              : 344
          : hasVisualDiagram
            ? isPortrait
              ? isMultiLineExpr
                ? 312
                : 294
              : isCompact
                ? Math.min(238, Math.floor(h * 0.61))
                : 288
            : hasVisualStars
              ? isPortrait
                ? 262
                : isCompact
                  ? 218
                  : 258
              : isPortrait
                ? isMultiLineExpr
                  ? 252
                  : 234
                : isCompact
                  ? isMultiLineExpr
                    ? 206
                    : 194
                  : 230;
    const panelCenterX = w / 2;
    const panelTopY = isPortrait
      ? this.hintBtnSecondRow
        ? Math.max(hasWorkRows ? 114 : 120, h * (hasWorkRows ? 0.135 : 0.145))
        : Math.max(hasWorkRows ? 88 : 92, h * (hasWorkRows ? 0.112 : 0.13))
      : isCompact
        ? Math.max(hasWorkRows || hasVisualGraph ? 44 : 50, h * 0.11)
        : Math.max(62, h * (hasWorkRows ? 0.095 : 0.11));

    // Tier-themed storybook parchment board
    const bg = this.add.graphics();
    bg.fillStyle(0x2d1a0d, 0.35);
    bg.fillRoundedRect(panelCenterX - panelW / 2 + 5, panelTopY + 7, panelW, panelH, 22);
    bg.fillStyle(theme.panelBg, 0.96);
    bg.fillRoundedRect(panelCenterX - panelW / 2, panelTopY, panelW, panelH, 22);
    bg.lineStyle(4.5, this.activeBoss ? this.activeBoss.accent : theme.panelBorder, 1);
    bg.strokeRoundedRect(panelCenterX - panelW / 2, panelTopY, panelW, panelH, 22);
    this.puzzleLayer.add(bg);

    // Wing / Tier pill sitting cleanly on the top edge of the scroll, showing tier star reward
    if (this.currentProblem.stageLabel) {
      const rewardStars = getTierGemReward(this.currentProblem.tier, true);
      const badgeLabel = `${this.currentProblem.stageLabel}  •  +${rewardStars} ★`;
      const stageTxt = this.add
        .text(panelCenterX, panelTopY - 2, badgeLabel, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isCompact ? '13px' : '15px',
          color: '#ffffff',
          stroke: '#3e2723',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      const pillW = Math.min(panelW - 28, stageTxt.width + 26);
      const pillH = isCompact ? 24 : 26;
      const stageBg = this.add.graphics();
      stageBg.fillStyle(this.activeBoss ? this.activeBoss.accent : theme.badgeColor, 1);
      stageBg.fillRoundedRect(panelCenterX - pillW / 2, panelTopY - 2 - pillH / 2, pillW, pillH, 12);
      stageBg.lineStyle(2.5, theme.panelBorder, 1);
      stageBg.strokeRoundedRect(panelCenterX - pillW / 2, panelTopY - 2 - pillH / 2, pillW, pillH, 12);
      if (stageTxt.width > pillW - 16) {
        stageTxt.setScale((pillW - 16) / stageTxt.width);
      }
      this.puzzleLayer.add(stageBg);
      this.puzzleLayer.add(stageTxt);
    }

    if (isStacked) {
      this.renderStackedProblemContent(
        panelCenterX,
        panelTopY,
        panelW,
        panelH,
        isPortrait,
        isCompact,
        theme,
      );
    } else if (isKeypad) {
      this.renderKeypadProblemContent(
        panelCenterX,
        panelTopY,
        panelW,
        panelH,
        isPortrait,
        isCompact,
        theme,
      );
    } else if (isPlot && this.currentProblem.visualGraph) {
      this.renderPlotProblemContent(
        this.currentProblem.visualGraph,
        panelCenterX,
        panelTopY,
        panelW,
        panelH,
        isPortrait,
        isCompact,
      );
    } else {
      // Prompt label
      const promptY = panelTopY + (isCompact ? 24 : 30);
      const promptText = this.add
        .text(panelCenterX, promptY, this.currentProblem.promptLabel, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: isCompact ? '14px' : '17px',
          color: '#8d4c1c',
        })
        .setOrigin(0.5);
      if (promptText.width > panelW - 28) {
        promptText.setScale((panelW - 28) / promptText.width);
      }
      this.puzzleLayer.add(promptText);

      // 3 tactile choice card dimensions (computed up front so visuals never collide with choice buttons)
      const choiceGap = isPortrait ? 12 : 20;
      const btnW = Math.min(138, Math.floor((panelW - 44 - choiceGap * 2) / 3));
      const btnH = isCompact && hasVisualGraph ? 46 : isCompact ? 54 : 64;
      let choicesY = panelTopY + panelH - (isCompact && hasVisualGraph ? 38 : isCompact ? 46 : 54);
      const contentTop = promptText.y + promptText.displayHeight / 2 + (isCompact ? 8 : 12);
      const contentBottom = choicesY - btnH / 2 - (isCompact ? 10 : 14);

      if (this.currentProblem.visualGraph) {
        const visualH = Math.max(92, contentBottom - contentTop);
        const visualCenterY = (contentTop + contentBottom) / 2;
        this.renderCartesianGraph(
          this.currentProblem.visualGraph,
          panelCenterX,
          visualCenterY,
          panelW - 44,
          visualH,
          false,
        );
      } else if (this.currentProblem.visualShape) {
        const visualTop = contentTop;
        const visualBottom = contentBottom;
        const visualH = Math.max(66, visualBottom - visualTop);
        const visualCenterY = (visualTop + visualBottom) / 2;
        const hasExpr = this.currentProblem.expression.trim().length > 0;
        if (hasExpr) {
          if (isPortrait) {
            const exprText = this.add
              .text(panelCenterX, 0, this.currentProblem.expression, {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: isMultiLineExpr ? '18px' : '20px',
                color: '#3e2723',
                stroke: '#ffe082',
                strokeThickness: 3,
                align: 'center',
                lineSpacing: -2,
              })
              .setOrigin(0.5);
            const maxExprW = panelW - 30;
            const maxExprH = Math.max(24, visualH * 0.42);
            const exprScale = Math.min(
              1,
              exprText.width > maxExprW ? maxExprW / exprText.width : 1,
              exprText.height > maxExprH ? maxExprH / exprText.height : 1,
            );
            if (exprScale < 1) exprText.setScale(exprScale);
            const exprY = visualBottom - exprText.displayHeight / 2 - 2;
            exprText.setY(exprY);
            this.puzzleLayer.add(exprText);

            const shapeBottom = exprY - exprText.displayHeight / 2 - 6;
            const shapeH = Math.max(46, shapeBottom - visualTop);
            this.renderVisualShape(
              this.currentProblem.visualShape,
              panelCenterX,
              visualTop + shapeH / 2,
              panelW - 44,
              shapeH,
            );
          } else {
            // Side-by-side: shape on left, crisp question text on right
            const shapeX = panelCenterX - panelW * 0.21;
            const textX = panelCenterX + panelW * 0.17;
            this.renderVisualShape(
              this.currentProblem.visualShape,
              shapeX,
              visualCenterY,
              panelW * 0.38,
              visualH,
            );
            const exprText = this.add
              .text(textX, visualCenterY, this.currentProblem.expression, {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: isCompact ? (isMultiLineExpr ? '19px' : '22px') : '28px',
                color: '#3e2723',
                stroke: '#ffe082',
                strokeThickness: 3.5,
                align: 'center',
                lineSpacing: -2,
                wordWrap: { width: panelW * 0.46 },
              })
              .setOrigin(0.5);
            const maxRightW = panelW * 0.48;
            const rightScale = Math.min(
              1,
              exprText.width > maxRightW ? maxRightW / exprText.width : 1,
              exprText.height > visualH ? visualH / exprText.height : 1,
            );
            if (rightScale < 1) exprText.setScale(rightScale);
            this.puzzleLayer.add(exprText);
          }
        } else {
          // Pure "Name the shape!" picture takes center stage
          this.renderVisualShape(
            this.currentProblem.visualShape,
            panelCenterX,
            visualCenterY,
            panelW - 48,
            visualH,
          );
        }
      } else if (this.currentProblem.visualMeasurement) {
        const visualH = Math.max(68, contentBottom - contentTop);
        const visualCenterY = (contentTop + contentBottom) / 2;
        this.renderVisualMeasurement(
          this.currentProblem.visualMeasurement,
          panelCenterX,
          visualCenterY,
          panelW - 44,
          visualH,
          isCompact,
        );
      } else if (this.currentProblem.visualCount) {
        const count = this.currentProblem.visualCount.count;
        const starRowY = panelTopY + (isCompact ? 80 : 94);
        const maxPerRow = count > 6 ? Math.ceil(count / 2) : count;
        const rows = count > 6 ? 2 : 1;
        const spacing = Math.min(52, (panelW - 44) / Math.max(1, maxPerRow));
        const starScale = Phaser.Math.Clamp(spacing / 290, 0.12, 0.2);

        for (let i = 0; i < count; i++) {
          const r = Math.floor(i / maxPerRow);
          const col = i % maxPerRow;
          const colsInRow = r === rows - 1 ? count - r * maxPerRow : maxPerRow;
          const sx = panelCenterX + (col - (colsInRow - 1) / 2) * spacing;
          const sy = starRowY + (r - (rows - 1) / 2) * 42;
          const star = this.add.image(sx, sy, 'star_gem').setScale(starScale);
          this.puzzleLayer.add(star);
        }
        choicesY = panelTopY + panelH - (isCompact ? 54 : 62);
      } else {
        const exprLen = this.currentProblem.expression.length;
        const baseSize = isPortrait ? (isMultiLineExpr ? 30 : 38) : isCompact ? (isMultiLineExpr ? 26 : 34) : 46;
        const exprSize = exprLen > 14 ? Math.round(baseSize * 0.8) : exprLen > 10 ? Math.round(baseSize * 0.9) : baseSize;
        const exprCenterY = (contentTop + contentBottom) / 2;
        const exprText = this.add
          .text(panelCenterX, exprCenterY, this.currentProblem.expression, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: `${exprSize}px`,
            color: '#3e2723',
            stroke: '#ffe082',
            strokeThickness: 4,
            align: 'center',
            lineSpacing: -2,
          })
          .setOrigin(0.5);
        const availExprH = Math.max(28, contentBottom - contentTop);
        const exprScale = Math.min(
          1,
          exprText.width > panelW - 34 ? (panelW - 34) / exprText.width : 1,
          exprText.height > availExprH ? availExprH / exprText.height : 1,
        );
        if (exprScale < 1) {
          exprText.setScale(exprScale);
        }
        this.puzzleLayer.add(exprText);
      }

      // 3 tactile choice cards inside the lower section of the scroll
      this.currentProblem.choices.forEach((label, idx) => {
        const bx = panelCenterX + (idx - 1) * (btnW + choiceGap);
        const c = this.add.container(bx, choicesY);

        const glow = this.add.graphics().setName('glow');
        glow.fillStyle(0xffd54f, 0.45);
        glow.fillRoundedRect(-btnW / 2 - 6, -btnH / 2 - 6, btnW + 12, btnH + 12, 18);
        glow.lineStyle(4, 0xff8f00, 1);
        glow.strokeRoundedRect(-btnW / 2 - 5, -btnH / 2 - 5, btnW + 10, btnH + 10, 18);
        c.add(glow);

        const card = this.add.graphics().setName('card');
        card.fillStyle(0xffffff, 1);
        card.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 14);
        card.lineStyle(3.5, theme.panelBorder, 1);
        card.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 14);
        c.add(card);

        const txt = this.add
          .text(0, 0, label, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isCompact ? '26px' : '32px',
            color: '#4a2c18',
          })
          .setOrigin(0.5);
        if (txt.width > btnW - 14) {
          txt.setScale((btnW - 14) / txt.width);
        }
        c.add(txt);

        const pointer = this.add
          .text(0, btnH / 2 + 12, '▲', {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '15px',
            color: '#e65100',
          })
          .setOrigin(0.5)
          .setName('pointer');
        c.add(pointer);

        const hit = this.add
          .zone(0, 0, Math.max(btnW, 48), Math.max(btnH, 48))
          .setInteractive({ useHandCursor: true })
          .on('pointerover', () => {
            if (this.phase === 'question' && this.selectedChoice !== idx) {
              this.selectedChoice = idx;
              this.refreshChoiceHighlights();
              this.pushState();
            }
          })
          .on('pointerdown', () => {
            if (this.phase !== 'question') return;
            this.selectedChoice = idx;
            this.refreshChoiceHighlights();
            this.submitChoice(idx);
          });
        c.add(hit);

        this.choiceContainers.push(c);
        this.puzzleLayer.add(c);
      });
    }

    // Encouraging feedback banner just below the scroll
    this.feedbackText = this.add
      .text(panelCenterX, panelTopY + panelH + 18, '', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isCompact ? '18px' : '22px',
        color: '#fff8e1',
        stroke: '#4a2c18',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    this.puzzleLayer.add(this.feedbackText);

    // Bottom keyboard/touch hint
    const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    const footerCopy = isStacked
      ? isCoarse
        ? 'Tap any box, then tap 0–9 & ENTER!'
        : '← → ↑ ↓ / TAB Switch Boxes  •  0–9 Fill  •  BACKSPACE Clear  •  ENTER Submit'
      : isPlot
        ? isCoarse
          ? 'Tap the grid to place ★, then tap Plot Star!'
          : 'Click Grid or ← → ↑ ↓ Move ★  •  SPACE / ENTER Plot  •  ESC Menu'
        : isKeypad
          ? this.mode === 'practice'
            ? isCoarse
              ? 'Enter the number & tap ENTER  •  Tap 🪨 Hint anytime!'
              : 'Type 0–9 or Click Keypad  •  ENTER Submit  •  H Hint  •  ESC Menu'
            : isCoarse
              ? 'Enter the number & tap ENTER to open the castle door!'
              : 'Type 0–9 or Click Keypad  •  ENTER / SPACE Submit  •  ESC Menu'
          : this.mode === 'practice'
            ? isCoarse
              ? 'Tap an answer  •  Tap 🪨 Hint anytime for help!'
              : '← → Pick Answer  •  SPACE Confirm  •  H Gargoyle Hint  •  ESC Menu'
            : isCoarse
              ? 'Tap the right answer to open the castle door!'
              : '← → Pick Answer  •  SPACE to Confirm  •  ESC Menu';
    const footer = this.add
      .text(w / 2, h - 18, footerCopy, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isCompact ? '12px' : '14px',
        color: '#fff8e1',
        backgroundColor: '#3a2214cc',
        padding: { x: 14, y: 5 },
      })
      .setOrigin(0.5);
    if (footer.width > w - 16) {
      footer.setScale((w - 16) / footer.width);
    }
    this.puzzleLayer.add(footer);

    if (isStacked) {
      this.refreshStackedBoxes();
    } else if (isPlot) {
      this.refreshPlotMarker();
    } else if (!isKeypad) {
      this.refreshChoiceHighlights();
    } else {
      this.refreshAnswerBox(false);
    }
  }

  private renderPlotProblemContent(
    spec: CartesianGraphSpec,
    panelCenterX: number,
    panelTopY: number,
    panelW: number,
    panelH: number,
    isPortrait: boolean,
    isCompact: boolean,
  ): void {
    // Initialize cursor cleanly at origin (0, 0)
    this.plotCursor = { x: 0, y: 0 };

    const promptY = panelTopY + (isCompact ? 24 : 28);
    const promptText = this.add
      .text(panelCenterX, promptY, this.currentProblem.promptLabel, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isCompact ? '16px' : '20px',
        color: '#5d2d12',
        stroke: '#fff8e1',
        strokeThickness: 2,
      })
      .setOrigin(0.5);
    if (promptText.width > panelW - 28) {
      promptText.setScale((panelW - 28) / promptText.width);
    }
    this.puzzleLayer.add(promptText);

    const footerBarH = isCompact ? 34 : 44;
    const footerBarY = panelTopY + panelH - footerBarH / 2 - (isCompact ? 8 : 10);
    const graphTop = promptText.y + promptText.displayHeight / 2 + (isCompact ? 8 : 12);
    const graphBottom = footerBarY - footerBarH / 2 - (isCompact ? 8 : 10);
    const graphH = Math.max(96, graphBottom - graphTop);
    const graphCenterY = (graphTop + graphBottom) / 2;

    this.renderCartesianGraph(spec, panelCenterX, graphCenterY, panelW - 40, graphH, true);

    // Bottom control row: live coordinate readout pill + green "Plot Star!" button
    const readoutW = isPortrait ? 132 : 154;
    const btnW = isPortrait ? 156 : 196;
    const gap = 12;
    const totalW = readoutW + btnW + gap;
    const readoutX = panelCenterX - totalW / 2 + readoutW / 2;
    const btnX = panelCenterX + totalW / 2 - btnW / 2;

    const pillBg = this.add.graphics();
    pillBg.fillStyle(0xfff8e1, 0.96);
    pillBg.fillRoundedRect(readoutX - readoutW / 2, footerBarY - footerBarH / 2, readoutW, footerBarH, 12);
    pillBg.lineStyle(2.5, 0x00897b, 1);
    pillBg.strokeRoundedRect(readoutX - readoutW / 2, footerBarY - footerBarH / 2, readoutW, footerBarH, 12);
    this.puzzleLayer.add(pillBg);

    this.plotReadoutText = this.add
      .text(readoutX, footerBarY, '★ (0, 0)', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isCompact ? '16px' : '19px',
        color: '#00695c',
      })
      .setOrigin(0.5);
    this.puzzleLayer.add(this.plotReadoutText);

    const btnBg = this.add.graphics();
    btnBg.fillStyle(0x43a047, 1);
    btnBg.fillRoundedRect(btnX - btnW / 2, footerBarY - footerBarH / 2, btnW, footerBarH, 12);
    btnBg.lineStyle(2.5, 0x1b5e20, 1);
    btnBg.strokeRoundedRect(btnX - btnW / 2, footerBarY - footerBarH / 2, btnW, footerBarH, 12);
    this.puzzleLayer.add(btnBg);

    const btnLbl = this.add
      .text(btnX, footerBarY, isPortrait ? '★ Plot Star!' : '★ Plot Star! (SPACE)', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isCompact ? '14px' : '16.5px',
        color: '#ffffff',
        stroke: '#1b5e20',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    if (btnLbl.width > btnW - 14) btnLbl.setScale((btnW - 14) / btnLbl.width);
    this.puzzleLayer.add(btnLbl);

    this.puzzleLayer.add(
      this.add
        .zone(btnX, footerBarY, Math.max(btnW, 44), Math.max(footerBarH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.submitPlotAnswer()),
    );
  }

  private renderCartesianGraph(
    spec: CartesianGraphSpec,
    cx: number,
    cy: number,
    areaW: number,
    areaH: number,
    interactive: boolean,
    opts?: {
      targetLayer?: Phaser.GameObjects.Container;
      isZoomModal?: boolean;
    },
  ): void {
    const layer = opts?.targetLayer ?? this.puzzleLayer;
    const isZoomModal = opts?.isZoomModal ?? false;
    const cols = Math.max(1, spec.maxX - spec.minX);
    const rows = Math.max(1, spec.maxY - spec.minY);
    const padL = spec.quadrants === 'quad1' ? (isZoomModal ? 36 : 28) : isZoomModal ? 28 : 22;
    const padR = isZoomModal ? 30 : 22;
    const padT = isZoomModal ? 24 : 18;
    const padB = spec.quadrants === 'quad1' ? (isZoomModal ? 32 : 26) : isZoomModal ? 26 : 20;

    const maxGridW = Math.max(80, areaW - padL - padR);
    const maxGridH = Math.max(72, areaH - padT - padB);
    const maxStep = isZoomModal ? 58 : 34;
    const step = Math.max(10, Math.min(maxGridW / cols, maxGridH / rows, maxStep));
    const gridW = step * cols;
    const gridH = step * rows;
    const gridLeft = cx - gridW / 2 + (padL - padR) / 2;
    const gridTop = cy - gridH / 2 + (padT - padB) / 2;

    const toPxX = (gx: number) => gridLeft + (gx - spec.minX) * step;
    const toPxY = (gy: number) => gridTop + (spec.maxY - gy) * step;
    const originX = toPxX(0);
    const originY = toPxY(0);

    const g = this.add.graphics();
    layer.add(g);

    // Storybook parchment graph card backdrop
    const cardPadX = isZoomModal ? 22 : 16;
    const cardPadY = isZoomModal ? 18 : 12;
    const cardX = gridLeft - cardPadX;
    const cardY = gridTop - cardPadY;
    const cardW = gridW + cardPadX * 2;
    const cardH = gridH + cardPadY * 2;
    g.fillStyle(0xfffdf5, 0.98);
    g.fillRoundedRect(cardX, cardY, cardW, cardH, 12);
    g.lineStyle(isZoomModal ? 3 : 2.5, 0xbcaaa4, 0.95);
    g.strokeRoundedRect(cardX, cardY, cardW, cardH, 12);

    // Subtle warm gridlines
    g.lineStyle(isZoomModal ? 1.4 : 1, 0xd7ccc8, 0.95);
    for (let x = spec.minX; x <= spec.maxX; x++) {
      const px = toPxX(x);
      g.beginPath();
      g.moveTo(px, gridTop);
      g.lineTo(px, gridTop + gridH);
      g.strokePath();
    }
    for (let y = spec.minY; y <= spec.maxY; y++) {
      const py = toPxY(y);
      g.beginPath();
      g.moveTo(gridLeft, py);
      g.lineTo(gridLeft + gridW, py);
      g.strokePath();
    }

    // Optional soft Roman numeral quadrant watermarks (I, II, III, IV)
    if (spec.showQuadrantLabels && spec.quadrants === 'all4') {
      const qFontSize = isZoomModal ? '20px' : step < 16 ? '12px' : '15px';
      const quads = [
        { label: 'I', gx: (spec.maxX + 0) / 2, gy: (spec.maxY + 0) / 2 },
        { label: 'II', gx: (spec.minX + 0) / 2, gy: (spec.maxY + 0) / 2 },
        { label: 'III', gx: (spec.minX + 0) / 2, gy: (spec.minY + 0) / 2 },
        { label: 'IV', gx: (spec.maxX + 0) / 2, gy: (spec.minY + 0) / 2 },
      ];
      for (const q of quads) {
        layer.add(
          this.add
            .text(toPxX(q.gx), toPxY(q.gy), q.label, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: qFontSize,
              color: '#b0bec5',
            })
            .setOrigin(0.5)
            .setAlpha(0.75),
        );
      }
    }

    // Bold storybook ink X and Y axes
    g.lineStyle(isZoomModal ? 3.5 : 2.8, 0x4e342e, 1);
    g.beginPath();
    g.moveTo(gridLeft - 5, originY);
    g.lineTo(gridLeft + gridW + 7, originY);
    g.strokePath();
    g.beginPath();
    g.moveTo(originX, gridTop + gridH + 5);
    g.lineTo(originX, gridTop - 7);
    g.strokePath();

    // Axis arrowheads
    g.fillStyle(0x4e342e, 1);
    g.fillTriangle(
      gridLeft + gridW + 10,
      originY,
      gridLeft + gridW + 4,
      originY - 4,
      gridLeft + gridW + 4,
      originY + 4,
    );
    g.fillTriangle(
      originX,
      gridTop - 10,
      originX - 4,
      gridTop - 4,
      originX + 4,
      gridTop - 4,
    );

    // Axis labels 'x' and 'y'
    const axisLabelSize = isZoomModal ? '16px' : step < 16 ? '11px' : '13px';
    layer.add(
      this.add
        .text(gridLeft + gridW + 11, originY - 10, 'x', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: axisLabelSize,
          color: '#4e342e',
        })
        .setOrigin(0.5),
    );
    layer.add(
      this.add
        .text(originX + 10, gridTop - 8, 'y', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: axisLabelSize,
          color: '#4e342e',
        })
        .setOrigin(0.5),
    );

    // Crisp tick numbers along X and Y axes
    const tickSize = isZoomModal
      ? step >= 34
        ? '15px'
        : '13px'
      : step < 16
        ? '9px'
        : step < 22
          ? '10.5px'
          : '11.5px';
    const labelEvery = isZoomModal ? 1 : step < 15 ? 2 : 1;
    for (let x = spec.minX; x <= spec.maxX; x++) {
      if (x === 0) continue;
      if (Math.abs(x) % labelEvery !== 0) continue;
      const px = toPxX(x);
      g.lineStyle(isZoomModal ? 2.2 : 1.8, 0x4e342e, 0.9);
      g.beginPath();
      g.moveTo(px, originY - 3.5);
      g.lineTo(px, originY + 3.5);
      g.strokePath();
      layer.add(
        this.add
          .text(
            px,
            originY + (isZoomModal ? 15 : spec.quadrants === 'quad1' ? 12 : 11),
            x < 0 ? `−${Math.abs(x)}` : String(x),
            {
              fontFamily: '"Varela Round", sans-serif',
              fontSize: tickSize,
              color: '#5d4037',
            },
          )
          .setOrigin(0.5),
      );
    }
    for (let y = spec.minY; y <= spec.maxY; y++) {
      if (y === 0) continue;
      if (Math.abs(y) % labelEvery !== 0) continue;
      const py = toPxY(y);
      g.lineStyle(isZoomModal ? 2.2 : 1.8, 0x4e342e, 0.9);
      g.beginPath();
      g.moveTo(originX - 3.5, py);
      g.lineTo(originX + 3.5, py);
      g.strokePath();
      layer.add(
        this.add
          .text(originX - (isZoomModal ? 16 : 12), py, y < 0 ? `−${Math.abs(y)}` : String(y), {
            fontFamily: '"Varela Round", sans-serif',
            fontSize: tickSize,
            color: '#5d4037',
          })
          .setOrigin(0.5),
      );
    }

    // Optional linear line y = m*x + b clipped to [minX..maxX] × [minY..maxY]
    if (spec.line) {
      const { m, b, color = 0x00897b } = spec.line;
      const segPts: { x: number; y: number }[] = [];
      const addIfValid = (x: number, y: number) => {
        if (x >= spec.minX - 0.01 && x <= spec.maxX + 0.01 && y >= spec.minY - 0.01 && y <= spec.maxY + 0.01) {
          if (!segPts.some((p) => Math.hypot(p.x - x, p.y - y) < 0.05)) {
            segPts.push({ x, y });
          }
        }
      };
      addIfValid(spec.minX, m * spec.minX + b);
      addIfValid(spec.maxX, m * spec.maxX + b);
      if (m !== 0) {
        addIfValid((spec.minY - b) / m, spec.minY);
        addIfValid((spec.maxY - b) / m, spec.maxY);
      }
      if (segPts.length >= 2) {
        g.lineStyle(isZoomModal ? 4.5 : 3.5, color, 0.95);
        g.beginPath();
        g.moveTo(toPxX(segPts[0].x), toPxY(segPts[0].y));
        g.lineTo(toPxX(segPts[1].x), toPxY(segPts[1].y));
        g.strokePath();
      }
    }

    // Pre-plotted points (golden star or labeled dots)
    if (spec.points) {
      const ptRadius = isZoomModal ? 10 : 7;
      for (const pt of spec.points) {
        const px = toPxX(pt.x);
        const py = toPxY(pt.y);
        const col = pt.color ?? 0xffca28;
        g.fillStyle(0x3e2723, 0.22);
        g.fillCircle(px + 1.5, py + 2, ptRadius + 0.5);
        g.fillStyle(col, 1);
        g.fillCircle(px, py, ptRadius);
        g.lineStyle(isZoomModal ? 3 : 2.5, 0x4e342e, 1);
        g.strokeCircle(px, py, ptRadius);
        if (pt.label) {
          const isStar = pt.label === '★';
          layer.add(
            this.add
              .text(
                px + (isStar ? 0 : isZoomModal ? 16 : 12),
                py + (isStar ? 0 : isZoomModal ? -15 : -11),
                pt.label,
                {
                  fontFamily: '"Lilita One", sans-serif',
                  fontSize: isZoomModal ? '17px' : '13px',
                  color: isStar ? '#4e342e' : '#3e2723',
                  stroke: '#fffdf5',
                  strokeThickness: isStar ? 1.5 : 3,
                },
              )
              .setOrigin(0.5),
          );
        }
      }
    }

    // Interactive click/tap-to-plot overlay
    if (interactive) {
      const metrics = {
        originX,
        originY,
        stepX: step,
        stepY: step,
        minX: spec.minX,
        maxX: spec.maxX,
        minY: spec.minY,
        maxY: spec.maxY,
      };
      if (isZoomModal) {
        this.zoomPlotGridMetrics = metrics;
      } else {
        this.plotGridMetrics = metrics;
      }

      const startPxX = originX + this.plotCursor.x * step;
      const startPxY = originY - this.plotCursor.y * step;
      const marker = this.add.container(startPxX, startPxY);
      const ring = this.add.graphics();
      const outerR = isZoomModal ? 16 : 12;
      const innerR = isZoomModal ? 11 : 8;
      ring.fillStyle(0xffe082, 0.45);
      ring.fillCircle(0, 0, outerR);
      ring.fillStyle(0xffca28, 1);
      ring.fillCircle(0, 0, innerR);
      ring.lineStyle(isZoomModal ? 3 : 2.5, 0x4e342e, 1);
      ring.strokeCircle(0, 0, innerR);
      marker.add(ring);
      marker.add(
        this.add
          .text(0, 0, '★', {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isZoomModal ? '16px' : '12px',
            color: '#4e342e',
          })
          .setOrigin(0.5),
      );
      if (isZoomModal) {
        this.zoomPlotMarkerContainer = marker;
      } else {
        this.plotMarkerContainer = marker;
      }
      layer.add(marker);

      const hitPad = Math.max(12, step * 0.5);
      layer.add(
        this.add
          .zone(
            gridLeft + gridW / 2,
            gridTop + gridH / 2,
            gridW + hitPad * 2,
            gridH + hitPad * 2,
          )
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.phase !== 'question') return;
            const gx = Phaser.Math.Clamp(Math.round((pointer.x - metrics.originX) / metrics.stepX), metrics.minX, metrics.maxX);
            const gy = Phaser.Math.Clamp(Math.round((metrics.originY - pointer.y) / metrics.stepY), metrics.minY, metrics.maxY);
            const sameSpot = gx === this.plotCursor.x && gy === this.plotCursor.y;
            this.plotCursor = { x: gx, y: gy };
            gameAudio.playMove();
            this.refreshPlotMarker();
            // Tapping the same lattice point twice submits immediately!
            if (sameSpot && (gx !== 0 || gy !== 0)) {
              this.submitPlotAnswer();
            }
          }),
      );
    }

    // Subtle tap-to-zoom affordance on the main (non-zoomed) graph card
    if (!isZoomModal) {
      const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
      const badgeLabel = interactive
        ? '🔍'
        : isCoarse
          ? '🔍 Tap to zoom'
          : '🔍 Zoom (Z)';
      const badgeTxt = this.add
        .text(0, 0, badgeLabel, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: interactive ? '13px' : '10.5px',
          color: '#004d40',
        })
        .setOrigin(0.5);
      const badgeW = Math.max(interactive ? 28 : 74, badgeTxt.width + 12);
      const badgeH = interactive ? 26 : 20;
      const badgeX = cardX + cardW + (interactive ? badgeW / 2 + 6 : -badgeW / 2 - 4);
      const badgeY = interactive ? cardY + badgeH / 2 : cardY + badgeH / 2 + 4;

      const badgeBg = this.add.graphics();
      badgeBg.fillStyle(0xe0f2f1, 0.94);
      badgeBg.fillRoundedRect(badgeX - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 8);
      badgeBg.lineStyle(1.5, 0x00897b, 0.9);
      badgeBg.strokeRoundedRect(badgeX - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 8);
      badgeTxt.setPosition(badgeX, badgeY);

      if (!interactive) {
        // Whole graph card opens the crisp zoomed view on tap/click
        layer.add(
          this.add
            .zone(cardX + cardW / 2, cardY + cardH / 2, Math.max(cardW, 44), Math.max(cardH, 44))
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
              if (this.phase === 'question') {
                this.openGraphZoom();
              }
            }),
        );
      }

      layer.add(badgeBg);
      layer.add(badgeTxt);

      if (interactive) {
        layer.add(
          this.add
            .zone(badgeX, badgeY, Math.max(badgeW, 44), Math.max(badgeH, 44))
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', () => {
              if (this.phase === 'question') {
                this.openGraphZoom();
              }
            }),
        );
      }
    }
  }

  private openGraphZoom(): void {
    if (!this.currentProblem?.visualGraph || this.phase !== 'question') return;
    gameAudio.playMove();
    this.graphZoomOpen = true;
    this.renderGraphZoomModal();
  }

  private closeGraphZoom(): void {
    if (!this.graphZoomOpen) return;
    gameAudio.playMove();
    this.graphZoomOpen = false;
    this.zoomPlotMarkerContainer = undefined;
    this.zoomPlotReadoutText = undefined;
    this.zoomPlotGridMetrics = undefined;
    if (this.graphZoomLayer?.active) {
      this.graphZoomLayer.removeAll(true);
      this.graphZoomLayer.setVisible(false);
    }
  }

  private renderGraphZoomModal(): void {
    if (!this.graphZoomLayer?.active || !this.currentProblem?.visualGraph) return;
    this.graphZoomLayer.removeAll(true);
    this.zoomPlotMarkerContainer = undefined;
    this.zoomPlotReadoutText = undefined;
    this.zoomPlotGridMetrics = undefined;
    this.graphZoomLayer.setVisible(true);

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const isShort = h < 460;
    const isPlot = this.currentProblem.inputMode === 'plot';
    const spec = this.currentProblem.visualGraph;

    // Dim backdrop — tapping outside closes the zoom modal
    const dim = this.add
      .rectangle(0, 0, w, h, 0x160e20, 0.78)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.closeGraphZoom());
    this.graphZoomLayer.add(dim);

    const modalH = Math.min(h - (isShort ? 18 : 36), isPortrait ? 560 : 540);
    const modalW = Math.min(w - (isShort ? 24 : 40), Math.max(modalH + 40, isPortrait ? 366 : 560));
    const mx = w / 2;
    const my = h / 2;

    const panel = this.add.graphics();
    panel.fillStyle(0xfff8e7, 0.99);
    panel.fillRoundedRect(mx - modalW / 2, my - modalH / 2, modalW, modalH, 20);
    panel.lineStyle(4, 0x00897b, 1);
    panel.strokeRoundedRect(mx - modalW / 2, my - modalH / 2, modalW, modalH, 20);
    this.graphZoomLayer.add(panel);

    // Swallow taps on the panel itself for interactive plot mode; for choice mode, tapping anywhere closes!
    const panelZone = this.add
      .zone(mx, my, modalW, modalH)
      .setInteractive({ useHandCursor: !isPlot })
      .on('pointerdown', () => {
        if (!isPlot) {
          this.closeGraphZoom();
        }
      });
    this.graphZoomLayer.add(panelZone);

    // Header prompt + Close button
    const headerY = my - modalH / 2 + (isShort ? 20 : 26);
    const closeW = isShort ? 74 : 84;
    const closeH = isShort ? 26 : 30;
    const closeX = mx + modalW / 2 - closeW / 2 - 12;

    const titleMaxW = modalW - closeW - 36;
    const titleTxt = this.add
      .text(mx - modalW / 2 + 16, headerY, this.currentProblem.promptLabel, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isShort ? '15px' : '19px',
        color: '#4a2c18',
      })
      .setOrigin(0, 0.5);
    if (titleTxt.width > titleMaxW) {
      titleTxt.setScale(titleMaxW / titleTxt.width);
    }
    this.graphZoomLayer.add(titleTxt);

    const closeBg = this.add.graphics();
    closeBg.fillStyle(0x6d4c41, 0.96);
    closeBg.fillRoundedRect(closeX - closeW / 2, headerY - closeH / 2, closeW, closeH, 10);
    closeBg.lineStyle(2, 0xffd54f, 1);
    closeBg.strokeRoundedRect(closeX - closeW / 2, headerY - closeH / 2, closeW, closeH, 10);
    this.graphZoomLayer.add(closeBg);
    this.graphZoomLayer.add(
      this.add
        .text(closeX, headerY, '✕ Close', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isShort ? '12.5px' : '14px',
          color: '#fff8e1',
        })
        .setOrigin(0.5),
    );
    this.graphZoomLayer.add(
      this.add
        .zone(closeX, headerY, Math.max(closeW, 44), Math.max(closeH, 40))
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.closeGraphZoom()),
    );

    const footerH = isPlot ? (isShort ? 36 : 42) : isShort ? 22 : 26;
    const footerY = my + modalH / 2 - footerH / 2 - (isShort ? 8 : 12);
    const graphTop = headerY + closeH / 2 + (isShort ? 8 : 10);
    const graphBottom = footerY - footerH / 2 - (isShort ? 6 : 10);
    const graphH = Math.max(120, graphBottom - graphTop);
    const graphW = modalW - 36;

    this.renderCartesianGraph(spec, mx, (graphTop + graphBottom) / 2, graphW, graphH, isPlot, {
      targetLayer: this.graphZoomLayer,
      isZoomModal: true,
    });

    if (isPlot) {
      // Live coordinate readout + Plot Star button right inside the zoomed modal!
      const readoutW = isPortrait ? 124 : 150;
      const btnW = isPortrait ? 148 : 186;
      const gap = 12;
      const totalW = readoutW + btnW + gap;
      const readoutX = mx - totalW / 2 + readoutW / 2;
      const btnX = mx + totalW / 2 - btnW / 2;

      const fx = this.plotCursor.x < 0 ? `−${Math.abs(this.plotCursor.x)}` : String(this.plotCursor.x);
      const fy = this.plotCursor.y < 0 ? `−${Math.abs(this.plotCursor.y)}` : String(this.plotCursor.y);

      const pillBg = this.add.graphics();
      pillBg.fillStyle(0xfff8e1, 0.98);
      pillBg.fillRoundedRect(readoutX - readoutW / 2, footerY - footerH / 2, readoutW, footerH, 11);
      pillBg.lineStyle(2.5, 0x00897b, 1);
      pillBg.strokeRoundedRect(readoutX - readoutW / 2, footerY - footerH / 2, readoutW, footerH, 11);
      this.graphZoomLayer.add(pillBg);

      this.zoomPlotReadoutText = this.add
        .text(readoutX, footerY, `★ (${fx}, ${fy})`, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isShort ? '16px' : '18px',
          color: '#00695c',
        })
        .setOrigin(0.5);
      this.graphZoomLayer.add(this.zoomPlotReadoutText);

      const btnBg = this.add.graphics();
      btnBg.fillStyle(0x43a047, 1);
      btnBg.fillRoundedRect(btnX - btnW / 2, footerY - footerH / 2, btnW, footerH, 11);
      btnBg.lineStyle(2.5, 0x1b5e20, 1);
      btnBg.strokeRoundedRect(btnX - btnW / 2, footerY - footerH / 2, btnW, footerH, 11);
      this.graphZoomLayer.add(btnBg);

      this.graphZoomLayer.add(
        this.add
          .text(btnX, footerY, '★ Plot Star!', {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isShort ? '14.5px' : '16.5px',
            color: '#ffffff',
            stroke: '#1b5e20',
            strokeThickness: 3,
          })
          .setOrigin(0.5),
      );
      this.graphZoomLayer.add(
        this.add
          .zone(btnX, footerY, Math.max(btnW, 44), Math.max(footerH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => this.submitPlotAnswer()),
      );
    } else {
      const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
      const tip = this.add
        .text(
          mx,
          footerY,
          isCoarse ? 'Tap anywhere to close' : 'Click anywhere or press Z / ESC to close',
          {
            fontFamily: '"Varela Round", sans-serif',
            fontSize: isShort ? '11.5px' : '13px',
            color: '#6d4c41',
          },
        )
        .setOrigin(0.5);
      this.graphZoomLayer.add(tip);
    }
  }

  private movePlotCursor(dx: number, dy: number): void {
    const m = this.zoomPlotGridMetrics ?? this.plotGridMetrics;
    if (!m) return;
    this.plotCursor = {
      x: Phaser.Math.Clamp(this.plotCursor.x + dx, m.minX, m.maxX),
      y: Phaser.Math.Clamp(this.plotCursor.y + dy, m.minY, m.maxY),
    };
    gameAudio.playMove();
    this.refreshPlotMarker();
  }

  private refreshPlotMarker(): void {
    const fx = this.plotCursor.x < 0 ? `−${Math.abs(this.plotCursor.x)}` : String(this.plotCursor.x);
    const fy = this.plotCursor.y < 0 ? `−${Math.abs(this.plotCursor.y)}` : String(this.plotCursor.y);
    const label = `★ (${fx}, ${fy})`;

    const m = this.plotGridMetrics;
    if (m && this.plotMarkerContainer) {
      this.plotMarkerContainer.setPosition(
        m.originX + this.plotCursor.x * m.stepX,
        m.originY - this.plotCursor.y * m.stepY,
      );
    }
    if (this.plotReadoutText) {
      this.plotReadoutText.setText(label);
    }

    const zm = this.zoomPlotGridMetrics;
    if (zm && this.zoomPlotMarkerContainer) {
      this.zoomPlotMarkerContainer.setPosition(
        zm.originX + this.plotCursor.x * zm.stepX,
        zm.originY - this.plotCursor.y * zm.stepY,
      );
    }
    if (this.zoomPlotReadoutText) {
      this.zoomPlotReadoutText.setText(label);
    }
  }

  private submitPlotAnswer(): void {
    if (this.phase !== 'question' || this.currentProblem?.inputMode !== 'plot') return;
    const target = this.currentProblem.visualGraph?.targetPoint;
    if (!target) return;
    if (this.plotCursor.x === target.x && this.plotCursor.y === target.y) {
      this.closeGraphZoom();
      this.onCorrectAnswer();
    } else {
      const markerToShake = this.graphZoomOpen ? this.zoomPlotMarkerContainer : this.plotMarkerContainer;
      if (markerToShake) {
        const baseX = markerToShake.x;
        this.tweens.killTweensOf(markerToShake);
        this.tweens.add({
          targets: markerToShake,
          x: baseX + 8,
          duration: 50,
          yoyo: true,
          repeat: 3,
          onComplete: () => {
            if (markerToShake.active) markerToShake.x = baseX;
          },
        });
      }
      if (this.wrongAttempts + 1 >= 2) {
        this.closeGraphZoom();
      }
      this.onWrongAnswer(-1);
    }
  }

  private renderVisualShape(
    spec: ShapeDiagramSpec,
    cx: number,
    cy: number,
    areaW: number,
    areaH: number,
  ): void {
    const g = this.add.graphics();
    this.puzzleLayer.add(g);

    const fill = spec.fillColor ?? 0x4fc3f7;
    const stroke = spec.strokeColor ?? 0x4a2c18;
    const hasSideLabels = Boolean(spec.sideLabels && spec.sideLabels.length > 0);
    const pad = hasSideLabels ? 22 : 10;
    const maxR = Math.max(22, Math.min((areaW - pad * 2) * 0.48, (areaH - pad * 2) * 0.48, 52));
    const drawY = spec.caption ? cy - 8 : cy;

    const drawPolygonPoints = (pts: { x: number; y: number }[]) => {
      // Soft drop shadow
      g.fillStyle(0x3e2723, 0.16);
      g.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? g.moveTo(p.x + 3, p.y + 4) : g.lineTo(p.x + 3, p.y + 4)));
      g.closePath();
      g.fillPath();

      // Main vibrant fill + warm storybook outline
      g.fillStyle(fill, 0.94);
      g.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
      g.closePath();
      g.fillPath();
      g.lineStyle(4, stroke, 1);
      g.strokePath();

      // Subtle inner highlight inset
      g.fillStyle(0xffffff, 0.22);
      g.beginPath();
      pts.forEach((p, idx) => {
        const ix = cx + (p.x - cx) * 0.72 - 2;
        const iy = drawY + (p.y - drawY) * 0.72 - 3;
        if (idx === 0) g.moveTo(ix, iy);
        else g.lineTo(ix, iy);
      });
      g.closePath();
      g.fillPath();

      if (spec.highlightCorners) {
        for (const p of pts) {
          g.fillStyle(0xfff59d, 1);
          g.fillCircle(p.x, p.y, 4.5);
          g.lineStyle(2, stroke, 1);
          g.strokeCircle(p.x, p.y, 4.5);
        }
      }
    };

    const drawDashedLine = (x1: number, y1: number, x2: number, y2: number) => {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const dashLen = 6;
      const gapLen = 5;
      const steps = Math.max(1, Math.floor(dist / (dashLen + gapLen)));
      g.lineStyle(2.2, 0xd84315, 0.85);
      for (let i = 0; i <= steps; i++) {
        const t0 = (i * (dashLen + gapLen)) / dist;
        const t1 = Math.min(1, (i * (dashLen + gapLen) + dashLen) / dist);
        if (t0 >= 1) break;
        g.beginPath();
        g.moveTo(x1 + (x2 - x1) * t0, y1 + (y2 - y1) * t0);
        g.lineTo(x1 + (x2 - x1) * t1, y1 + (y2 - y1) * t1);
        g.strokePath();
      }
    };

    let sideAnchors: { x: number; y: number }[] = [];

    if (spec.kind === 'circle') {
      g.fillStyle(0x3e2723, 0.16);
      g.fillCircle(cx + 3, drawY + 4, maxR);
      g.fillStyle(fill, 0.94);
      g.fillCircle(cx, drawY, maxR);
      g.fillStyle(0xffffff, 0.25);
      g.fillEllipse(cx - maxR * 0.24, drawY - maxR * 0.28, maxR * 0.6, maxR * 0.34);
      g.lineStyle(4, stroke, 1);
      g.strokeCircle(cx, drawY, maxR);
    } else if (spec.kind === 'oval') {
      const rx = maxR * 1.32;
      const ry = maxR * 0.78;
      g.fillStyle(0x3e2723, 0.16);
      g.fillEllipse(cx + 3, drawY + 4, rx * 2, ry * 2);
      g.fillStyle(fill, 0.94);
      g.fillEllipse(cx, drawY, rx * 2, ry * 2);
      g.fillStyle(0xffffff, 0.25);
      g.fillEllipse(cx - rx * 0.22, drawY - ry * 0.25, rx * 0.85, ry * 0.42);
      g.lineStyle(4, stroke, 1);
      g.strokeEllipse(cx, drawY, rx * 2, ry * 2);
    } else if (spec.kind === 'square') {
      const half = maxR * 0.86;
      const pts = [
        { x: cx - half, y: drawY - half },
        { x: cx + half, y: drawY - half },
        { x: cx + half, y: drawY + half },
        { x: cx - half, y: drawY + half },
      ];
      drawPolygonPoints(pts);
      sideAnchors = [
        { x: cx, y: drawY - half - 13 },
        { x: cx + half + 22, y: drawY },
        { x: cx, y: drawY + half + 13 },
        { x: cx - half - 22, y: drawY },
      ];
      if (spec.showSymmetryLines && spec.showSymmetryLines >= 1) {
        const ext = half + 6;
        drawDashedLine(cx, drawY - ext, cx, drawY + ext);
        if (spec.showSymmetryLines >= 2) drawDashedLine(cx - ext, drawY, cx + ext, drawY);
        if (spec.showSymmetryLines >= 4) {
          drawDashedLine(cx - ext * 0.85, drawY - ext * 0.85, cx + ext * 0.85, drawY + ext * 0.85);
          drawDashedLine(cx + ext * 0.85, drawY - ext * 0.85, cx - ext * 0.85, drawY + ext * 0.85);
        }
      }
    } else if (spec.kind === 'rectangle') {
      const halfW = Math.min(maxR * 1.35, areaW * 0.36);
      const halfH = maxR * 0.72;
      const pts = [
        { x: cx - halfW, y: drawY - halfH },
        { x: cx + halfW, y: drawY - halfH },
        { x: cx + halfW, y: drawY + halfH },
        { x: cx - halfW, y: drawY + halfH },
      ];
      drawPolygonPoints(pts);
      sideAnchors = [
        { x: cx, y: drawY - halfH - 13 },
        { x: cx + halfW + 22, y: drawY },
        { x: cx, y: drawY + halfH + 13 },
        { x: cx - halfW - 22, y: drawY },
      ];
      if (spec.showSymmetryLines && spec.showSymmetryLines >= 1) {
        drawDashedLine(cx, drawY - halfH - 6, cx, drawY + halfH + 6);
        if (spec.showSymmetryLines >= 2) drawDashedLine(cx - halfW - 6, drawY, cx + halfW + 6, drawY);
      }
    } else if (spec.kind === 'triangle') {
      if (spec.rightAngleCorner) {
        const halfW = maxR * 0.96;
        const halfH = maxR * 0.78;
        const pts = [
          { x: cx - halfW, y: drawY - halfH }, // top-left
          { x: cx + halfW, y: drawY + halfH }, // bottom-right
          { x: cx - halfW, y: drawY + halfH }, // bottom-left (90 deg corner)
        ];
        drawPolygonPoints(pts);
        // Right-angle square marker at bottom-left corner
        const sq = Math.max(9, Math.min(14, maxR * 0.24));
        g.lineStyle(2.5, stroke, 1);
        g.beginPath();
        g.moveTo(pts[2].x + sq, pts[2].y);
        g.lineTo(pts[2].x + sq, pts[2].y - sq);
        g.lineTo(pts[2].x, pts[2].y - sq);
        g.strokePath();
        sideAnchors = [
          { x: cx, y: pts[2].y + 13 }, // bottom leg (b)
          { x: cx + 16, y: drawY - 12 }, // hypotenuse (c)
          { x: pts[2].x - 18, y: drawY }, // vertical leg (a)
        ];
      } else {
        const r = maxR * 1.04;
        const pts = [0, 1, 2].map((i) => {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
          return { x: cx + Math.cos(a) * r, y: drawY + 6 + Math.sin(a) * r };
        });
        drawPolygonPoints(pts);
        sideAnchors = [
          { x: (pts[0].x + pts[1].x) / 2 + 18, y: (pts[0].y + pts[1].y) / 2 - 4 },
          { x: (pts[1].x + pts[2].x) / 2, y: pts[1].y + 13 },
          { x: (pts[2].x + pts[0].x) / 2 - 18, y: (pts[2].y + pts[0].y) / 2 - 4 },
        ];
        if (spec.showSymmetryLines && spec.showSymmetryLines >= 1) {
          for (let i = 0; i < Math.min(3, spec.showSymmetryLines); i++) {
            const p = pts[i];
            const opp = {
              x: (pts[(i + 1) % 3].x + pts[(i + 2) % 3].x) / 2,
              y: (pts[(i + 1) % 3].y + pts[(i + 2) % 3].y) / 2,
            };
            drawDashedLine(p.x, p.y, opp.x, opp.y);
          }
        }
      }
    } else if (spec.kind === 'rhombus') {
      const rx = maxR * 0.92;
      const ry = maxR * 1.04;
      const pts = [
        { x: cx, y: drawY - ry },
        { x: cx + rx, y: drawY },
        { x: cx, y: drawY + ry },
        { x: cx - rx, y: drawY },
      ];
      drawPolygonPoints(pts);
    } else if (spec.kind === 'trapezoid') {
      const topHalf = maxR * 0.72;
      const botHalf = maxR * 1.26;
      const halfH = maxR * 0.74;
      const pts = [
        { x: cx - topHalf, y: drawY - halfH },
        { x: cx + topHalf, y: drawY - halfH },
        { x: cx + botHalf, y: drawY + halfH },
        { x: cx - botHalf, y: drawY + halfH },
      ];
      drawPolygonPoints(pts);
    } else if (spec.kind === 'star') {
      const outerR = maxR * 1.05;
      const innerR = outerR * 0.46;
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? outerR : innerR;
        pts.push({ x: cx + Math.cos(a) * r, y: drawY + 2 + Math.sin(a) * r });
      }
      drawPolygonPoints(pts);
    } else {
      // Regular polygon: pentagon (5), hexagon (6), octagon (8)
      const sides = spec.kind === 'pentagon' ? 5 : spec.kind === 'hexagon' ? 6 : 8;
      const r = maxR * 0.98;
      const startAngle = sides === 8 ? -Math.PI / 2 + Math.PI / 8 : -Math.PI / 2;
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i < sides; i++) {
        const a = startAngle + (i * Math.PI * 2) / sides;
        pts.push({ x: cx + Math.cos(a) * r, y: drawY + Math.sin(a) * r });
      }
      drawPolygonPoints(pts);
      if (spec.showSymmetryLines && spec.showSymmetryLines > 0) {
        const lineCount = Math.min(sides, spec.showSymmetryLines);
        for (let i = 0; i < lineCount; i++) {
          const a = startAngle + (i * Math.PI) / sides;
          const ext = r + 5;
          drawDashedLine(
            cx + Math.cos(a) * ext,
            drawY + Math.sin(a) * ext,
            cx - Math.cos(a) * ext,
            drawY - Math.sin(a) * ext,
          );
        }
      }
    }

    // Optional perimeter side labels
    if (spec.sideLabels && sideAnchors.length > 0) {
      spec.sideLabels.forEach((lbl, idx) => {
        const pos = sideAnchors[idx];
        if (!pos) return;
        const t = this.add
          .text(pos.x, pos.y, lbl, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '13px',
            color: '#4a2c18',
            backgroundColor: '#fff8e1ee',
            padding: { x: 4, y: 1 },
          })
          .setOrigin(0.5);
        this.puzzleLayer.add(t);
      });
    }

    if (spec.caption) {
      const cap = this.add
        .text(cx, drawY + maxR + 13, spec.caption, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '14px',
          color: '#5d4037',
        })
        .setOrigin(0.5);
      this.puzzleLayer.add(cap);
    }
  }

  private renderVisualMeasurement(
    spec: MeasurementDiagramSpec,
    cx: number,
    cy: number,
    areaW: number,
    areaH: number,
    isCompact: boolean,
  ): void {
    const g = this.add.graphics();
    this.puzzleLayer.add(g);

    if (spec.kind === 'clock') {
      const hasSideText = Boolean(spec.sideText);
      const radius = Math.max(28, Math.min(areaH * 0.47, isCompact ? 38 : 48));
      const clockX = hasSideText ? cx - Math.min(areaW * 0.2, 86) : cx;
      const clockY = cy;

      // Wooden/brass outer rim + cream dial
      g.fillStyle(0x3e2723, 0.2);
      g.fillCircle(clockX + 2, clockY + 3, radius + 5);
      g.fillStyle(0xd49b35, 1);
      g.fillCircle(clockX, clockY, radius + 4);
      g.lineStyle(3, 0x4a2c18, 1);
      g.strokeCircle(clockX, clockY, radius + 4);
      g.fillStyle(0xfffdf5, 1);
      g.fillCircle(clockX, clockY, radius - 1);
      g.lineStyle(2, 0x8d5524, 0.7);
      g.strokeCircle(clockX, clockY, radius - 1);

      // 12 tick marks + crisp cardinal numbers (12, 3, 6, 9) and subtle dots for other hours
      for (let i = 1; i <= 12; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 12;
        const isCardinal = i % 3 === 0;
        const innerR = radius - (isCardinal ? 7 : 5);
        const outerR = radius - 2;
        g.lineStyle(isCardinal ? 2.5 : 1.6, 0x5d4037, 0.9);
        g.beginPath();
        g.moveTo(clockX + Math.cos(a) * innerR, clockY + Math.sin(a) * innerR);
        g.lineTo(clockX + Math.cos(a) * outerR, clockY + Math.sin(a) * outerR);
        g.strokePath();

        if (isCardinal || radius >= 40) {
          const numR = radius - (radius >= 40 ? 13 : 12);
          const numTxt = this.add
            .text(clockX + Math.cos(a) * numR, clockY + Math.sin(a) * numR, `${i}`, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: isCardinal ? (radius >= 40 ? '12px' : '11px') : '9px',
              color: isCardinal ? '#3e2723' : '#795548',
            })
            .setOrigin(0.5);
          this.puzzleLayer.add(numTxt);
        }
      }

      // Hour hand (shorter, thicker, warm dark brown)
      const hrAngle = -Math.PI / 2 + (((spec.hour % 12) + spec.minute / 60) * Math.PI * 2) / 12;
      const hrLen = radius * 0.5;
      g.lineStyle(4.5, 0x3e2723, 1);
      g.beginPath();
      g.moveTo(clockX, clockY);
      g.lineTo(clockX + Math.cos(hrAngle) * hrLen, clockY + Math.sin(hrAngle) * hrLen);
      g.strokePath();

      // Minute hand (longer, teal/crimson accent)
      const minAngle = -Math.PI / 2 + (spec.minute * Math.PI * 2) / 60;
      const minLen = radius * 0.72;
      g.lineStyle(3, 0x00897b, 1);
      g.beginPath();
      g.moveTo(clockX, clockY);
      g.lineTo(clockX + Math.cos(minAngle) * minLen, clockY + Math.sin(minAngle) * minLen);
      g.strokePath();

      // Brass center pin
      g.fillStyle(0xffca28, 1);
      g.fillCircle(clockX, clockY, 4);
      g.lineStyle(1.8, 0x4a2c18, 1);
      g.strokeCircle(clockX, clockY, 4);

      if (spec.sideText) {
        const st = this.add
          .text(clockX + radius + 20, clockY, spec.sideText, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isCompact ? '22px' : '28px',
            color: '#3e2723',
            stroke: '#ffe082',
            strokeThickness: 3.5,
          })
          .setOrigin(0, 0.5);
        const maxSideW = cx + areaW / 2 - (clockX + radius + 24);
        if (st.width > maxSideW && maxSideW > 40) {
          st.setScale(maxSideW / st.width);
        }
        this.puzzleLayer.add(st);
      }
      return;
    }

    if (spec.kind === 'ruler') {
      const rulerW = Math.min(areaW - 20, 420);
      const rulerH = isCompact ? 30 : 34;
      const leftX = cx - rulerW / 2;
      const rulerY = cy + (isCompact ? 10 : 12);
      const innerPad = 14;
      const usableW = rulerW - innerPad * 2;
      const tickStep = usableW / spec.maxTick;
      const zeroX = leftX + innerPad;
      const endX = zeroX + spec.length * tickStep;

      // Colorful measured object sitting cleanly above the ruler from 0 to length
      const objH = isCompact ? 18 : 22;
      const objY = rulerY - objH - 12;
      const objW = Math.max(16, endX - zeroX);
      g.fillStyle(spec.itemColor ?? 0xef5350, 0.95);
      g.fillRoundedRect(zeroX, objY, objW, objH, 7);
      g.lineStyle(2.8, 0x4a2c18, 1);
      g.strokeRoundedRect(zeroX, objY, objW, objH, 7);
      // Cute highlight strip on the object
      g.fillStyle(0xffffff, 0.28);
      g.fillRoundedRect(zeroX + 4, objY + 3, Math.max(6, objW - 8), 5, 3);

      if (spec.itemLabel && objW >= 54) {
        const lbl = this.add
          .text(zeroX + objW / 2, objY + objH / 2, spec.itemLabel, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '12px',
            color: '#ffffff',
            stroke: '#4a2c18',
            strokeThickness: 2.5,
          })
          .setOrigin(0.5);
        if (lbl.width > objW - 8) lbl.setScale((objW - 8) / lbl.width);
        this.puzzleLayer.add(lbl);
      }

      // Dotted vertical guide line from the right end of the object down to the ruler tick
      g.lineStyle(2, 0xd84315, 0.85);
      for (let y = objY + objH + 1; y < rulerY + 2; y += 5) {
        g.beginPath();
        g.moveTo(endX, y);
        g.lineTo(endX, Math.min(rulerY + 2, y + 3));
        g.strokePath();
      }

      // Wooden ruler body
      g.fillStyle(0xf5d08a, 1);
      g.fillRoundedRect(leftX, rulerY, rulerW, rulerH, 6);
      g.lineStyle(2.8, 0x6d4c41, 1);
      g.strokeRoundedRect(leftX, rulerY, rulerW, rulerH, 6);

      // Ticks & numbers
      for (let t = 0; t <= spec.maxTick; t++) {
        const tx = zeroX + t * tickStep;
        const tickH = t % 2 === 0 ? 11 : 8;
        g.lineStyle(2, 0x4a2c18, 0.9);
        g.beginPath();
        g.moveTo(tx, rulerY);
        g.lineTo(tx, rulerY + tickH);
        g.strokePath();

        if (spec.maxTick <= 10 || t % 2 === 0 || t === spec.length) {
          const num = this.add
            .text(tx, rulerY + rulerH - 9, `${t}`, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: isCompact ? '10px' : '11px',
              color: '#4a2c18',
            })
            .setOrigin(0.5);
          this.puzzleLayer.add(num);
        }
      }

      // Unit badge on right end of ruler
      const unitBadge = this.add
        .text(leftX + rulerW - 6, rulerY - 8, spec.unit, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '12px',
          color: '#00695c',
        })
        .setOrigin(1, 0.5);
      this.puzzleLayer.add(unitBadge);
      return;
    }

    // Compare bars: 2-3 colorful horizontal ribbons
    const maxVal = Math.max(1, ...spec.bars.map((b) => b.value));
    const barCount = spec.bars.length;
    const rowH = Math.min(26, Math.floor((areaH - 6) / Math.max(1, barCount)));
    const startY = cy - ((barCount - 1) * rowH) / 2;
    const labelW = 54;
    const maxBarW = Math.min(areaW - labelW - 58, 300);
    const barLeftX = cx - (labelW + maxBarW + 34) / 2 + labelW;

    spec.bars.forEach((bar, idx) => {
      const y = startY + idx * rowH;
      const bw = Math.max(24, (bar.value / maxVal) * maxBarW);
      const bh = Math.max(14, rowH - 7);

      const lbl = this.add
        .text(barLeftX - 8, y, bar.label, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isCompact ? '13px' : '14px',
          color: '#4a2c18',
        })
        .setOrigin(1, 0.5);
      this.puzzleLayer.add(lbl);

      g.fillStyle(bar.color, 0.94);
      g.fillRoundedRect(barLeftX, y - bh / 2, bw, bh, 6);
      g.lineStyle(2.2, 0x4a2c18, 1);
      g.strokeRoundedRect(barLeftX, y - bh / 2, bw, bh, 6);

      const valTxt = this.add
        .text(barLeftX + bw + 8, y, `${bar.value} ${spec.unit}`, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isCompact ? '12px' : '13px',
          color: '#5d4037',
        })
        .setOrigin(0, 0.5);
      this.puzzleLayer.add(valTxt);
    });
  }

  private renderKeypadProblemContent(
    panelCenterX: number,
    panelTopY: number,
    panelW: number,
    panelH: number,
    isPortrait: boolean,
    isCompact: boolean,
    theme: TierTheme,
  ): void {
    const expr = this.currentProblem.expression;
    const exprLen = expr.length;
    const exprLines = expr.split('\n');
    const isMultiLine = exprLines.length > 1;
    const longestLineLen = exprLines.reduce((m, s) => Math.max(m, s.length), 0);

    if (isPortrait) {
      // Stacked layout: Prompt + Expression + Answer Box on top, 4x3 Numpad below
      const promptText = this.add
        .text(panelCenterX, panelTopY + 24, this.currentProblem.promptLabel, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: '14px',
          color: '#8d4c1c',
        })
        .setOrigin(0.5);
      if (promptText.width > panelW - 28) {
        promptText.setScale((panelW - 28) / promptText.width);
      }
      this.puzzleLayer.add(promptText);

      const baseSize = isMultiLine
        ? longestLineLen > 14
          ? 22
          : 25
        : exprLen > 14
          ? 27
          : exprLen > 10
            ? 31
            : 35;
      const exprText = this.add
        .text(panelCenterX, 0, expr, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: `${baseSize}px`,
          color: '#3e2723',
          stroke: '#ffe082',
          strokeThickness: 4,
          align: 'center',
          lineSpacing: -2,
        })
        .setOrigin(0.5);
      const maxExprW = panelW - 28;
      const maxExprH = isMultiLine ? 62 : 44;
      const exprScale = Math.min(
        1,
        exprText.width > maxExprW ? maxExprW / exprText.width : 1,
        exprText.height > maxExprH ? maxExprH / exprText.height : 1,
      );
      if (exprScale < 1) {
        exprText.setScale(exprScale);
      }
      const exprTop = promptText.y + promptText.displayHeight / 2 + (isMultiLine ? 6 : 8);
      exprText.setY(exprTop + exprText.displayHeight / 2);
      this.puzzleLayer.add(exprText);

      const boxW = Math.min(200, panelW - 80);
      const boxH = isMultiLine ? 38 : 40;
      const boxY = Math.max(
        panelTopY + 102,
        exprText.y + exprText.displayHeight / 2 + 10 + boxH / 2,
      );
      this.createAnswerDisplayBox(panelCenterX, boxY, boxW, boxH, theme);

      const keyGap = 6;
      const keyW = Math.min(98, Math.floor((panelW - 32 - keyGap * 2) / 3));
      const gridTopY = boxY + boxH / 2 + 10;
      const availGridH = Math.max(146, panelTopY + panelH - 12 - gridTopY);
      const keyH = Phaser.Math.Clamp(Math.floor((availGridH - keyGap * 3) / 4), 34, 44);
      this.renderKeypadGrid(panelCenterX, gridTopY, keyW, keyH, keyGap, theme, true);
    } else {
      // Side-by-side landscape layout: Question + Answer Box on left, 4x3 Numpad on right
      const leftW = Math.floor(panelW * 0.5);
      const rightW = panelW - leftW - 24;
      const leftCenterX = panelCenterX - panelW / 2 + 14 + leftW / 2;
      const rightCenterX = panelCenterX + panelW / 2 - 14 - rightW / 2;

      // Subtle vertical divider between question and keypad
      const divider = this.add.graphics();
      divider.lineStyle(2, theme.panelBorder, 0.22);
      divider.lineBetween(
        panelCenterX - panelW / 2 + 14 + leftW + 4,
        panelTopY + 24,
        panelCenterX - panelW / 2 + 14 + leftW + 4,
        panelTopY + panelH - 18,
      );
      this.puzzleLayer.add(divider);

      const promptText = this.add
        .text(leftCenterX, panelTopY + (isCompact ? 26 : 38), this.currentProblem.promptLabel, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: isCompact ? '13px' : '16px',
          color: '#8d4c1c',
        })
        .setOrigin(0.5);
      if (promptText.width > leftW - 14) {
        promptText.setScale((leftW - 14) / promptText.width);
      }
      this.puzzleLayer.add(promptText);

      const boxW = Math.min(184, leftW - 22);
      const boxH = isCompact ? 36 : 48;
      const boxY = panelTopY + panelH - (isCompact ? 32 : 48);
      this.createAnswerDisplayBox(leftCenterX, boxY, boxW, boxH, theme);

      const exprTopBound = promptText.y + promptText.displayHeight / 2 + 6;
      const exprBottomBound = boxY - boxH / 2 - 8;
      const availExprH = Math.max(26, exprBottomBound - exprTopBound);
      const exprCenterY = (exprTopBound + exprBottomBound) / 2;

      const baseSize = isCompact ? (isMultiLine ? 24 : 28) : isMultiLine ? 32 : 38;
      const exprSize =
        longestLineLen > 14
          ? Math.round(baseSize * 0.8)
          : longestLineLen > 10
            ? Math.round(baseSize * 0.9)
            : baseSize;
      const exprText = this.add
        .text(leftCenterX, exprCenterY, expr, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: `${exprSize}px`,
          color: '#3e2723',
          stroke: '#ffe082',
          strokeThickness: 4,
          align: 'center',
          lineSpacing: -2,
        })
        .setOrigin(0.5);
      const exprScale = Math.min(
        1,
        exprText.width > leftW - 14 ? (leftW - 14) / exprText.width : 1,
        exprText.height > availExprH ? availExprH / exprText.height : 1,
      );
      if (exprScale < 1) {
        exprText.setScale(exprScale);
      }
      this.puzzleLayer.add(exprText);

      const keyGap = isCompact ? 4 : 6;
      const keyW = Math.min(82, Math.floor((rightW - 10 - keyGap * 2) / 3));
      const maxKeyH = Math.floor((panelH - 28 - keyGap * 3) / 4);
      const keyH = Phaser.Math.Clamp(isCompact ? 33 : 44, 28, Math.max(28, maxKeyH));
      const gridTotalH = keyH * 4 + keyGap * 3;
      const gridTopY = panelTopY + (panelH - gridTotalH) / 2 + (isCompact ? 4 : 6);
      this.renderKeypadGrid(rightCenterX, gridTopY, keyW, keyH, keyGap, theme, isCompact);
    }
  }

  private createAnswerDisplayBox(
    cx: number,
    cy: number,
    w: number,
    h: number,
    theme: TierTheme,
  ): void {
    const c = this.add.container(cx, cy);
    const bg = this.add.graphics();
    c.add(bg);

    const txt = this.add
      .text(0, 0, '', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: h >= 44 ? '28px' : '24px',
        color: '#3e2723',
      })
      .setOrigin(0.5);
    c.add(txt);

    this.answerBoxContainer = c;
    this.answerBoxBg = bg;
    this.answerBoxRect = { w, h };
    this.answerBoxText = txt;
    this.puzzleLayer.add(c);
    this.refreshAnswerBox(false, theme);
  }

  private refreshAnswerBox(flashError = false, themeOverride?: TierTheme): void {
    if (!this.answerBoxBg || !this.answerBoxRect || !this.answerBoxText) return;
    const theme = themeOverride ?? getTierTheme(this.currentProblem.tier);
    const { w, h } = this.answerBoxRect;
    const hasValue = this.typedAnswer.length > 0;

    this.answerBoxBg.clear();
    this.answerBoxBg.fillStyle(flashError ? 0xffebee : 0xffffff, 1);
    this.answerBoxBg.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
    this.answerBoxBg.lineStyle(
      3.5,
      flashError ? 0xd32f2f : hasValue ? theme.badgeColor : theme.panelBorder,
      1,
    );
    this.answerBoxBg.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);

    if (hasValue) {
      this.answerBoxText.setColor(flashError ? '#c62828' : '#3e2723').setText(`${this.typedAnswer}`);
    } else {
      this.answerBoxText.setColor('#a1887f').setText('Type #');
    }
    this.answerBoxText.setScale(1);
    if (this.answerBoxText.width > w - 18) {
      this.answerBoxText.setScale((w - 18) / this.answerBoxText.width);
    }
  }

  private renderKeypadGrid(
    centerX: number,
    topY: number,
    keyW: number,
    keyH: number,
    gap: number,
    theme: TierTheme,
    compactText: boolean,
  ): void {
    const rows: string[][] = [
      ['7', '8', '9'],
      ['4', '5', '6'],
      ['1', '2', '3'],
      ['DEL', '0', 'ENTER'],
    ];

    rows.forEach((row, rIdx) => {
      row.forEach((keyId, cIdx) => {
        const kx = centerX + (cIdx - 1) * (keyW + gap);
        const ky = topY + rIdx * (keyH + gap) + keyH / 2;
        const c = this.add.container(kx, ky);

        const isDel = keyId === 'DEL';
        const isEnter = keyId === 'ENTER';
        const fillColor = isEnter ? 0x43a047 : isDel ? 0xffe0b2 : 0xffffff;
        const borderColor = isEnter ? 0x1b5e20 : isDel ? 0xd84315 : theme.panelBorder;
        const textColor = isEnter ? '#ffffff' : isDel ? '#bf360c' : '#3e2723';

        const bg = this.add.graphics();
        bg.fillStyle(0x2d1a0d, 0.22);
        bg.fillRoundedRect(-keyW / 2, -keyH / 2 + 2, keyW, keyH, 10);
        bg.fillStyle(fillColor, 1);
        bg.fillRoundedRect(-keyW / 2, -keyH / 2, keyW, keyH, 10);
        bg.lineStyle(2.5, borderColor, 1);
        bg.strokeRoundedRect(-keyW / 2, -keyH / 2, keyW, keyH, 10);
        c.add(bg);

        const fontSize = isEnter || isDel ? (compactText ? '14px' : '15px') : compactText ? '20px' : '23px';
        const lbl = this.add
          .text(0, 0, keyId, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize,
            color: textColor,
            stroke: isEnter ? '#1b5e20' : undefined,
            strokeThickness: isEnter ? 2 : 0,
          })
          .setOrigin(0.5);
        if (lbl.width > keyW - 8) {
          lbl.setScale((keyW - 8) / lbl.width);
        }
        c.add(lbl);

        const hit = this.add
          .zone(0, 0, Math.max(keyW, 44), Math.max(keyH, 40))
          .setInteractive({ useHandCursor: true })
          .on('pointerover', () => {
            if (this.phase === 'question') c.setScale(1.04);
          })
          .on('pointerout', () => {
            c.setScale(1);
          })
          .on('pointerdown', () => {
            if (this.phase !== 'question') return;
            const isStackedMode = this.currentProblem?.inputMode === 'stacked';
            if (isDel) {
              if (isStackedMode) this.backspaceStackedDigit();
              else this.backspaceKeypadDigit();
            } else if (isEnter) {
              this.pulseKeypadKey('ENTER');
              if (isStackedMode) this.submitStackedAnswer();
              else this.submitKeypadAnswer();
            } else {
              if (isStackedMode) this.enterStackedDigit(keyId);
              else this.appendKeypadDigit(keyId);
            }
          });
        c.add(hit);

        this.keypadKeyContainers.set(keyId, c);
        this.puzzleLayer.add(c);
      });
    });
  }

  private renderStackedProblemContent(
    panelCenterX: number,
    panelTopY: number,
    panelW: number,
    panelH: number,
    isPortrait: boolean,
    isCompact: boolean,
    theme: TierTheme,
  ): void {
    const st = this.currentProblem.stacked;
    if (!st) return;

    const workRows = st.workRows ?? [];
    const hasWorkRows = workRows.length > 0;

    const renderLongDivision = (
      stackCenterX: number,
      topY: number,
      availH: number,
      compact: boolean,
    ) => {
      const cols = st.columns;
      const answerCols = this.getStackedAnswerColumns(st);

      if (!hasWorkRows) {
        const colStep = compact ? 42 : 52;
        const ansW = compact ? 38 : 46;
        const ansH = compact ? 38 : 46;
        const digitSize = compact ? '28px' : '36px';

        const extraLeft = compact ? 36 : 46;
        const extraRight = st.hasRemainder ? (compact ? 62 : 76) : 0;
        const gridCenterX = stackCenterX + (extraLeft - extraRight) / 2;
        const colX = (cIdx: number) => gridCenterX + (cIdx - (cols - 1) / 2) * colStep;

        const centerY = topY + availH * 0.52;
        const barY = centerY - (compact ? 2 : 4);
        const rowQuotientY = barY - ansH / 2 - (compact ? 8 : 10);
        const rowDividendY = barY + (compact ? 24 : 30);

        const bracketLeftX = colX(0) - colStep * 0.54;
        const bracketRightX = colX(cols - 1) + ansW / 2 + 6;
        const bracketBottomY = rowDividendY + (compact ? 18 : 22);
        const bracket = this.add.graphics();
        bracket.lineStyle(4, 0x4e342e, 1);
        bracket.lineBetween(bracketLeftX, barY, bracketRightX, barY);

        const curve = new Phaser.Curves.QuadraticBezier(
          new Phaser.Math.Vector2(bracketLeftX, barY),
          new Phaser.Math.Vector2(bracketLeftX + (compact ? 4 : 5), (barY + bracketBottomY) * 0.5),
          new Phaser.Math.Vector2(bracketLeftX - (compact ? 7 : 9), bracketBottomY),
        );
        bracket.strokePoints(curve.getPoints(12), false);
        this.puzzleLayer.add(bracket);

        const divisorX = bracketLeftX - (compact ? 22 : 28);
        this.puzzleLayer.add(
          this.add
            .text(divisorX, rowDividendY, String(st.bottom), {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: digitSize,
              color: '#00796b',
            })
            .setOrigin(0.5),
        );

        for (let c = 0; c < cols; c++) {
          const d = st.topDigits[c];
          if (d === null || d === undefined) continue;
          this.puzzleLayer.add(
            this.add
              .text(colX(c), rowDividendY, String(d), {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: digitSize,
                color: '#3e2723',
              })
              .setOrigin(0.5),
          );
        }

        for (const c of answerCols) {
          this.createStackedDigitBox('answer', c, colX(c), rowQuotientY, ansW, ansH, false);
        }

        if (st.hasRemainder) {
          const lastColRight = colX(cols - 1) + ansW / 2;
          const rLabelX = lastColRight + (compact ? 16 : 20);
          const remBoxW = compact ? 34 : 42;
          const remBoxX = rLabelX + (compact ? 12 : 14) + remBoxW / 2;
          this.puzzleLayer.add(
            this.add
              .text(rLabelX, rowQuotientY, 'R', {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: compact ? '22px' : '26px',
                color: '#00796b',
              })
              .setOrigin(0.5),
          );
          this.createStackedDigitBox('remainder', 0, remBoxX, rowQuotientY, remBoxW, ansH, false);
        }
        return;
      }

      // Multi-row long division with subtract, bring-down, and final remainder work rows
      const lineCount = workRows.filter((r) => r.underlineAfter).length;
      const totalUnits = 1.05 + 0.22 + 0.92 + workRows.length * 1.04 + lineCount * 0.26;
      const unit = Math.min(44, availH / totalUnits);
      const boxH = Phaser.Math.Clamp(Math.floor(unit * 0.86), 19, compact ? 31 : 36);
      const boxW = Phaser.Math.Clamp(boxH + 4, 24, compact ? 36 : 42);
      const colStep = boxW + (compact ? 6 : 8);
      const digitPx = Phaser.Math.Clamp(Math.round(boxH * 0.84), 17, 30);
      const digitSize = `${digitPx}px`;
      const hitW = Math.min(Math.max(boxW + 4, 32), colStep - 2);
      const hitH = Math.min(Math.max(boxH + 4, 22), Math.max(20, Math.floor(unit * 1.0) - 2));

      const extraLeft = compact ? 34 : 42;
      const extraRight = st.hasRemainder ? (compact ? 56 : 68) : 0;
      const gridCenterX = stackCenterX + (extraLeft - extraRight) / 2;
      const colX = (cIdx: number) => gridCenterX + (cIdx - (cols - 1) / 2) * colStep;

      const totalContentH = totalUnits * unit;
      let cursorY = topY + Math.max(0, (availH - totalContentH) * 0.5);

      // Quotient row
      const rowQuotientY = cursorY + unit * 0.52;
      cursorY += unit * 1.05;

      // Bracket bar
      const barY = cursorY + unit * 0.08;
      cursorY += unit * 0.22;

      // Dividend row
      const rowDividendY = cursorY + unit * 0.46;
      cursorY += unit * 0.92;

      const bracketLeftX = colX(0) - colStep * 0.52;
      const bracketRightX = colX(cols - 1) + boxW / 2 + 6;
      const bracketBottomY = rowDividendY + Math.max(12, Math.round(unit * 0.44));
      const bracket = this.add.graphics();
      bracket.lineStyle(3.5, 0x4e342e, 1);
      bracket.lineBetween(bracketLeftX, barY, bracketRightX, barY);

      const curve = new Phaser.Curves.QuadraticBezier(
        new Phaser.Math.Vector2(bracketLeftX, barY),
        new Phaser.Math.Vector2(bracketLeftX + (compact ? 3 : 4), (barY + bracketBottomY) * 0.5),
        new Phaser.Math.Vector2(bracketLeftX - (compact ? 6 : 8), bracketBottomY),
      );
      bracket.strokePoints(curve.getPoints(12), false);
      this.puzzleLayer.add(bracket);

      // Divisor outside left of bracket
      const divisorX = bracketLeftX - (compact ? 18 : 24);
      this.puzzleLayer.add(
        this.add
          .text(divisorX, rowDividendY, String(st.bottom), {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: digitSize,
            color: '#00796b',
          })
          .setOrigin(0.5),
      );

      // Dividend digits
      for (let c = 0; c < cols; c++) {
        const d = st.topDigits[c];
        if (d === null || d === undefined) continue;
        this.puzzleLayer.add(
          this.add
            .text(colX(c), rowDividendY, String(d), {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: digitSize,
              color: '#3e2723',
            })
            .setOrigin(0.5),
        );
      }

      // Quotient boxes above bracket
      for (const c of answerCols) {
        this.createStackedDigitBox('answer', c, colX(c), rowQuotientY, boxW, boxH, false, {
          hitW,
          hitH,
        });
      }

      // Optional Remainder 'R' + box on top right
      if (st.hasRemainder) {
        const lastColRight = colX(cols - 1) + boxW / 2;
        const rLabelX = lastColRight + (compact ? 13 : 16);
        const remBoxW = Math.max(24, boxW - 2);
        const remBoxX = rLabelX + (compact ? 10 : 12) + remBoxW / 2;
        this.puzzleLayer.add(
          this.add
            .text(rLabelX, rowQuotientY, 'R', {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: `${Math.max(16, digitPx - 3)}px`,
              color: '#00796b',
            })
            .setOrigin(0.5),
        );
        this.createStackedDigitBox('remainder', 0, remBoxX, rowQuotientY, remBoxW, boxH, false, {
          hitW: Math.max(remBoxW + 4, 30),
          hitH,
        });
      }

      // Step-by-step work rows (subtract, bring-down, final remainder)
      const subLines = this.add.graphics();
      subLines.lineStyle(3, 0x5d4037, 0.9);
      for (const wr of workRows) {
        const rowY = cursorY + unit * 0.52;
        cursorY += unit * 1.04;

        if (wr.operator) {
          const firstColX = colX(wr.cols[0] ?? 0);
          const opX = firstColX - boxW / 2 - (compact ? 10 : 13);
          this.puzzleLayer.add(
            this.add
              .text(opX, rowY, wr.operator, {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: `${Math.max(16, digitPx - 2)}px`,
                color: '#00796b',
              })
              .setOrigin(0.5),
          );
        }

        for (const c of wr.cols) {
          this.createStackedDigitBox(wr.id, c, colX(c), rowY, boxW, boxH, false, {
            workKind: wr.kind,
            prefilledVal: wr.prefilled?.[c],
            hitW,
            hitH,
          });
        }

        if (wr.underlineAfter) {
          const lineY = cursorY + unit * 0.08;
          cursorY += unit * 0.26;
          const [startCol, endCol] = wr.underlineCols ?? [wr.cols[0] ?? 0, wr.cols[wr.cols.length - 1] ?? cols - 1];
          const lx = colX(startCol) - boxW / 2 - 4;
          const rx = colX(endCol) + boxW / 2 + 4;
          subLines.lineBetween(lx, lineY, rx, lineY);
        }
      }
      this.puzzleLayer.add(subLines);
    };

    const renderStackColumn = (
      stackCenterX: number,
      topY: number,
      availH: number,
      compact: boolean,
    ) => {
      if (st.operator === '÷') {
        renderLongDivision(stackCenterX, topY, availH, compact);
        return;
      }

      const cols = st.columns;
      const answerCols = this.getStackedAnswerColumns(st);

      // Multi-row 2x2 multiplication with partial-product rows
      if (hasWorkRows) {
        const lineCount = workRows.filter((r) => r.underlineAfter).length;
        const hasCarry = st.carryColumns.length > 0;
        const totalUnits =
          (hasCarry ? 0.85 : 0) +
          0.9 +
          0.9 +
          0.28 +
          workRows.length * 1.05 +
          lineCount * 0.28 +
          1.12;
        const unit = Math.min(44, availH / totalUnits);
        const boxH = Phaser.Math.Clamp(Math.floor(unit * 0.86), 21, compact ? 32 : 36);
        const boxW = Phaser.Math.Clamp(boxH + 5, 26, compact ? 37 : 43);
        const ansH = Phaser.Math.Clamp(Math.floor(unit * 0.94), 23, compact ? 34 : 38);
        const carryH = Phaser.Math.Clamp(Math.floor(unit * 0.68), 18, compact ? 24 : 28);
        const carryW = Phaser.Math.Clamp(carryH + 5, 22, compact ? 28 : 34);
        const colStep = boxW + (compact ? 6 : 8);
        const digitPx = Phaser.Math.Clamp(Math.round(boxH * 0.86), 18, 30);
        const digitSize = `${digitPx}px`;
        const hitW = Math.min(Math.max(boxW + 4, 32), colStep - 2);
        const hitH = Math.min(Math.max(boxH + 4, 22), Math.max(20, Math.floor(unit * 1.0) - 2));

        // Center grid slightly left of right-side hint tags (×3, ×10) and right of operator sign
        const gridCenterX = stackCenterX + (compact ? 2 : 4);
        const colX = (cIdx: number) => gridCenterX + (cIdx - (cols - 1) / 2) * colStep;

        const totalContentH = totalUnits * unit;
        let cursorY = topY + Math.max(0, (availH - totalContentH) * 0.5);

        if (hasCarry) {
          const rowCarryY = cursorY + unit * 0.42;
          cursorY += unit * 0.85;
          const firstCarryX = colX(st.carryColumns[0] ?? 0);
          const helperText = st.helperLabel ?? 'carry';
          this.puzzleLayer.add(
            this.add
              .text(firstCarryX - carryW / 2 - 7, rowCarryY, helperText, {
                fontFamily: '"Varela Round", sans-serif',
                fontSize: compact ? '10px' : '11.5px',
                color: '#1976d2',
              })
              .setOrigin(1, 0.5),
          );
          for (const cIdx of st.carryColumns) {
            this.createStackedDigitBox('carry', cIdx, colX(cIdx), rowCarryY, carryW, carryH, true, {
              hitW: Math.min(Math.max(carryW + 4, 28), colStep - 2),
              hitH: Math.min(Math.max(carryH + 4, 22), Math.floor(unit * 0.85) - 2),
            });
          }
        }

        const rowTopY = cursorY + unit * 0.45;
        cursorY += unit * 0.9;
        const rowBotY = cursorY + unit * 0.45;
        cursorY += unit * 0.9;
        const topLineY = cursorY + unit * 0.12;
        cursorY += unit * 0.28;

        for (let c = 0; c < cols; c++) {
          const d = st.topDigits[c];
          if (d === null || d === undefined) continue;
          this.puzzleLayer.add(
            this.add
              .text(colX(c), rowTopY, String(d), {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: digitSize,
                color: '#3e2723',
              })
              .setOrigin(0.5),
          );
        }

        const opX = colX(0) - colStep * 0.78;
        this.puzzleLayer.add(
          this.add
            .text(opX, rowBotY, st.operator, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: digitSize,
              color: '#c62828',
            })
            .setOrigin(0.5),
        );

        for (let c = 0; c < cols; c++) {
          const d = st.bottomDigits[c];
          if (d === null || d === undefined) continue;
          this.puzzleLayer.add(
            this.add
              .text(colX(c), rowBotY, String(d), {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: digitSize,
                color: '#3e2723',
              })
              .setOrigin(0.5),
          );
        }

        const barLeft = opX - 13;
        const barRight = colX(cols - 1) + boxW / 2 + 6;
        const bars = this.add.graphics();
        bars.lineStyle(3.5, 0x4e342e, 1);
        bars.lineBetween(barLeft, topLineY, barRight, topLineY);

        for (const wr of workRows) {
          const rowY = cursorY + unit * 0.52;
          cursorY += unit * 1.05;

          if (wr.operator) {
            this.puzzleLayer.add(
              this.add
                .text(opX, rowY, wr.operator, {
                  fontFamily: '"Lilita One", sans-serif',
                  fontSize: `${Math.max(17, digitPx - 2)}px`,
                  color: '#d84315',
                })
                .setOrigin(0.5),
            );
          }

          for (const c of wr.cols) {
            this.createStackedDigitBox(wr.id, c, colX(c), rowY, boxW, boxH, false, {
              workKind: wr.kind,
              prefilledVal: wr.prefilled?.[c],
              hitW,
              hitH,
            });
          }

          if (wr.hintTag) {
            this.puzzleLayer.add(
              this.add
                .text(barRight + 6, rowY, wr.hintTag, {
                  fontFamily: '"Varela Round", sans-serif',
                  fontSize: compact ? '11px' : '12.5px',
                  color: '#8d6e63',
                })
                .setOrigin(0, 0.5),
            );
          }

          if (wr.underlineAfter) {
            const lineY = cursorY + unit * 0.12;
            cursorY += unit * 0.28;
            bars.lineBetween(barLeft, lineY, barRight, lineY);
          }
        }
        this.puzzleLayer.add(bars);

        const rowAnsY = cursorY + unit * 0.56;
        for (const c of answerCols) {
          this.createStackedDigitBox('answer', c, colX(c), rowAnsY, boxW, ansH, false, {
            hitW,
            hitH: Math.min(Math.max(ansH + 4, 26), Math.floor(unit * 1.1) - 2),
          });
        }
        return;
      }

      // Standard single-answer-row stacked arithmetic (+, −, 2x1 ×)
      const colStep = compact ? 42 : 52;
      const carryW = compact ? 30 : 36;
      const carryH = compact ? 26 : 32;
      const ansW = compact ? 38 : 46;
      const ansH = compact ? 38 : 46;
      const digitSize = compact ? '28px' : '36px';

      const gridCenterX = stackCenterX + 12;
      const colX = (cIdx: number) => gridCenterX + (cIdx - (cols - 1) / 2) * colStep;

      const hasCarry = st.carryColumns.length > 0;
      const topHalf = compact ? 16 : 20;
      const topToBot = compact ? 28 : 34;
      const botToLine = compact ? 17 : 21;
      const rowCarryY = topY + carryH / 2 + 2;
      const rowTopY = hasCarry
        ? rowCarryY + carryH / 2 + (compact ? 18 : 22)
        : topY +
          Math.max(
            topHalf + 2,
            (availH - (topHalf + topToBot + botToLine + ansH + 8)) * 0.5 + topHalf,
          );
      const rowBotY = rowTopY + topToBot;
      const lineY = rowBotY + botToLine;
      const rowAnsY = Math.min(topY + availH - ansH / 2 - 2, lineY + ansH / 2 + 8);

      if (hasCarry) {
        const firstCarryX = colX(st.carryColumns[0] ?? 0);
        const helperText = st.helperLabel ?? (st.operator === '−' ? 'borrow' : 'carry');
        const helperColor = st.operator === '−' ? '#00838f' : '#1976d2';
        this.puzzleLayer.add(
          this.add
            .text(firstCarryX - carryW / 2 - 8, rowCarryY, helperText, {
              fontFamily: '"Varela Round", sans-serif',
              fontSize: compact ? '10.5px' : '12px',
              color: helperColor,
            })
            .setOrigin(1, 0.5),
        );

        for (const cIdx of st.carryColumns) {
          this.createStackedDigitBox('carry', cIdx, colX(cIdx), rowCarryY, carryW, carryH, true);
        }
      }

      for (let c = 0; c < cols; c++) {
        const d = st.topDigits[c];
        if (d === null || d === undefined) continue;
        this.puzzleLayer.add(
          this.add
            .text(colX(c), rowTopY, String(d), {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: digitSize,
              color: '#3e2723',
            })
            .setOrigin(0.5),
        );
      }

      const opX = colX(0) - colStep * 0.85;
      const opColor =
        st.operator === '−' ? '#1565c0' : st.operator === '×' ? '#c62828' : '#d84315';
      this.puzzleLayer.add(
        this.add
          .text(opX, rowBotY, st.operator, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: digitSize,
            color: opColor,
          })
          .setOrigin(0.5),
      );

      for (let c = 0; c < cols; c++) {
        const d = st.bottomDigits[c];
        if (d === null || d === undefined) continue;
        this.puzzleLayer.add(
          this.add
            .text(colX(c), rowBotY, String(d), {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: digitSize,
              color: '#3e2723',
            })
            .setOrigin(0.5),
        );
      }

      const barLeft = opX - 16;
      const barRight = colX(cols - 1) + ansW / 2 + 6;
      const bar = this.add.graphics();
      bar.lineStyle(4, 0x4e342e, 1);
      bar.lineBetween(barLeft, lineY, barRight, lineY);
      this.puzzleLayer.add(bar);

      for (const c of answerCols) {
        this.createStackedDigitBox('answer', c, colX(c), rowAnsY, ansW, ansH, false);
      }
    };

    if (isPortrait) {
      const promptText = this.add
        .text(panelCenterX, panelTopY + 22, this.currentProblem.promptLabel, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: '13px',
          color: '#8d4c1c',
        })
        .setOrigin(0.5);
      if (promptText.width > panelW - 24) {
        promptText.setScale((panelW - 24) / promptText.width);
      }
      this.puzzleLayer.add(promptText);

      const stackTopY = panelTopY + 34;
      const keyGap = hasWorkRows ? 4 : 5;
      const keyW = Math.min(96, Math.floor((panelW - 28 - keyGap * 2) / 3));
      const keyH = hasWorkRows
        ? workRows.length >= 5
          ? 34
          : 36
        : Math.min(42, Math.max(34, Math.floor((panelH - 36 - 152 - 18 - keyGap * 3) / 4)));
      const gridTotalH = keyH * 4 + keyGap * 3;
      const stackH = hasWorkRows ? Math.max(180, panelH - 34 - gridTotalH - 18) : 152;
      renderStackColumn(panelCenterX, stackTopY, stackH, true);

      const gridTopY = stackTopY + stackH + 8;
      this.renderKeypadGrid(panelCenterX, gridTopY, keyW, keyH, keyGap, theme, true);
    } else {
      const leftW = Math.floor(panelW * 0.52);
      const rightW = panelW - leftW - 24;
      const leftCenterX = panelCenterX - panelW / 2 + 14 + leftW / 2;
      const rightCenterX = panelCenterX + panelW / 2 - 14 - rightW / 2;

      const divider = this.add.graphics();
      divider.lineStyle(2, theme.panelBorder, 0.22);
      divider.lineBetween(
        panelCenterX - panelW / 2 + 14 + leftW + 4,
        panelTopY + 22,
        panelCenterX - panelW / 2 + 14 + leftW + 4,
        panelTopY + panelH - 16,
      );
      this.puzzleLayer.add(divider);

      const promptText = this.add
        .text(leftCenterX, panelTopY + (isCompact ? 22 : 28), this.currentProblem.promptLabel, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: isCompact ? '12px' : '14.5px',
          color: '#8d4c1c',
        })
        .setOrigin(0.5);
      if (promptText.width > leftW - 14) {
        promptText.setScale((leftW - 14) / promptText.width);
      }
      this.puzzleLayer.add(promptText);

      const stackTopY = panelTopY + (isCompact ? 34 : 44);
      const stackH = panelH - (isCompact ? 42 : 54);
      renderStackColumn(leftCenterX, stackTopY, stackH, isCompact);

      const keyGap = isCompact ? 4 : 6;
      const keyW = Math.min(82, Math.floor((rightW - 10 - keyGap * 2) / 3));
      const keyH = isCompact ? 38 : 48;
      const gridTotalH = keyH * 4 + keyGap * 3;
      const gridTopY = panelTopY + (panelH - gridTotalH) / 2 + (isCompact ? 6 : 8);
      this.renderKeypadGrid(rightCenterX, gridTopY, keyW, keyH, keyGap, theme, isCompact);
    }

    this.refreshStackedBoxes();
  }

  private createStackedDigitBox(
    row: StackedBoxRow,
    col: number,
    cx: number,
    cy: number,
    w: number,
    h: number,
    isCarry: boolean,
    opts?: {
      workKind?: StackedWorkRow['kind'];
      prefilledVal?: string;
      hitW?: number;
      hitH?: number;
    },
  ): void {
    const key = `${row}_${col}`;
    const c = this.add.container(cx, cy);
    const bg = this.add.graphics();
    c.add(bg);

    const fontPx = isCarry
      ? h >= 28
        ? 17
        : 14
      : Phaser.Math.Clamp(Math.round(h * 0.66), 15, 28);
    const txt = this.add
      .text(0, 0, '', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: `${fontPx}px`,
        color: isCarry ? '#1565c0' : '#3e2723',
      })
      .setOrigin(0.5);
    c.add(txt);

    const zoneW = opts?.hitW ?? Math.max(w + 6, 44);
    const zoneH = opts?.hitH ?? Math.max(h + 6, 44);
    const hit = this.add
      .zone(0, 0, zoneW, zoneH)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        if (this.phase !== 'question') return;
        gameAudio.playMove();
        this.stackedFocus = { row, col };
        this.refreshStackedBoxes();
        this.pushState();
      });
    c.add(hit);

    this.stackedBoxRefs.set(key, {
      key,
      row,
      col,
      container: c,
      bg,
      txt,
      w,
      h,
      workKind: opts?.workKind,
      prefilledVal: opts?.prefilledVal,
    });
    this.puzzleLayer.add(c);
  }

  private getStackedOrder(): { row: StackedBoxRow; col: number }[] {
    const st = this.currentProblem?.stacked;
    if (!st) return [];
    const answerCols = this.getStackedAnswerColumns(st);
    const workRows = st.workRows ?? [];

    if (st.operator === '÷') {
      if (workRows.length > 0) {
        // Interleaved long-division flow: quotient digit -> subtract row -> bring-down/final-rem row
        const order: { row: StackedBoxRow; col: number }[] = [];
        for (let s = 0; s < answerCols.length; s++) {
          order.push({ row: 'answer', col: answerCols[s] });
          const subRow = workRows.find((r) => r.id === `sub${s}`);
          if (subRow) {
            for (const c of subRow.cols) order.push({ row: subRow.id, col: c });
          }
          const nextRow =
            s < answerCols.length - 1
              ? workRows.find((r) => r.id === `rem${s}`)
              : workRows.find((r) => r.id === 'final_rem');
          if (nextRow) {
            for (const c of nextRow.cols) order.push({ row: nextRow.id, col: c });
          }
        }
        if (st.hasRemainder) {
          order.push({ row: 'remainder', col: 0 });
        }
        return order;
      }

      // Simple left-to-right quotient order
      const order: { row: StackedBoxRow; col: number }[] = answerCols.map((c) => ({
        row: 'answer',
        col: c,
      }));
      if (st.hasRemainder) {
        order.push({ row: 'remainder', col: 0 });
      }
      return order;
    }

    // 2x2 multiplication with partial-product rows: partial1 (R->L) -> partial2 (R->L) -> final answer (R->L) -> carry
    if (st.operator === '×' && workRows.length > 0) {
      const order: { row: StackedBoxRow; col: number }[] = [];
      for (const wr of workRows) {
        for (let i = wr.cols.length - 1; i >= 0; i--) {
          order.push({ row: wr.id, col: wr.cols[i] });
        }
      }
      for (let i = answerCols.length - 1; i >= 0; i--) {
        order.push({ row: 'answer', col: answerCols[i] });
      }
      for (let i = st.carryColumns.length - 1; i >= 0; i--) {
        order.push({ row: 'carry', col: st.carryColumns[i] });
      }
      return order;
    }

    // Natural right-to-left solving order for +, −, 2x1 ×
    const order: { row: StackedBoxRow; col: number }[] = [];
    for (let c = st.columns - 1; c >= 0; c--) {
      if (st.carryColumns.includes(c)) {
        order.push({ row: 'carry', col: c });
      }
      if (answerCols.includes(c)) {
        order.push({ row: 'answer', col: c });
      }
    }
    return order;
  }

  private getStackedVisualRows(
    st: StackedMathConfig,
  ): { row: StackedBoxRow; col: number; visualCol: number }[][] {
    const answerCols = this.getStackedAnswerColumns(st);
    const workRows = st.workRows ?? [];
    const rows: { row: StackedBoxRow; col: number; visualCol: number }[][] = [];

    if (st.operator === '÷') {
      const topRow = answerCols.map((c) => ({ row: 'answer', col: c, visualCol: c }));
      if (st.hasRemainder) {
        topRow.push({ row: 'remainder', col: 0, visualCol: st.columns });
      }
      rows.push(topRow);
      for (const wr of workRows) {
        rows.push(wr.cols.map((c) => ({ row: wr.id, col: c, visualCol: c })));
      }
      return rows;
    }

    if (st.carryColumns.length > 0) {
      rows.push(st.carryColumns.map((c) => ({ row: 'carry', col: c, visualCol: c })));
    }
    for (const wr of workRows) {
      rows.push(wr.cols.map((c) => ({ row: wr.id, col: c, visualCol: c })));
    }
    rows.push(answerCols.map((c) => ({ row: 'answer', col: c, visualCol: c })));
    return rows;
  }

  private moveStackedFocus(dx: number, dy: number): void {
    const st = this.currentProblem?.stacked;
    if (!st) return;
    gameAudio.playMove();
    const { row, col } = this.stackedFocus;
    const visualRows = this.getStackedVisualRows(st);

    let rIdx = -1;
    let cIdx = -1;
    for (let r = 0; r < visualRows.length; r++) {
      const found = visualRows[r].findIndex((cell) => cell.row === row && cell.col === col);
      if (found >= 0) {
        rIdx = r;
        cIdx = found;
        break;
      }
    }
    if (rIdx < 0) return;

    if (dy !== 0) {
      const nextR = Phaser.Math.Clamp(rIdx + dy, 0, visualRows.length - 1);
      if (nextR !== rIdx) {
        const curVisualCol = visualRows[rIdx][cIdx].visualCol;
        const targetRow = visualRows[nextR];
        const nearest = targetRow.reduce((best, cell) =>
          Math.abs(cell.visualCol - curVisualCol) < Math.abs(best.visualCol - curVisualCol)
            ? cell
            : best,
        );
        this.stackedFocus = { row: nearest.row, col: nearest.col };
      }
    } else if (dx !== 0) {
      const curRow = visualRows[rIdx];
      const nextC = Phaser.Math.Clamp(cIdx + dx, 0, curRow.length - 1);
      this.stackedFocus = { row: curRow[nextC].row, col: curRow[nextC].col };
    }

    this.refreshStackedBoxes();
    this.pushState();
  }

  private stepStackedFocusOrder(delta: number): void {
    const order = this.getStackedOrder();
    if (order.length === 0) return;
    gameAudio.playMove();
    const curIdx = order.findIndex(
      (o) => o.row === this.stackedFocus.row && o.col === this.stackedFocus.col,
    );
    const nextIdx = ((curIdx < 0 ? 0 : curIdx) + delta + order.length) % order.length;
    this.stackedFocus = { ...order[nextIdx] };
    this.refreshStackedBoxes();
    this.pushState();
  }

  private getStackedBoxValue(row: StackedBoxRow, col: number): string {
    if (row === 'carry') return this.stackedCarries[col] ?? '';
    if (row === 'remainder') return this.stackedRemainder;
    if (row === 'answer') return this.stackedAnswers[col] ?? '';
    return this.stackedWorkValues[row]?.[col] ?? '';
  }

  private setStackedBoxValue(row: StackedBoxRow, col: number, val: string): void {
    if (row === 'carry') {
      this.stackedCarries[col] = val;
    } else if (row === 'remainder') {
      this.stackedRemainder = val;
    } else if (row === 'answer') {
      this.stackedAnswers[col] = val;
    } else {
      if (!this.stackedWorkValues[row]) this.stackedWorkValues[row] = {};
      this.stackedWorkValues[row][col] = val;
    }
    this.stackedErrorBoxes.delete(`${row}_${col}`);
  }

  private getStackedEnteredString(): string {
    const st = this.currentProblem?.stacked;
    if (!st) return '';
    const answerCols = this.getStackedAnswerColumns(st);
    const main = answerCols.map((c) => this.stackedAnswers[c] ?? '').join('');
    if (st.hasRemainder) {
      return `${main} R ${this.stackedRemainder}`;
    }
    return main;
  }

  private enterStackedDigit(digit: string): void {
    if (this.phase !== 'question' || this.currentProblem?.inputMode !== 'stacked') return;
    this.pulseKeypadKey(digit);
    const { row, col } = this.stackedFocus;
    this.setStackedBoxValue(row, col, digit);
    gameAudio.playMove();

    // Auto-advance smoothly to the next empty box in natural solving order!
    const order = this.getStackedOrder();
    const curIdx = order.findIndex((o) => o.row === row && o.col === col);
    if (curIdx >= 0) {
      for (let step = 1; step < order.length; step++) {
        const candidate = order[(curIdx + step) % order.length];
        if (this.getStackedBoxValue(candidate.row, candidate.col) === '') {
          this.stackedFocus = { ...candidate };
          break;
        }
      }
    }
    this.refreshStackedBoxes();
    this.pushState();
  }

  private backspaceStackedDigit(): void {
    if (this.phase !== 'question' || this.currentProblem?.inputMode !== 'stacked') return;
    this.pulseKeypadKey('DEL');
    const { row, col } = this.stackedFocus;
    const curVal = this.getStackedBoxValue(row, col);
    if (curVal !== '') {
      this.setStackedBoxValue(row, col, '');
    } else {
      const order = this.getStackedOrder();
      const curIdx = order.findIndex((o) => o.row === row && o.col === col);
      if (curIdx > 0) {
        const prev = order[curIdx - 1];
        this.stackedFocus = { ...prev };
        this.setStackedBoxValue(prev.row, prev.col, '');
      }
    }
    gameAudio.playMove();
    this.refreshStackedBoxes();
    this.pushState();
  }

  private refreshStackedBoxes(): void {
    const theme = getTierTheme(this.currentProblem.tier);
    const st = this.currentProblem?.stacked;
    const isBorrow = st?.operator === '−';
    this.stackedBoxRefs.forEach((ref) => {
      const isFocused =
        this.stackedFocus.row === ref.row && this.stackedFocus.col === ref.col;
      const isError = this.stackedErrorBoxes.has(ref.key);
      const val = this.getStackedBoxValue(ref.row, ref.col);
      const isCarry = ref.row === 'carry';
      const isRem = ref.row === 'remainder';
      const isWork = Boolean(ref.workKind);
      const isBringDown = ref.workKind === 'bringdown' || ref.workKind === 'final_rem';
      const isPrefilledPlaceholder =
        ref.prefilledVal !== undefined && val === ref.prefilledVal && !isFocused;

      ref.bg.clear();
      if (isFocused) {
        ref.bg.fillStyle(0xffd54f, 0.42);
        ref.bg.fillRoundedRect(-ref.w / 2 - 4, -ref.h / 2 - 4, ref.w + 8, ref.h + 8, 10);
      }

      const fill = isError
        ? 0xffebee
        : isFocused
          ? 0xfffde7
          : isCarry
            ? isBorrow
              ? 0xe0f7fa
              : 0xe3f2fd
            : isRem
              ? 0xe0f2f1
              : isBringDown
                ? 0xf1f8f6
                : isWork
                  ? 0xfffcf2
                  : 0xffffff;
      const border = isError
        ? 0xd32f2f
        : isFocused
          ? 0xff8f00
          : isCarry
            ? isBorrow
              ? 0x00acc1
              : 0x42a5f5
            : isRem
              ? 0x00897b
              : isWork
                ? val
                  ? isBringDown
                    ? 0x26a69a
                    : 0x8d6e63
                  : 0xbcaaa4
                : val
                  ? theme.badgeColor
                  : theme.panelBorder;

      const radius = isCarry ? 6 : isWork ? 7 : 9;
      ref.bg.fillStyle(fill, 1);
      ref.bg.fillRoundedRect(-ref.w / 2, -ref.h / 2, ref.w, ref.h, radius);
      ref.bg.lineStyle(isFocused ? 3 : isCarry || isWork ? 2 : 3, border, 1);
      ref.bg.strokeRoundedRect(-ref.w / 2, -ref.h / 2, ref.w, ref.h, radius);

      if (val) {
        const textColor = isError
          ? '#c62828'
          : isCarry
            ? isBorrow
              ? '#006064'
              : '#1565c0'
            : isRem
              ? '#00695c'
              : isPrefilledPlaceholder
                ? '#8d6e63'
                : isBringDown
                  ? '#00695c'
                  : isWork
                    ? '#4e342e'
                    : '#3e2723';
        ref.txt.setColor(textColor).setText(val);
      } else {
        const placeholderColor = isFocused
          ? '#ef6c00'
          : isCarry
            ? isBorrow
              ? '#80deea'
              : '#90caf9'
            : isRem
              ? '#80cbc4'
              : isWork
                ? '#d7ccc8'
                : '#bcaaa4';
        const placeholderChar = isFocused
          ? '_'
          : isCarry
            ? isBorrow
              ? '−'
              : '+'
            : isWork
              ? '·'
              : '?';
        ref.txt.setColor(placeholderColor).setText(placeholderChar);
      }
      ref.container.setScale(isFocused ? 1.06 : 1);
    });
  }

  private shakeContainerX(
    target: Phaser.GameObjects.Container,
    offset: number,
    duration: number,
    repeat: number,
    onComplete?: () => void,
  ): void {
    const storedBaseX = target.getData('shakeBaseX');
    const baseX = typeof storedBaseX === 'number' ? storedBaseX : target.x;
    if (typeof storedBaseX !== 'number') {
      target.setData('shakeBaseX', baseX);
    }
    this.tweens.killTweensOf(target);
    target.x = baseX;
    this.tweens.add({
      targets: target,
      x: baseX + offset,
      duration,
      yoyo: true,
      repeat,
      onComplete: () => {
        if (target.active) target.x = baseX;
        onComplete?.();
      },
    });
  }

  private shakeStackedBox(key: string): void {
    const ref = this.stackedBoxRefs.get(key);
    if (!ref) return;
    this.shakeContainerX(ref.container, 5, 45, 2);
  }

  private submitStackedAnswer(): void {
    if (this.phase !== 'question' || this.currentProblem?.inputMode !== 'stacked') return;
    const st = this.currentProblem.stacked;
    if (!st) return;

    const answerCols = this.getStackedAnswerColumns(st);
    const emptyCol = answerCols.find((c) => (this.stackedAnswers[c] ?? '') === '');
    if (emptyCol !== undefined) {
      gameAudio.playMove();
      this.stackedFocus = { row: 'answer', col: emptyCol };
      this.refreshStackedBoxes();
      this.feedbackText?.setColor('#ffe082').setText('Fill all answer boxes first!');
      this.shakeStackedBox(`answer_${emptyCol}`);
      this.pushState();
      return;
    }

    if (st.hasRemainder && this.stackedRemainder === '') {
      gameAudio.playMove();
      this.stackedFocus = { row: 'remainder', col: 0 };
      this.refreshStackedBoxes();
      this.feedbackText?.setColor('#ffe082').setText('Fill the remainder box too!');
      this.shakeStackedBox('remainder_0');
      this.pushState();
      return;
    }

    const enteredNum = Number(answerCols.map((c) => this.stackedAnswers[c] ?? '').join(''));
    const remMatches = !st.hasRemainder || Number(this.stackedRemainder) === (st.remainder ?? 0);

    if (enteredNum === st.answer && remMatches) {
      this.stackedErrorBoxes.clear();
      this.refreshStackedBoxes();
      this.onCorrectAnswer();
    } else {
      // Gently mark which answer, remainder, carry, or filled work-row boxes don't match!
      this.stackedErrorBoxes.clear();
      answerCols.forEach((c, idx) => {
        if (Number(this.stackedAnswers[c]) !== st.answerDigits[idx]) {
          this.stackedErrorBoxes.add(`answer_${c}`);
        }
      });
      if (st.hasRemainder && !remMatches) {
        this.stackedErrorBoxes.add('remainder_0');
      }
      for (const c of st.carryColumns) {
        const enteredCarry = this.stackedCarries[c];
        const expected = st.expectedCarries[c];
        if (
          enteredCarry !== '' &&
          expected !== undefined &&
          Number(enteredCarry) !== expected
        ) {
          this.stackedErrorBoxes.add(`carry_${c}`);
        }
      }
      if (st.workRows && st.workRows.length > 0) {
        for (const wr of st.workRows) {
          wr.cols.forEach((c, idx) => {
            const entered = this.getStackedBoxValue(wr.id, c);
            if (entered !== '' && Number(entered) !== wr.expectedDigits[idx]) {
              this.stackedErrorBoxes.add(`${wr.id}_${c}`);
            }
          });
        }
      }
      this.refreshStackedBoxes();
      this.onWrongAnswer(-1);
    }
  }

  private pulseKeypadKey(keyId: string): void {
    const c = this.keypadKeyContainers.get(keyId);
    if (!c) return;
    this.tweens.killTweensOf(c);
    c.setScale(0.92);
    this.tweens.add({
      targets: c,
      scale: 1,
      duration: 110,
      ease: 'Back.easeOut',
    });
  }

  private appendKeypadDigit(digit: string): void {
    if (this.phase !== 'question' || this.currentProblem?.inputMode !== 'keypad') return;
    this.pulseKeypadKey(digit);
    if (this.typedAnswer.length >= 5) return;
    if (this.typedAnswer === '0') {
      this.typedAnswer = digit;
    } else {
      this.typedAnswer += digit;
    }
    gameAudio.playMove();
    this.refreshAnswerBox(false);
    this.pushState();
  }

  private backspaceKeypadDigit(): void {
    if (this.phase !== 'question' || this.currentProblem?.inputMode !== 'keypad') return;
    this.pulseKeypadKey('DEL');
    if (this.typedAnswer.length === 0) return;
    this.typedAnswer = this.typedAnswer.slice(0, -1);
    gameAudio.playMove();
    this.refreshAnswerBox(false);
    this.pushState();
  }

  private submitKeypadAnswer(): void {
    if (this.phase !== 'question' || this.currentProblem?.inputMode !== 'keypad') return;
    if (this.typedAnswer.length === 0) {
      gameAudio.playMove();
      this.feedbackText?.setColor('#ffe082').setText('Type a number first!');
      if (this.answerBoxContainer) {
        this.shakeContainerX(this.answerBoxContainer, 6, 45, 2);
      }
      return;
    }

    const expected = this.currentProblem.correctAnswer ?? this.currentProblem.choices[this.currentProblem.correctIndex];
    if (Number(this.typedAnswer) === Number(expected)) {
      this.onCorrectAnswer();
    } else {
      this.onWrongAnswer(-1);
    }
  }

  private refreshChoiceHighlights(): void {
    this.choiceContainers.forEach((c, idx) => {
      const active = idx === this.selectedChoice;
      const glow = c.getByName('glow') as Phaser.GameObjects.Graphics | null;
      const pointer = c.getByName('pointer') as Phaser.GameObjects.Text | null;
      if (glow) glow.setVisible(active);
      if (pointer) pointer.setVisible(active);
      c.setScale(active ? 1.07 : 0.96);
    });
  }

  private submitChoice(choiceIndex: number): void {
    if (this.phase !== 'question') return;

    if (choiceIndex === this.currentProblem.correctIndex) {
      this.onCorrectAnswer();
    } else {
      this.onWrongAnswer(choiceIndex);
    }
  }

  private onCorrectAnswer(): void {
    this.phase = 'celebrating';
    this.solvedCount += 1;

    const solvedTier = this.currentProblem.tier;
    const firstTry = this.wrongAttempts === 0;

    // Streak tracks consecutive first-try solves!
    if (firstTry) {
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
    } else {
      this.streak = 0;
    }

    const baseGems =
      this.mode === 'practice'
        ? Math.max(1, Math.ceil(getTierGemReward(solvedTier, firstTry) * 0.5))
        : getTierGemReward(solvedTier, firstTry);
    const streakBonus = this.streak >= 3 ? (solvedTier >= 4 ? 3 : 2) : 0;
    const gained = baseGems + streakBonus;
    this.gemsEarned += gained;
    this.score += gained * 10;

    // Adaptive Difficulty Pacing (skipped when Practice Nook has a steady locked tier)
    if (this.lockedTier === null) {
      if (firstTry) {
        this.tierCleanStreak += 1;
        this.tierStruggleCount = Math.max(0, this.tierStruggleCount - 1);
        if (this.tierCleanStreak >= 3) {
          const prevTier = this.currentTier;
          const nextTier = prevTier + 1;
          this.currentTier = nextTier;
          this.tierCleanStreak = 0;
          this.tierStruggleCount = 0;
          const fromTier = this.pendingTierTransition?.fromTier ?? prevTier;
          if (nextTier > fromTier) {
            this.pendingTierTransition = { fromTier, toTier: nextTier };
          }
        }
      } else {
        this.tierCleanStreak = 0;
      }
    }

    // Speed-Run time reward: +3s on every correct answer in Time Bonus mode, or every 3x streak in Classic 60s
    if (this.mode === 'speedrun') {
      if (this.speedrunVariant === 'time_bonus') {
        this.timeRemaining = Math.min(99, this.timeRemaining + 3);
        this.refreshTimerBar();
        this.showTimeBonusPopup(3);
      } else if (this.streak > 0 && this.streak % 3 === 0) {
        this.timeRemaining = Math.min(SPEEDRUN_SECONDS, this.timeRemaining + 3);
        this.refreshTimerBar();
        this.showTimeBonusPopup(3);
      }
    }

    recordProgress({
      addGems: gained,
      towerRoom: this.mode === 'tower' ? this.room : undefined,
      speedrunScore: this.mode === 'speedrun' ? this.score : undefined,
    });

    const newStickers = recordCorrectAnswerForStickers(this.streak);
    if (newStickers.length > 0) {
      this.showStickerUnlockToast(newStickers[0]);
    }

    const hitMilestone = firstTry && isMilestoneStreak(this.streak);
    if (hitMilestone) {
      gameAudio.playStreakCheer();
      this.spawnStreakCelebrationBurst(this.streak);
      this.showStreakMilestoneBanner(this.streak);
    } else if (newStickers.length > 0) {
      gameAudio.playCollectibleUnlock();
    } else {
      gameAudio.playCorrect();
    }
    this.refreshHudCounters(true);

    const cheers = ['Awesome!', 'Great Job!', 'Star Knight!', 'Brilliant!', 'You Got It!'];
    const cheer = hitMilestone ? `${this.streak}x Streak!` : cheers[this.solvedCount % cheers.length];
    let bonusTag = '';
    if (streakBonus > 0 && solvedTier >= 2) {
      bonusTag = ` (Tier ${solvedTier} + Streak!)`;
    } else if (streakBonus > 0) {
      bonusTag = ' (Streak Bonus!)';
    } else if (solvedTier >= 2) {
      bonusTag = ` (Tier ${solvedTier} Bonus!)`;
    }
    const msg = `${cheer} +${gained} ★${bonusTag}`;
    this.feedbackText?.setColor('#ffe082').setText(msg);

    // Hero cheers & pet/trinket does a joyful hop with hearts/sparkles!
    playKnightAnim(this, this.knight, 'knight_cheer', false, 1);
    triggerHeroPetReaction(this.knight, hitMilestone || this.streak >= 3 ? 'streak' : 'solve');

    // Spawn flying starry gems & celebratory sparkles
    this.spawnGemBurst(gained);

    // Miniboss Room: takes 3 solved problems to defeat!
    if (this.activeBoss && this.bossHp > 0) {
      const hitIdx = this.bossHitIndex;
      this.bossHp = Math.max(0, this.bossHp - 1);
      this.bossHitIndex += 1;
      const defeated = this.bossHp <= 0;

      this.playBossHitReaction(hitIdx, defeated);

      if (!defeated) {
        this.time.delayedCall(820, () => {
          if (!this.scene.isActive()) return;
          this.loadNextProblem(false);
        });
      } else {
        this.minibossesDefeatedInRun += 1;
        this.spawnMinibossVictoryFireworks();
        this.time.delayedCall(460, () => {
          if (!this.scene.isActive()) return;
          this.playBossDefeatAnimation(() => {
            if (!this.scene.isActive()) return;
            gameAudio.setBgmTrack('bgm');
            gameAudio.playDoorOpen();
            this.door.setFrame(1);
            this.time.delayedCall(420, () => {
              if (!this.scene.isActive()) return;
              this.startRoomAdvance();
            });
          });
        });
      }
      this.pushState();
      return;
    }

    // Open the castle door!
    this.time.delayedCall(260, () => {
      if (!this.scene.isActive()) return;
      gameAudio.playDoorOpen();
      this.door.setFrame(1);
    });

    // Walk/bounce into the next room!
    this.time.delayedCall(720, () => {
      if (!this.scene.isActive()) return;
      this.startRoomAdvance();
    });

    this.pushState();
  }

  private onWrongAnswer(choiceIndex: number): void {
    const hadStreak = this.streak >= 2;
    this.wrongAttempts += 1;
    this.totalWrongAttempts += 1;
    this.streak = 0;
    this.tierCleanStreak = 0;
    this.refreshHudCounters(hadStreak);
    gameAudio.playWrong();

    // Gentle shake on the chosen card (or answer box in keypad mode)
    const chosenCard = choiceIndex >= 0 ? this.choiceContainers[choiceIndex] : undefined;
    if (chosenCard) {
      this.shakeContainerX(chosenCard, 10, 55, 3);
    } else if (this.answerBoxContainer) {
      this.refreshAnswerBox(true);
      this.shakeContainerX(this.answerBoxContainer, 10, 55, 3, () => {
        if (this.scene.isActive() && (this.phase === 'question' || this.phase === 'hint')) {
          this.typedAnswer = '';
          this.refreshAnswerBox(false);
          this.pushState();
        }
      });
    }

    // Knight cute oops reaction, then return to idle
    playKnightAnim(this, this.knight, 'knight_oops', false, 1);
    this.knight.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      if (this.scene.isActive() && this.phase === 'question') {
        playKnightAnim(this, this.knight, 'knight_idle', true, 1);
      }
    });

    if (this.wrongAttempts >= 2) {
      // Adaptive step-down if not locked to a steady Practice Nook tier
      if (this.lockedTier === null && this.wrongAttempts === 2) {
        this.tierStruggleCount += 1;
        if (this.tierStruggleCount >= 2 && this.currentTier > 1) {
          this.currentTier -= 1;
          this.tierStruggleCount = 0;
          this.tierCleanStreak = 0;
          if (this.pendingTierTransition && this.currentTier <= this.pendingTierTransition.fromTier) {
            this.pendingTierTransition = null;
          }
          const cozyTheme = getTierTheme(this.currentTier);
          this.pendingTierNotice = {
            text: `🛡️ Cozy Practice · Tier ${this.currentTier} (${cozyTheme.realmName})`,
            color: cozyTheme.badgeColor,
          };
        }
      }
      this.feedbackText?.setColor('#ffd180').setText('A friendly Gargoyle has a hint!');
      this.showGargoyleHint(false);
    } else {
      const gentleMsg =
        this.mode === 'practice'
          ? 'Almost! Try again or press H for a Gargoyle hint!'
          : 'Almost! Give it another try!';
      this.feedbackText?.setColor('#ffccbc').setText(gentleMsg);
    }

    this.pushState();
  }

  private showGargoyleHint(onDemand = false): void {
    this.gargoyleActive = true;
    this.hintModalOpen = true;
    this.phase = 'hint';
    gameAudio.playGargoyle();

    this.layoutWorld();
    const targetY = this.gargoyle.y;
    if (onDemand && this.gargoyle.visible) {
      // Friendly joyful hop when already perched in Practice Nook
      this.tweens.add({
        targets: this.gargoyle,
        y: targetY - 16,
        duration: 160,
        yoyo: true,
        ease: 'Back.easeOut',
      });
    } else {
      this.gargoyle.setVisible(true).setAlpha(0).setY(targetY + 30);
      this.tweens.add({
        targets: this.gargoyle,
        y: targetY,
        alpha: 1,
        duration: 320,
        ease: 'Back.easeOut',
      });
    }

    this.renderHintModal();
    this.pushState();
  }

  private renderHintModal(): void {
    this.hintLayer.removeAll(true);
    this.hintLayer.setVisible(true);

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;

    // Soft backdrop veil
    const veil = this.add.rectangle(0, 0, w, h, 0x1c1426, 0.52).setOrigin(0, 0).setInteractive();
    this.hintLayer.add(veil);

    const cardW = isPortrait ? Math.min(350, w - 28) : Math.min(540, w * 0.68);
    const cardH = isPortrait ? 310 : 284;
    const cx = w / 2;
    const cy = h * 0.48;

    const bg = this.add.graphics();
    bg.fillStyle(0xfef9e7, 0.99);
    bg.fillRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 22);
    bg.fillStyle(0x78909c, 1);
    bg.fillRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, 48, { tl: 22, tr: 22, bl: 0, br: 0 });
    bg.lineStyle(4.5, 0x455a64, 1);
    bg.strokeRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 22);
    this.hintLayer.add(bg);

    this.hintLayer.add(
      this.add
        .text(cx, cy - cardH / 2 + 24, '🪨 Gargoyle Practice Hint', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '20px' : '24px',
          color: '#ffffff',
          stroke: '#263238',
          strokeThickness: 3,
        })
        .setOrigin(0.5),
    );

    this.hintLayer.add(
      this.add
        .text(cx, cy - cardH / 2 + 76, this.currentProblem.hintText, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: isPortrait ? '15px' : '17px',
          color: '#37474f',
          align: 'center',
          wordWrap: { width: cardW - 36 },
        })
        .setOrigin(0.5),
    );

    // Draw visual counting blocks / number line / bar comparison / multiplication grid
    this.drawHintVisual(this.currentProblem.hintVisual, cx, cy + 16, cardW - 44, 108);

    // "Got it! Try Again" button
    const btnW = 210;
    const btnH = 48;
    const btnY = cy + cardH / 2 - 36;
    const btnBg = this.add.graphics();
    btnBg.fillStyle(0x66bb6a, 1);
    btnBg.fillRoundedRect(cx - btnW / 2, btnY - btnH / 2, btnW, btnH, 14);
    btnBg.lineStyle(3, 0x2e7d32, 1);
    btnBg.strokeRoundedRect(cx - btnW / 2, btnY - btnH / 2, btnW, btnH, 14);
    this.hintLayer.add(btnBg);

    this.hintLayer.add(
      this.add
        .text(cx, btnY, 'Got it! Try Again (SPACE)', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '18px',
          color: '#ffffff',
          stroke: '#1b5e20',
          strokeThickness: 3,
        })
        .setOrigin(0.5),
    );

    this.hintLayer.add(
      this.add
        .zone(cx, btnY, btnW, btnH)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.closeHintModal()),
    );
  }

  private drawHintVisual(
    vis: HintVisual,
    cx: number,
    cy: number,
    areaW: number,
    areaH: number,
  ): void {
    const g = this.add.graphics();
    this.hintLayer.add(g);

    if (vis.type === 'counting') {
      const n = vis.count;
      const perRow = n > 7 ? Math.ceil(n / 2) : n;
      const rows = n > 7 ? 2 : 1;
      const step = Math.min(42, areaW / Math.max(1, perRow));
      for (let i = 0; i < n; i++) {
        const r = Math.floor(i / perRow);
        const col = i % perRow;
        const colsInRow = r === rows - 1 ? n - r * perRow : perRow;
        const bx = cx + (col - (colsInRow - 1) / 2) * step;
        const by = cy + (rows === 2 ? (r === 0 ? -18 : 18) : -4);
        g.fillStyle(0xffca28, 1);
        g.fillCircle(bx, by, 14);
        g.lineStyle(2, 0x8d5524, 1);
        g.strokeCircle(bx, by, 14);
        this.hintLayer.add(
          this.add
            .text(bx, by, `${i + 1}`, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '14px',
              color: '#4a2c18',
            })
            .setOrigin(0.5),
        );
      }
      return;
    }

    if (vis.type === 'addition') {
      if (vis.a + vis.b <= 20) {
        const total = vis.a + vis.b;
        const perRow = total > 10 ? 10 : total;
        const blockS = Math.min(26, (areaW - 20) / perRow - 4);
        for (let i = 0; i < total; i++) {
          const r = Math.floor(i / 10);
          const col = i % 10;
          const colsInRow = r === 0 ? Math.min(10, total) : total - 10;
          const bx = cx + (col - (colsInRow - 1) / 2) * (blockS + 5);
          const by = cy + (total > 10 ? (r === 0 ? -18 : 16) : 0);
          const isFirst = i < vis.a;
          g.fillStyle(isFirst ? 0xff9800 : 0x26a69a, 1);
          g.fillRoundedRect(bx - blockS / 2, by - blockS / 2, blockS, blockS, 5);
          g.lineStyle(2, 0x3e2723, 1);
          g.strokeRoundedRect(bx - blockS / 2, by - blockS / 2, blockS, blockS, 5);
        }
      } else {
        this.drawNumberLine(g, cx, cy, areaW, vis.a, `+${vis.b}`, 0x26a69a);
      }
      return;
    }

    if (vis.type === 'subtraction') {
      if (vis.total <= 18) {
        const perRow = vis.total > 9 ? 9 : vis.total;
        const blockS = Math.min(26, (areaW - 20) / perRow - 4);
        for (let i = 0; i < vis.total; i++) {
          const r = Math.floor(i / 9);
          const col = i % 9;
          const colsInRow = r === 0 ? Math.min(9, vis.total) : vis.total - 9;
          const bx = cx + (col - (colsInRow - 1) / 2) * (blockS + 5);
          const by = cy + (vis.total > 9 ? (r === 0 ? -18 : 16) : 0);
          const crossed = i >= vis.total - vis.takeAway;
          g.fillStyle(crossed ? 0xef9a9a : 0x42a5f5, 1);
          g.fillRoundedRect(bx - blockS / 2, by - blockS / 2, blockS, blockS, 5);
          g.lineStyle(2, 0x37474f, 1);
          g.strokeRoundedRect(bx - blockS / 2, by - blockS / 2, blockS, blockS, 5);
          if (crossed) {
            g.lineStyle(3, 0xc62828, 1);
            g.lineBetween(bx - blockS / 2 + 3, by - blockS / 2 + 3, bx + blockS / 2 - 3, by + blockS / 2 - 3);
            g.lineBetween(bx + blockS / 2 - 3, by - blockS / 2 + 3, bx - blockS / 2 + 3, by + blockS / 2 - 3);
          }
        }
      } else {
        this.drawNumberLine(g, cx, cy, areaW, vis.total, `−${vis.takeAway}`, 0xef5350);
      }
      return;
    }

    if (vis.type === 'comparison') {
      const hasExpr = Boolean(vis.leftExpr || vis.rightExpr);
      const maxV = Math.max(vis.left, vis.right, 1);
      const maxH = areaH - (hasExpr ? 44 : 30);
      const leftH = Math.max(16, (vis.left / maxV) * maxH);
      const rightH = Math.max(16, (vis.right / maxV) * maxH);
      const baseY = cy + areaH / 2 - (hasExpr ? 24 : 14);
      const barW = 54;
      const leftX = cx - 64;
      const rightX = cx + 64;

      // Left bar
      g.fillStyle(0xffa726, 1);
      g.fillRoundedRect(leftX - barW / 2, baseY - leftH, barW, leftH, 8);
      g.lineStyle(2.5, 0x5d4037, 1);
      g.strokeRoundedRect(leftX - barW / 2, baseY - leftH, barW, leftH, 8);
      this.hintLayer.add(
        this.add
          .text(leftX, baseY - leftH - 13, `${vis.left}`, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '19px',
            color: '#4a2c18',
          })
          .setOrigin(0.5),
      );
      if (vis.leftExpr) {
        this.hintLayer.add(
          this.add
            .text(leftX, baseY + 13, vis.leftExpr, {
              fontFamily: '"Varela Round", sans-serif',
              fontSize: '13px',
              color: '#5d4037',
            })
            .setOrigin(0.5),
        );
      }

      // Right bar
      g.fillStyle(0x42a5f5, 1);
      g.fillRoundedRect(rightX - barW / 2, baseY - rightH, barW, rightH, 8);
      g.lineStyle(2.5, 0x1b4f72, 1);
      g.strokeRoundedRect(rightX - barW / 2, baseY - rightH, barW, rightH, 8);
      this.hintLayer.add(
        this.add
          .text(rightX, baseY - rightH - 13, `${vis.right}`, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '19px',
            color: '#1b4f72',
          })
          .setOrigin(0.5),
      );
      if (vis.rightExpr) {
        this.hintLayer.add(
          this.add
            .text(rightX, baseY + 13, vis.rightExpr, {
              fontFamily: '"Varela Round", sans-serif',
              fontSize: '13px',
              color: '#1b4f72',
            })
            .setOrigin(0.5),
        );
      }

      this.hintLayer.add(
        this.add
          .text(cx, baseY - maxH / 2, 'vs', {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '20px',
            color: '#78909c',
          })
          .setOrigin(0.5),
      );
      return;
    }

    if (vis.type === 'multiplication') {
      // For larger tables (e.g. 8 × 12), show a friendly area-model split box
      if (vis.groups > 6 || vis.perGroup > 9) {
        const splitA = vis.perGroup > 10 ? 10 : Math.floor(vis.perGroup / 2);
        const splitB = vis.perGroup - splitA;
        const boxW = Math.min(130, (areaW - 50) / 2);
        const boxH = 62;
        const leftX = cx - boxW / 2 - 18;
        const rightX = cx + boxW / 2 + 18;

        g.fillStyle(0xce93d8, 0.35);
        g.fillRoundedRect(leftX - boxW / 2, cy - boxH / 2, boxW, boxH, 12);
        g.lineStyle(2.5, 0x8e24aa, 1);
        g.strokeRoundedRect(leftX - boxW / 2, cy - boxH / 2, boxW, boxH, 12);

        g.fillStyle(0xffcc80, 0.45);
        g.fillRoundedRect(rightX - boxW / 2, cy - boxH / 2, boxW, boxH, 12);
        g.lineStyle(2.5, 0xef6c00, 1);
        g.strokeRoundedRect(rightX - boxW / 2, cy - boxH / 2, boxW, boxH, 12);

        this.hintLayer.add(
          this.add
            .text(leftX, cy - 11, `${vis.groups} × ${splitA}`, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '18px',
              color: '#4a148c',
            })
            .setOrigin(0.5),
        );
        this.hintLayer.add(
          this.add
            .text(leftX, cy + 14, `= ${vis.groups * splitA}`, {
              fontFamily: '"Varela Round", sans-serif',
              fontSize: '15px',
              color: '#6a1b9a',
            })
            .setOrigin(0.5),
        );

        this.hintLayer.add(
          this.add
            .text(cx, cy, '+', {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '24px',
              color: '#5d4037',
            })
            .setOrigin(0.5),
        );

        this.hintLayer.add(
          this.add
            .text(rightX, cy - 11, `${vis.groups} × ${splitB}`, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '18px',
              color: '#e65100',
            })
            .setOrigin(0.5),
        );
        this.hintLayer.add(
          this.add
            .text(rightX, cy + 14, `= ${vis.groups * splitB}`, {
              fontFamily: '"Varela Round", sans-serif',
              fontSize: '15px',
              color: '#bf360c',
            })
            .setOrigin(0.5),
        );
        return;
      }

      const rows = vis.groups;
      const cols = vis.perGroup;
      const cellS = Math.min(20, (areaH - 20) / Math.max(1, rows) - 2);
      const gapX = Math.min(26, (areaW - 40) / Math.max(1, cols));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const dx = cx + (c - (cols - 1) / 2) * gapX;
          const dy = cy + (r - (rows - 1) / 2) * (cellS + 4) - 2;
          g.fillStyle(0xab47bc, 1);
          g.fillCircle(dx, dy, cellS * 0.42);
        }
      }
      return;
    }

    if (vis.type === 'division') {
      if (vis.groups <= 5 && vis.perGroup <= 9) {
        // Draw equal sharing boxes with dots inside
        const boxW = Math.min(72, (areaW - 24) / vis.groups - 8);
        const boxH = 68;
        const stepX = boxW + 8;
        for (let b = 0; b < vis.groups; b++) {
          const bx = cx + (b - (vis.groups - 1) / 2) * stepX;
          g.fillStyle(0xe0f2f1, 1);
          g.fillRoundedRect(bx - boxW / 2, cy - boxH / 2 - 4, boxW, boxH, 10);
          g.lineStyle(2.5, 0x00897b, 1);
          g.strokeRoundedRect(bx - boxW / 2, cy - boxH / 2 - 4, boxW, boxH, 10);

          const cols = Math.min(3, vis.perGroup);
          const rows = Math.ceil(vis.perGroup / cols);
          for (let d = 0; d < vis.perGroup; d++) {
            const r = Math.floor(d / cols);
            const c = d % cols;
            const dx = bx + (c - (cols - 1) / 2) * 14;
            const dy = cy - 4 + (r - (rows - 1) / 2) * 14;
            g.fillStyle(0x26a69a, 1);
            g.fillCircle(dx, dy, 4.5);
          }
        }
        this.hintLayer.add(
          this.add
            .text(cx, cy + boxH / 2 + 10, `${vis.total} shared into ${vis.groups} equal groups`, {
              fontFamily: '"Varela Round", sans-serif',
              fontSize: '13px',
              color: '#00695c',
            })
            .setOrigin(0.5),
        );
      } else {
        // Inverse multiplication fact card for larger division facts
        const boxW = Math.min(300, areaW - 20);
        const boxH = 62;
        g.fillStyle(0xe0f2f1, 1);
        g.fillRoundedRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 14);
        g.lineStyle(3, 0x00897b, 1);
        g.strokeRoundedRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 14);

        this.hintLayer.add(
          this.add
            .text(cx, cy - 10, `${vis.groups} × ? = ${vis.total}`, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '24px',
              color: '#00695c',
            })
            .setOrigin(0.5),
        );
        this.hintLayer.add(
          this.add
            .text(cx, cy + 16, `Use your ${vis.groups}× times table!`, {
              fontFamily: '"Varela Round", sans-serif',
              fontSize: '13px',
              color: '#37474f',
            })
            .setOrigin(0.5),
        );
      }
      return;
    }

    if (vis.type === 'fraction') {
      const hasSecond =
        typeof vis.secondNumerator === 'number' && typeof vis.secondDenominator === 'number';
      const drawPie = (px: number, py: number, r: number, num: number, den: number, fillHex: number, label: string) => {
        const clampedDen = Math.max(1, den);
        const clampedNum = Math.max(0, Math.min(clampedDen, num));
        for (let s = 0; s < clampedDen; s++) {
          const a0 = -Math.PI / 2 + (s * Math.PI * 2) / clampedDen;
          const a1 = -Math.PI / 2 + ((s + 1) * Math.PI * 2) / clampedDen;
          g.fillStyle(s < clampedNum ? fillHex : 0xfff8e1, 1);
          g.beginPath();
          g.moveTo(px, py);
          g.arc(px, py, r, a0, a1, false);
          g.closePath();
          g.fillPath();
          g.lineStyle(2, 0x4e342e, 1);
          g.strokePath();
        }
        g.lineStyle(2.5, 0x4e342e, 1);
        g.strokeCircle(px, py, r);
        this.hintLayer.add(
          this.add
            .text(px, py + r + 11, label, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '14px',
              color: '#4e342e',
            })
            .setOrigin(0.5),
        );
      };

      const drawBar = (bx: number, by: number, bw: number, bh: number, num: number, den: number, fillHex: number, label: string) => {
        const clampedDen = Math.max(1, den);
        const clampedNum = Math.max(0, Math.min(clampedDen, num));
        const segW = bw / clampedDen;
        for (let s = 0; s < clampedDen; s++) {
          const sx = bx - bw / 2 + s * segW;
          g.fillStyle(s < clampedNum ? fillHex : 0xfff8e1, 1);
          g.fillRect(sx, by - bh / 2, segW, bh);
          g.lineStyle(2, 0x4e342e, 1);
          g.strokeRect(sx, by - bh / 2, segW, bh);
        }
        g.lineStyle(2.5, 0x4e342e, 1);
        g.strokeRoundedRect(bx - bw / 2, by - bh / 2, bw, bh, 4);
        this.hintLayer.add(
          this.add
            .text(bx - bw / 2 - 8, by, label, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '14px',
              color: '#4e342e',
            })
            .setOrigin(1, 0.5),
        );
      };

      if (vis.style === 'pie') {
        const r = hasSecond ? Math.min(30, areaH * 0.3) : Math.min(34, areaH * 0.34);
        const py = cy - 10;
        if (hasSecond) {
          const offset = Math.min(82, areaW * 0.25);
          drawPie(cx - offset, py, r, vis.numerator, vis.denominator, 0xe91e63, `${vis.numerator}/${vis.denominator}`);
          if (vis.operator) {
            this.hintLayer.add(
              this.add
                .text(cx, py, vis.operator, {
                  fontFamily: '"Lilita One", sans-serif',
                  fontSize: '20px',
                  color: '#5d4037',
                })
                .setOrigin(0.5),
            );
          }
          drawPie(
            cx + offset,
            py,
            r,
            vis.secondNumerator!,
            vis.secondDenominator!,
            0x26a69a,
            `${vis.secondNumerator}/${vis.secondDenominator}`,
          );
        } else {
          drawPie(cx, py, r, vis.numerator, vis.denominator, 0xe91e63, `${vis.numerator}/${vis.denominator}`);
        }
      } else {
        // Fraction bars stacked cleanly for instant visual comparison / equivalence / addition
        const bw = Math.min(220, areaW - 96);
        const bh = hasSecond ? 24 : 30;
        if (hasSecond) {
          const barCx = cx + 18;
          drawBar(barCx, cy - 22, bw, bh, vis.numerator, vis.denominator, 0xe91e63, `${vis.numerator}/${vis.denominator}`);
          drawBar(
            barCx,
            cy + 12,
            bw,
            bh,
            vis.secondNumerator!,
            vis.secondDenominator!,
            0x26a69a,
            `${vis.secondNumerator}/${vis.secondDenominator}`,
          );
          if (vis.operator) {
            this.hintLayer.add(
              this.add
                .text(barCx + bw / 2 + 16, cy - 5, vis.operator, {
                  fontFamily: '"Lilita One", sans-serif',
                  fontSize: '18px',
                  color: '#5d4037',
                })
                .setOrigin(0.5),
            );
          }
        } else {
          drawBar(cx + 16, cy - 8, bw, bh, vis.numerator, vis.denominator, 0xe91e63, `${vis.numerator}/${vis.denominator}`);
        }
      }

      if (vis.caption) {
        const cap = this.add
          .text(cx, cy + areaH / 2 - 8, vis.caption, {
            fontFamily: '"Varela Round", sans-serif',
            fontSize: '13px',
            color: '#6a1b9a',
          })
          .setOrigin(0.5);
        if (cap.width > areaW - 8) cap.setScale((areaW - 8) / cap.width);
        this.hintLayer.add(cap);
      }
      return;
    }

    if (vis.type === 'decimal') {
      // Draw place-value chart / tenths bars for crisp decimal intuition
      const hasRight = typeof vis.rightVal === 'number' && Boolean(vis.rightLabel);
      const drawTenthsBar = (bx: number, by: number, bw: number, bh: number, val: number, label: string, fillHex: number) => {
        const frac = Math.min(1, Math.max(0, val - Math.floor(val)));
        const wholes = Math.floor(val);
        const tenthsFilled = Math.round(frac * 10);
        const segW = bw / 10;
        for (let s = 0; s < 10; s++) {
          const sx = bx - bw / 2 + s * segW;
          g.fillStyle(s < tenthsFilled || (wholes > 0 && tenthsFilled === 0) ? fillHex : 0xfff8e1, 1);
          g.fillRect(sx, by - bh / 2, segW, bh);
          g.lineStyle(1.5, 0x4e342e, 1);
          g.strokeRect(sx, by - bh / 2, segW, bh);
        }
        g.lineStyle(2.5, 0x4e342e, 1);
        g.strokeRoundedRect(bx - bw / 2, by - bh / 2, bw, bh, 4);
        this.hintLayer.add(
          this.add
            .text(bx - bw / 2 - 8, by, label, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '15px',
              color: '#4e342e',
            })
            .setOrigin(1, 0.5),
        );
      };

      const maxVal = Math.max(vis.leftVal, vis.rightVal ?? 0);
      if (maxVal < 1) {
        // Pure tenths / hundredths visual bar(s)
        const bw = Math.min(220, areaW - 96);
        const bh = hasRight ? 24 : 30;
        if (hasRight) {
          const barCx = cx + 18;
          drawTenthsBar(barCx, cy - 22, bw, bh, vis.leftVal, vis.leftLabel, 0xe91e63);
          drawTenthsBar(barCx, cy + 12, bw, bh, vis.rightVal!, vis.rightLabel!, 0x26a69a);
          if (vis.operator) {
            this.hintLayer.add(
              this.add
                .text(barCx + bw / 2 + 16, cy - 5, vis.operator, {
                  fontFamily: '"Lilita One", sans-serif',
                  fontSize: '18px',
                  color: '#5d4037',
                })
                .setOrigin(0.5),
            );
          }
        } else {
          drawTenthsBar(cx + 16, cy - 8, bw, bh, vis.leftVal, vis.leftLabel, 0xe91e63);
        }
      } else {
        // Place-value column cards (Ones | . | Tenths | Hundredths) for multi-digit decimals
        const cols = ['Ones', '.', 'Tenths', '100ths'];
        const colW = Math.min(64, (areaW - 36) / 4);
        const tableW = colW * 4;
        const startX = cx - tableW / 2;
        const headerY = cy - 30;
        const row1Y = cy - 6;
        const row2Y = cy + 18;

        const splitDigits = (lbl: string): [string, string, string, string] => {
          const [intPart = '0', decPart = ''] = lbl.split('.');
          return [intPart, '.', decPart[0] ?? '0', decPart[1] ?? '0'];
        };

        g.fillStyle(0xfce4ec, 1);
        g.fillRoundedRect(startX, headerY - 11, tableW, 22, 6);
        g.lineStyle(2, 0xc2185b, 1);
        g.strokeRoundedRect(startX, headerY - 11, tableW, hasRight ? 66 : 42, 8);

        cols.forEach((colName, cIdx) => {
          const colCx = startX + cIdx * colW + colW / 2;
          this.hintLayer.add(
            this.add
              .text(colCx, headerY, colName, {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: '12px',
                color: '#880e4f',
              })
              .setOrigin(0.5),
          );
        });

        const leftCols = splitDigits(vis.leftLabel);
        leftCols.forEach((ch, cIdx) => {
          const colCx = startX + cIdx * colW + colW / 2;
          this.hintLayer.add(
            this.add
              .text(colCx, row1Y, ch, {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: '18px',
                color: '#4e342e',
              })
              .setOrigin(0.5),
          );
        });

        if (hasRight && vis.rightLabel) {
          const rightCols = splitDigits(vis.rightLabel);
          if (vis.operator) {
            this.hintLayer.add(
              this.add
                .text(startX - 14, row2Y, vis.operator, {
                  fontFamily: '"Lilita One", sans-serif',
                  fontSize: '18px',
                  color: '#c2185b',
                })
                .setOrigin(0.5),
            );
          }
          rightCols.forEach((ch, cIdx) => {
            const colCx = startX + cIdx * colW + colW / 2;
            this.hintLayer.add(
              this.add
                .text(colCx, row2Y, ch, {
                  fontFamily: '"Lilita One", sans-serif',
                  fontSize: '18px',
                  color: '#00695c',
                })
                .setOrigin(0.5),
            );
          });
        }
      }

      if (vis.caption) {
        const cap = this.add
          .text(cx, cy + areaH / 2 - 8, vis.caption, {
            fontFamily: '"Varela Round", sans-serif',
            fontSize: '13px',
            color: '#880e4f',
          })
          .setOrigin(0.5);
        if (cap.width > areaW - 8) cap.setScale((areaW - 8) / cap.width);
        this.hintLayer.add(cap);
      }
      return;
    }

    if (vis.type === 'steps') {
      const accent = vis.accent ?? 0xab47bc;
      const boxW = Math.min(180, (areaW - 38) / 2);
      const boxH = 66;
      const leftX = cx - boxW / 2 - 16;
      const rightX = cx + boxW / 2 + 16;

      // Step 1 card
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(leftX - boxW / 2, cy - boxH / 2, boxW, boxH, 12);
      g.lineStyle(2.5, accent, 1);
      g.strokeRoundedRect(leftX - boxW / 2, cy - boxH / 2, boxW, boxH, 12);

      // Step 2 card
      g.fillStyle(0xfff8e1, 1);
      g.fillRoundedRect(rightX - boxW / 2, cy - boxH / 2, boxW, boxH, 12);
      g.lineStyle(2.5, 0x6d3b14, 1);
      g.strokeRoundedRect(rightX - boxW / 2, cy - boxH / 2, boxW, boxH, 12);

      this.hintLayer.add(
        this.add
          .text(leftX, cy - 16, 'STEP 1', {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '12px',
            color: '#78909c',
          })
          .setOrigin(0.5),
      );
      const s1Txt = this.add
        .text(leftX, cy + 8, vis.step1, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '16px',
          color: '#3e2723',
        })
        .setOrigin(0.5);
      if (s1Txt.width > boxW - 14) s1Txt.setScale((boxW - 14) / s1Txt.width);
      this.hintLayer.add(s1Txt);

      this.hintLayer.add(
        this.add
          .text(cx, cy, '→', {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '24px',
            color: '#5d4037',
          })
          .setOrigin(0.5),
      );

      this.hintLayer.add(
        this.add
          .text(rightX, cy - 16, 'STEP 2', {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '12px',
            color: '#8d4c1c',
          })
          .setOrigin(0.5),
      );
      const s2Txt = this.add
        .text(rightX, cy + 8, vis.step2, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '17px',
          color: '#c62828',
        })
        .setOrigin(0.5);
      if (s2Txt.width > boxW - 14) s2Txt.setScale((boxW - 14) / s2Txt.width);
      this.hintLayer.add(s2Txt);
    }
  }

  private drawNumberLine(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    areaW: number,
    startVal: number,
    jumpLabel: string,
    color: number,
  ): void {
    const lineW = Math.min(340, areaW - 30);
    const x0 = cx - lineW / 2;
    const x1 = cx + lineW / 2;
    const ly = cy + 16;

    g.lineStyle(4, 0x5d4037, 1);
    g.lineBetween(x0, ly, x1, ly);

    // Jump arc
    g.lineStyle(4, color, 1);
    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(x0 + 30, ly),
      new Phaser.Math.Vector2(cx, ly - 56),
      new Phaser.Math.Vector2(x1 - 30, ly),
    );
    curve.draw(g, 24);

    // Start & End markers
    g.fillStyle(0xffa726, 1);
    g.fillCircle(x0 + 30, ly, 8);
    g.fillStyle(color, 1);
    g.fillCircle(x1 - 30, ly, 8);

    this.hintLayer.add(
      this.add
        .text(x0 + 30, ly + 22, `${startVal}`, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '20px',
          color: '#4a2c18',
        })
        .setOrigin(0.5),
    );
    this.hintLayer.add(
      this.add
        .text(cx, ly - 44, jumpLabel, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '20px',
          color: '#2e7d32',
        })
        .setOrigin(0.5),
    );
    this.hintLayer.add(
      this.add
        .text(x1 - 30, ly + 22, '?', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '22px',
          color: '#c62828',
        })
        .setOrigin(0.5),
    );
  }

  private closeHintModal(): void {
    if (!this.hintModalOpen) return;
    gameAudio.playConfirm();
    this.hintModalOpen = false;
    this.hintLayer.setVisible(false);
    this.phase = 'question';
    this.pushState();
  }

  private spawnGemBurst(count: number): void {
    const startX = this.knight.x + 20;
    const startY = this.knight.y - 90;
    const targetX = this.hudGemText ? this.hudGemText.x : 180;
    const targetY = this.hudGemText ? this.hudGemText.y : 30;
    const burstCount = Math.min(count, 7);

    for (let i = 0; i < burstCount; i++) {
      const gem = this.add.image(startX, startY, 'star_gem').setScale(0.16);
      this.fxLayer.add(gem);
      const arcX = startX + (i - (burstCount - 1) / 2) * 32;
      const arcY = startY - 60 - (i % 2) * 26;

      this.tweens.add({
        targets: gem,
        x: arcX,
        y: arcY,
        scale: 0.22,
        duration: 240,
        delay: i * 50,
        ease: 'Back.easeOut',
        onComplete: () => {
          gameAudio.playGem();
          this.tweens.add({
            targets: gem,
            x: targetX,
            y: targetY,
            scale: 0.08,
            alpha: 0.3,
            duration: 360,
            ease: 'Quad.easeIn',
            onComplete: () => gem.destroy(),
          });
        },
      });
    }
  }

  private ensureStreakSparkleTextures(): void {
    STREAK_SPARKLE_COLORS.forEach((color, idx) => {
      const key = `fx_streak_star_${idx}`;
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(color, 1);
      g.beginPath();
      g.moveTo(14, 0);
      g.lineTo(17.5, 10.5);
      g.lineTo(28, 14);
      g.lineTo(17.5, 17.5);
      g.lineTo(14, 28);
      g.lineTo(10.5, 17.5);
      g.lineTo(0, 14);
      g.lineTo(10.5, 10.5);
      g.closePath();
      g.fillPath();
      g.generateTexture(key, 28, 28);
      g.destroy();
    });
  }

  private spawnStreakCelebrationBurst(streak: number): void {
    // Launch one of the 4 varied non-blocking storybook streak celebrations!
    playStreakCelebration(this, this.celebrationLayer, streak, {
      knight: this.knight,
      floorY: this.getFloorY(),
    });

    const cx = this.knight.x + 12;
    const cy = this.knight.y - 95 * this.knight.scaleY;
    const count = streak >= 10 ? 14 : streak >= 5 ? 10 : 8;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = 54 + Math.random() * 98;
      const useGem = i % 4 === 0;
      const key = useGem
        ? 'star_gem'
        : `fx_streak_star_${i % STREAK_SPARKLE_COLORS.length}`;
      const spark = this.add
        .image(cx, cy, key)
        .setScale(useGem ? 0.08 : 0.45 + Math.random() * 0.45)
        .setDepth(32);
      this.fxLayer.add(spark);

      this.tweens.add({
        targets: spark,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist - 18,
        scale: useGem ? 0.16 : 0.14,
        angle: (Math.random() - 0.5) * 280,
        alpha: 0,
        duration: 620 + Math.random() * 340,
        ease: 'Cubic.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }

  private showStreakMilestoneBanner(streak: number): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const bannerY = Math.max(96, h * 0.14);
    const label =
      streak >= 10
        ? `👑 ${streak}x Streak! Math Legend!`
        : streak >= 5
          ? `🌟 ${streak}x Streak! Super Star!`
          : `🔥 ${streak}x Streak! Awesome!`;
    const bgColor = streak >= 10 ? 0x8e24aa : streak >= 5 ? 0xf4511e : 0xfb8c00;

    const c = this.add.container(w / 2, bannerY + 14).setDepth(36).setAlpha(0).setScale(0.75);
    const txt = this.add
      .text(0, 0, label, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: w < 640 ? '17px' : '22px',
        color: '#ffffff',
        stroke: '#4a2c18',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    const pw = Math.min(w - 28, txt.width + 36);
    const ph = 42;
    const bg = this.add.graphics();
    bg.fillStyle(bgColor, 0.96);
    bg.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, 18);
    bg.lineStyle(3.5, 0xfff59d, 1);
    bg.strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, 18);
    c.add(bg);
    c.add(txt);
    if (txt.width > pw - 18) txt.setScale((pw - 18) / txt.width);

    this.tweens.add({
      targets: c,
      y: bannerY - 6,
      alpha: 1,
      scale: 1,
      duration: 240,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(1200, () => {
          if (!this.scene.isActive()) return;
          this.tweens.add({
            targets: c,
            y: bannerY - 34,
            alpha: 0,
            duration: 320,
            ease: 'Quad.easeIn',
            onComplete: () => c.destroy(),
          });
        });
      },
    });
  }

  private startBossIdleTween(): void {
    if (this.bossIdleTween) {
      this.bossIdleTween.stop();
      this.bossIdleTween = undefined;
    }
    const boss = this.bossSprite;
    if (!boss || !boss.active) return;
    const base = this.bossBaseScale;
    boss.setScale(base);
    boss.setAngle(-1.6);
    this.bossIdleTween = this.tweens.add({
      targets: boss,
      scaleY: base * 1.035,
      scaleX: base * 0.975,
      angle: 1.6,
      duration: 920,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private spawnMiniboss(def: MinibossDef): void {
    this.clearMinibossDisplay();
    gameAudio.setBgmTrack('bgmMiniboss');
    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const floorY = this.getFloorY();
    const charScale = Phaser.Math.Clamp(h / 720, 0.56, 1.12);
    const bossScale = charScale * (isPortrait ? 0.56 : 0.64);
    this.bossBaseScale = bossScale;
    const targetX = isPortrait ? w * 0.72 : w * 0.74;

    const sprite = this.add
      .image(w + 120, floorY + 2, def.texture)
      .setOrigin(0.5, 0.99)
      .setScale(bossScale)
      .setDepth(6);
    this.bossSprite = sprite;

    // Floating miniboss nameplate & 3 HP hearts/shields bar
    const hud = this.add.container(targetX, floorY - 315 * bossScale - 18).setDepth(12).setAlpha(0);
    this.bossHudContainer = hud;
    this.refreshBossHud();

    // Cute bouncy entrance from right with playful squash-and-stretch!
    this.tweens.add({
      targets: sprite,
      x: targetX,
      duration: 520,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!sprite.active) return;
        this.tweens.add({
          targets: sprite,
          scaleY: bossScale * 0.9,
          scaleX: bossScale * 1.08,
          duration: 120,
          yoyo: true,
          ease: 'Sine.easeInOut',
          onComplete: () => {
            if (sprite.active) this.startBossIdleTween();
          },
        });
      },
    });
    this.tweens.add({
      targets: hud,
      alpha: 1,
      duration: 380,
      delay: 240,
    });

    this.showTierTransitionBanner(`⚔️ Miniboss: ${def.name}! (3 Hits)`, def.accent);
  }

  private spawnMinibossVictoryFireworks(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const colors = [0xffca28, 0xef5350, 0x42a5f5, 0x66bb6a, 0xab47bc, 0xff7043, 0x26c6da];

    const burstAt = (bx: number, by: number, count: number) => {
      const ring = this.add.circle(bx, by, 8, 0xfff59d, 0.85).setDepth(42);
      this.tweens.add({
        targets: ring,
        scale: 4.8,
        alpha: 0,
        duration: 380,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const dist = 54 + Math.random() * 115;
        const col = colors[i % colors.length];
        const isStar = i % 4 === 0;
        const piece = isStar
          ? this.add.image(bx, by, 'star_gem').setScale(0.06).setDepth(43)
          : this.add.rectangle(bx, by, 10, 6, col, 0.98).setDepth(43);

        this.tweens.add({
          targets: piece,
          x: bx + Math.cos(angle) * dist,
          y: by + Math.sin(angle) * dist + 54,
          angle: (Math.random() - 0.5) * 420,
          alpha: 0,
          scale: isStar ? 0.13 : 0.7,
          duration: 780 + Math.random() * 420,
          ease: 'Cubic.easeOut',
          onComplete: () => piece.destroy(),
        });
      }
    };

    // 3 celebratory firework bursts + cascading confetti shower!
    burstAt(w * 0.28, h * 0.28, 22);
    this.time.delayedCall(180, () => {
      if (this.scene.isActive()) burstAt(w * 0.72, h * 0.25, 22);
    });
    this.time.delayedCall(380, () => {
      if (this.scene.isActive()) burstAt(w * 0.5, h * 0.18, 26);
    });
  }

  private refreshBossHud(): void {
    if (!this.bossHudContainer || !this.bossHudContainer.active || !this.activeBoss) return;
    this.bossHudContainer.removeAll(true);

    const name = this.add
      .text(0, -14, this.activeBoss.name, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: this.scale.width < 640 ? '13px' : '15px',
        color: '#fff8e1',
        stroke: '#3e2723',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    const hearts: string[] = [];
    for (let i = 0; i < this.bossMaxHp; i++) {
      hearts.push(i < this.bossHp ? '❤️' : '🤍');
    }
    const hpTxt = this.add
      .text(0, 7, hearts.join(' '), {
        fontSize: this.scale.width < 640 ? '15px' : '18px',
      })
      .setOrigin(0.5);

    const pillW = Math.max(122, name.width + 24);
    const pillH = 44;
    const bg = this.add.graphics();
    bg.fillStyle(0x3e2723, 0.88);
    bg.fillRoundedRect(-pillW / 2, -pillH / 2 - 2, pillW, pillH, 12);
    bg.lineStyle(2.5, this.activeBoss.accent, 1);
    bg.strokeRoundedRect(-pillW / 2, -pillH / 2 - 2, pillW, pillH, 12);

    this.bossHudContainer.add(bg);
    this.bossHudContainer.add(name);
    this.bossHudContainer.add(hpTxt);
  }

  private clearMinibossDisplay(): void {
    if (this.bossIdleTween) {
      this.bossIdleTween.stop();
      this.bossIdleTween = undefined;
    }
    if (this.bossSprite) {
      this.tweens.killTweensOf(this.bossSprite);
      this.bossSprite.destroy();
      this.bossSprite = undefined;
    }
    if (this.bossHudContainer) {
      this.tweens.killTweensOf(this.bossHudContainer);
      this.bossHudContainer.destroy();
      this.bossHudContainer = undefined;
    }
    if (this.bossFlagContainer) {
      this.tweens.killTweensOf(this.bossFlagContainer);
      this.bossFlagContainer.destroy();
      this.bossFlagContainer = undefined;
    }
  }

  private playBossHitReaction(hitIdx: number, defeated: boolean): void {
    const boss = this.bossSprite;
    const def = this.activeBoss;
    if (!boss || !boss.active || !def) return;

    // Knight playful forward lunge!
    const knightBaseX = this.knight.x;
    this.tweens.add({
      targets: this.knight,
      x: knightBaseX + 34,
      duration: 150,
      yoyo: true,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (this.knight.active && this.phase !== 'walking') this.knight.x = knightBaseX;
      },
    });

    // Flying golden star projectile from knight to miniboss!
    const startX = this.knight.x + 24;
    const startY = this.knight.y - 80 * this.knight.scaleY;
    const hitX = boss.x - 10;
    const hitY = boss.y - 160 * this.bossBaseScale;
    const star = this.add.image(startX, startY, 'star_gem').setScale(0.18).setDepth(25);
    this.fxLayer.add(star);

    this.tweens.add({
      targets: star,
      x: hitX,
      y: hitY,
      angle: 360,
      scale: 0.28,
      duration: 240,
      ease: 'Quad.easeIn',
      onComplete: () => {
        star.destroy();
        if (!boss.active) return;

        // Pause idle bobbing cleanly during hit recoil
        if (this.bossIdleTween) {
          this.bossIdleTween.stop();
          this.bossIdleTween = undefined;
        }
        boss.setScale(this.bossBaseScale);

        // Boss hit flash (Phaser 4 safe TintModes.FILL) & playful wobble!
        boss.setTint(0xfff59d).setTintMode(Phaser.TintModes.FILL);
        this.time.delayedCall(120, () => {
          if (boss.active) boss.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
        });

        const baseX = boss.x;
        this.tweens.add({
          targets: boss,
          x: baseX + 14,
          angle: 8,
          duration: 65,
          yoyo: true,
          repeat: 2,
          onComplete: () => {
            if (boss.active) {
              boss.x = baseX;
              boss.angle = 0;
              if (!defeated) this.startBossIdleTween();
            }
          },
        });

        // Sparkle burst & cute floating quip
        for (let i = 0; i < 10; i++) {
          const ang = (Math.PI * 2 * i) / 10;
          const dist = 34 + Math.random() * 44;
          const sp = this.add
            .image(hitX, hitY, `fx_streak_star_${i % STREAK_SPARKLE_COLORS.length}`)
            .setScale(0.55)
            .setDepth(26);
          this.fxLayer.add(sp);
          this.tweens.add({
            targets: sp,
            x: hitX + Math.cos(ang) * dist,
            y: hitY + Math.sin(ang) * dist,
            alpha: 0,
            scale: 0.12,
            duration: 420,
            ease: 'Cubic.easeOut',
            onComplete: () => sp.destroy(),
          });
        }

        const quip = defeated ? 'Whoa!!' : def.hitQuips[hitIdx % def.hitQuips.length];
        const quipTxt = this.add
          .text(hitX, hitY - 26, quip, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: '22px',
            color: '#fff59d',
            stroke: '#4a2c18',
            strokeThickness: 5,
          })
          .setOrigin(0.5)
          .setDepth(28);
        this.fxLayer.add(quipTxt);
        this.tweens.add({
          targets: quipTxt,
          y: hitY - 72,
          alpha: 0,
          duration: 680,
          ease: 'Quad.easeOut',
          onComplete: () => quipTxt.destroy(),
        });

        this.refreshBossHud();
      },
    });
  }

  private playBossDefeatAnimation(onDone: () => void): void {
    const boss = this.bossSprite;
    const def = this.activeBoss;
    if (!boss || !boss.active || !def) {
      onDone();
      return;
    }

    if (this.bossIdleTween) {
      this.bossIdleTween.stop();
      this.bossIdleTween = undefined;
    }

    gameAudio.playStreakCheer();
    this.feedbackText?.setColor('#ffe082').setText(`🎉 ${def.defeatMsg}`);

    // Cute waving white surrender flag beside the miniboss!
    const flagX = boss.x - 52 * this.bossBaseScale;
    const flagY = boss.y - 190 * this.bossBaseScale;
    const flagC = this.add.container(flagX, flagY).setDepth(11).setScale(0);
    const flagG = this.add.graphics();
    flagG.lineStyle(4, 0x6d4c41, 1);
    flagG.lineBetween(0, 28, 0, -28);
    flagG.fillStyle(0xffffff, 1);
    flagG.fillRoundedRect(2, -26, 36, 22, 4);
    flagG.lineStyle(2.5, 0x90a4ae, 1);
    flagG.strokeRoundedRect(2, -26, 36, 22, 4);
    flagC.add(flagG);
    this.bossFlagContainer = flagC;

    this.tweens.add({
      targets: flagC,
      scale: 1,
      duration: 200,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!flagC.active) return;
        this.tweens.add({
          targets: flagC,
          angle: { from: -16, to: 16 },
          duration: 140,
          yoyo: true,
          repeat: 3,
        });
      },
    });

    // Rainbow confetti burst around the defeated boss!
    const burstX = boss.x;
    const burstY = boss.y - 140 * this.bossBaseScale;
    for (let i = 0; i < 20; i++) {
      const ang = (Math.PI * 2 * i) / 20 + (Math.random() - 0.5) * 0.25;
      const dist = 50 + Math.random() * 90;
      const key = i % 3 === 0 ? 'star_gem' : `fx_streak_star_${i % STREAK_SPARKLE_COLORS.length}`;
      const p = this.add
        .image(burstX, burstY, key)
        .setScale(i % 3 === 0 ? 0.12 : 0.65)
        .setDepth(26);
      this.fxLayer.add(p);
      this.tweens.add({
        targets: p,
        x: burstX + Math.cos(ang) * dist,
        y: burstY + Math.sin(ang) * dist - 20,
        angle: (Math.random() - 0.5) * 320,
        alpha: 0,
        duration: 760 + Math.random() * 240,
        ease: 'Cubic.easeOut',
        onComplete: () => p.destroy(),
      });
    }

    // After waving the white flag, boss cheerfully poofs away!
    this.time.delayedCall(620, () => {
      if (!this.scene.isActive()) return;
      this.tweens.add({
        targets: [boss, this.bossHudContainer, flagC].filter(Boolean),
        alpha: 0,
        y: '-=36',
        scaleX: 0.25,
        scaleY: 0.25,
        duration: 360,
        ease: 'Back.easeIn',
        onComplete: () => {
          this.clearMinibossDisplay();
          this.activeBoss = null;
          this.activeBossRoom = null;
          onDone();
        },
      });
    });
  }

  private playStairsTierTransition(toTier: number, onComplete: () => void): void {
    this.phase = 'transition';
    this.scrollVelocity = 0;
    this.knight.setVisible(false);
    this.door.setVisible(false);
    this.gargoyle.setVisible(false);
    this.puzzleLayer.removeAll(true);
    this.transitionLayer.removeAll(true);
    this.transitionLayer.setVisible(true).setAlpha(1);

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const nextTheme = getTierTheme(toTier);
    const nextReward = getTierGemReward(toTier, true);

    // Smoothly shift the castle atmosphere to the new tier's color theme!
    this.applyTierTheme(toTier, true);
    gameAudio.playDoorOpen();

    // Soft storybook twilight veil so the illustrated stone staircase & knight pop crisply
    const veil = this.add.rectangle(0, 0, w, h, 0x1a1126, 0.48).setOrigin(0, 0);
    this.transitionLayer.add(veil);

    // Place the hand-painted storybook stone staircase (1152x864) solidly grounded on the castle floor
    const bannerY = isPortrait ? Math.max(106, h * 0.19) : Math.max(84, h * 0.155);
    const stairImg = this.add.image(w / 2, h * 0.9, 'tier_stairway').setOrigin(0.5, 0.94);
    const texW = stairImg.width || 1152;
    const texH = stairImg.height || 864;
    const maxStairW = isPortrait ? w * 0.96 : w * 0.78;
    const maxStairH = isPortrait ? h * 0.56 : h * 0.72;
    const stairScale = Math.min(maxStairW / texW, maxStairH / texH);
    const floorAnchorY = this.getFloorY() + (isPortrait ? 8 : 18);
    stairImg.setPosition(w / 2, floorAnchorY).setScale(stairScale);

    // Subtle tier-harmony tint blended gently with white so the warm stonework stays rich
    const whiteRgb = Phaser.Display.Color.IntegerToColor(0xffffff);
    const tintRgb = Phaser.Display.Color.IntegerToColor(nextTheme.doorTint);
    const blended = Phaser.Display.Color.Interpolate.ColorWithColor(whiteRgb, tintRgb, 100, 32);
    stairImg.setTint(Phaser.Display.Color.GetColor(blended.r, blended.g, blended.b));

    // Helper: convert normalized (u, v) on tier_stairway.png into screen (x, y)
    const dispW = texW * stairScale;
    const dispH = texH * stairScale;
    const imgLeft = stairImg.x - dispW * stairImg.originX;
    const imgTop = stairImg.y - dispH * stairImg.originY;
    const toScreen = (u: number, v: number) => ({
      x: imgLeft + u * dispW,
      y: imgTop + v * dispH,
    });

    // Magical tier-colored portal aura glowing softly behind the open archway door!
    const portalPos = toScreen(0.765, 0.34);
    const portalOuter = this.add
      .circle(portalPos.x, portalPos.y, Math.max(38, dispW * 0.13), nextTheme.badgeColor, 0.34)
      .setBlendMode(Phaser.BlendModes.ADD);
    const portalInner = this.add
      .circle(portalPos.x, portalPos.y, Math.max(24, dispW * 0.085), nextTheme.moteColor, 0.42)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.transitionLayer.add(portalOuter);
    this.transitionLayer.add(portalInner);
    this.transitionLayer.add(stairImg);

    this.tweens.add({
      targets: [portalOuter, portalInner],
      scale: 1.14,
      alpha: 0.56,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Warm pulsing brass lantern halos along the carved oak banister
    const lanternCoords = [
      { u: 0.085, v: 0.625 },
      { u: 0.585, v: 0.285 },
    ];
    for (const lc of lanternCoords) {
      const lp = toScreen(lc.u, lc.v);
      const glow = this.add
        .circle(lp.x, lp.y, Math.max(16, dispW * 0.042), 0xffd54f, 0.36)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.transitionLayer.add(glow);
      this.tweens.add({
        targets: glow,
        scale: 1.25,
        alpha: 0.18,
        duration: 420 + Math.floor(Math.random() * 140),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Festive Tier Banner ("Ascending to Tier X!")
    const bannerC = this.add.container(w / 2, bannerY - 24).setAlpha(0).setScale(0.84);
    const titleTxt = this.add
      .text(0, -10, `🏰 Ascending to Tier ${toTier}!`, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '24px' : '32px',
        color: '#fff8e1',
        stroke: '#4a2c18',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    const subTxt = this.add
      .text(0, 18, `${nextTheme.realmName}  •  +${nextReward} ★ per puzzle!`, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isPortrait ? '13.5px' : '16px',
        color: '#fff59d',
      })
      .setOrigin(0.5);
    const bW = Math.min(w - 28, Math.max(titleTxt.width, subTxt.width) + 48);
    const bH = 74;
    const bBg = this.add.graphics();
    bBg.fillStyle(nextTheme.badgeColor, 0.96);
    bBg.fillRoundedRect(-bW / 2, -bH / 2, bW, bH, 20);
    bBg.lineStyle(4, 0xfff59d, 1);
    bBg.strokeRoundedRect(-bW / 2, -bH / 2, bW, bH, 20);
    bannerC.add(bBg);
    bannerC.add(titleTxt);
    bannerC.add(subTxt);
    if (titleTxt.width > bW - 20) titleTxt.setScale((bW - 20) / titleTxt.width);
    if (subTxt.width > bW - 20) subTxt.setScale((bW - 20) / subTxt.width);
    this.transitionLayer.add(bannerC);

    this.tweens.add({
      targets: bannerC,
      y: bannerY,
      alpha: 1,
      scale: 1,
      duration: 280,
      ease: 'Back.easeOut',
    });

    // Exact red-carpet step waypoints + glowing archway entrance on tier_stairway.png
    const stepWaypoints = [
      toScreen(0.175, 0.855),
      toScreen(0.245, 0.798),
      toScreen(0.315, 0.742),
      toScreen(0.385, 0.686),
      toScreen(0.455, 0.630),
      toScreen(0.525, 0.574),
      toScreen(0.595, 0.518),
      toScreen(0.76, 0.478),
    ];

    // Cute climbing Cardboard Knight hopping step-by-step up the carpeted stone stairs (~1.25s)!
    const climberScale = Phaser.Math.Clamp(stairScale * 1.18, 0.4, 0.88);
    const startPt = stepWaypoints[0];
    const climber = createStyledKnightSprite(this, startPt.x, startPt.y, 'knight_walk');
    climber.setScale(climberScale);
    playKnightAnim(this, climber, 'knight_walk', false, 1.5);
    this.transitionLayer.add(climber);

    const hopMs = 148;
    const hopArc = Math.max(14, dispH * 0.048);
    for (let i = 1; i < stepWaypoints.length; i++) {
      const prevPt = stepWaypoints[i - 1];
      const pt = stepWaypoints[i];
      const isDoorStep = i === stepWaypoints.length - 1;
      const stepDuration = isDoorStep ? hopMs + 60 : hopMs;
      this.time.delayedCall((i - 1) * hopMs + 80, () => {
        if (!this.scene.isActive() || !climber.active) return;
        this.tweens.add({
          targets: climber,
          x: pt.x,
          duration: stepDuration,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: climber,
          y: pt.y - (isDoorStep ? hopArc * 0.6 : hopArc),
          duration: Math.floor(stepDuration * 0.5),
          ease: 'Quad.easeOut',
          onComplete: () => {
            if (!climber.active) return;
            this.tweens.add({
              targets: climber,
              y: pt.y,
              duration: Math.floor(stepDuration * 0.5),
              ease: 'Quad.easeIn',
            });
          },
        });
        if (isDoorStep) {
          this.tweens.add({
            targets: climber,
            alpha: 0.15,
            scale: climberScale * 0.82,
            duration: stepDuration + 80,
            ease: 'Sine.easeIn',
          });
        }
        if (i === 2 || i === 5) gameAudio.playGem();
        const puff = this.add
          .image(prevPt.x, prevPt.y - 4, `fx_streak_star_${i % STREAK_SPARKLE_COLORS.length}`)
          .setScale(0.42);
        this.transitionLayer.add(puff);
        this.tweens.add({
          targets: puff,
          y: puff.y - 18,
          alpha: 0,
          scale: 0.1,
          duration: 320,
          onComplete: () => puff.destroy(),
        });
      });
    }

    // Total duration ~1.45s: smoothly fade out staircase into the new tier's chamber!
    this.time.delayedCall(stepWaypoints.length * hopMs + 140, () => {
      if (!this.scene.isActive()) return;
      this.tweens.add({
        targets: this.transitionLayer,
        alpha: 0,
        duration: 240,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (!this.scene.isActive()) return;
          this.tweens.killTweensOf(this.transitionLayer.list);
          this.transitionLayer.removeAll(true);
          this.transitionLayer.setVisible(false).setAlpha(1);
          this.knight.setVisible(true);
          this.door.setVisible(true);
          this.layoutWorld();
          onComplete();
        },
      });
    });

    this.pushState();
  }

  private startRoomAdvance(): void {
    // Check if the adventure / floor is complete! (Speed-Run and Practice Nook are endless/untimed)
    if (this.mode !== 'speedrun' && this.mode !== 'practice' && this.room >= this.totalRooms) {
      this.finishRun(true);
      return;
    }

    this.phase = 'walking';
    if (this.knight.getData('tapBusy')) {
      this.tweens.killTweensOf(this.knight);
      this.knight.setData('tapBusy', false);
      this.knight.setPosition(this.knightBase.x, this.knightBase.y);
      this.knight.setScale(this.knightBase.scale, this.knightBase.scale);
      this.knight.setAngle(0);
    }
    const w = this.scale.width;
    const walkMeta = getAnimMeta(this, 'knight_walk');
    const speedPxPerSec = Math.max(240, w * 0.36);
    const onScreenH = 170 * this.knight.scaleY;
    const stride = walkMeta.strideHeights ?? 0.9;
    const cycleSec = walkMeta.cycleSeconds ?? 0.65;
    const gaitRate = Phaser.Math.Clamp((speedPxPerSec * cycleSec) / Math.max(40, stride * onScreenH), 0.75, 1.8);

    playKnightAnim(this, this.knight, 'knight_walk', false, gaitRate);
    this.scrollVelocity = 260;

    // March through the open castle door, then scroll (or climb stairs!) into the next chamber
    const doorX = this.door.x;
    const startX = this.knight.x;
    this.tweens.add({
      targets: this.knight,
      x: doorX,
      duration: 620,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (!this.scene.isActive()) return;
        this.room += 1;
        this.door.setFrame(0);
        this.gargoyle.setVisible(this.mode === 'practice');

        // Check if advancing into a higher difficulty tier!
        const transition = this.pendingTierTransition;
        if (transition) {
          this.pendingTierTransition = null;
          if (transition.toTier > transition.fromTier && this.currentTier >= transition.toTier) {
            this.scrollVelocity = 0;
            this.knight.x = startX;
            this.playStairsTierTransition(transition.toTier, () => {
              if (!this.scene.isActive()) return;
              this.loadNextProblem(true);
            });
            return;
          }
        }

        this.knight.x = -60;
        this.tweens.add({
          targets: this.knight,
          x: startX,
          duration: 420,
          ease: 'Sine.easeOut',
          onComplete: () => {
            if (!this.scene.isActive()) return;
            this.scrollVelocity = 0;
            this.loadNextProblem(true);
          },
        });
      },
    });
    this.pushState();
  }

  private finishRun(reachedTop: boolean): void {
    if (this.phase === 'finishing') return;
    this.phase = 'finishing';
    this.scrollVelocity = 0;

    const totalAnswers = this.solvedCount + this.totalWrongAttempts;
    const accuracyPct =
      totalAnswers > 0 ? Math.round((this.solvedCount / totalAnswers) * 100) : 100;
    const isPerfectAccuracy = accuracyPct >= 100 && this.solvedCount > 0;
    const prevStickers = new Set(getUnlockedStickers());

    const endingType = this.mode === 'tower' && reachedTop ? pickNextEnding() : null;
    if (endingType) {
      recordProgress({ ending: endingType, towerRoom: this.totalRooms });
    }

    const leaderboardResult = recordLeaderboardRun({
      mode: this.mode,
      skillFloor: this.skillFloor,
      gemsEarned: this.gemsEarned,
      score: this.score,
      solvedCount: this.solvedCount,
      bestStreak: this.bestStreak,
    });

    const awardedCollectibles = evaluateModeCollectibles({
      mode: this.mode,
      skillFloor: this.skillFloor,
      endingType,
      solvedCount: this.solvedCount,
      reachedTop,
      activeTheme: getActiveTheme(),
      speedrunVariant: this.speedrunVariant,
      gradeLevel: this.gradeLevel,
      difficulty: this.difficulty,
      enabledGrades: this.enabledGrades,
    });
    const newlyUnlockedCollectibles = unlockCollectibles(awardedCollectibles, isPerfectAccuracy);
    const newlyUnlockedMasteryStickers = recordEndOfRunMastery(
      {
        mode: this.mode,
        reachedTop,
        accuracyPct,
        solvedCount: this.solvedCount,
        difficulty: this.difficulty,
        minibossesDefeated: this.minibossesDefeatedInRun,
      },
      prevStickers,
    );

    this.scene.start('EndingScene', {
      mode: this.mode,
      skillFloor: this.skillFloor,
      endingType,
      gemsEarned: this.gemsEarned,
      score: this.score,
      solvedCount: this.solvedCount,
      bestStreak: this.bestStreak,
      accuracyPct,
      totalRooms: this.totalRooms,
      awardedCollectibles,
      newlyUnlockedCollectibles,
      newlyUnlockedMasteryStickers,
      leaderboardResult,
    });
  }

  private pushState(): void {
    syncGameState({
      screen: 'playing',
      mode: this.mode,
      speedrunVariant: this.speedrunVariant,
      activeTheme: getActiveTheme(),
      heroGender: getHeroGender(),
      skillFloor: this.skillFloor,
      gradeLevel: this.gradeLevel,
      difficulty: this.difficulty,
      enabledSkills: this.enabledSkills,
      score: this.score,
      gems: this.gemsEarned,
      lives: 3,
      room: this.room,
      totalRooms: this.totalRooms,
      tier: this.currentProblem?.tier ?? this.currentTier,
      expression: this.currentProblem?.expression,
      streak: this.streak,
      selectedChoice: this.selectedChoice,
      inputMode: this.currentProblem?.inputMode ?? 'choice',
      typedAnswer:
        this.currentProblem?.inputMode === 'stacked'
          ? this.getStackedEnteredString()
          : this.typedAnswer,
      stackedFocusedBox:
        this.currentProblem?.inputMode === 'stacked'
          ? `${this.stackedFocus.row}_${this.stackedFocus.col}`
          : '',
      wrongAttempts: this.wrongAttempts,
      gargoyleActive: this.gargoyleActive,
      bossActive: Boolean(this.activeBoss),
      bossName: this.activeBoss?.name ?? null,
      bossHp: this.bossHp,
      bossMaxHp: this.bossMaxHp,
      bossLineup:
        this.mode === 'tower' && this.runMinibosses[10] && this.runMinibosses[20] && this.runMinibosses[30]
          ? {
              room10: this.runMinibosses[10].id,
              room20: this.runMinibosses[20].id,
              room30: this.runMinibosses[30].id,
            }
          : null,
      timeRemaining: Math.round(this.timeRemaining * 10) / 10,
      endingType: null,
      player: {
        x: Math.round(this.knight?.x ?? 0),
        y: Math.round(this.knight?.y ?? 0),
        state: this.phase,
      },
    });
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    const w = this.scale.width;
    const h = this.scale.height;

    if (this.scrollVelocity > 0) {
      this.bgTile.tilePositionX += this.scrollVelocity * dt;
    }

    // Gentle floating castle motes matched to the active tier color scheme
    for (const m of this.ambientMotes) {
      m.obj.y -= m.vy * dt;
      m.obj.alpha = 0.22 + 0.32 * (0.5 + 0.5 * Math.sin(time * 0.0028 + m.phase));
      if (m.obj.y < -12) {
        m.obj.y = h * 0.88;
        m.obj.x = Math.random() * w;
      }
    }

    if (this.mode === 'speedrun' && this.phase !== 'finishing' && this.phase !== 'transition' && !this.hintModalOpen) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      this.refreshTimerBar();
      if (this.timeRemaining <= 0) {
        this.finishRun(false);
      }
    }
  }

  private showStickerUnlockToast(stickerId: StickerId): void {
    const def = STICKER_BY_ID[stickerId];
    if (!def) return;
    const w = this.scale.width;
    const y = Math.max(76, Math.min(108, this.scale.height * 0.14));
    const toastW = Math.min(w - 32, 340);
    const toastH = 42;
    const container = this.add.container(w / 2, y - 18).setDepth(65).setAlpha(0);

    const bg = this.add.graphics();
    bg.fillStyle(0x00695c, 0.95);
    bg.fillRoundedRect(-toastW / 2, -toastH / 2, toastW, toastH, 14);
    bg.lineStyle(2.5, 0xffd54f, 1);
    bg.strokeRoundedRect(-toastW / 2, -toastH / 2, toastW, toastH, 14);
    container.add(bg);

    const txt = this.add
      .text(0, 0, `✨ New Sticker: ${def.name}!`, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: '16px',
        color: '#fff8e1',
        stroke: '#1b3b34',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    if (txt.width > toastW - 20) txt.setScale((toastW - 20) / txt.width);
    container.add(txt);

    this.tweens.add({
      targets: container,
      y,
      alpha: 1,
      duration: 260,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(1900, () => {
          if (!container.active) return;
          this.tweens.add({
            targets: container,
            y: y - 16,
            alpha: 0,
            duration: 320,
            ease: 'Sine.easeIn',
            onComplete: () => container.destroy(),
          });
        });
      },
    });
  }
}
