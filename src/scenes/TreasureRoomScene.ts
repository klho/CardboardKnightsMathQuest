import Phaser from 'phaser';
import { COLLECTIBLES, type CollectibleDef } from '../data/collectibles';
import { COSMETICS, type CosmeticDef, type EquippedCosmetics } from '../data/cosmetics';
import { getThemeSkinDef } from '../data/themes';
import { SKILL_FLOORS } from '../math/problems';
import { gameAudio } from '../services/audio';
import {
  KNIGHT_TITLES,
  equipCosmetic,
  getActiveTheme,
  getCollectibleCount,
  getKnightTitle,
  getLeaderboard,
  getLeaderboardEntries,
  getSave,
  isCollectiblePerfect,
  purchaseCosmetic,
  recordProgress,
  resetAllProgress,
} from '../services/storage';
import { syncGameState } from '../stateBridge';
import type { LeaderboardEntry, LeaderboardMode } from '../types';
import { bindMuteButtonWithDebugLongPress, isCompactMuteViewport } from '../utils/muteButtonHelper';
import { createFullscreenButton } from '../utils/fullscreenHelper';
import {
  createStyledKnightSprite,
  ensureCosmeticIcons,
  getCosmeticIconKey,
  playKnightAnim,
  prewarmKnightAnims,
  queueThemeHeroPacks,
} from '../utils/knightAppearance';
import { triggerHeroPetReaction } from '../utils/heroTrinket';
import { createPerfectGoldFrame, createPerfectGoldSparkles } from '../utils/stickerArt';
import {
  areKeepsakeWorldsArtReady,
  areTrophyBaseArtReady,
  ensureKeepsakeWorldsTexture,
  ensureSkillRanksTexture,
  ensureTowerGradesTexture,
  queueKeepsakeArtAssets,
  queueTrophyBaseArtAssets,
} from '../utils/themeWorldTextures';

type RoomTab = 'collection' | 'shop' | 'leaderboard';
type CollectionGroup = 'keepsakes' | 'tower_grades' | 'skill_ranks';
type LeaderboardFilter = 'all' | LeaderboardMode;
type TreasureFocusSection = 'top_tabs' | 'sub_tabs' | 'items' | 'lb_controls' | 'lb_list' | 'lb_reset';

const COLLECTION_GROUPS: { id: CollectionGroup; label: string; shortLabel: string; desc: string }[] = [
  {
    id: 'keepsakes',
    label: '🏰 Keepsakes',
    shortLabel: '🏰 Keepsakes',
    desc: 'Tower Climb, Speed-Run & Theme World Keepsakes',
  },
  {
    id: 'tower_grades',
    label: '📈 Tower Grades',
    shortLabel: '📈 Tower K–G8',
    desc: 'Tower Climb Grade Trophies (Kindergarten – Grade 8)',
  },
  {
    id: 'skill_ranks',
    label: '🎯 Skill Trophies',
    shortLabel: '🎯 Skill Floors',
    desc: 'Skill Floors Trophies across all 15 Math Types',
  },
];

const LB_FILTERS: { id: LeaderboardFilter; label: string; shortLabel: string }[] = [
  { id: 'all', label: 'All Modes', shortLabel: 'All' },
  { id: 'tower', label: 'Tower Climb', shortLabel: 'Tower' },
  { id: 'skill', label: 'Skill Floors', shortLabel: 'Skills' },
  { id: 'speedrun', label: 'Speed-Run', shortLabel: 'Speed' },
];

interface CollectionSlotVisual {
  container: Phaser.GameObjects.Container;
  icon: Phaser.GameObjects.Image;
  hitZone: Phaser.GameObjects.Zone;
  baseIconY: number;
  iconScale: number;
  unlocked: boolean;
  hydrated: boolean;
  item: CollectibleDef;
  rowIdx: number;
  localX: number;
  slotSize: number;
}

interface CollectionRowScrollState {
  rowIdx: number;
  shelf: CollectibleDef['shelf'];
  itemIndices: number[];
  bandTop: number;
  bandH: number;
  plankY: number;
  plankH: number;
  rowCenterY: number;
  slotSize: number;
  gap: number;
  padX: number;
  contentW: number;
  trackLeft: number;
  trackW: number;
  scrollX: number;
  targetScrollX: number;
  maxScrollX: number;
  rowContainer: Phaser.GameObjects.Container;
  leftBtn?: Phaser.GameObjects.Container;
  rightBtn?: Phaser.GameObjects.Container;
  leftBtnZone?: Phaser.GameObjects.Zone;
  rightBtnZone?: Phaser.GameObjects.Zone;
  scrollBarGfx?: Phaser.GameObjects.Graphics;
}

interface CollectionViewportState {
  left: number;
  top: number;
  width: number;
  height: number;
  trackLeft: number;
  trackW: number;
  contentH: number;
  scrollY: number;
  targetScrollY: number;
  maxScrollY: number;
  shelvesContainer: Phaser.GameObjects.Container;
  slotsContainer: Phaser.GameObjects.Container;
  scrollbarGfx?: Phaser.GameObjects.Graphics;
  upHint?: Phaser.GameObjects.Container;
  downHint?: Phaser.GameObjects.Container;
  upHintZone?: Phaser.GameObjects.Zone;
  downHintZone?: Phaser.GameObjects.Zone;
  rows: CollectionRowScrollState[];
}

interface ShopSlotVisual {
  container: Phaser.GameObjects.Container;
  icon: Phaser.GameObjects.Image;
  baseIconY: number;
  item: CosmeticDef;
}

interface ShopViewportState {
  left: number;
  top: number;
  width: number;
  height: number;
  contentH: number;
  scrollY: number;
  targetScrollY: number;
  maxScrollY: number;
  contentContainer: Phaser.GameObjects.Container;
  scrollbarGfx?: Phaser.GameObjects.Graphics;
  trackX: number;
  trackY: number;
  trackW: number;
  trackH: number;
  itemRects: Map<number, { top: number; bottom: number }>;
}

export class TreasureRoomScene extends Phaser.Scene {
  private activeTab: RoomTab = 'collection';
  private collectionGroup: CollectionGroup = 'keepsakes';
  private lbFilter: LeaderboardFilter = 'all';
  private lbNameFilter: 'all' | string = 'all';

  // Section-based keyboard focus state (Tab cycles cleanly through sections!)
  private focusSection: TreasureFocusSection = 'items';
  private topTabFocusIdx = 0; // 0 = Collection, 1 = Pet Shop, 2 = Records, 3 = Stickers
  private subTabFocusIdx = 0; // 0 = Keepsakes, 1 = Tower Grades, 2 = Skill Trophies
  private lbControlIdx = 0; // 0..3 = Mode Filters, 4 = Name Filter
  private lbSelectedRow = 0;
  private lbScrollOffset = 0;
  private lbVisibleRows = 6;
  private lbAllEntries: LeaderboardEntry[] = [];
  private selectedIdx = 0;
  private gridRows: number[][] = [];

  private uiRoot!: Phaser.GameObjects.Container;
  private detailLayer!: Phaser.GameObjects.Container;
  private collectionViewport?: CollectionViewportState;
  private shopViewport?: ShopViewportState;
  private collectionMaskObjects: Phaser.GameObjects.Graphics[] = [];
  private static readonly SCROLL_TAP_THRESHOLD_PX = 8;

  private pressedSlot: {
    tab: 'collection' | 'shop';
    pointerId: number;
    itemIdx: number;
    startX: number;
    startY: number;
  } | null = null;
  private dragState: {
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    totalTravel: number;
    axis: 'none' | 'x' | 'y';
    rowIdx: number;
    moved: boolean;
    velocityX: number;
    velocityY: number;
    lastTime: number;
  } | null = null;
  private shopDragState: {
    active: boolean;
    kind: 'content' | 'thumb';
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startScrollY: number;
    totalTravel: number;
    moved: boolean;
    velocityY: number;
    lastTime: number;
  } | null = null;
  private lbDragState: {
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    totalTravel: number;
    accumY: number;
    moved: boolean;
  } | null = null;
  private suppressSlotTapUntil = 0;

  private lbListLayer?: Phaser.GameObjects.Container;
  private lbTableLayout?: {
    leftX: number;
    tableTop: number;
    panelW: number;
    tableH: number;
    isPortrait: boolean;
    colRankX: number;
    colKnightX: number;
    colModeX: number;
    colGemsX: number;
    colRoomsX: number;
    colStreakX: number;
    colDateX: number;
  };
  private lbTableFocusBorder?: Phaser.GameObjects.Graphics;
  private lbScrollInfoText?: Phaser.GameObjects.Text;
  private resetBtnContainer?: Phaser.GameObjects.Container;

  private collectionSlots: CollectionSlotVisual[] = [];
  private shopSlots: ShopSlotVisual[] = [];
  private lbControlBtns: Phaser.GameObjects.Container[] = [];
  private topTabBtns: Phaser.GameObjects.Container[] = [];
  private subTabBtns: Phaser.GameObjects.Container[] = [];

  private previewKnight?: Phaser.GameObjects.Sprite;
  private previewTagText?: Phaser.GameObjects.Text;
  private statsLbl?: Phaser.GameObjects.Text;
  private muteBtnBg?: Phaser.GameObjects.Graphics;
  private muteBtnRect?: { x: number; y: number; w: number; h: number };
  private muteBtnText?: Phaser.GameObjects.Text;
  private sparkles: { obj: Phaser.GameObjects.Arc; vy: number; phase: number }[] = [];
  private bgImage?: Phaser.GameObjects.Image;
  private needsLoaderRecheck = false;
  private onFileCompleteBound?: (key: string) => void;
  private onLoadCompleteBound?: () => void;
  private onResizeBound?: () => void;

  // Reset confirmation modal keyboard state
  private resetModalLayer?: Phaser.GameObjects.Container;
  private resetModalStep: 0 | 1 | 2 = 0;
  private resetModalBtnIdx = 0; // 0 = Cancel, 1 = Confirm
  private resetModalBtns: {
    container: Phaser.GameObjects.Container;
    glow: Phaser.GameObjects.Graphics;
    label: Phaser.GameObjects.Text;
    baseLabel: string;
  }[] = [];

  constructor() {
    super({ key: 'TreasureRoomScene' });
  }

  init(data?: { tab?: RoomTab }): void {
    this.activeTab =
      data?.tab === 'shop' ? 'shop' : data?.tab === 'leaderboard' ? 'leaderboard' : 'collection';
    this.topTabFocusIdx =
      this.activeTab === 'collection' ? 0 : this.activeTab === 'shop' ? 1 : 2;
    this.subTabFocusIdx = Math.max(
      0,
      COLLECTION_GROUPS.findIndex((g) => g.id === this.collectionGroup),
    );
    this.focusSection = this.activeTab === 'leaderboard' ? 'lb_controls' : 'items';
    this.lbNameFilter = 'all';
    this.lbControlIdx = 0;
    this.lbSelectedRow = 0;
    this.lbScrollOffset = 0;
    this.selectedIdx = 0;
    this.resetModalStep = 0;
    this.resetModalBtnIdx = 0;
    this.resetModalBtns = [];
    this.pressedSlot = null;
    this.dragState = null;
    this.shopDragState = null;
    this.lbDragState = null;
    this.suppressSlotTapUntil = 0;
  }

  preload(): void {
    // Only ensure the active hero pack (already cached from Boot/Title in almost all cases);
    // treasure room background and tab-specific collectible art load asynchronously on demand
    // so first entry opens immediately.
    queueThemeHeroPacks(this, getActiveTheme());
  }

  create(): void {
    ensureCosmeticIcons(this);
    this.load.maxParallelDownloads = 64;
    this.bgImage = undefined;
    this.needsLoaderRecheck = false;

    this.onFileCompleteBound = (key: string) => {
      if (!this.isSceneAlive()) return;
      if (key === 'bg_treasure_room') {
        this.attachTreasureRoomBackground(true);
        return;
      }
      if (
        this.activeTab === 'collection' &&
        (key === 'collectibles_speed' || key === 'collectibles_speed_bonus')
      ) {
        this.hydrateVisibleCollectionSlots(true);
        const sel = COLLECTIBLES[this.selectedIdx];
        if (sel && sel.textureKey === key) {
          this.renderDetailPlaque();
        }
      }
    };

    this.onLoadCompleteBound = () => {
      if (!this.isSceneAlive()) return;
      if (this.textures.exists('bg_treasure_room') && !this.bgImage?.scene) {
        this.attachTreasureRoomBackground(true);
      }
      if (this.activeTab === 'collection') {
        this.ensureActiveCollectionAtlas();
        this.hydrateVisibleCollectionSlots(true);
        this.renderDetailPlaque();
      }
      if (this.needsLoaderRecheck) {
        this.needsLoaderRecheck = false;
        this.requestOnDemandAssets();
      }
    };

    this.load.on('filecomplete', this.onFileCompleteBound);
    this.load.on('complete', this.onLoadCompleteBound);

    this.uiRoot = this.add.container(0, 0).setDepth(20);
    this.detailLayer = this.add.container(0, 0).setDepth(25);
    this.sparkles = [];
    this.collectionSlots = [];
    this.shopSlots = [];
    this.lbControlBtns = [];
    this.topTabBtns = [];
    this.subTabBtns = [];
    this.collectionMaskObjects = [];
    this.collectionViewport = undefined;
    this.shopViewport = undefined;
    this.pressedSlot = null;
    this.dragState = null;
    this.shopDragState = null;
    this.lbDragState = null;

    this.buildSceneVisuals();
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
      this.buildSceneVisuals();
    };
    this.scale.on('resize', this.onResizeBound);
    const unsubMute = gameAudio.onMuteChange((muted) => {
      if (this.scene.isActive()) {
        this.updateMuteBtnVisual(muted);
      }
    });
    this.events.once('shutdown', () => {
      unsubMute();
      if (this.onFileCompleteBound) {
        this.load.off('filecomplete', this.onFileCompleteBound);
        this.onFileCompleteBound = undefined;
      }
      if (this.onLoadCompleteBound) {
        this.load.off('complete', this.onLoadCompleteBound);
        this.onLoadCompleteBound = undefined;
      }
      this.bgImage = undefined;
      this.needsLoaderRecheck = false;
      this.destroyCollectionMasks();
      this.collectionViewport = undefined;
      this.shopViewport = undefined;
      this.pressedSlot = null;
      this.dragState = null;
      this.shopDragState = null;
      this.lbDragState = null;
      if (this.onResizeBound) {
        this.scale.off('resize', this.onResizeBound);
      }
    });

    gameAudio.startBgm();
    this.pushState();
  }

  private isSceneAlive(): boolean {
    const status = this.sys?.settings?.status;
    return status === Phaser.Scenes.CREATING || status === Phaser.Scenes.RUNNING;
  }

  private attachTreasureRoomBackground(fadeIn: boolean): void {
    if (!this.isSceneAlive() || !this.textures.exists('bg_treasure_room')) return;
    const w = this.scale.width;
    const h = this.scale.height;
    if (this.bgImage && this.bgImage.scene) {
      const bgScale = Math.max(w / this.bgImage.width, h / this.bgImage.height);
      this.bgImage.setPosition(w / 2, h / 2).setScale(bgScale);
      return;
    }
    const bg = this.add.image(w / 2, h / 2, 'bg_treasure_room').setDepth(0.5);
    const bgScale = Math.max(w / bg.width, h / bg.height);
    bg.setScale(bgScale);
    this.bgImage = bg;
    if (fadeIn) {
      bg.setAlpha(0);
      this.tweens.add({
        targets: bg,
        alpha: 1,
        duration: 180,
        ease: 'Sine.easeOut',
      });
    }
  }

  private isCollectibleTextureReady(item: CollectibleDef): boolean {
    if (!this.textures.exists(item.textureKey)) return false;
    const tex = this.textures.get(item.textureKey);
    return Boolean(tex && tex.has(String(item.frame)));
  }

  private ensureActiveCollectionAtlas(): void {
    if (this.activeTab !== 'collection') return;
    if (this.collectionGroup === 'keepsakes') {
      if (areKeepsakeWorldsArtReady(this)) {
        ensureKeepsakeWorldsTexture(this);
      }
    } else if (this.collectionGroup === 'tower_grades') {
      if (areTrophyBaseArtReady(this)) {
        ensureTowerGradesTexture(this);
      }
    } else if (this.collectionGroup === 'skill_ranks') {
      if (areTrophyBaseArtReady(this)) {
        ensureSkillRanksTexture(this);
      }
    }
  }

  private requestOnDemandAssets(): void {
    this.ensureActiveCollectionAtlas();

    const needBg = !this.textures.exists('bg_treasure_room');
    const needKeepsakes =
      this.activeTab === 'collection' &&
      this.collectionGroup === 'keepsakes' &&
      (!this.textures.exists('collectibles_speed') ||
        !this.textures.exists('collectibles_speed_bonus') ||
        !areKeepsakeWorldsArtReady(this));
    const needTrophyBases =
      this.activeTab === 'collection' &&
      (this.collectionGroup === 'tower_grades' || this.collectionGroup === 'skill_ranks') &&
      !areTrophyBaseArtReady(this);

    if (!needBg && !needKeepsakes && !needTrophyBases) return;

    if (this.load.isLoading()) {
      this.needsLoaderRecheck = true;
      return;
    }

    let queued = false;
    if (needBg) {
      this.load.image('bg_treasure_room', 'assets/backgrounds/treasure_room.png');
      queued = true;
    }
    if (needKeepsakes) {
      queued = queueKeepsakeArtAssets(this) || queued;
    }
    if (needTrophyBases) {
      queued = queueTrophyBaseArtAssets(this) || queued;
    }

    if (queued) {
      this.load.start();
    }
  }

  private tryHydrateCollectionSlot(slot: CollectionSlotVisual, animateReveal = false): boolean {
    if (slot.hydrated) return true;
    if (!slot.icon.scene || !this.isCollectibleTextureReady(slot.item)) return false;

    const { originY, scale: iconScale } = this.getCollectibleDisplayMetrics(
      slot.item.textureKey,
      slot.slotSize,
      0.78,
    );
    slot.iconScale = iconScale;

    if (slot.unlocked) {
      slot.icon
        .setTexture(slot.item.textureKey, slot.item.frame)
        .setOrigin(0.5, originY)
        .setScale(iconScale)
        .clearTint();
      if (animateReveal) {
        slot.icon.setAlpha(0);
        this.tweens.add({
          targets: slot.icon,
          alpha: 1,
          duration: 150,
          ease: 'Sine.easeOut',
        });
      } else {
        slot.icon.setAlpha(1);
      }
    } else {
      const sil = this.getLockedSilhouette(slot.item.textureKey, slot.item.frame);
      slot.icon
        .setTexture(sil.key)
        .setOrigin(0.5, originY)
        .setScale(iconScale * sil.scaleMult)
        .clearTint();
      if (animateReveal) {
        slot.icon.setAlpha(0);
        this.tweens.add({
          targets: slot.icon,
          alpha: 0.48,
          duration: 150,
          ease: 'Sine.easeOut',
        });
      } else {
        slot.icon.setAlpha(0.48);
      }
    }

    slot.hydrated = true;
    return true;
  }

  private hydrateVisibleCollectionSlots(animateReveal = false): void {
    for (let idx = 0; idx < this.collectionSlots.length; idx++) {
      const slot = this.collectionSlots[idx];
      if (slot && slot.container.visible && !slot.hydrated) {
        this.tryHydrateCollectionSlot(slot, animateReveal);
      }
    }
  }

  private getSectionOrder(): TreasureFocusSection[] {
    if (this.activeTab === 'collection') {
      return ['top_tabs', 'sub_tabs', 'items'];
    }
    if (this.activeTab === 'shop') {
      return ['top_tabs', 'items'];
    }
    return this.lbAllEntries.length > 0
      ? ['top_tabs', 'lb_controls', 'lb_list', 'lb_reset']
      : ['top_tabs', 'lb_controls', 'lb_reset'];
  }

  private switchTab(nextTab: RoomTab, keepTopTabFocus = false): void {
    if (this.activeTab === nextTab) return;
    gameAudio.playConfirm();
    this.activeTab = nextTab;
    this.topTabFocusIdx = nextTab === 'collection' ? 0 : nextTab === 'shop' ? 1 : 2;
    this.selectedIdx = 0;
    this.lbControlIdx = 0;
    this.lbSelectedRow = 0;
    this.lbScrollOffset = 0;
    if (!keepTopTabFocus) {
      this.focusSection = nextTab === 'leaderboard' ? 'lb_controls' : 'items';
    }
    this.buildSceneVisuals();
    this.pushState();
  }

  private getPreviewOutfit(): EquippedCosmetics {
    const equipped: EquippedCosmetics = { ...getSave().equippedCosmetics };
    if (
      this.activeTab === 'shop' &&
      this.focusSection === 'items' &&
      this.selectedIdx >= 0 &&
      this.selectedIdx < COSMETICS.length
    ) {
      const hovered = COSMETICS[this.selectedIdx];
      if (hovered) {
        equipped.trinket = hovered.id;
      }
    }
    return equipped;
  }

  private updatePreviewKnightAppearance(cheer = false): void {
    if (!this.previewKnight || !this.isSceneAlive()) return;
    const outfit = this.getPreviewOutfit();
    const activeTheme = getActiveTheme();
    if (cheer) {
      prewarmKnightAnims(this, activeTheme);
      playKnightAnim(this, this.previewKnight, 'knight_cheer', false, 1, outfit, activeTheme);
      triggerHeroPetReaction(this.previewKnight, 'equip');
      this.previewKnight.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        if (this.scene.isActive() && this.previewKnight) {
          playKnightAnim(
            this,
            this.previewKnight,
            'knight_idle',
            true,
            1,
            this.getPreviewOutfit(),
            getActiveTheme(),
          );
        }
      });
    } else {
      playKnightAnim(this, this.previewKnight, 'knight_idle', true, 1, outfit, activeTheme);
    }

    if (this.previewTagText) {
      const save = getSave();
      const themeDef = getThemeSkinDef(activeTheme);
      const item =
        this.activeTab === 'shop' &&
        this.focusSection === 'items' &&
        this.selectedIdx >= 0 &&
        this.selectedIdx < COSMETICS.length
          ? COSMETICS[this.selectedIdx]
          : undefined;
      if (item) {
        const owned = save.unlockedCosmetics.includes(item.id);
        const worn = save.equippedCosmetics.trinket === item.id;
        this.previewTagText.setText(
          worn
            ? `★ Active · ${themeDef.shortName}`
            : owned
              ? `Preview · ${themeDef.shortName}`
              : `✨ Try-On · ${themeDef.shortName}`,
        );
      } else if (this.activeTab === 'leaderboard') {
        this.previewTagText.setText(getKnightTitle());
      } else {
        this.previewTagText.setText(themeDef.name);
      }
    }
  }

  private buildSceneVisuals(): void {
    // Destroy all existing display objects (and their nested interactive zones/listeners).
    // DisplayList.removeAll(true) passes skipCallback=true and does NOT destroy children,
    // which would leave ghost interactive zones from previous tabs/sub-tabs active in this.input.
    this.tweens.killAll();
    this.destroyCollectionMasks();
    this.collectionViewport = undefined;
    this.shopViewport = undefined;
    this.pressedSlot = null;
    this.dragState = null;
    this.shopDragState = null;
    this.lbDragState = null;
    const existingChildren = [...this.children.list];
    for (const child of existingChildren) {
      if (child.scene) {
        child.destroy();
      }
    }
    this.collectionSlots = [];
    this.shopSlots = [];
    this.lbControlBtns = [];
    this.topTabBtns = [];
    this.subTabBtns = [];
    this.sparkles = [];
    this.lbListLayer = undefined;
    this.lbTableLayout = undefined;
    this.lbTableFocusBorder = undefined;
    this.lbScrollInfoText = undefined;
    this.resetBtnContainer = undefined;
    this.previewKnight = undefined;
    this.previewTagText = undefined;
    this.bgImage = undefined;
    this.resetModalLayer = undefined;
    this.resetModalStep = 0;

    // Build only the active collection sub-tab's atlas if its source art is already loaded
    this.ensureActiveCollectionAtlas();

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const isCompact = w < 720 || h < 500;
    const save = getSave();

    // Warm storybook vault fallback so first load renders immediately while bg_treasure_room streams in
    this.add.rectangle(0, 0, w, h, 0x3a2418, 1).setOrigin(0, 0).setDepth(0);
    if (this.textures.exists('bg_treasure_room')) {
      this.attachTreasureRoomBackground(false);
    }

    // Warm vignette for high contrast
    this.add.rectangle(0, 0, w, h, 0x1b1124, 0.3).setOrigin(0, 0).setDepth(1);

    // Ambient floating golden dust motes
    for (let i = 0; i < 16; i++) {
      const mote = this.add
        .circle(Math.random() * w, Math.random() * h, 2 + Math.random() * 2.5, 0xffe082, 0.45)
        .setDepth(2);
      this.sparkles.push({
        obj: mote,
        vy: 8 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.uiRoot = this.add.container(0, 0).setDepth(20);
    this.detailLayer = this.add.container(0, 0).setDepth(25);

    // Live Animated Hero (wearing active Theme Skin + equipped/previewed cosmetics & trinket!)
    const showSideKnight = !isPortrait && w >= 800;
    if (showSideKnight) {
      const activeTheme = getActiveTheme();
      const themeDef = getThemeSkinDef(activeTheme);
      const knightX = w >= 1040 ? w * 0.115 : w * 0.105;
      const knightY = !isPortrait && h < 500 ? h * 0.845 : h * 0.88;
      // Cozy wooden pedestal under hero
      const ped = this.add.graphics().setDepth(5);
      ped.fillStyle(0x3e2212, 0.55);
      ped.fillEllipse(knightX, knightY + 2, 116, 26);
      ped.fillStyle(0x8d5524, 0.95);
      ped.fillRoundedRect(knightX - 54, knightY - 4, 108, 18, 8);
      ped.lineStyle(2.5, 0xffd54f, 0.9);
      ped.strokeRoundedRect(knightX - 54, knightY - 4, 108, 18, 8);

      this.previewKnight = createStyledKnightSprite(
        this,
        knightX,
        knightY,
        'knight_idle',
        this.getPreviewOutfit(),
        activeTheme,
      );
      this.previewKnight.setScale(Phaser.Math.Clamp(h / 740, 0.54, 0.95)).setDepth(6);

      this.previewTagText = this.add
        .text(knightX, knightY + 23, this.activeTab === 'leaderboard' ? getKnightTitle() : themeDef.name, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '14px',
          color: '#fff4c2',
          stroke: '#3e2723',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(7);
    }

    // --- TOP HEADER BAR ---
    const isShortLandscape = !isPortrait && h < 500;
    const useIconMute = isCompactMuteViewport(w, h);
    const topY = isShortLandscape ? 22 : Math.max(24, h * 0.05);
    const pillH = isShortLandscape ? 32 : 36;

    // Top-right Fullscreen & Mute buttons
    const fsW = useIconMute ? 38 : 40;
    const muteW = useIconMute ? 40 : 114;
    const topGap = useIconMute ? 6 : 10;
    const leftMargin = isPortrait ? 12 : 16;
    const rightMargin = isPortrait ? 12 : 16;
    const fsX = w - rightMargin - fsW / 2;
    const muteX = fsX - fsW / 2 - topGap - muteW / 2;

    createFullscreenButton(this, {
      x: fsX,
      y: topY,
      w: fsW,
      h: pillH,
      radius: 12,
      hitW: Math.min(44, fsW + topGap),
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
    this.updateMuteBtnVisual(gameAudio.isMuted());
    this.uiRoot.add(
      bindMuteButtonWithDebugLongPress(
        this,
        this.add.zone(muteX, topY, Math.max(muteW, 42), Math.max(pillH, 44)),
        () => this.toggleMute(),
      ),
    );

    // Top-left Back button
    const backW = useIconMute ? 82 : 124;
    const backX = leftMargin + backW / 2;
    const backC = this.add.container(backX, topY);

    const backBg = this.add.graphics();
    backBg.fillStyle(0x6d4c41, 0.95);
    backBg.fillRoundedRect(-backW / 2, -pillH / 2, backW, pillH, 12);
    backBg.lineStyle(2.5, 0xffd54f, 1);
    backBg.strokeRoundedRect(-backW / 2, -pillH / 2, backW, pillH, 12);
    backC.add(backBg);

    backC.add(
      this.add
        .text(0, 0, useIconMute ? '← Back' : '← Back (ESC)', {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: '14px',
          color: '#fff8e1',
        })
        .setOrigin(0.5),
    );
    backC.add(
      this.add
        .zone(0, 0, Math.max(backW, 44), Math.max(pillH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.goBack()),
    );
    this.uiRoot.add(backC);

    // Title Banner (centered cleanly between top-left Back and top-right Mute/Fullscreen on landscape)
    const titleY = isPortrait ? topY + 38 : isShortLandscape ? topY + 1 : topY + 4;
    const titleSize = isPortrait ? 24 : isShortLandscape ? 21 : isCompact ? 24 : 32;
    const titleCopy =
      this.activeTab === 'leaderboard'
        ? 'Single-Run Hall of Fame'
        : this.activeTab === 'shop'
          ? 'Pet & Trinket Shop'
          : 'Royal Treasure Room';
    const titleTxt = this.add
      .text(w / 2, titleY, titleCopy, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: `${titleSize}px`,
        color: '#fff4c2',
        stroke: '#4a2c18',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    if (!isPortrait) {
      const titleMinX = leftMargin + backW + 14;
      const titleMaxX = muteX - muteW / 2 - 14;
      const availTitleW = Math.max(120, titleMaxX - titleMinX);
      if (titleTxt.width > availTitleW) {
        titleTxt.setScale(availTitleW / titleTxt.width);
      }
      const halfW = titleTxt.displayWidth / 2;
      if (w / 2 - halfW < titleMinX || w / 2 + halfW > titleMaxX) {
        titleTxt.setX((titleMinX + titleMaxX) / 2);
      }
    } else if (titleTxt.width > w - 24) {
      titleTxt.setScale((w - 24) / titleTxt.width);
    }
    this.uiRoot.add(titleTxt);

    // --- 4-TAB BAR + STARRY GEM WALLET ---
    const tabRowY = isPortrait ? titleY + 38 : isShortLandscape ? topY + 37 : titleY + 42;
    const contentCenterX = showSideKnight ? w * 0.56 : w / 2;
    const shelfW = isPortrait
      ? Math.min(358, w - 20)
      : showSideKnight
        ? Math.min(730, w * 0.74)
        : Math.min(720, w - 32);

    const tabH = isShortLandscape ? 30 : isCompact ? 36 : 40;
    const tabGap = isPortrait ? 7 : 10;
    const tabW = isPortrait
      ? Math.floor((shelfW - tabGap * 3) / 4)
      : Math.min(132, Math.floor((shelfW - 174 - tabGap * 4) / 4));

    const colTabX = contentCenterX - shelfW / 2 + tabW / 2;
    const shopTabX = colTabX + tabW + tabGap;
    const lbTabX = shopTabX + tabW + tabGap;
    const stickerTabX = lbTabX + tabW + tabGap;

    const topTabDefs: { x: number; label: string; active: boolean; onClick: () => void }[] = [
      {
        x: colTabX,
        label: isPortrait ? '🏆 Items' : '🏆 Collection',
        active: this.activeTab === 'collection',
        onClick: () => this.switchTab('collection'),
      },
      {
        x: shopTabX,
        label: isPortrait ? '🐾 Pets' : '🐾 Pet Shop',
        active: this.activeTab === 'shop',
        onClick: () => this.switchTab('shop'),
      },
      {
        x: lbTabX,
        label: isPortrait ? '🏅 Ranks' : '🏅 Records',
        active: this.activeTab === 'leaderboard',
        onClick: () => this.switchTab('leaderboard'),
      },
      {
        x: stickerTabX,
        label: isPortrait ? '✨ Album' : '✨ Stickers',
        active: false,
        onClick: () => {
          gameAudio.playConfirm();
          this.scene.start('StickerAlbumScene', { returnTo: 'treasure' });
        },
      },
    ];

    this.topTabBtns = topTabDefs.map((def, idx) => {
      const btn = this.createTabPill(
        def.x,
        tabRowY,
        tabW,
        tabH,
        def.label,
        def.active,
        idx,
        def.onClick,
      );
      this.uiRoot.add(btn);
      return btn;
    });

    // Starry Gems Wallet Pill
    const statsY = isPortrait ? tabRowY + 40 : tabRowY;
    const statsW = isPortrait
      ? shelfW
      : Math.max(136, contentCenterX + shelfW / 2 - (stickerTabX + tabW / 2 + 10));
    const statsX = isPortrait
      ? contentCenterX
      : contentCenterX + shelfW / 2 - statsW / 2;
    const statsH = isPortrait ? 32 : tabH;

    const statsBg = this.add.graphics();
    statsBg.fillStyle(0x3e2723, 0.92);
    statsBg.fillRoundedRect(statsX - statsW / 2, statsY - statsH / 2, statsW, statsH, 14);
    statsBg.lineStyle(2.5, 0xffca28, 1);
    statsBg.strokeRoundedRect(statsX - statsW / 2, statsY - statsH / 2, statsW, statsH, 14);
    this.uiRoot.add(statsBg);

    const gemIcon = this.add
      .image(statsX - statsW / 2 + 18, statsY, 'star_gem')
      .setScale(0.095);
    this.uiRoot.add(gemIcon);

    const statsText = this.getStatsLabel(save);
    this.statsLbl = this.add
      .text(statsX + 10, statsY, statsText, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '13px' : '14.5px',
        color: '#ffe082',
      })
      .setOrigin(0.5);
    if (this.statsLbl.width > statsW - 34) {
      this.statsLbl.setScale((statsW - 34) / this.statsLbl.width);
    }
    this.uiRoot.add(this.statsLbl);

    // --- SHELVES / LEADERBOARD AREA ---
    const detailH =
      this.activeTab === 'leaderboard'
        ? 0
        : isPortrait
          ? 114
          : isShortLandscape
            ? 76
            : isCompact
              ? 88
              : 102;
    const detailY = h - (isShortLandscape ? 26 : 30) - detailH / 2;
    const shelvesTop = statsY + (isPortrait ? 24 : isShortLandscape ? 19 : 26);
    const shelvesBottom =
      this.activeTab === 'leaderboard'
        ? h - 32
        : detailY - detailH / 2 - (isShortLandscape ? 8 : 12);
    const availH = Math.max(120, shelvesBottom - shelvesTop);

    if (this.activeTab === 'collection') {
      this.buildCollectionShelves(contentCenterX, shelvesTop, availH, shelfW, isPortrait);
    } else if (this.activeTab === 'shop') {
      this.buildShopShelves(contentCenterX, shelvesTop, availH, shelfW, isPortrait);
    } else {
      this.buildLeaderboardPanel(contentCenterX, shelvesTop, availH, shelfW, isPortrait, isCompact);
    }

    // --- DETAIL INSPECTOR / ACTION PLAQUE ---
    if (this.activeTab !== 'leaderboard') {
      this.detailLayer.setData('rect', {
        cx: contentCenterX,
        cy: detailY,
        w: shelfW,
        h: detailH,
        isPortrait,
        showSideKnight,
      });
    } else {
      this.detailLayer.setData('rect', undefined);
    }

    // Bottom keyboard/touch hint
    const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    const hintStr = isCoarse
      ? this.activeTab === 'shop'
        ? 'Tap to preview  •  Tap again or Adopt to buy  •  Tap owned to equip'
        : this.activeTab === 'leaderboard'
          ? 'Tap a mode or name filter to view runs  •  Tap tabs to switch'
          : 'Swipe shelves to scroll  •  Tap any collectible to inspect  •  Tap tabs to switch'
      : this.activeTab === 'shop'
        ? 'TAB Switch Section  •  ← → ↑ ↓ Browse  •  SPACE Adopt/Equip  •  S Sound  •  ESC Title'
        : this.activeTab === 'leaderboard'
          ? 'TAB Section (Tabs/Filters/List/Reset)  •  ← → ↑ ↓ Move/Scroll  •  SPACE Select  •  S Sound  •  ESC Title'
          : 'TAB Section  •  ← → ↑ ↓ Browse & Scroll  •  Drag / Wheel Scroll  •  S Sound  •  ESC Title';
    const hintObj = this.add
      .text(w / 2, h - 12, hintStr, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isPortrait ? '11.5px' : '13px',
        color: '#fff8e1',
        backgroundColor: '#3a2214cc',
        padding: { x: 14, y: 4 },
      })
      .setOrigin(0.5);
    if (hintObj.width > w - 16) hintObj.setScale((w - 16) / hintObj.width);
    this.uiRoot.add(hintObj);

    this.refreshSelectionVisuals();
    this.requestOnDemandAssets();
  }

  private getStatsLabel(save: ReturnType<typeof getSave>): string {
    if (this.activeTab === 'shop') {
      const unlockedCount = save.unlockedCosmetics.filter((id) => id !== 'trinket_none').length;
      const totalBuyable = COSMETICS.filter((c) => c.id !== 'trinket_none').length;
      return `★ ${save.totalGems}  •  ${unlockedCount}/${totalBuyable} Pets`;
    }
    if (this.activeTab === 'leaderboard') {
      const lb = getLeaderboard();
      const topGems = lb.entries[0]?.gemsEarned ?? 0;
      return topGems > 0 ? `Best Run: ★ ${topGems}` : `★ ${save.totalGems} Gems`;
    }
    return `★ ${save.totalGems}  •  ${save.collectibles.length}/${COLLECTIBLES.length} Items`;
  }

  private createTabPill(
    cx: number,
    cy: number,
    btnW: number,
    btnH: number,
    label: string,
    isActive: boolean,
    tabIdx: number,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(cx, cy);

    const glow = this.add.graphics().setName('glow');
    glow.lineStyle(3, 0xfff59d, 1);
    glow.strokeRoundedRect(-btnW / 2 - 3, -btnH / 2 - 3, btnW + 6, btnH + 6, 15);
    glow.setVisible(false);
    c.add(glow);

    const bg = this.add.graphics();
    bg.fillStyle(isActive ? 0xffb300 : 0x54341e, isActive ? 0.98 : 0.9);
    bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 14);
    bg.lineStyle(3, isActive ? 0xfff59d : 0xb5854b, 1);
    bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 14);
    c.add(bg);

    const txt = this.add
      .text(0, 0, label, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: '16px',
        color: isActive ? '#3e2723' : '#fff3d6',
      })
      .setOrigin(0.5);
    if (txt.width > btnW - 14) txt.setScale((btnW - 14) / txt.width);
    c.add(txt);

    c.add(
      this.add
        .zone(0, 0, Math.max(btnW, 44), Math.max(btnH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerover', (pointer: Phaser.Input.Pointer) => {
          if (this.isTouchOrDraggingPointer(pointer)) return;
          this.focusSection = 'top_tabs';
          this.topTabFocusIdx = tabIdx;
          this.refreshSelectionVisuals();
        })
        .on('pointerdown', onClick),
    );
    return c;
  }

  private buildCollectionShelves(
    centerX: number,
    shelvesTop: number,
    availH: number,
    shelfW: number,
    isPortrait: boolean,
  ): void {
    const unlockedSet = new Set(getSave().collectibles);
    const isShortLandscape = !isPortrait && this.scale.height < 500;

    // Compact 3-pill sub-filter bar: Keepsakes | Tower Grades (K–G5) | Skill Trophies
    this.subTabBtns = [];
    const barH = isPortrait ? 30 : isShortLandscape ? 26 : 32;
    const barY = shelvesTop + barH / 2 + 2;
    const pillGap = isPortrait ? 8 : 12;
    const pillW = Math.floor((shelfW - pillGap * (COLLECTION_GROUPS.length - 1)) / COLLECTION_GROUPS.length);
    const barStartX = centerX - shelfW / 2 + pillW / 2;

    COLLECTION_GROUPS.forEach((grp, idx) => {
      const px = barStartX + idx * (pillW + pillGap);
      const active = this.collectionGroup === grp.id;
      const c = this.add.container(px, barY);

      const glow = this.add.graphics().setName('glow');
      glow.lineStyle(3, 0xfff59d, 1);
      glow.strokeRoundedRect(-pillW / 2 - 2.5, -barH / 2 - 2.5, pillW + 5, barH + 5, 13);
      glow.setVisible(false);
      c.add(glow);

      const g = this.add.graphics();
      g.fillStyle(active ? 0xffb300 : 0x4e321e, active ? 0.98 : 0.88);
      g.fillRoundedRect(-pillW / 2, -barH / 2, pillW, barH, 11);
      g.lineStyle(active ? 2.5 : 1.5, active ? 0xfff59d : 0xb5854b, 1);
      g.strokeRoundedRect(-pillW / 2, -barH / 2, pillW, barH, 11);
      c.add(g);

      const lbl = this.add
        .text(0, 0, isPortrait ? grp.shortLabel : grp.label, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '12px' : isShortLandscape ? '12.5px' : '13.5px',
          color: active ? '#3e2723' : '#fff3d6',
        })
        .setOrigin(0.5);
      if (lbl.width > pillW - 10) lbl.setScale((pillW - 10) / lbl.width);
      c.add(lbl);

      c.add(
        this.add
          .zone(0, 0, Math.max(pillW, 44), Math.max(barH, 38))
          .setInteractive({ useHandCursor: true })
          .on('pointerover', (pointer: Phaser.Input.Pointer) => {
            if (this.isTouchOrDraggingPointer(pointer)) return;
            this.focusSection = 'sub_tabs';
            this.subTabFocusIdx = idx;
            this.refreshSelectionVisuals();
          })
          .on('pointerdown', () => {
            this.subTabFocusIdx = idx;
            this.focusSection = 'sub_tabs';
            if (this.collectionGroup !== grp.id) {
              gameAudio.playMove();
              this.collectionGroup = grp.id;
              this.selectedIdx = -1;
              this.buildSceneVisuals();
              this.pushState();
            } else {
              this.refreshSelectionVisuals();
            }
          }),
      );
      this.subTabBtns.push(c);
      this.uiRoot.add(c);
    });

    const shelfConfig: { shelf: CollectibleDef['shelf']; label: string; portraitLabel: string }[] =
      this.collectionGroup === 'tower_grades'
        ? [
            {
              shelf: 'tower_squire',
              label: '🌱 Tower Climb · Squire Trophies (K–G8)',
              portraitLabel: '🌱 Tower · Squire (K–G8)',
            },
            {
              shelf: 'tower_knight',
              label: '⚔️ Tower Climb · Knight Trophies (K–G8)',
              portraitLabel: '⚔️ Tower · Knight (K–G8)',
            },
            {
              shelf: 'tower_champion_rank',
              label: '👑 Tower Climb · Champion Trophies (K–G8)',
              portraitLabel: '👑 Tower · Champion (K–G8)',
            },
          ]
        : this.collectionGroup === 'skill_ranks'
          ? [
              {
                shelf: 'skill_squire',
                label: '🌱 Skill Floors · Squire Trophies (15 Skills)',
                portraitLabel: '🌱 Skills · Squire',
              },
              {
                shelf: 'skill_knight',
                label: '⚔️ Skill Floors · Knight Trophies (15 Skills)',
                portraitLabel: '⚔️ Skills · Knight',
              },
              {
                shelf: 'skill_champion_rank',
                label: '👑 Skill Floors · Champion Trophies (15 Skills)',
                portraitLabel: '👑 Skills · Champion',
              },
            ]
          : [
              {
                shelf: 'tower',
                label: 'Tower Climb Trophies & Rooftop Keepsakes',
                portraitLabel: 'Tower Climb Keepsakes',
              },
              {
                shelf: 'speedrun',
                label: 'Speed-Run Medals & +3s Trophies',
                portraitLabel: 'Speed-Run & +3s',
              },
              {
                shelf: 'worlds',
                label: 'Theme World Keepsakes',
                portraitLabel: 'Theme Worlds',
              },
            ];

    this.gridRows = shelfConfig.map(({ shelf }) =>
      COLLECTIBLES.reduce<number[]>((acc, item, idx) => {
        if (item.shelf === shelf) acc.push(idx);
        return acc;
      }, []),
    );

    // Keep selectedIdx pointing to a visible collectible in this group
    const allVisibleIds = this.gridRows.flat();
    if (
      this.selectedIdx < 0 ||
      (this.selectedIdx < COLLECTIBLES.length && !allVisibleIds.includes(this.selectedIdx))
    ) {
      this.selectedIdx = allVisibleIds[0] ?? 0;
    }

    const vpTop = barY + barH / 2 + (isShortLandscape ? 6 : 8);
    const vpHeight = Math.max(92, shelvesTop + availH - vpTop);
    const vpLeft = centerX - shelfW / 2;

    // Scalable single-row shelf metrics: keep every subsection in 1 horizontal row
    // with generous, tappable slots and scroll vertically when subsections exceed vpHeight.
    const plankH = isPortrait ? 15 : isShortLandscape ? 15 : 16;
    const slotSize = isPortrait ? 62 : isShortLandscape ? 62 : 70;
    const gap = isPortrait ? 10 : isShortLandscape ? 12 : 14;
    const padX = 8;
    const minSectionH = slotSize + plankH + (isShortLandscape ? 20 : 24);
    const sectionCount = Math.max(1, shelfConfig.length);
    const sectionH = Math.max(
      minSectionH,
      Math.min(138, Math.floor(vpHeight / sectionCount)),
    );
    const contentH = sectionCount * sectionH;
    const maxScrollY = Math.max(0, contentH - vpHeight);
    const hasVerticalScroll = maxScrollY > 2;

    const scrollbarReserve = hasVerticalScroll ? 12 : 0;
    const usableShelfW = shelfW - scrollbarReserve;
    const usableCenterX = vpLeft + usableShelfW / 2;

    // Check whether any subsection row overflows horizontally
    const fullTrackW = usableShelfW - 8;
    const anyRowOverflows = this.gridRows.some((rowIndices) => {
      const wNeeded = rowIndices.length * slotSize + Math.max(0, rowIndices.length - 1) * gap + padX * 2;
      return wNeeded > fullTrackW;
    });
    const arrowGutter = anyRowOverflows ? (isPortrait ? 24 : 28) : 4;
    const trackLeft = vpLeft + arrowGutter;
    const trackW = Math.max(80, usableShelfW - arrowGutter * 2);

    // Top-level masked containers (single mask level each -> fast, clean WebGL/Canvas clipping)
    const shelvesContainer = this.add.container(0, vpTop).setDepth(21);
    const slotsContainer = this.add.container(0, vpTop).setDepth(22);
    this.applyRectMask(shelvesContainer, vpLeft, vpTop, usableShelfW, vpHeight);
    this.applyRectMask(slotsContainer, trackLeft, vpTop, trackW, vpHeight);

    const rows: CollectionRowScrollState[] = [];

    this.gridRows.forEach((rowIndices, rIdx) => {
      const bandTop = rIdx * sectionH;
      const bandBottom = bandTop + sectionH;
      const plankY = bandBottom - plankH - 3;
      const openTop = bandTop + 5;
      const openBottom = plankY - 5;
      const rowCenterY = (openTop + openBottom) / 2;

      const labelText =
        isPortrait || isShortLandscape ? shelfConfig[rIdx].portraitLabel : shelfConfig[rIdx].label;
      this.drawWoodenShelf(
        usableCenterX,
        plankY,
        usableShelfW,
        labelText,
        true,
        plankH,
        shelvesContainer,
      );

      const contentW =
        rowIndices.length * slotSize + Math.max(0, rowIndices.length - 1) * gap + padX * 2;
      const maxScrollX = Math.max(0, contentW - trackW);
      const rowContainer = this.add.container(trackLeft, rowCenterY);
      slotsContainer.add(rowContainer);

      // If row fits without scrolling, center it nicely inside trackW; otherwise start at padX
      const baseOffsetX =
        maxScrollX === 0
          ? (trackW - (rowIndices.length * slotSize + Math.max(0, rowIndices.length - 1) * gap)) / 2
          : padX;

      rowIndices.forEach((itemIdx, colIdx) => {
        const localX = baseOffsetX + colIdx * (slotSize + gap) + slotSize / 2;
        this.createCollectibleSlot(
          itemIdx,
          localX,
          0,
          slotSize,
          unlockedSet.has(COLLECTIBLES[itemIdx].id),
          rowContainer,
          rIdx,
        );
      });

      const rowState: CollectionRowScrollState = {
        rowIdx: rIdx,
        shelf: shelfConfig[rIdx].shelf,
        itemIndices: rowIndices,
        bandTop,
        bandH: sectionH,
        plankY,
        plankH,
        rowCenterY,
        slotSize,
        gap,
        padX,
        contentW,
        trackLeft,
        trackW,
        scrollX: 0,
        targetScrollX: 0,
        maxScrollX,
        rowContainer,
      };

      // Per-row Left/Right scroll arrows & subtle scroll progress bar when overflowing
      if (maxScrollX > 0) {
        const btnW = isPortrait ? 20 : 24;
        const btnH = Math.min(44, slotSize - 6);
        const leftBtnX = vpLeft + arrowGutter / 2;
        const rightBtnX = vpLeft + usableShelfW - arrowGutter / 2;

        const makeRowArrow = (bx: number, dir: -1 | 1) => {
          const btn = this.add.container(bx, rowCenterY);
          const bg = this.add.graphics();
          bg.fillStyle(0x4e321e, 0.94);
          bg.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 9);
          bg.lineStyle(2, 0xffd54f, 0.95);
          bg.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 9);
          btn.add(bg);

          btn.add(
            this.add
              .text(0, -1, dir < 0 ? '‹' : '›', {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: isPortrait ? '20px' : '22px',
                color: '#fff4c2',
              })
              .setOrigin(0.5),
          );

          const zone = this.add
            .zone(0, 0, Math.max(btnW + 8, 28), Math.max(btnH + 4, 44))
            .setInteractive({ useHandCursor: true })
            .on('pointerdown', (pointer: Phaser.Input.Pointer) => {
              if (!this.isPointerInCollectionViewport(pointer, false)) return;
              this.suppressSlotTapUntil = this.time.now + 140;
              this.scrollCollectionRowBy(rIdx, dir * (slotSize + gap) * 2.5);
            });
          btn.add(zone);
          shelvesContainer.add(btn);
          return { btn, zone };
        };

        const leftArrow = makeRowArrow(leftBtnX, -1);
        const rightArrow = makeRowArrow(rightBtnX, 1);
        rowState.leftBtn = leftArrow.btn;
        rowState.leftBtnZone = leftArrow.zone;
        rowState.rightBtn = rightArrow.btn;
        rowState.rightBtnZone = rightArrow.zone;

        // Subtle mini horizontal scroll progress bar at bottom edge of plank
        const barGfx = this.add.graphics();
        shelvesContainer.add(barGfx);
        rowState.scrollBarGfx = barGfx;
      }

      rows.push(rowState);
    });

    const viewportState: CollectionViewportState = {
      left: vpLeft,
      top: vpTop,
      width: shelfW,
      height: vpHeight,
      trackLeft,
      trackW,
      contentH,
      scrollY: 0,
      targetScrollY: 0,
      maxScrollY,
      shelvesContainer,
      slotsContainer,
      rows,
    };

    // Vertical scrollbar & subtle up/down indicators when subsections overflow vertically
    if (hasVerticalScroll) {
      viewportState.scrollbarGfx = this.add.graphics().setDepth(23);

      const makeVertHint = (yPos: number, glyph: string, dir: -1 | 1) => {
        const hint = this.add.container(vpLeft + shelfW - 6, yPos).setDepth(23);
        const bg = this.add.graphics();
        bg.fillStyle(0x4e321e, 0.92);
        bg.fillRoundedRect(-11, -9, 22, 18, 6);
        bg.lineStyle(1.5, 0xffd54f, 0.95);
        bg.strokeRoundedRect(-11, -9, 22, 18, 6);
        hint.add(bg);
        hint.add(
          this.add
            .text(0, 0, glyph, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '11px',
              color: '#fff4c2',
            })
            .setOrigin(0.5),
        );
        const zone = this.add
          .zone(0, 0, 32, 28)
          .setInteractive({ useHandCursor: true })
          .on('pointerdown', () => {
            this.suppressSlotTapUntil = this.time.now + 140;
            this.scrollCollectionVerticalBy(dir * sectionH);
          });
        hint.add(zone);
        return { hint, zone };
      };

      const up = makeVertHint(vpTop + 10, '▲', -1);
      const down = makeVertHint(vpTop + vpHeight - 10, '▼', 1);
      viewportState.upHint = up.hint;
      viewportState.upHintZone = up.zone;
      viewportState.downHint = down.hint;
      viewportState.downHintZone = down.zone;
    }

    this.collectionViewport = viewportState;
    this.ensureSelectedCollectibleVisible(true);
    this.updateCollectionScrollVisuals();
  }

  private destroyCollectionMasks(): void {
    for (const maskObj of this.collectionMaskObjects) {
      if (maskObj && maskObj.scene) {
        maskObj.destroy();
      }
    }
    this.collectionMaskObjects = [];
  }

  private applyRectMask(
    container: Phaser.GameObjects.Container,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const maskGfx = this.make.graphics({ x: 0, y: 0 }, false);
    maskGfx.fillStyle(0xffffff, 1);
    maskGfx.fillRect(x, y, w, h);
    if (this.game.renderer.type === Phaser.WEBGL) {
      container.enableFilters();
      container.filters?.external.addMask(maskGfx, false, this.cameras.main);
    } else {
      container.setMask(maskGfx.createGeometryMask());
    }
    this.collectionMaskObjects.push(maskGfx);
  }

  private isPointerInCollectionViewport(
    pointer: Phaser.Input.Pointer,
    checkHorizontalTrack = true,
  ): boolean {
    const vp = this.collectionViewport;
    if (!vp) return false;
    const left = checkHorizontalTrack ? vp.trackLeft : vp.left;
    const right = checkHorizontalTrack ? vp.trackLeft + vp.trackW : vp.left + vp.width;
    return (
      pointer.x >= left &&
      pointer.x <= right &&
      pointer.y >= vp.top &&
      pointer.y <= vp.top + vp.height
    );
  }

  private findCollectionRowAtY(screenY: number): number {
    const vp = this.collectionViewport;
    if (!vp || vp.rows.length === 0) return -1;
    const localY = screenY - vp.top + vp.scrollY;
    for (let i = 0; i < vp.rows.length; i++) {
      const row = vp.rows[i];
      if (localY >= row.bandTop && localY <= row.bandTop + row.bandH) {
        return i;
      }
    }
    return -1;
  }

  private scrollCollectionRowBy(rowIdx: number, deltaX: number): void {
    const vp = this.collectionViewport;
    const row = vp?.rows[rowIdx];
    if (!row || row.maxScrollX <= 0) return;
    const prev = row.targetScrollX;
    row.targetScrollX = Phaser.Math.Clamp(row.targetScrollX + deltaX, 0, row.maxScrollX);
    if (Math.abs(row.targetScrollX - prev) > 0.5) {
      gameAudio.playMove();
    }
  }

  private scrollCollectionVerticalBy(deltaY: number): void {
    const vp = this.collectionViewport;
    if (!vp || vp.maxScrollY <= 0) return;
    const prev = vp.targetScrollY;
    vp.targetScrollY = Phaser.Math.Clamp(vp.targetScrollY + deltaY, 0, vp.maxScrollY);
    if (Math.abs(vp.targetScrollY - prev) > 0.5) {
      gameAudio.playMove();
    }
  }

  private ensureSelectedCollectibleVisible(instant = false): void {
    const vp = this.collectionViewport;
    if (!vp || this.activeTab !== 'collection') return;

    let targetRow: CollectionRowScrollState | undefined;
    let colIdx = -1;
    for (const row of vp.rows) {
      const ci = row.itemIndices.indexOf(this.selectedIdx);
      if (ci !== -1) {
        targetRow = row;
        colIdx = ci;
        break;
      }
    }
    if (!targetRow || colIdx === -1) return;

    // Horizontal auto-scroll within the focused subsection row
    if (targetRow.maxScrollX > 0) {
      const margin = 10;
      const slotLeft = targetRow.padX + colIdx * (targetRow.slotSize + targetRow.gap);
      const slotRight = slotLeft + targetRow.slotSize;
      if (slotLeft < targetRow.targetScrollX + margin) {
        targetRow.targetScrollX = Math.max(0, slotLeft - margin);
      } else if (slotRight > targetRow.targetScrollX + targetRow.trackW - margin) {
        targetRow.targetScrollX = Math.min(
          targetRow.maxScrollX,
          slotRight - targetRow.trackW + margin,
        );
      }
      targetRow.targetScrollX = Phaser.Math.Clamp(targetRow.targetScrollX, 0, targetRow.maxScrollX);
      if (instant) {
        targetRow.scrollX = targetRow.targetScrollX;
      }
    }

    // Vertical auto-scroll to bring the focused subsection cleanly into view
    if (vp.maxScrollY > 0) {
      if (targetRow.bandTop < vp.targetScrollY) {
        vp.targetScrollY = targetRow.bandTop;
      } else if (targetRow.bandTop + targetRow.bandH > vp.targetScrollY + vp.height) {
        vp.targetScrollY = targetRow.bandTop + targetRow.bandH - vp.height;
      }
      vp.targetScrollY = Phaser.Math.Clamp(vp.targetScrollY, 0, vp.maxScrollY);
      if (instant) {
        vp.scrollY = vp.targetScrollY;
      }
    }

    if (instant) {
      this.updateCollectionScrollVisuals();
    }
  }

  private updateCollectionScrollVisuals(): void {
    const vp = this.collectionViewport;
    if (!vp) return;

    vp.shelvesContainer.y = vp.top - vp.scrollY;
    vp.slotsContainer.y = vp.top - vp.scrollY;

    const vpBottom = vp.top + vp.height;
    const trackRight = vp.trackLeft + vp.trackW;

    for (const row of vp.rows) {
      row.rowContainer.x = row.trackLeft - row.scrollX;
      const rowScreenY = vp.top - vp.scrollY + row.rowCenterY;
      const rowVerticallyVisible = rowScreenY > vp.top + 6 && rowScreenY < vpBottom - 6;

      // Update per-row left/right arrow visibility & hitbox state
      if (row.maxScrollX > 0) {
        const canLeft = row.scrollX > 1.5;
        const canRight = row.scrollX < row.maxScrollX - 1.5;
        if (row.leftBtn) {
          row.leftBtn.setAlpha(canLeft ? 0.96 : 0.25);
        }
        if (row.leftBtnZone?.input) {
          row.leftBtnZone.input.enabled = canLeft && rowVerticallyVisible;
        }
        if (row.rightBtn) {
          row.rightBtn.setAlpha(canRight ? 0.96 : 0.25);
        }
        if (row.rightBtnZone?.input) {
          row.rightBtnZone.input.enabled = canRight && rowVerticallyVisible;
        }

        // Update mini horizontal progress bar along the right side of the wooden plank
        if (row.scrollBarGfx) {
          row.scrollBarGfx.clear();
          const barW = Math.min(84, row.trackW * 0.28);
          const barH = 3;
          const barX = row.trackLeft + row.trackW - barW;
          const barY = row.plankY + row.plankH - 4;
          const ratio = Math.min(1, row.trackW / Math.max(1, row.contentW));
          const thumbW = Math.max(16, barW * ratio);
          const thumbX = barX + (barW - thumbW) * (row.scrollX / Math.max(1, row.maxScrollX));
          row.scrollBarGfx.fillStyle(0x3e2212, 0.72);
          row.scrollBarGfx.fillRoundedRect(barX, barY, barW, barH, 1.5);
          row.scrollBarGfx.fillStyle(0xffd54f, 0.95);
          row.scrollBarGfx.fillRoundedRect(thumbX, barY, thumbW, barH, 1.5);
        }
      }

      // Clip/disable interactive hitboxes & cull off-screen slot containers (skipping Canvas2D draws & 100% sparkle updates)
      for (const itemIdx of row.itemIndices) {
        const slot = this.collectionSlots[itemIdx];
        if (!slot) continue;
        const screenX = row.rowContainer.x + slot.localX;
        const hitHalf = slot.slotSize * 0.42;
        const visHalf = slot.slotSize * 0.85;
        const inHoriz = screenX + hitHalf > vp.trackLeft && screenX - hitHalf < trackRight;
        const inVert = rowScreenY + hitHalf > vp.top && rowScreenY - hitHalf < vpBottom;
        const visHoriz = screenX + visHalf > vp.trackLeft && screenX - visHalf < trackRight;
        const visVert = rowScreenY + visHalf > vp.top && rowScreenY - visHalf < vpBottom;
        const isVis = visHoriz && visVert;
        slot.container.setVisible(isVis);
        if (isVis && !slot.hydrated) {
          this.tryHydrateCollectionSlot(slot, false);
        }
        if (slot.hitZone.input) {
          slot.hitZone.input.enabled = inHoriz && inVert;
        }
      }
    }

    // Vertical scrollbar + up/down cue indicators
    if (vp.maxScrollY > 0 && vp.scrollbarGfx) {
      const sb = vp.scrollbarGfx;
      sb.clear();
      const trackX = vp.left + vp.width - 9;
      const trackY = vp.top + 22;
      const trackH = Math.max(24, vp.height - 44);
      const trackW = 6;
      const ratio = Math.min(1, vp.height / Math.max(1, vp.contentH));
      const thumbH = Math.max(22, Math.round(trackH * ratio));
      const thumbY =
        trackY + Math.round(((trackH - thumbH) * vp.scrollY) / Math.max(1, vp.maxScrollY));

      sb.fillStyle(0x3e2212, 0.55);
      sb.fillRoundedRect(trackX, trackY, trackW, trackH, 3);
      sb.fillStyle(0xffca28, 0.92);
      sb.fillRoundedRect(trackX, thumbY, trackW, thumbH, 3);

      const canUp = vp.scrollY > 2;
      const canDown = vp.scrollY < vp.maxScrollY - 2;
      if (vp.upHint) vp.upHint.setAlpha(canUp ? 0.95 : 0.25);
      if (vp.upHintZone?.input) vp.upHintZone.input.enabled = canUp;
      if (vp.downHint) vp.downHint.setAlpha(canDown ? 0.95 : 0.25);
      if (vp.downHintZone?.input) vp.downHintZone.input.enabled = canDown;
    }
  }

  private updateCollectionScrollAnimation(dt: number): void {
    const vp = this.collectionViewport;
    if (!vp) return;
    let changed = false;
    const ease = 1 - Math.exp(-16 * dt);

    if (vp.maxScrollY > 0) {
      const diffY = vp.targetScrollY - vp.scrollY;
      if (Math.abs(diffY) > 0.35) {
        vp.scrollY += diffY * ease;
        changed = true;
      } else if (vp.scrollY !== vp.targetScrollY) {
        vp.scrollY = vp.targetScrollY;
        changed = true;
      }
    }

    for (const row of vp.rows) {
      if (row.maxScrollX <= 0) continue;
      const diffX = row.targetScrollX - row.scrollX;
      if (Math.abs(diffX) > 0.35) {
        row.scrollX += diffX * ease;
        changed = true;
      } else if (row.scrollX !== row.targetScrollX) {
        row.scrollX = row.targetScrollX;
        changed = true;
      }
    }

    if (changed) {
      this.updateCollectionScrollVisuals();
    }
  }

  private buildShopShelves(
    centerX: number,
    shelvesTop: number,
    availH: number,
    shelfW: number,
    isPortrait: boolean,
  ): void {
    // 3 cozy shelves: Storybook Pets (0..3), Magical Companions (4..7), Lucky Trinkets & Charms (8..12)
    const shelfConfig: { shelf: CosmeticDef['shelf']; label: string }[] = [
      { shelf: 'pets', label: '🐾 Storybook Pets' },
      { shelf: 'companions', label: '✨ Magical Companions' },
      { shelf: 'trinkets', label: '🍀 Lucky Trinkets & Charms' },
    ];
    this.gridRows = shelfConfig.map(({ shelf }) =>
      COSMETICS.reduce<number[]>((acc, item, idx) => {
        if (item.shelf === shelf) acc.push(idx);
        return acc;
      }, []),
    );

    const minRowH = isPortrait ? 92 : 84;
    const rowH = Math.max(minRowH, availH / shelfConfig.length);
    const contentH = rowH * shelfConfig.length + 4;
    const needsScroll = contentH > availH + 2;
    const scrollGutter = needsScroll ? 14 : 0;
    const usableShelfW = shelfW - scrollGutter;
    const shelfCenterX = centerX - scrollGutter / 2;

    const isShort = !isPortrait && rowH < 90;
    const plankH = isShort || isPortrait ? 14 : 16;
    const topGap = isShort ? 5 : 7;
    const bottomGap = isShort ? 4 : 6;
    const cardH = isPortrait
      ? Math.max(62, Math.min(90, Math.floor(rowH - plankH - 12)))
      : Math.max(54, Math.min(84, Math.floor(rowH - plankH - topGap - bottomGap - 2)));

    const contentContainer = this.add.container(0, 0);
    this.uiRoot.add(contentContainer);

    const itemRects = new Map<number, { top: number; bottom: number }>();

    this.gridRows.forEach((rowIndices, rIdx) => {
      const bandTop = shelvesTop + rowH * rIdx;
      const bandBottom = bandTop + rowH;
      const plankY = bandBottom - plankH - 2;
      const openTop = bandTop + (rIdx === 0 ? 2 : topGap);
      const openBottom = plankY - bottomGap;
      const rowCenterY = (openTop + openBottom) / 2;
      this.drawWoodenShelf(
        shelfCenterX,
        plankY,
        usableShelfW,
        shelfConfig[rIdx].label,
        true,
        plankH,
        contentContainer,
      );

      const cols = rowIndices.length;
      const gap = isPortrait ? (cols >= 5 ? 7 : 10) : cols >= 5 ? 12 : 16;
      const cardW = isPortrait
        ? Math.floor((usableShelfW - gap * (cols - 1) - 6) / cols)
        : Math.min(168, Math.floor((usableShelfW - gap * (cols - 1) - 12) / cols));
      const totalRowW = cols * cardW + (cols - 1) * gap;
      const startX = shelfCenterX - totalRowW / 2 + cardW / 2;

      rowIndices.forEach((itemIdx, colIdx) => {
        const cx = startX + colIdx * (cardW + gap);
        this.createShopSlot(itemIdx, cx, rowCenterY, cardW, cardH, isPortrait, contentContainer);
        itemRects.set(itemIdx, {
          top: bandTop - shelvesTop,
          bottom: bandBottom - shelvesTop,
        });
      });
    });

    if (needsScroll) {
      const viewLeft = centerX - shelfW / 2;
      const maskGfx = this.make.graphics({ x: 0, y: 0 }, false);
      maskGfx.fillStyle(0xffffff, 1);
      maskGfx.fillRect(viewLeft - 6, shelvesTop - 4, usableShelfW + 12, availH + 8);
      contentContainer.setMask(maskGfx.createGeometryMask());
      this.collectionMaskObjects.push(maskGfx);

      const trackW = 6;
      const trackX = centerX + shelfW / 2 - trackW - 1;
      const trackY = shelvesTop + 4;
      const trackH = Math.max(30, availH - 8);
      const scrollbarGfx = this.add.graphics();
      this.uiRoot.add(scrollbarGfx);

      this.shopViewport = {
        left: viewLeft,
        top: shelvesTop,
        width: usableShelfW,
        height: availH,
        contentH,
        scrollY: 0,
        targetScrollY: 0,
        maxScrollY: Math.max(0, contentH - availH),
        contentContainer,
        scrollbarGfx,
        trackX,
        trackY,
        trackW,
        trackH,
        itemRects,
      };
      this.ensureSelectedShopSlotVisible(true);
      this.updateShopScrollVisuals();
    } else {
      this.shopViewport = undefined;
    }
  }

  private updateShopScrollVisuals(): void {
    const vp = this.shopViewport;
    if (!vp) return;
    vp.contentContainer.y = -vp.scrollY;
    const visTop = vp.scrollY - 24;
    const visBot = vp.scrollY + vp.height + 24;
    for (let idx = 0; idx < this.shopSlots.length; idx++) {
      const slot = this.shopSlots[idx];
      const rect = vp.itemRects.get(idx);
      if (slot && rect) {
        slot.container.setVisible(rect.bottom >= visTop && rect.top <= visBot);
      }
    }
    if (vp.scrollbarGfx && vp.maxScrollY > 0) {
      const sb = vp.scrollbarGfx;
      sb.clear();
      const ratio = Math.min(1, vp.height / Math.max(1, vp.contentH));
      const thumbH = Math.max(22, Math.round(vp.trackH * ratio));
      const thumbY =
        vp.trackY + Math.round(((vp.trackH - thumbH) * vp.scrollY) / Math.max(1, vp.maxScrollY));

      sb.fillStyle(0x3e2212, 0.62);
      sb.fillRoundedRect(vp.trackX, vp.trackY, vp.trackW, vp.trackH, 3);
      sb.fillStyle(0xffca28, 0.94);
      sb.fillRoundedRect(vp.trackX, thumbY, vp.trackW, thumbH, 3);
    }
  }

  private updateShopScrollAnimation(dt: number): void {
    const vp = this.shopViewport;
    if (!vp || vp.maxScrollY <= 0) return;
    const ease = 1 - Math.exp(-16 * dt);
    const diffY = vp.targetScrollY - vp.scrollY;
    if (Math.abs(diffY) > 0.35) {
      vp.scrollY += diffY * ease;
      this.updateShopScrollVisuals();
    } else if (vp.scrollY !== vp.targetScrollY) {
      vp.scrollY = vp.targetScrollY;
      this.updateShopScrollVisuals();
    }
  }

  private ensureSelectedShopSlotVisible(immediate = false): void {
    const vp = this.shopViewport;
    if (!vp || vp.maxScrollY <= 0) return;
    const rect = vp.itemRects.get(this.selectedIdx);
    if (!rect) return;
    const pad = 6;
    let nextTarget = vp.targetScrollY;
    if (rect.top - pad < nextTarget) {
      nextTarget = rect.top - pad;
    } else if (rect.bottom + pad > nextTarget + vp.height) {
      nextTarget = rect.bottom + pad - vp.height;
    }
    vp.targetScrollY = Phaser.Math.Clamp(nextTarget, 0, vp.maxScrollY);
    if (immediate) {
      vp.scrollY = vp.targetScrollY;
      this.updateShopScrollVisuals();
    }
  }

  private createShopSlot(
    itemIdx: number,
    cx: number,
    cy: number,
    cardW: number,
    cardH: number,
    isPortrait: boolean,
    parentContainer: Phaser.GameObjects.Container = this.uiRoot,
  ): void {
    const item = COSMETICS[itemIdx];
    const save = getSave();
    const owned = save.unlockedCosmetics.includes(item.id);
    const equipped = save.equippedCosmetics.trinket === item.id;

    const c = this.add.container(cx, cy);

    // Selection glow halo
    const glow = this.add.graphics().setName('glow');
    glow.fillStyle(0xffe082, 0.36);
    glow.fillRoundedRect(-cardW / 2 - 3.5, -cardH / 2 - 3.5, cardW + 7, cardH + 7, 13);
    glow.lineStyle(2.5, 0xfff59d, 1);
    glow.strokeRoundedRect(-cardW / 2 - 2.5, -cardH / 2 - 2.5, cardW + 5, cardH + 5, 12);
    c.add(glow);

    // Card backing
    const bg = this.add.graphics();
    bg.fillStyle(equipped ? 0xfff8dc : owned ? 0xfff7e2 : 0x4e3729, owned ? 0.96 : 0.86);
    bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 11);
    bg.lineStyle(2.5, equipped ? 0x43a047 : owned ? 0xd49b27 : 0x8d6e63, 1);
    bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 11);
    c.add(bg);

    const compactCard = !isPortrait && cardH < 58;
    const iconScale = isPortrait
      ? Math.min(cardW * 0.6, cardH * 0.52) / 128
      : (cardH * (compactCard ? 0.74 : 0.72)) / 128;
    const iconX = isPortrait ? 0 : -cardW / 2 + cardH * (compactCard ? 0.44 : 0.44);
    const iconY = isPortrait ? -cardH * 0.16 : 0;
    const icon = this.add
      .image(iconX, iconY, getCosmeticIconKey(item.id))
      .setScale(iconScale)
      .setAlpha(owned ? 1 : 0.9);
    c.add(icon);

    if (isPortrait) {
      const nameLbl = this.add
        .text(0, cardH / 2 - 20, item.shortName, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '11.5px',
          color: owned ? '#4a2c18' : '#ffe0b2',
        })
        .setOrigin(0.5);
      if (nameLbl.width > cardW - 6) nameLbl.setScale((cardW - 6) / nameLbl.width);
      c.add(nameLbl);

      const statusText = equipped ? '✓ ACTIVE' : owned ? 'OWNED' : `★ ${item.cost}`;
      const statusColor = equipped ? '#2e7d32' : owned ? '#8d4c1c' : '#ffd54f';
      const statusLbl = this.add
        .text(0, cardH / 2 - 7, statusText, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '10.5px',
          color: statusColor,
        })
        .setOrigin(0.5);
      if (statusLbl.width > cardW - 6) statusLbl.setScale((cardW - 6) / statusLbl.width);
      c.add(statusLbl);
    } else {
      const textX = iconX + cardH * (compactCard ? 0.38 : 0.38);
      const maxTextW = Math.max(24, cardW / 2 - textX - 6);

      const nameLbl = this.add
        .text(textX, compactCard ? -9 : -12, item.shortName, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: compactCard ? '12.5px' : '15px',
          color: owned ? '#4a2c18' : '#fff3e0',
        })
        .setOrigin(0, 0.5);
      if (nameLbl.width > maxTextW) nameLbl.setScale(maxTextW / nameLbl.width);
      c.add(nameLbl);

      // Status / price pill
      const pillW = Math.min(maxTextW, compactCard ? 62 : 74);
      const pillH = compactCard ? 17 : 20;
      const pillY = compactCard ? 2 : 4;
      const pillBg = this.add.graphics();
      const pillColor = equipped ? 0x43a047 : owned ? 0xffb300 : save.totalGems >= item.cost ? 0x26a69a : 0x795548;
      pillBg.fillStyle(pillColor, 1);
      pillBg.fillRoundedRect(textX, pillY, pillW, pillH, 7);
      c.add(pillBg);

      const badgeLabel = equipped ? '✓ ACTIVE' : owned ? 'EQUIP' : `★ ${item.cost}`;
      const badgeTxt = this.add
        .text(textX + pillW / 2, pillY + pillH / 2, badgeLabel, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: compactCard ? '10px' : '11.5px',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      if (badgeTxt.width > pillW - 6) badgeTxt.setScale((pillW - 6) / badgeTxt.width);
      c.add(badgeTxt);
    }

    const hit = this.add
      .zone(0, 0, Math.max(cardW, 44), Math.max(cardH, 44))
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (this.resetModalStep !== 0) return;
        if (
          this.shopViewport &&
          this.shopViewport.maxScrollY > 0 &&
          (pointer.y < this.shopViewport.top || pointer.y > this.shopViewport.top + this.shopViewport.height)
        ) {
          return;
        }
        this.pressedSlot = {
          tab: 'shop',
          pointerId: pointer.id,
          itemIdx,
          startX: pointer.x,
          startY: pointer.y,
        };
      })
      .on('pointerup', (pointer: Phaser.Input.Pointer) => {
        if (this.resetModalStep !== 0) return;
        if (this.shouldSuppressScrollTap(pointer)) return;
        if (
          this.shopViewport &&
          this.shopViewport.maxScrollY > 0 &&
          (pointer.y < this.shopViewport.top || pointer.y > this.shopViewport.top + this.shopViewport.height)
        ) {
          return;
        }
        const pressed = this.pressedSlot;
        if (
          !pressed ||
          pressed.tab !== 'shop' ||
          pressed.pointerId !== pointer.id ||
          pressed.itemIdx !== itemIdx
        ) {
          return;
        }
        if (
          Math.hypot(pointer.x - pressed.startX, pointer.y - pressed.startY) >
          TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX
        ) {
          this.pressedSlot = null;
          return;
        }
        this.pressedSlot = null;
        const alreadySelected = this.focusSection === 'items' && this.selectedIdx === itemIdx;
        this.focusSection = 'items';
        this.selectedIdx = itemIdx;
        this.ensureSelectedShopSlotVisible(false);
        this.refreshSelectionVisuals();
        if (alreadySelected || owned) {
          this.activateShopItem(itemIdx);
        } else {
          gameAudio.playMove();
        }
      });
    c.add(hit);

    this.shopSlots[itemIdx] = {
      container: c,
      icon,
      baseIconY: iconY,
      item,
    };
    parentContainer.add(c);
  }

  private activateShopItem(itemIdx: number): void {
    const item = COSMETICS[itemIdx];
    if (!item) return;
    const save = getSave();
    const owned = save.unlockedCosmetics.includes(item.id);
    const worn = save.equippedCosmetics.trinket === item.id;

    if (worn) {
      gameAudio.playGem();
      this.updatePreviewKnightAppearance(true);
      return;
    }

    if (owned) {
      equipCosmetic(item.slot, item.id);
      gameAudio.playGem();
      this.buildSceneVisuals();
      this.updatePreviewKnightAppearance(true);
      this.spawnShopSparkles();
      this.pushState();
      return;
    }

    if (save.totalGems >= item.cost) {
      const ok = purchaseCosmetic(item.id);
      if (ok) {
        gameAudio.playCollectibleUnlock();
        this.buildSceneVisuals();
        this.updatePreviewKnightAppearance(true);
        this.spawnShopSparkles();
        this.pushState();
      }
    } else {
      gameAudio.playWrong();
      const slot = this.shopSlots[itemIdx];
      if (slot) {
        this.tweens.add({
          targets: slot.container,
          x: slot.container.x + 7,
          duration: 50,
          yoyo: true,
          repeat: 3,
        });
      }
    }
  }

  private spawnShopSparkles(): void {
    const cx = this.previewKnight ? this.previewKnight.x : this.scale.width * 0.5;
    const cy = this.previewKnight ? this.previewKnight.y - 75 : this.scale.height * 0.5;
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.3;
      const dist = 42 + Math.random() * 62;
      const star = this.add.image(cx, cy, 'star_gem').setScale(0.08).setDepth(35);
      this.tweens.add({
        targets: star,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist - 14,
        scale: 0.14,
        alpha: 0,
        angle: (Math.random() - 0.5) * 240,
        duration: 520 + Math.random() * 220,
        ease: 'Cubic.easeOut',
        onComplete: () => star.destroy(),
      });
    }
  }

  private drawWoodenShelf(
    cx: number,
    plankY: number,
    width: number,
    label: string,
    showLabel: boolean,
    plankH = 14,
    parent: Phaser.GameObjects.Container = this.uiRoot,
  ): void {
    const g = this.add.graphics();
    g.fillStyle(0x28170c, 0.42);
    g.fillRoundedRect(cx - width / 2 + 3, plankY + 3, width, plankH, 6);
    g.fillStyle(0x8d5524, 0.96);
    g.fillRoundedRect(cx - width / 2, plankY, width, plankH, 6);
    g.fillStyle(0xb5743b, 0.9);
    g.fillRoundedRect(cx - width / 2 + 3, plankY + 1, width - 6, Math.max(4, Math.floor(plankH * 0.32)), 3);
    g.lineStyle(2, 0x4e2c11, 1);
    g.strokeRoundedRect(cx - width / 2, plankY, width, plankH, 6);
    parent.add(g);

    if (showLabel && label) {
      const lbl = this.add
        .text(cx, plankY + plankH / 2, label, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: plankH <= 14 ? '11px' : '12px',
          color: '#fff5d6',
          stroke: '#4e2c11',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      parent.add(lbl);
    }
  }

  private getCollectibleDisplayMetrics(
    textureKey: CollectibleDef['textureKey'],
    boxSize: number,
    fillRatio = 0.8,
  ): { originY: number; scale: number } {
    // Generated sheets use 256x256 frames (half of 512x512 PNG sheets) with identical relative layout;
    // match each sheet's true visual center & content height so all items align cleanly in slots and the detail plaque.
    if (
      textureKey === 'collectibles_grades' ||
      textureKey === 'collectibles_skill_ranks'
    ) {
      return {
        originY: 0.70,
        scale: (boxSize * (fillRatio * 1.04)) / 148,
      };
    }
    if (textureKey === 'collectibles_worlds') {
      return {
        originY: 0.725,
        scale: (boxSize * fillRatio) / 133,
      };
    }
    return {
      originY: 0.742,
      scale: (boxSize * fillRatio) / 256,
    };
  }

  private createCollectibleSlot(
    itemIdx: number,
    cx: number,
    cy: number,
    size: number,
    unlocked: boolean,
    parentContainer: Phaser.GameObjects.Container = this.uiRoot,
    rowIdx = 0,
  ): void {
    const item = COLLECTIBLES[itemIdx];
    const c = this.add.container(cx, cy);

    const glow = this.add.graphics().setName('glow');
    glow.fillStyle(0xffe082, 0.36);
    glow.fillRoundedRect(-size / 2 - 3.5, -size / 2 - 3.5, size + 7, size + 7, 15);
    glow.lineStyle(3, 0xfff59d, 1);
    glow.strokeRoundedRect(-size / 2 - 2.5, -size / 2 - 2.5, size + 5, size + 5, 14);
    c.add(glow);

    const isPerfect = unlocked && isCollectiblePerfect(item.id);

    if (isPerfect) {
      const goldFrame = createPerfectGoldFrame(this, 0, 0, size, 13, itemIdx, false);
      c.add(goldFrame);
    } else {
      const bg = this.add.graphics();
      bg.fillStyle(unlocked ? 0xfff7e2 : 0x4e3729, unlocked ? 0.94 : 0.72);
      bg.fillRoundedRect(-size / 2, -size / 2, size, size, 13);
      bg.lineStyle(unlocked ? 2.5 : 3, unlocked ? 0xa87c4f : 0x795548, 1);
      bg.strokeRoundedRect(-size / 2, -size / 2, size, size, 13);
      c.add(bg);
    }

    const { scale: iconScale } = this.getCollectibleDisplayMetrics(item.textureKey, size, 0.78);
    // Start with a lightweight cached placeholder; updateCollectionScrollVisuals() immediately
    // hydrates visible slots whose textures are ready, while off-screen or still-loading slots
    // hydrate on demand without blocking first load.
    const icon = this.add
      .image(0, 0, 'star_gem')
      .setOrigin(0.5, 0.5)
      .setScale((size * 0.34) / 256)
      .setTint(unlocked ? 0xffd54f : 0x2a180d)
      .setAlpha(unlocked ? 0.28 : 0.16);
    c.add(icon);

    if (isPerfect) {
      const goldSparkles = createPerfectGoldSparkles(this, 0, 0, size, itemIdx);
      c.add(goldSparkles);
    }

    if (!unlocked) {
      const lockBadge = this.add
        .text(size / 2 - 11, -size / 2 + 12, '?', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: `${Math.max(14, Math.round(size * 0.22))}px`,
          color: '#ffe082',
          stroke: '#3e2723',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      c.add(lockBadge);
    } else {
      const count = getCollectibleCount(item.id);
      const badgeLabel = `×${count}`;
      const bx = size / 2 - 4;
      const by = -size / 2 + 4;
      const bw = Math.max(24, badgeLabel.length * 8 + 10);
      const bh = 18;
      const badgeBg = this.add.graphics();
      badgeBg.fillStyle(count >= 2 ? 0xef6c00 : 0x43a047, 0.98);
      badgeBg.fillRoundedRect(bx - bw + 6, by - 6, bw, bh, 8);
      badgeBg.lineStyle(2, 0xfff59d, 1);
      badgeBg.strokeRoundedRect(bx - bw + 6, by - 6, bw, bh, 8);
      c.add(badgeBg);

      const countTxt = this.add
        .text(bx - bw / 2 + 6, by + bh / 2 - 6, badgeLabel, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '12px',
          color: '#ffffff',
          stroke: '#3e2723',
          strokeThickness: 2.5,
        })
        .setOrigin(0.5);
      c.add(countTxt);
    }

    const hit = this.add
      .zone(0, 0, Math.max(size, 44), Math.max(size, 44))
      .setInteractive({ useHandCursor: true })
      .on('pointerover', (pointer: Phaser.Input.Pointer) => {
        if (this.isTouchOrDraggingPointer(pointer)) return;
        if (!this.isPointerInCollectionViewport(pointer, true)) return;
        if (this.focusSection !== 'items' || this.selectedIdx !== itemIdx) {
          this.focusSection = 'items';
          this.selectedIdx = itemIdx;
          this.refreshSelectionVisuals();
        }
      })
      .on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (this.resetModalStep !== 0) return;
        if (!this.isPointerInCollectionViewport(pointer, true)) return;
        this.pressedSlot = {
          tab: 'collection',
          pointerId: pointer.id,
          itemIdx,
          startX: pointer.x,
          startY: pointer.y,
        };
      })
      .on('pointerup', (pointer: Phaser.Input.Pointer) => {
        if (this.resetModalStep !== 0) return;
        if (this.shouldSuppressScrollTap(pointer)) return;
        if (!this.isPointerInCollectionViewport(pointer, true)) return;
        const pressed = this.pressedSlot;
        if (
          !pressed ||
          pressed.tab !== 'collection' ||
          pressed.pointerId !== pointer.id ||
          pressed.itemIdx !== itemIdx
        ) {
          return;
        }
        if (
          Math.hypot(pointer.x - pressed.startX, pointer.y - pressed.startY) >
          TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX
        ) {
          this.pressedSlot = null;
          return;
        }
        this.pressedSlot = null;
        this.focusSection = 'items';
        this.selectedIdx = itemIdx;
        this.ensureSelectedCollectibleVisible(false);
        this.refreshSelectionVisuals();
        if (unlocked) {
          gameAudio.playGem();
          const slotRef = this.collectionSlots[itemIdx];
          if (slotRef?.hydrated) {
            this.tweens.add({
              targets: icon,
              scaleX: slotRef.iconScale * 1.22,
              scaleY: slotRef.iconScale * 1.22,
              duration: 130,
              yoyo: true,
              ease: 'Back.easeOut',
            });
          }
        } else {
          gameAudio.playMove();
        }
      });
    c.add(hit);

    this.collectionSlots[itemIdx] = {
      container: c,
      icon,
      hitZone: hit,
      baseIconY: 0,
      iconScale,
      unlocked,
      hydrated: false,
      item,
      rowIdx,
      localX: cx,
      slotSize: size,
    };
    parentContainer.add(c);
  }

  private getLockedSilhouette(textureKey: string, frameIndex: number): { key: string; scaleMult: number } {
    // Ranked Tower Grade and Skill Trophies share identical cup silhouettes per rank
    // (Squire = 0, Knight = 1, Champion = 2), so reuse 3 shared textures instead of 72!
    let silKey = `sil128_${textureKey}_${frameIndex}`;
    if (textureKey === 'collectibles_grades') {
      const rankIdx = Math.floor(frameIndex / 9);
      silKey = `sil128_trophy_rank_${rankIdx}`;
    } else if (textureKey === 'collectibles_skill_ranks') {
      const rankIdx = Math.floor(frameIndex / 15);
      silKey = `sil128_trophy_rank_${rankIdx}`;
    }

    const tex = this.textures.get(textureKey);
    const frame = tex?.get(frameIndex);
    const srcW = frame?.cutWidth || 512;
    const srcH = frame?.cutHeight || 512;
    const silSize = 128;
    const scaleMult = Math.max(srcW, srcH) / silSize;

    if (this.textures.exists(silKey)) {
      return { key: silKey, scaleMult };
    }

    const sourceImg = frame?.source?.image as CanvasImageSource | undefined;
    if (!frame || !sourceImg) return { key: textureKey, scaleMult: 1 };

    const canvasTex = this.textures.createCanvas(silKey, silSize, silSize);
    if (!canvasTex) return { key: textureKey, scaleMult: 1 };
    const ctx = canvasTex.getContext();
    ctx.clearRect(0, 0, silSize, silSize);
    ctx.drawImage(sourceImg, frame.cutX, frame.cutY, srcW, srcH, 0, 0, silSize, silSize);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#160e09';
    ctx.fillRect(0, 0, silSize, silSize);
    ctx.globalCompositeOperation = 'source-over';
    canvasTex.refresh();
    return { key: silKey, scaleMult };
  }

  private formatEntryMode(entry: LeaderboardEntry, isPortrait: boolean): string {
    if (entry.mode === 'tower') return isPortrait ? 'Tower' : 'Tower Climb';
    if (entry.mode === 'speedrun') return isPortrait ? 'Speed' : 'Speed-Run';
    const floor = SKILL_FLOORS.find((f) => f.id === entry.skillFloor);
    if (floor) {
      return isPortrait ? floor.name.split(' ')[0] : floor.name;
    }
    return isPortrait ? 'Skills' : 'Skill Floor';
  }

  private buildLeaderboardPanel(
    centerX: number,
    topY: number,
    availH: number,
    panelW: number,
    isPortrait: boolean,
    isCompact: boolean,
  ): void {
    this.lbControlBtns = [];
    this.gridRows = isPortrait
      ? [
          [0, 1, 2, 3],
          [4],
        ]
      : [[0, 1, 2, 3, 4]];

    const ctrlH = isPortrait ? 34 : 36;
    const filterRowY = topY + ctrlH / 2 + 2;
    const filterGap = isPortrait ? 5 : 8;
    const titleBtnW = isPortrait ? panelW : Math.min(206, panelW * 0.31);
    const filtersTotalW = isPortrait ? panelW : panelW - titleBtnW - 10;
    const filterBtnW = Math.floor((filtersTotalW - filterGap * (LB_FILTERS.length - 1)) / LB_FILTERS.length);
    const filterStartX = centerX - panelW / 2 + filterBtnW / 2;

    // Mode Filter Pills (indices 0..3)
    LB_FILTERS.forEach((f, idx) => {
      const fx = filterStartX + idx * (filterBtnW + filterGap);
      const isActive = this.lbFilter === f.id;
      const c = this.add.container(fx, filterRowY);

      const glow = this.add.graphics().setName('glow');
      glow.lineStyle(3.5, 0xfff59d, 1);
      glow.strokeRoundedRect(-filterBtnW / 2 - 3, -ctrlH / 2 - 3, filterBtnW + 6, ctrlH + 6, 13);
      glow.setVisible(false);
      c.add(glow);

      const bg = this.add.graphics();
      bg.fillStyle(isActive ? 0x7b1fa2 : 0x4e342e, isActive ? 0.98 : 0.88);
      bg.fillRoundedRect(-filterBtnW / 2, -ctrlH / 2, filterBtnW, ctrlH, 11);
      bg.lineStyle(2.5, isActive ? 0xffd54f : 0x8d6e63, 1);
      bg.strokeRoundedRect(-filterBtnW / 2, -ctrlH / 2, filterBtnW, ctrlH, 11);
      c.add(bg);

      const lbl = this.add
        .text(0, 0, isPortrait ? f.shortLabel : f.label, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '13px' : '14px',
          color: isActive ? '#fff8e1' : '#e0c9b0',
        })
        .setOrigin(0.5);
      if (lbl.width > filterBtnW - 10) lbl.setScale((filterBtnW - 10) / lbl.width);
      c.add(lbl);

      c.add(
        this.add
          .zone(0, 0, Math.max(filterBtnW, 44), Math.max(ctrlH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerover', (pointer: Phaser.Input.Pointer) => {
            if (this.isTouchOrDraggingPointer(pointer)) return;
            this.focusSection = 'lb_controls';
            this.lbControlIdx = idx;
            this.refreshSelectionVisuals();
          })
          .on('pointerdown', () => {
            this.focusSection = 'lb_controls';
            this.lbControlIdx = idx;
            this.activateLeaderboardControl(idx);
          }),
      );

      this.lbControlBtns[idx] = c;
      this.uiRoot.add(c);
    });

    // Decoupled Leaderboard Name Filter Pill (index 4) — filters displayed runs without changing active hero name
    const titleY = isPortrait ? filterRowY + ctrlH + 8 : filterRowY;
    const titleX = isPortrait ? centerX : centerX + panelW / 2 - titleBtnW / 2;
    const titleC = this.add.container(titleX, titleY);

    const tGlow = this.add.graphics().setName('glow');
    tGlow.lineStyle(3.5, 0xfff59d, 1);
    tGlow.strokeRoundedRect(-titleBtnW / 2 - 3, -ctrlH / 2 - 3, titleBtnW + 6, ctrlH + 6, 13);
    tGlow.setVisible(false);
    titleC.add(tGlow);

    const isNameFiltered = this.lbNameFilter !== 'all';
    const tBg = this.add.graphics();
    tBg.fillStyle(isNameFiltered ? 0x00695c : 0x284b52, 0.96);
    tBg.fillRoundedRect(-titleBtnW / 2, -ctrlH / 2, titleBtnW, ctrlH, 11);
    tBg.lineStyle(2.5, isNameFiltered ? 0xffd54f : 0x4dd0e1, 1);
    tBg.strokeRoundedRect(-titleBtnW / 2, -ctrlH / 2, titleBtnW, ctrlH, 11);
    titleC.add(tBg);

    const filterLabelText = isNameFiltered
      ? `🔍 Show: ${this.lbNameFilter} ↻`
      : '🔍 Show: All Names ↻';
    const titleLbl = this.add
      .text(0, 0, filterLabelText, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '13.5px' : '14px',
        color: '#e0f7fa',
      })
      .setOrigin(0.5);
    if (titleLbl.width > titleBtnW - 14) titleLbl.setScale((titleBtnW - 14) / titleLbl.width);
    titleC.add(titleLbl);

    titleC.add(
      this.add
        .zone(0, 0, Math.max(titleBtnW, 44), Math.max(ctrlH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerover', (pointer: Phaser.Input.Pointer) => {
          if (this.isTouchOrDraggingPointer(pointer)) return;
          this.focusSection = 'lb_controls';
          this.lbControlIdx = 4;
          this.refreshSelectionVisuals();
        })
        .on('pointerdown', () => {
          this.focusSection = 'lb_controls';
          this.lbControlIdx = 4;
          this.activateLeaderboardControl(4);
        }),
    );

    this.lbControlBtns[4] = titleC;
    this.uiRoot.add(titleC);

    // --- PARCHMENT SCOREBOARD CARD + RESET PROGRESS BUTTON ---
    const resetBarH = 42;
    const tableTop = titleY + ctrlH / 2 + 10;
    const tableH = Math.max(130, topY + availH - tableTop - resetBarH - 8);
    const leftX = centerX - panelW / 2;

    const board = this.add.graphics();
    board.fillStyle(0x2d1a0d, 0.35);
    board.fillRoundedRect(leftX + 4, tableTop + 5, panelW, tableH, 18);
    board.fillStyle(0xfff7e2, 0.96);
    board.fillRoundedRect(leftX, tableTop, panelW, tableH, 18);
    board.fillStyle(0x6d3b14, 1);
    board.fillRoundedRect(leftX, tableTop, panelW, 34, { tl: 18, tr: 18, bl: 0, br: 0 });
    board.lineStyle(3.5, 0x6d3b14, 1);
    board.strokeRoundedRect(leftX, tableTop, panelW, tableH, 18);
    this.uiRoot.add(board);

    // Golden focus border around scoreboard when 'lb_list' section is active
    this.lbTableFocusBorder = this.add.graphics().setDepth(24);
    this.lbTableFocusBorder.lineStyle(4, 0xfff59d, 1);
    this.lbTableFocusBorder.strokeRoundedRect(leftX - 3, tableTop - 3, panelW + 6, tableH + 6, 20);
    this.lbTableFocusBorder.setVisible(false);

    // Reset All Progress button below the scoreboard (requires double confirmation!)
    const resetBtnW = isPortrait ? Math.min(260, panelW) : 268;
    const resetBtnH = 38;
    const resetBtnY = tableTop + tableH + 8 + resetBtnH / 2;
    const resetBtnC = this.add.container(centerX, resetBtnY);

    const resetGlow = this.add.graphics().setName('glow');
    resetGlow.lineStyle(4, 0xfff59d, 1);
    resetGlow.strokeRoundedRect(-resetBtnW / 2 - 4, -resetBtnH / 2 - 4, resetBtnW + 8, resetBtnH + 8, 14);
    resetGlow.setVisible(false);
    resetBtnC.add(resetGlow);

    const resetBg = this.add.graphics();
    resetBg.fillStyle(0x8e2424, 0.95);
    resetBg.fillRoundedRect(-resetBtnW / 2, -resetBtnH / 2, resetBtnW, resetBtnH, 12);
    resetBg.lineStyle(2.5, 0xffab91, 1);
    resetBg.strokeRoundedRect(-resetBtnW / 2, -resetBtnH / 2, resetBtnW, resetBtnH, 12);
    resetBtnC.add(resetBg);
    resetBtnC.add(
      this.add
        .text(0, 0, '🗑️ Reset Leaderboard, Shop & Stars', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '13px' : '14px',
          color: '#fff8e1',
          stroke: '#4a1010',
          strokeThickness: 2.5,
        })
        .setOrigin(0.5),
    );
    resetBtnC.add(
      this.add
        .zone(0, 0, Math.max(resetBtnW, 44), Math.max(resetBtnH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerover', (pointer: Phaser.Input.Pointer) => {
          if (this.isTouchOrDraggingPointer(pointer)) return;
          this.focusSection = 'lb_reset';
          this.refreshSelectionVisuals();
        })
        .on('pointerdown', () => {
          this.focusSection = 'lb_reset';
          gameAudio.playMove();
          this.showResetConfirmModal(1);
        }),
    );
    this.resetBtnContainer = resetBtnC;
    this.uiRoot.add(resetBtnC);

    // Column layout (reserve slim right margin for scrollbar when scrollable)
    const rightPad = 18;
    const colRankX = leftX + (isPortrait ? 24 : 34);
    const colKnightX = leftX + (isPortrait ? 52 : 76);
    const colModeX = leftX + panelW * (isPortrait ? 0.44 : 0.36);
    const colGemsX = leftX + panelW * (isPortrait ? 0.68 : 0.59);
    const colRoomsX = leftX + panelW * (isPortrait ? 0.85 : 0.72);
    const colStreakX = leftX + panelW * 0.825;
    const colDateX = leftX + panelW - rightPad;

    const hdrY = tableTop + 17;
    const hdrStyle = {
      fontFamily: '"Lilita One", sans-serif',
      fontSize: isPortrait ? '12.5px' : '14px',
      color: '#fff4c2',
    };

    this.uiRoot.add(this.add.text(colRankX, hdrY, '#', hdrStyle).setOrigin(0.5));
    this.uiRoot.add(this.add.text(colKnightX, hdrY, 'Knight', hdrStyle).setOrigin(0, 0.5));
    this.uiRoot.add(this.add.text(colModeX, hdrY, 'Mode', hdrStyle).setOrigin(0, 0.5));
    this.uiRoot.add(this.add.text(colGemsX, hdrY, '★ Gems', hdrStyle).setOrigin(0.5));
    this.uiRoot.add(this.add.text(colRoomsX, hdrY, isPortrait ? 'Solved' : 'Rooms', hdrStyle).setOrigin(0.5));
    if (!isPortrait) {
      this.uiRoot.add(this.add.text(colStreakX, hdrY, 'Streak', hdrStyle).setOrigin(0.5));
      this.uiRoot.add(this.add.text(colDateX, hdrY, 'Date', hdrStyle).setOrigin(1, 0.5));
    }

    this.lbVisibleRows = isCompact ? 5 : 6;
    this.lbAllEntries = getLeaderboardEntries(this.lbFilter, 50, this.lbNameFilter);
    if (this.lbSelectedRow >= this.lbAllEntries.length) {
      this.lbSelectedRow = Math.max(0, this.lbAllEntries.length - 1);
    }
    this.clampLeaderboardScroll();

    this.lbTableLayout = {
      leftX,
      tableTop,
      panelW,
      tableH,
      isPortrait,
      colRankX,
      colKnightX,
      colModeX,
      colGemsX,
      colRoomsX,
      colStreakX,
      colDateX,
    };

    // Scroll indicator badge in bottom-right of Reset row
    this.lbScrollInfoText = this.add
      .text(leftX + panelW - 8, resetBtnY, '', {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isPortrait ? '11px' : '12.5px',
        color: '#ffe082',
        stroke: '#3e2723',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5)
      .setDepth(23);
    this.uiRoot.add(this.lbScrollInfoText);

    // Interactive wheel zone over the scoreboard body for scrolling
    const tableWheelZone = this.add
      .zone(centerX, tableTop + 34 + (tableH - 34) / 2, panelW, Math.max(44, tableH - 34))
      .setInteractive()
      .setDepth(21);
    tableWheelZone.on(
      'wheel',
      (_pointer: Phaser.Input.Pointer, _dx: number, deltaY: number) => {
        if (this.lbAllEntries.length === 0) return;
        const dir = deltaY > 0 ? 1 : -1;
        this.focusSection = 'lb_list';
        this.scrollLeaderboardSelection(dir);
      },
    );
    this.uiRoot.add(tableWheelZone);

    this.lbListLayer = this.add.container(0, 0).setDepth(22);
    this.renderLeaderboardRows();
  }

  private clampLeaderboardScroll(): void {
    const total = this.lbAllEntries.length;
    if (total === 0) {
      this.lbSelectedRow = 0;
      this.lbScrollOffset = 0;
      return;
    }
    this.lbSelectedRow = Phaser.Math.Clamp(this.lbSelectedRow, 0, total - 1);
    const maxOffset = Math.max(0, total - this.lbVisibleRows);
    if (this.lbSelectedRow < this.lbScrollOffset) {
      this.lbScrollOffset = this.lbSelectedRow;
    } else if (this.lbSelectedRow >= this.lbScrollOffset + this.lbVisibleRows) {
      this.lbScrollOffset = this.lbSelectedRow - this.lbVisibleRows + 1;
    }
    this.lbScrollOffset = Phaser.Math.Clamp(this.lbScrollOffset, 0, maxOffset);
  }

  private scrollLeaderboardSelection(delta: number): void {
    if (this.lbAllEntries.length === 0) return;
    const prev = this.lbSelectedRow;
    this.lbSelectedRow = Phaser.Math.Clamp(this.lbSelectedRow + delta, 0, this.lbAllEntries.length - 1);
    this.clampLeaderboardScroll();
    if (this.lbSelectedRow !== prev) {
      gameAudio.playMove();
    }
    this.renderLeaderboardRows();
    this.pushState();
  }

  private renderLeaderboardRows(): void {
    if (!this.lbListLayer || !this.lbTableLayout) return;
    this.lbListLayer.removeAll(true);

    const {
      leftX,
      tableTop,
      panelW,
      tableH,
      isPortrait,
      colRankX,
      colKnightX,
      colModeX,
      colGemsX,
      colRoomsX,
      colStreakX,
      colDateX,
    } = this.lbTableLayout;
    const centerX = leftX + panelW / 2;
    const lb = getLeaderboard();
    const total = this.lbAllEntries.length;
    const listFocused = this.focusSection === 'lb_list';

    if (this.lbScrollInfoText) {
      if (total === 0) {
        this.lbScrollInfoText.setText('');
      } else {
        const upArrow = this.lbScrollOffset > 0 ? '▲ ' : '';
        const downArrow = this.lbScrollOffset + this.lbVisibleRows < total ? ' ▼' : '';
        const label = listFocused
          ? `${upArrow}Row ${this.lbSelectedRow + 1}/${total}${downArrow}`
          : total > this.lbVisibleRows
            ? `${upArrow}${this.lbScrollOffset + 1}–${Math.min(total, this.lbScrollOffset + this.lbVisibleRows)}/${total}${downArrow}`
            : `${total} ${total === 1 ? 'Run' : 'Runs'}`;
        this.lbScrollInfoText.setText(isPortrait ? '' : label);
      }
    }

    if (total === 0) {
      const emptyY = tableTop + 34 + (tableH - 34) / 2;
      const emptyTitle =
        this.lbNameFilter !== 'all'
          ? `🔍 No Records for ${this.lbNameFilter}`
          : '🏅 No Single-Run Records Yet!';
      const emptyBody =
        this.lbNameFilter !== 'all'
          ? 'Switch the Show filter back to All Names,\nor choose this hero in Theme & complete a quest!'
          : 'Complete a Tower Climb, Skill Floor, or Speed-Run quest\nto earn Starry Gems and claim the #1 spot!';
      this.lbListLayer.add(
        this.add
          .text(centerX, emptyY - 14, emptyTitle, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isPortrait ? '19px' : '24px',
            color: '#6d3b14',
          })
          .setOrigin(0.5),
      );
      this.lbListLayer.add(
        this.add
          .text(centerX, emptyY + 18, emptyBody, {
            fontFamily: '"Varela Round", sans-serif',
            fontSize: isPortrait ? '13px' : '15px',
            color: '#795548',
            align: 'center',
            wordWrap: { width: panelW - 36 },
          })
          .setOrigin(0.5),
      );
      return;
    }

    const bodyTop = tableTop + 40;
    const bodyH = tableH - 48;
    const rowH = Math.min(46, Math.floor(bodyH / Math.max(1, this.lbVisibleRows)));
    const hasScroll = total > this.lbVisibleRows;
    const rowW = panelW - (hasScroll ? 24 : 16);

    const visibleSlice = this.lbAllEntries.slice(
      this.lbScrollOffset,
      this.lbScrollOffset + this.lbVisibleRows,
    );

    visibleSlice.forEach((entry, visIdx) => {
      const globalIdx = this.lbScrollOffset + visIdx;
      const ry = bodyTop + visIdx * rowH + rowH / 2;
      const isLatest = entry.id === lb.lastRunId;
      const isFocusedRow = listFocused && globalIdx === this.lbSelectedRow;

      const rowBg = this.add.graphics();
      const fillCol = isFocusedRow
        ? 0xfff59d
        : isLatest
          ? 0xffe082
          : globalIdx === 0
            ? 0xfff3c4
            : globalIdx % 2 === 0
              ? 0xfffaf0
              : 0xf6ebd4;
      rowBg.fillStyle(fillCol, isFocusedRow ? 0.99 : isLatest ? 0.95 : 0.9);
      rowBg.fillRoundedRect(leftX + 8, ry - rowH / 2 + 2, rowW, rowH - 4, 10);
      if (isFocusedRow) {
        rowBg.lineStyle(3, 0xe65100, 1);
        rowBg.strokeRoundedRect(leftX + 8, ry - rowH / 2 + 2, rowW, rowH - 4, 10);
      } else if (isLatest || globalIdx === 0) {
        rowBg.lineStyle(2, isLatest ? 0xe65100 : 0xd49b27, 1);
        rowBg.strokeRoundedRect(leftX + 8, ry - rowH / 2 + 2, rowW, rowH - 4, 10);
      }
      this.lbListLayer!.add(rowBg);

      if (isFocusedRow) {
        this.lbListLayer!.add(
          this.add
            .text(leftX + 14, ry, '▶', {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '12px',
              color: '#bf360c',
            })
            .setOrigin(0, 0.5),
        );
      }

      const rankLabel =
        globalIdx === 0 ? '🥇' : globalIdx === 1 ? '🥈' : globalIdx === 2 ? '🥉' : `#${globalIdx + 1}`;
      this.lbListLayer!.add(
        this.add
          .text(colRankX + (isFocusedRow ? 4 : 0), ry, rankLabel, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: globalIdx < 3 ? (isPortrait ? '16px' : '19px') : '15px',
            color: '#5d4037',
          })
          .setOrigin(0.5),
      );

      const nameStr = isLatest ? `${entry.knightTitle} ★` : entry.knightTitle;
      const nameObj = this.add
        .text(colKnightX, ry, nameStr, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '13px' : '15.5px',
          color: isLatest || isFocusedRow ? '#bf360c' : '#4a2c18',
        })
        .setOrigin(0, 0.5);
      const maxNameW = colModeX - colKnightX - 8;
      if (nameObj.width > maxNameW) nameObj.setScale(maxNameW / nameObj.width);
      this.lbListLayer!.add(nameObj);

      const modeObj = this.add
        .text(colModeX, ry, this.formatEntryMode(entry, isPortrait), {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: isPortrait ? '12px' : '14px',
          color: '#5d4037',
        })
        .setOrigin(0, 0.5);
      const maxModeW = colGemsX - colModeX - 24;
      if (modeObj.width > maxModeW) modeObj.setScale(maxModeW / modeObj.width);
      this.lbListLayer!.add(modeObj);

      this.lbListLayer!.add(
        this.add
          .text(colGemsX, ry, `★ ${entry.gemsEarned}`, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isPortrait ? '13.5px' : '16px',
            color: '#d84315',
          })
          .setOrigin(0.5),
      );

      this.lbListLayer!.add(
        this.add
          .text(colRoomsX, ry, `${entry.solvedCount}`, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isPortrait ? '13px' : '15px',
            color: '#2e7d32',
          })
          .setOrigin(0.5),
      );

      if (!isPortrait) {
        this.lbListLayer!.add(
          this.add
            .text(colStreakX, ry, `${entry.bestStreak}x`, {
              fontFamily: '"Lilita One", sans-serif',
              fontSize: '15px',
              color: '#6a1b9a',
            })
            .setOrigin(0.5),
        );

        this.lbListLayer!.add(
          this.add
            .text(colDateX, ry, entry.dateLabel, {
              fontFamily: '"Varela Round", sans-serif',
              fontSize: '13px',
              color: '#795548',
            })
            .setOrigin(1, 0.5),
        );
      }

      // Clickable row selects it & focuses list on actual tap (not after scroll drag)
      const rowZone = this.add
        .zone(leftX + 8 + rowW / 2, ry, rowW, Math.max(rowH - 2, 28))
        .setInteractive({ useHandCursor: true })
        .on('pointerup', (pointer: Phaser.Input.Pointer) => {
          if (this.shouldSuppressScrollTap(pointer)) return;
          if (pointer.y < tableTop + 34 || pointer.y > tableTop + tableH) return;
          this.focusSection = 'lb_list';
          this.lbSelectedRow = globalIdx;
          gameAudio.playMove();
          this.refreshSelectionVisuals();
        });
      this.lbListLayer!.add(rowZone);
    });

    // Visual scrollbar track + thumb on the right edge when more entries exist
    if (hasScroll) {
      const trackX = leftX + panelW - 11;
      const trackY = bodyTop + 2;
      const trackH = Math.max(36, this.lbVisibleRows * rowH - 6);
      const trackW = 6;
      const thumbRatio = this.lbVisibleRows / total;
      const thumbH = Math.max(22, Math.round(trackH * thumbRatio));
      const maxOffset = Math.max(1, total - this.lbVisibleRows);
      const thumbY = trackY + Math.round(((trackH - thumbH) * this.lbScrollOffset) / maxOffset);

      const sb = this.add.graphics();
      sb.fillStyle(0xd7ccc8, 0.85);
      sb.fillRoundedRect(trackX, trackY, trackW, trackH, 3);
      sb.fillStyle(listFocused ? 0xe65100 : 0x8d5524, 0.95);
      sb.fillRoundedRect(trackX, thumbY, trackW, thumbH, 3);
      this.lbListLayer.add(sb);
    }
  }

  private activateLeaderboardControl(idx: number): void {
    if (idx >= 0 && idx < LB_FILTERS.length) {
      const nextFilter = LB_FILTERS[idx].id;
      if (this.lbFilter !== nextFilter) {
        gameAudio.playConfirm();
        this.lbFilter = nextFilter;
        this.lbSelectedRow = 0;
        this.lbScrollOffset = 0;
        this.buildSceneVisuals();
        this.pushState();
      } else {
        gameAudio.playMove();
      }
      return;
    }
    if (idx === LB_FILTERS.length) {
      // Cycle leaderboard display name filter: 'all' -> KNIGHT_TITLES[0] -> ... -> 'all'
      // Does NOT change the active hero name (which is chosen in the Theme page).
      const options: ('all' | string)[] = ['all', ...KNIGHT_TITLES];
      const curIdx = options.indexOf(this.lbNameFilter);
      this.lbNameFilter = options[(curIdx + 1) % options.length];
      this.lbSelectedRow = 0;
      this.lbScrollOffset = 0;
      gameAudio.playConfirm();
      this.buildSceneVisuals();
      this.pushState();
    }
  }

  private renderDetailPlaque(): void {
    this.detailLayer.removeAll(true);
    const rect = this.detailLayer.getData('rect') as
      | { cx: number; cy: number; w: number; h: number; isPortrait: boolean; showSideKnight: boolean }
      | undefined;
    if (!rect) return;

    const { cx, cy, w, h, isPortrait, showSideKnight } = rect;
    const bg = this.add.graphics();
    bg.fillStyle(0xfff7e2, 0.96);
    bg.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 18);
    bg.lineStyle(4, 0x6d3b14, 1);
    bg.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 18);
    this.detailLayer.add(bg);

    if (this.focusSection === 'top_tabs') {
      const tabDescriptions = [
        '🏆 Collection Tab — Admire your unlocked Keepsakes, Tower Grades & Skill Trophies! (SPACE)',
        '🐾 Pet & Trinket Shop — Adopt adorable Storybook Pets & floating Trinkets for all 6 Heroes! (SPACE)',
        '🏅 Single-Run Records — View & scroll your top single-run gem & streak records! (SPACE)',
        '✨ Sticker Album — Decorate storybook pages with your unlocked & Mastery stickers! (SPACE)',
      ];
      this.detailLayer.add(
        this.add
          .text(cx, cy, tabDescriptions[this.topTabFocusIdx] ?? tabDescriptions[0], {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isPortrait ? '15px' : '19px',
            color: '#5d4037',
            align: 'center',
            wordWrap: { width: w - 36 },
          })
          .setOrigin(0.5),
      );
      return;
    }

    if (this.focusSection === 'sub_tabs' && this.activeTab === 'collection') {
      const grp = COLLECTION_GROUPS[this.subTabFocusIdx] ?? COLLECTION_GROUPS[0];
      const activeTag = this.collectionGroup === grp.id ? ' (Active · ↓ or TAB to browse)' : ' (SPACE to open)';
      this.detailLayer.add(
        this.add
          .text(cx, cy, `${grp.label} — ${grp.desc}${activeTag}`, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isPortrait ? '15px' : '18.5px',
            color: '#5d4037',
            align: 'center',
            wordWrap: { width: w - 36 },
          })
          .setOrigin(0.5),
      );
      return;
    }

    if (this.activeTab === 'shop' && this.selectedIdx >= 0 && this.selectedIdx < COSMETICS.length) {
      this.renderShopDetail(cx, cy, w, h, isPortrait, showSideKnight);
      return;
    }

    if (this.activeTab !== 'collection') return;

    // Collection detail
    const item = COLLECTIBLES[this.selectedIdx];
    if (!item) return;
    const unlocked = getSave().collectibles.includes(item.id);
    const isPerfect = unlocked && isCollectiblePerfect(item.id);
    const compactPlaque = !isPortrait && h <= 84;
    const iconX = cx - w / 2 + (isPortrait ? 44 : compactPlaque ? 48 : 58);
    const previewSize = isPortrait ? 60 : Math.min(72, Math.max(46, h - 22));

    if (isPerfect) {
      const detailFrame = createPerfectGoldFrame(this, iconX, cy, previewSize, 13, 0, false);
      this.detailLayer.add(detailFrame);
    }

    const { originY, scale: previewScale } = this.getCollectibleDisplayMetrics(
      item.textureKey,
      previewSize,
      isPerfect ? 0.78 : 0.88,
    );
    let preview: Phaser.GameObjects.Image;
    if (!this.isCollectibleTextureReady(item)) {
      preview = this.add
        .image(iconX, cy, 'star_gem')
        .setOrigin(0.5, 0.5)
        .setScale((previewSize * 0.36) / 256)
        .setTint(unlocked ? 0xffd54f : 0x2a180d)
        .setAlpha(unlocked ? 0.3 : 0.18);
    } else if (unlocked) {
      preview = this.add.image(iconX, cy, item.textureKey, item.frame).setOrigin(0.5, originY).setScale(previewScale);
    } else {
      const sil = this.getLockedSilhouette(item.textureKey, item.frame);
      preview = this.add
        .image(iconX, cy, sil.key)
        .setOrigin(0.5, originY)
        .setScale(previewScale * sil.scaleMult)
        .setAlpha(0.48);
    }
    this.detailLayer.add(preview);

    if (isPerfect) {
      const detailSparkles = createPerfectGoldSparkles(this, iconX, cy, previewSize, 0);
      this.detailLayer.add(detailSparkles);
    }

    const textX = iconX + (isPortrait ? 42 : compactPlaque ? 46 : 56);
    const maxTextW = cx + w / 2 - textX - 18;

    const count = unlocked ? getCollectibleCount(item.id) : 0;
    const titleStr = unlocked ? item.name : `Locked ${item.categoryLabel}`;
    const statusStr = unlocked
      ? isPerfect
        ? `★ 100% PERFECT · ×${count}`
        : count > 1
          ? `★ COLLECTED ×${count}`
          : '★ COLLECTED ×1'
      : '🔒 LOCKED';
    const badgeColor = unlocked ? (isPerfect ? 0xe68a00 : 0x43a047) : 0x8d6e63;
    const badgeW = isPerfect ? (isPortrait ? 124 : 154) : isPortrait ? 86 : 104;
    const titleYOffset = isPortrait ? 24 : compactPlaque ? 15 : 20;
    const titleObj = this.add
      .text(textX, cy - titleYOffset, titleStr, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '18px' : compactPlaque ? '19px' : '23px',
        color: unlocked ? '#4a2c18' : '#795548',
      })
      .setOrigin(0, 0.5);
    if (titleObj.width > maxTextW - badgeW - 10) {
      titleObj.setScale((maxTextW - badgeW - 10) / titleObj.width);
    }
    this.detailLayer.add(titleObj);

    const badgeH = compactPlaque ? 22 : 24;
    const badgeX = cx + w / 2 - 14 - badgeW / 2;
    const badgeY = cy - titleYOffset;
    const badgeG = this.add.graphics();
    badgeG.fillStyle(badgeColor, 1);
    badgeG.fillRoundedRect(badgeX - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 10);
    if (isPerfect) {
      badgeG.lineStyle(2, 0xfff59d, 1);
      badgeG.strokeRoundedRect(badgeX - badgeW / 2, badgeY - badgeH / 2, badgeW, badgeH, 10);
    }
    this.detailLayer.add(badgeG);
    const statusTxt = this.add
      .text(badgeX, badgeY, statusStr, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '11px' : compactPlaque ? '12px' : '13px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    if (statusTxt.width > badgeW - 10) {
      statusTxt.setScale((badgeW - 10) / statusTxt.width);
    }
    this.detailLayer.add(statusTxt);

    const bodyStr = unlocked ? item.description : `Hint: ${item.hint}`;
    this.detailLayer.add(
      this.add
        .text(textX, cy + (isPortrait ? 14 : compactPlaque ? 13 : 15), bodyStr, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: isPortrait ? '13px' : compactPlaque ? '13.5px' : '15.5px',
          color: unlocked ? '#5d4037' : '#8d4c1c',
          wordWrap: { width: maxTextW },
        })
        .setOrigin(0, 0.5),
    );
  }

  private renderShopDetail(
    cx: number,
    cy: number,
    w: number,
    h: number,
    isPortrait: boolean,
    showSideKnight: boolean,
  ): void {
    const item = COSMETICS[this.selectedIdx];
    if (!item) return;
    const save = getSave();
    const owned = save.unlockedCosmetics.includes(item.id);
    const worn = save.equippedCosmetics.trinket === item.id;
    const canAfford = save.totalGems >= item.cost;

    // On portrait/narrow screens where the side knight isn't shown, show a live mini animated hero + pet preview inside the plaque!
    const leftX = cx - w / 2 + (isPortrait ? 42 : 52);
    if (!showSideKnight) {
      const miniKnight = createStyledKnightSprite(
        this,
        leftX,
        cy + h / 2 - 10,
        'knight_idle',
        this.getPreviewOutfit(),
      );
      miniKnight.setScale(isPortrait ? 0.42 : 0.46);
      this.detailLayer.add(miniKnight);
    } else {
      const icon = this.add
        .image(leftX, cy, getCosmeticIconKey(item.id))
        .setScale(0.58);
      this.detailLayer.add(icon);
    }

    const actionW = isPortrait ? 116 : 168;
    const actionH = 44;
    const actionX = cx + w / 2 - 12 - actionW / 2;
    const textX = leftX + (isPortrait ? 38 : 48);
    const maxTextW = actionX - actionW / 2 - textX - 10;

    const titleObj = this.add
      .text(textX, cy - (isPortrait ? 22 : 18), item.name, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '17px' : '22px',
        color: '#4a2c18',
      })
      .setOrigin(0, 0.5);
    if (titleObj.width > maxTextW) titleObj.setScale(maxTextW / titleObj.width);
    this.detailLayer.add(titleObj);

    const descObj = this.add
      .text(textX, cy + (isPortrait ? 14 : 15), item.description, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isPortrait ? '12px' : '14.5px',
        color: '#5d4037',
        wordWrap: { width: Math.max(90, maxTextW) },
      })
      .setOrigin(0, 0.5);
    this.detailLayer.add(descObj);

    // Interactive Adopt / Buy / Equip / Active button
    const buyVerb = item.shelf === 'trinkets' ? 'Buy' : 'Adopt';
    const btnColor = worn ? 0x66bb6a : owned ? 0xffa726 : canAfford ? 0x26a69a : 0x9e9e9e;
    const btnBorder = worn ? 0x2e7d32 : owned ? 0x8d4c1c : canAfford ? 0x00695c : 0x616161;
    const btnLabel = worn
      ? '✓ Active'
      : owned
        ? isPortrait
          ? 'Equip'
          : 'Equip (SPACE)'
        : canAfford
          ? isPortrait
            ? `${buyVerb} ★${item.cost}`
            : `${buyVerb} ★${item.cost} (SPACE)`
          : `Need ★${item.cost}`;

    const btnG = this.add.graphics();
    btnG.fillStyle(btnColor, 1);
    btnG.fillRoundedRect(actionX - actionW / 2, cy - actionH / 2, actionW, actionH, 13);
    btnG.lineStyle(3, btnBorder, 1);
    btnG.strokeRoundedRect(actionX - actionW / 2, cy - actionH / 2, actionW, actionH, 13);
    this.detailLayer.add(btnG);

    const btnTxt = this.add
      .text(actionX, cy, btnLabel, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '14px' : '16px',
        color: '#ffffff',
        stroke: '#3e2723',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    if (btnTxt.width > actionW - 12) btnTxt.setScale((actionW - 12) / btnTxt.width);
    this.detailLayer.add(btnTxt);

    this.detailLayer.add(
      this.add
        .zone(actionX, cy, Math.max(actionW, 44), Math.max(actionH, 44))
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.activateShopItem(this.selectedIdx)),
    );
  }

  private bindInput(): void {
    this.input.keyboard?.on('keydown-LEFT', () => this.moveHorizontal(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.moveHorizontal(1));
    this.input.keyboard?.on('keydown-A', () => {
      if (this.resetModalStep !== 0) this.moveHorizontal(-1);
    });
    this.input.keyboard?.on('keydown-D', () => {
      if (this.resetModalStep !== 0) this.moveHorizontal(1);
    });
    this.input.keyboard?.on('keydown-UP', () => this.moveVertical(-1));
    this.input.keyboard?.on('keydown-DOWN', () => this.moveVertical(1));
    this.input.keyboard?.on('keydown-PAGE_UP', () => {
      if (this.resetModalStep !== 0) return;
      if (this.activeTab === 'leaderboard' && this.lbAllEntries.length > 0) {
        this.focusSection = 'lb_list';
        this.scrollLeaderboardSelection(-this.lbVisibleRows);
        this.refreshSelectionVisuals();
      }
    });
    this.input.keyboard?.on('keydown-PAGE_DOWN', () => {
      if (this.resetModalStep !== 0) return;
      if (this.activeTab === 'leaderboard' && this.lbAllEntries.length > 0) {
        this.focusSection = 'lb_list';
        this.scrollLeaderboardSelection(this.lbVisibleRows);
        this.refreshSelectionVisuals();
      }
    });
    this.input.keyboard?.on('keydown-TAB', (ev: KeyboardEvent) => {
      ev.preventDefault();
      if (this.resetModalStep !== 0) {
        gameAudio.playMove();
        this.resetModalBtnIdx = this.resetModalBtnIdx === 0 ? 1 : 0;
        this.refreshResetModalVisuals();
        return;
      }
      const sections = this.getSectionOrder();
      const curIdx = sections.indexOf(this.focusSection);
      const step = ev.shiftKey ? -1 : 1;
      const nextIdx =
        curIdx === -1 ? 0 : (curIdx + step + sections.length) % sections.length;
      this.focusSection = sections[nextIdx];
      if (this.activeTab === 'collection' && this.focusSection === 'items') {
        this.ensureSelectedCollectibleVisible(false);
      } else if (this.activeTab === 'shop' && this.focusSection === 'items') {
        this.ensureSelectedShopSlotVisible(false);
      }
      gameAudio.playMove();
      this.refreshSelectionVisuals();
      this.pushState();
    });
    this.input.keyboard?.on('keydown-Q', () => {
      if (this.resetModalStep === 0) this.switchTab('collection');
    });
    this.input.keyboard?.on('keydown-E', () => {
      if (this.resetModalStep === 0) this.switchTab('shop');
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.resetModalStep !== 0) {
        gameAudio.playMove();
        this.closeResetConfirmModal();
        return;
      }
      this.goBack();
    });
    this.input.keyboard?.on('keydown-SPACE', (ev: KeyboardEvent) => {
      ev.preventDefault();
      this.handleConfirm();
    });
    this.input.keyboard?.on('keydown-ENTER', (ev: KeyboardEvent) => {
      ev.preventDefault();
      this.handleConfirm();
    });

    // Collection shelf, Pet Shop, & Records list pointer drag scrolling
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.resetModalStep !== 0) return;
      if (this.activeTab === 'collection') {
        const vp = this.collectionViewport;
        if (!vp || !this.isPointerInCollectionViewport(pointer, false)) return;
        const rowIdx = this.findCollectionRowAtY(pointer.y);
        this.dragState = {
          active: true,
          pointerId: pointer.id,
          startX: pointer.x,
          startY: pointer.y,
          lastX: pointer.x,
          lastY: pointer.y,
          totalTravel: 0,
          axis: 'none',
          rowIdx,
          moved: false,
          velocityX: 0,
          velocityY: 0,
          lastTime: this.time.now,
        };
      } else if (this.activeTab === 'shop' && this.shopViewport && this.shopViewport.maxScrollY > 0) {
        const vp = this.shopViewport;
        if (
          pointer.x >= vp.trackX - 8 &&
          pointer.x <= vp.trackX + vp.trackW + 10 &&
          pointer.y >= vp.trackY - 4 &&
          pointer.y <= vp.trackY + vp.trackH + 4
        ) {
          const ratio = Phaser.Math.Clamp((pointer.y - vp.trackY) / Math.max(1, vp.trackH), 0, 1);
          vp.targetScrollY = ratio * vp.maxScrollY;
          vp.scrollY = vp.targetScrollY;
          this.updateShopScrollVisuals();
          this.shopDragState = {
            active: true,
            kind: 'thumb',
            pointerId: pointer.id,
            startX: pointer.x,
            startY: pointer.y,
            lastX: pointer.x,
            lastY: pointer.y,
            startScrollY: vp.scrollY,
            totalTravel: TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX + 1,
            moved: true,
            velocityY: 0,
            lastTime: this.time.now,
          };
          return;
        }
        if (
          pointer.x >= vp.left &&
          pointer.x <= vp.left + vp.width + 16 &&
          pointer.y >= vp.top &&
          pointer.y <= vp.top + vp.height
        ) {
          this.shopDragState = {
            active: true,
            kind: 'content',
            pointerId: pointer.id,
            startX: pointer.x,
            startY: pointer.y,
            lastX: pointer.x,
            lastY: pointer.y,
            startScrollY: vp.scrollY,
            totalTravel: 0,
            moved: false,
            velocityY: 0,
            lastTime: this.time.now,
          };
        }
      } else if (this.activeTab === 'leaderboard' && this.lbTableLayout && this.lbAllEntries.length > 0) {
        const { leftX, tableTop, panelW, tableH } = this.lbTableLayout;
        if (
          pointer.x >= leftX &&
          pointer.x <= leftX + panelW &&
          pointer.y >= tableTop + 34 &&
          pointer.y <= tableTop + tableH
        ) {
          this.lbDragState = {
            active: true,
            pointerId: pointer.id,
            startX: pointer.x,
            startY: pointer.y,
            lastX: pointer.x,
            lastY: pointer.y,
            totalTravel: 0,
            accumY: 0,
            moved: false,
          };
        }
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;

      // Cancel pending shelf slot tap as soon as the pointer moves past the drag threshold
      if (this.pressedSlot && pointer.id === this.pressedSlot.pointerId) {
        const pressDist = Math.hypot(
          pointer.x - this.pressedSlot.startX,
          pointer.y - this.pressedSlot.startY,
        );
        if (pressDist > TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX) {
          this.pressedSlot = null;
          this.suppressSlotTapUntil = Math.max(this.suppressSlotTapUntil, this.time.now + 130);
        }
      }

      // Pet & Trinket Shop vertical drag scrolling
      const shopDs = this.shopDragState;
      const shopVp = this.shopViewport;
      if (shopDs?.active && pointer.id === shopDs.pointerId) {
        if (this.activeTab !== 'shop' || this.resetModalStep !== 0 || !shopVp || shopVp.maxScrollY <= 0) {
          this.shopDragState = null;
        } else {
          const dx = pointer.x - shopDs.lastX;
          const dy = pointer.y - shopDs.lastY;
          shopDs.totalTravel += Math.hypot(dx, dy);
          const netDist = Math.hypot(pointer.x - shopDs.startX, pointer.y - shopDs.startY);
          if (
            !shopDs.moved &&
            (shopDs.totalTravel > TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX ||
              netDist > TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX)
          ) {
            shopDs.moved = true;
            this.pressedSlot = null;
          }
          const now = this.time.now;
          const dtMs = Math.max(8, now - shopDs.lastTime);
          if (shopDs.kind === 'thumb') {
            const totalDy = pointer.y - shopDs.startY;
            const trackRatio = totalDy / Math.max(1, shopVp.trackH);
            shopVp.targetScrollY = Phaser.Math.Clamp(
              shopDs.startScrollY + trackRatio * shopVp.maxScrollY,
              0,
              shopVp.maxScrollY,
            );
            shopVp.scrollY = shopVp.targetScrollY;
            shopDs.velocityY = 0;
            this.updateShopScrollVisuals();
          } else if (shopDs.moved) {
            shopVp.targetScrollY = Phaser.Math.Clamp(shopVp.targetScrollY - dy, 0, shopVp.maxScrollY);
            shopVp.scrollY = shopVp.targetScrollY;
            shopDs.velocityY = (-dy / dtMs) * 16;
            this.updateShopScrollVisuals();
          }
          shopDs.lastX = pointer.x;
          shopDs.lastY = pointer.y;
          shopDs.lastTime = now;
        }
      }

      // Records list drag scrolling
      const lbDs = this.lbDragState;
      if (lbDs?.active && pointer.id === lbDs.pointerId) {
        if (this.activeTab !== 'leaderboard' || this.resetModalStep !== 0 || !this.lbTableLayout) {
          this.lbDragState = null;
        } else {
          const stepDx = pointer.x - lbDs.lastX;
          const stepDy = pointer.y - lbDs.lastY;
          lbDs.totalTravel += Math.hypot(stepDx, stepDy);
          lbDs.lastX = pointer.x;
          lbDs.lastY = pointer.y;
          const netDist = Math.hypot(pointer.x - lbDs.startX, pointer.y - lbDs.startY);
          if (
            !lbDs.moved &&
            (lbDs.totalTravel > TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX ||
              netDist > TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX)
          ) {
            lbDs.moved = true;
          }
          if (lbDs.moved && this.lbAllEntries.length > this.lbVisibleRows) {
            lbDs.accumY += stepDy;
            const bodyH = Math.max(48, this.lbTableLayout.tableH - 48);
            const rowStepPx = Math.max(24, Math.min(46, Math.floor(bodyH / Math.max(1, this.lbVisibleRows))));
            const maxOffset = Math.max(0, this.lbAllEntries.length - this.lbVisibleRows);
            let shifted = false;
            while (Math.abs(lbDs.accumY) >= rowStepPx) {
              const dir = lbDs.accumY < 0 ? 1 : -1;
              lbDs.accumY -= Math.sign(lbDs.accumY) * rowStepPx;
              const nextOffset = Phaser.Math.Clamp(this.lbScrollOffset + dir, 0, maxOffset);
              if (nextOffset !== this.lbScrollOffset) {
                this.lbScrollOffset = nextOffset;
                this.lbSelectedRow = Phaser.Math.Clamp(
                  this.lbSelectedRow,
                  this.lbScrollOffset,
                  this.lbScrollOffset + this.lbVisibleRows - 1,
                );
                shifted = true;
              }
            }
            if (shifted) {
              this.renderLeaderboardRows();
            }
          }
        }
      }

      const ds = this.dragState;
      const vp = this.collectionViewport;
      if (!ds?.active || !vp || pointer.id !== ds.pointerId) return;
      if (this.activeTab !== 'collection' || this.resetModalStep !== 0) {
        this.dragState = null;
        return;
      }

      const dx = pointer.x - ds.lastX;
      const dy = pointer.y - ds.lastY;
      ds.totalTravel += Math.hypot(dx, dy);

      const totalDx = pointer.x - ds.startX;
      const totalDy = pointer.y - ds.startY;
      const netDist = Math.hypot(totalDx, totalDy);
      const row = ds.rowIdx >= 0 ? vp.rows[ds.rowIdx] : undefined;
      const canH = (row?.maxScrollX ?? 0) > 0;
      const canV = vp.maxScrollY > 0;

      if (
        !ds.moved &&
        (ds.totalTravel > TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX ||
          netDist > TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX)
      ) {
        ds.moved = true;
        this.pressedSlot = null;
      }

      if (ds.axis === 'none') {
        if (netDist < TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX) {
          ds.lastX = pointer.x;
          ds.lastY = pointer.y;
          return;
        }
        if (canH && canV) {
          ds.axis = Math.abs(totalDx) >= Math.abs(totalDy) ? 'x' : 'y';
        } else if (canH && Math.abs(totalDx) >= 6) {
          ds.axis = 'x';
        } else if (canV && Math.abs(totalDy) >= 6) {
          ds.axis = 'y';
        } else {
          ds.lastX = pointer.x;
          ds.lastY = pointer.y;
          return;
        }
        ds.moved = true;
        this.pressedSlot = null;
      }

      const now = this.time.now;
      const dtMs = Math.max(8, now - ds.lastTime);

      if (ds.axis === 'x' && row && row.maxScrollX > 0) {
        row.targetScrollX = Phaser.Math.Clamp(row.targetScrollX - dx, 0, row.maxScrollX);
        row.scrollX = row.targetScrollX;
        ds.velocityX = (-dx / dtMs) * 16;
        this.updateCollectionScrollVisuals();
      } else if (ds.axis === 'y' && vp.maxScrollY > 0) {
        vp.targetScrollY = Phaser.Math.Clamp(vp.targetScrollY - dy, 0, vp.maxScrollY);
        vp.scrollY = vp.targetScrollY;
        ds.velocityY = (-dy / dtMs) * 16;
        this.updateCollectionScrollVisuals();
      }

      ds.lastX = pointer.x;
      ds.lastY = pointer.y;
      ds.lastTime = now;
    });

    const finishDrag = (pointer: Phaser.Input.Pointer) => {
      if (this.pressedSlot && pointer.id === this.pressedSlot.pointerId) {
        this.pressedSlot = null;
      }

      const shopDs = this.shopDragState;
      const shopVp = this.shopViewport;
      if (shopDs && pointer.id === shopDs.pointerId) {
        if (shopDs.moved || shopDs.totalTravel > TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX) {
          this.suppressSlotTapUntil = this.time.now + 130;
          if (shopDs.moved && shopDs.kind === 'content' && shopVp && shopVp.maxScrollY > 0) {
            shopVp.targetScrollY = Phaser.Math.Clamp(
              shopVp.targetScrollY + shopDs.velocityY * 7,
              0,
              shopVp.maxScrollY,
            );
          }
        }
        this.shopDragState = null;
      }

      const lbDs = this.lbDragState;
      if (lbDs && pointer.id === lbDs.pointerId) {
        if (lbDs.moved || lbDs.totalTravel > TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX) {
          this.suppressSlotTapUntil = this.time.now + 130;
        }
        this.lbDragState = null;
      }

      const ds = this.dragState;
      const vp = this.collectionViewport;
      if (!ds || pointer.id !== ds.pointerId) return;
      if (ds.moved || ds.totalTravel > TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX) {
        this.suppressSlotTapUntil = this.time.now + 130;
        if (ds.moved && vp) {
          if (ds.axis === 'x' && ds.rowIdx >= 0) {
            const row = vp.rows[ds.rowIdx];
            if (row && row.maxScrollX > 0) {
              row.targetScrollX = Phaser.Math.Clamp(
                row.targetScrollX + ds.velocityX * 7,
                0,
                row.maxScrollX,
              );
            }
          } else if (ds.axis === 'y' && vp.maxScrollY > 0) {
            vp.targetScrollY = Phaser.Math.Clamp(
              vp.targetScrollY + ds.velocityY * 7,
              0,
              vp.maxScrollY,
            );
          }
        }
      }
      this.dragState = null;
    };
    this.input.on('pointerup', finishDrag);
    this.input.on('pointerupoutside', finishDrag);

    // Mouse wheel / trackpad scrolling over the Collection or Pet Shop viewports
    this.input.on(
      'wheel',
      (
        pointer: Phaser.Input.Pointer,
        _gameObjects: Phaser.GameObjects.GameObject[],
        deltaX: number,
        deltaY: number,
      ) => {
        if (this.resetModalStep !== 0) return;
        if (this.activeTab === 'shop' && this.shopViewport && this.shopViewport.maxScrollY > 0) {
          const vp = this.shopViewport;
          if (
            pointer.x >= vp.left - 8 &&
            pointer.x <= vp.left + vp.width + 24 &&
            pointer.y >= vp.top - 6 &&
            pointer.y <= vp.top + vp.height + 6
          ) {
            vp.targetScrollY = Phaser.Math.Clamp(vp.targetScrollY + deltaY * 0.7, 0, vp.maxScrollY);
          }
          return;
        }
        if (this.activeTab !== 'collection') return;
        const vp = this.collectionViewport;
        if (!vp || !this.isPointerInCollectionViewport(pointer, false)) return;

        const rowIdx = this.findCollectionRowAtY(pointer.y);
        const row = rowIdx >= 0 ? vp.rows[rowIdx] : undefined;
        const shiftHeld = Boolean((pointer.event as WheelEvent | undefined)?.shiftKey);
        const preferHoriz = Math.abs(deltaX) > Math.abs(deltaY) || shiftHeld;

        if (preferHoriz && row && row.maxScrollX > 0) {
          const d = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
          row.targetScrollX = Phaser.Math.Clamp(row.targetScrollX + d * 0.85, 0, row.maxScrollX);
        } else if (vp.maxScrollY > 0) {
          vp.targetScrollY = Phaser.Math.Clamp(vp.targetScrollY + deltaY * 0.7, 0, vp.maxScrollY);
        } else if (row && row.maxScrollX > 0) {
          // When all subsections fit vertically, plain mouse wheel scrolls overflowing rows horizontally
          row.targetScrollX = Phaser.Math.Clamp(
            row.targetScrollX + deltaY * 0.85,
            0,
            row.maxScrollX,
          );
        }
      },
    );
  }

  private isTouchOrDraggingPointer(pointer: Phaser.Input.Pointer): boolean {
    const evType = (pointer.event as PointerEvent | undefined)?.pointerType;
    if (pointer.wasTouch || evType === 'touch') return true;
    if (pointer.isDown) return true;
    if (this.pressedSlot || this.dragState?.active || this.shopDragState?.active || this.lbDragState?.active) return true;
    if (this.time.now < this.suppressSlotTapUntil) return true;
    return false;
  }

  private shouldSuppressScrollTap(pointer: Phaser.Input.Pointer): boolean {
    if (this.time.now < this.suppressSlotTapUntil) return true;
    const threshold = TreasureRoomScene.SCROLL_TAP_THRESHOLD_PX;
    if (this.dragState && this.dragState.pointerId === pointer.id) {
      if (
        this.dragState.moved ||
        this.dragState.totalTravel > threshold ||
        Math.hypot(pointer.x - this.dragState.startX, pointer.y - this.dragState.startY) > threshold
      ) {
        return true;
      }
    }
    if (this.shopDragState && this.shopDragState.pointerId === pointer.id) {
      if (
        this.shopDragState.moved ||
        this.shopDragState.totalTravel > threshold ||
        Math.hypot(pointer.x - this.shopDragState.startX, pointer.y - this.shopDragState.startY) > threshold
      ) {
        return true;
      }
    }
    if (this.lbDragState && this.lbDragState.pointerId === pointer.id) {
      if (
        this.lbDragState.moved ||
        this.lbDragState.totalTravel > threshold ||
        Math.hypot(pointer.x - this.lbDragState.startX, pointer.y - this.lbDragState.startY) > threshold
      ) {
        return true;
      }
    }
    if (Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) > threshold) {
      return true;
    }
    return false;
  }

  private moveHorizontal(delta: number): void {
    if (this.resetModalStep !== 0) {
      gameAudio.playMove();
      this.resetModalBtnIdx = (this.resetModalBtnIdx + delta + 2) % 2;
      this.refreshResetModalVisuals();
      return;
    }

    if (this.focusSection === 'top_tabs') {
      gameAudio.playMove();
      const count = Math.max(1, this.topTabBtns.length);
      this.topTabFocusIdx = (this.topTabFocusIdx + delta + count) % count;
      this.refreshSelectionVisuals();
      this.pushState();
      return;
    }

    if (this.focusSection === 'sub_tabs') {
      gameAudio.playMove();
      this.subTabFocusIdx =
        (this.subTabFocusIdx + delta + COLLECTION_GROUPS.length) % COLLECTION_GROUPS.length;
      this.refreshSelectionVisuals();
      this.pushState();
      return;
    }

    if (this.focusSection === 'lb_controls') {
      gameAudio.playMove();
      const count = LB_FILTERS.length + 1;
      this.lbControlIdx = (this.lbControlIdx + delta + count) % count;
      this.refreshSelectionVisuals();
      this.pushState();
      return;
    }

    if (this.focusSection === 'lb_list') {
      // Left/Right in record list pages up/down for convenience
      this.scrollLeaderboardSelection(delta > 0 ? this.lbVisibleRows : -this.lbVisibleRows);
      return;
    }

    if (this.focusSection === 'lb_reset') {
      return;
    }

    // Items grid (Collection or Shop): cycle cleanly through visible items only
    const visible = this.gridRows.flat();
    if (visible.length === 0) return;
    gameAudio.playMove();
    const curPos = visible.indexOf(this.selectedIdx);
    const nextPos = curPos === -1 ? 0 : (curPos + delta + visible.length) % visible.length;
    this.selectedIdx = visible[nextPos];
    if (this.activeTab === 'collection') {
      this.ensureSelectedCollectibleVisible(false);
    } else if (this.activeTab === 'shop') {
      this.ensureSelectedShopSlotVisible(false);
    }
    this.refreshSelectionVisuals();
    this.pushState();
  }

  private moveVertical(delta: number): void {
    if (this.resetModalStep !== 0) {
      gameAudio.playMove();
      this.resetModalBtnIdx = this.resetModalBtnIdx === 0 ? 1 : 0;
      this.refreshResetModalVisuals();
      return;
    }

    if (this.focusSection === 'top_tabs') {
      if (delta > 0) {
        gameAudio.playMove();
        this.focusSection =
          this.activeTab === 'collection'
            ? 'sub_tabs'
            : this.activeTab === 'shop'
              ? 'items'
              : 'lb_controls';
        if (this.activeTab === 'shop') {
          this.ensureSelectedShopSlotVisible(false);
        }
        this.refreshSelectionVisuals();
        this.pushState();
      }
      return;
    }

    if (this.focusSection === 'sub_tabs') {
      gameAudio.playMove();
      if (delta < 0) {
        this.focusSection = 'top_tabs';
        this.refreshSelectionVisuals();
        this.pushState();
      } else {
        const grp = COLLECTION_GROUPS[this.subTabFocusIdx];
        if (grp && this.collectionGroup !== grp.id) {
          this.collectionGroup = grp.id;
          this.selectedIdx = -1;
          this.focusSection = 'items';
          this.buildSceneVisuals();
          this.pushState();
        } else {
          this.focusSection = 'items';
          this.ensureSelectedCollectibleVisible(false);
          this.refreshSelectionVisuals();
          this.pushState();
        }
      }
      return;
    }

    if (this.focusSection === 'lb_controls') {
      gameAudio.playMove();
      if (delta < 0) {
        this.focusSection = 'top_tabs';
      } else {
        this.focusSection = this.lbAllEntries.length > 0 ? 'lb_list' : 'lb_reset';
      }
      this.refreshSelectionVisuals();
      this.pushState();
      return;
    }

    if (this.focusSection === 'lb_list') {
      if (delta < 0 && this.lbSelectedRow <= 0) {
        gameAudio.playMove();
        this.focusSection = 'lb_controls';
        this.refreshSelectionVisuals();
        this.pushState();
        return;
      }
      if (delta > 0 && this.lbSelectedRow >= this.lbAllEntries.length - 1) {
        gameAudio.playMove();
        this.focusSection = 'lb_reset';
        this.refreshSelectionVisuals();
        this.pushState();
        return;
      }
      this.scrollLeaderboardSelection(delta);
      return;
    }

    if (this.focusSection === 'lb_reset') {
      gameAudio.playMove();
      if (delta < 0) {
        this.focusSection = this.lbAllEntries.length > 0 ? 'lb_list' : 'lb_controls';
      } else {
        this.focusSection = 'top_tabs';
      }
      this.refreshSelectionVisuals();
      this.pushState();
      return;
    }

    // Items grid (Collection or Shop)
    if (this.gridRows.length === 0) return;
    gameAudio.playMove();
    let r = 0;
    let c = 0;
    for (let ri = 0; ri < this.gridRows.length; ri++) {
      const ci = this.gridRows[ri].indexOf(this.selectedIdx);
      if (ci !== -1) {
        r = ri;
        c = ci;
        break;
      }
    }

    const nextR = r + delta;
    if (nextR < 0) {
      this.focusSection = this.activeTab === 'collection' ? 'sub_tabs' : 'top_tabs';
    } else if (nextR >= this.gridRows.length) {
      this.focusSection = 'top_tabs';
    } else {
      const curLen = this.gridRows[r].length;
      const nextRow = this.gridRows[nextR];
      const ratio = curLen > 1 ? c / (curLen - 1) : 0.5;
      const nextC = Math.round(ratio * (nextRow.length - 1));
      this.selectedIdx = nextRow[Math.max(0, Math.min(nextRow.length - 1, nextC))];
      if (this.activeTab === 'collection') {
        this.ensureSelectedCollectibleVisible(false);
      } else if (this.activeTab === 'shop') {
        this.ensureSelectedShopSlotVisible(false);
      }
    }

    this.refreshSelectionVisuals();
    this.pushState();
  }

  private handleConfirm(): void {
    if (this.resetModalStep !== 0) {
      if (this.resetModalBtnIdx === 0) {
        gameAudio.playMove();
        this.closeResetConfirmModal();
      } else if (this.resetModalStep === 1) {
        gameAudio.playMove();
        this.showResetConfirmModal(2);
      } else {
        this.executeFullProgressReset();
      }
      return;
    }

    if (this.focusSection === 'top_tabs') {
      if (this.topTabFocusIdx === 0) {
        if (this.activeTab === 'collection') {
          this.focusSection = 'sub_tabs';
          gameAudio.playMove();
          this.refreshSelectionVisuals();
        } else {
          this.switchTab('collection');
        }
      } else if (this.topTabFocusIdx === 1) {
        if (this.activeTab === 'shop') {
          this.focusSection = 'items';
          gameAudio.playMove();
          this.refreshSelectionVisuals();
        } else {
          this.switchTab('shop');
        }
      } else if (this.topTabFocusIdx === 2) {
        if (this.activeTab === 'leaderboard') {
          this.focusSection = 'lb_controls';
          gameAudio.playMove();
          this.refreshSelectionVisuals();
        } else {
          this.switchTab('leaderboard');
        }
      } else if (this.topTabFocusIdx === 3) {
        gameAudio.playConfirm();
        this.scene.start('StickerAlbumScene', { returnTo: 'treasure' });
      }
      return;
    }

    if (this.focusSection === 'sub_tabs' && this.activeTab === 'collection') {
      const grp = COLLECTION_GROUPS[this.subTabFocusIdx];
      if (!grp) return;
      if (this.collectionGroup !== grp.id) {
        gameAudio.playConfirm();
        this.collectionGroup = grp.id;
        this.selectedIdx = -1;
        this.buildSceneVisuals();
        this.pushState();
      } else {
        gameAudio.playMove();
        this.focusSection = 'items';
        this.refreshSelectionVisuals();
        this.pushState();
      }
      return;
    }

    if (this.focusSection === 'lb_controls') {
      this.activateLeaderboardControl(this.lbControlIdx);
      return;
    }

    if (this.focusSection === 'lb_list') {
      // Pressing Space in list gives gentle feedback
      gameAudio.playMove();
      return;
    }

    if (this.focusSection === 'lb_reset') {
      gameAudio.playMove();
      this.showResetConfirmModal(1);
      return;
    }

    if (this.activeTab === 'shop') {
      this.activateShopItem(this.selectedIdx);
      return;
    }

    const slot = this.collectionSlots[this.selectedIdx];
    if (slot?.unlocked) {
      gameAudio.playGem();
      if (slot.hydrated) {
        const baseScale = slot.iconScale;
        this.tweens.add({
          targets: slot.icon,
          scaleX: baseScale * 1.18,
          scaleY: baseScale * 1.18,
          duration: 120,
          yoyo: true,
          ease: 'Back.easeOut',
        });
      }
    } else {
      gameAudio.playMove();
    }
  }

  private goBack(): void {
    gameAudio.playConfirm();
    this.scene.start('TitleScene');
  }

  private updateMuteBtnVisual(muted = gameAudio.isMuted()): void {
    if (this.muteBtnBg && this.muteBtnRect) {
      const { x, y, w, h } = this.muteBtnRect;
      this.muteBtnBg.clear();
      this.muteBtnBg.fillStyle(muted ? 0x632228 : 0x4a2e19, muted ? 0.96 : 0.92);
      this.muteBtnBg.fillRoundedRect(x - w / 2, y - h / 2, w, h, 12);
      this.muteBtnBg.lineStyle(2.5, muted ? 0xff7b72 : 0xffd54f, 1);
      this.muteBtnBg.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 12);
    }
    if (this.muteBtnText) {
      const useIconMute = isCompactMuteViewport(this.scale.width, this.scale.height);
      this.muteBtnText.setText(
        useIconMute ? (muted ? '🔇' : '🔊') : muted ? '🔇 Muted (S)' : '🔊 Sound (S)',
      );
    }
  }

  private toggleMute(): void {
    const muted = gameAudio.toggleMute();
    recordProgress({ muted });
    this.updateMuteBtnVisual(muted);
  }

  private refreshSelectionVisuals(): void {
    // Top Tabs (Collection, Pet Shop, Records, Stickers)
    this.topTabBtns.forEach((btn, idx) => {
      const sel = this.focusSection === 'top_tabs' && idx === this.topTabFocusIdx;
      const glow = btn.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(sel);
      btn.setScale(sel ? 1.035 : 1);
    });

    // Collection Sub-tabs (Keepsakes, Tower Grades, Skill Trophies)
    this.subTabBtns.forEach((btn, idx) => {
      const sel =
        this.activeTab === 'collection' &&
        this.focusSection === 'sub_tabs' &&
        idx === this.subTabFocusIdx;
      const glow = btn.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(sel);
      btn.setScale(sel ? 1.03 : 1);
    });

    // Collection shelf slots
    this.collectionSlots.forEach((slot, idx) => {
      if (!slot) return;
      const sel =
        this.activeTab === 'collection' &&
        this.focusSection === 'items' &&
        idx === this.selectedIdx;
      const glow = slot.container.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(sel);
      slot.container.setScale(sel ? 1.05 : 0.98);
    });

    // Shop shelf slots
    this.shopSlots.forEach((slot, idx) => {
      if (!slot) return;
      const sel =
        this.activeTab === 'shop' &&
        this.focusSection === 'items' &&
        idx === this.selectedIdx;
      const glow = slot.container.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(sel);
      slot.container.setScale(sel ? 1.035 : 0.985);
    });

    // Leaderboard controls (Filters + Knight Name)
    this.lbControlBtns.forEach((btn, idx) => {
      if (!btn) return;
      const sel =
        this.activeTab === 'leaderboard' &&
        this.focusSection === 'lb_controls' &&
        idx === this.lbControlIdx;
      const glow = btn.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(sel);
      btn.setScale(sel ? 1.06 : 0.99);
    });

    // Leaderboard scrollable list focus border & rows
    if (this.activeTab === 'leaderboard') {
      this.lbTableFocusBorder?.setVisible(this.focusSection === 'lb_list');
      this.renderLeaderboardRows();
    }

    // Reset progress button focus
    if (this.resetBtnContainer) {
      const sel = this.activeTab === 'leaderboard' && this.focusSection === 'lb_reset';
      const glow = this.resetBtnContainer.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(sel);
      this.resetBtnContainer.setScale(sel ? 1.05 : 1);
    }

    this.updatePreviewKnightAppearance(false);
    this.renderDetailPlaque();
  }

  private closeResetConfirmModal(): void {
    if (this.resetModalLayer) {
      this.resetModalLayer.destroy(true);
      this.resetModalLayer = undefined;
    }
    this.resetModalStep = 0;
    this.resetModalBtns = [];
  }

  private refreshResetModalVisuals(): void {
    this.resetModalBtns.forEach((btn, idx) => {
      const focused = idx === this.resetModalBtnIdx;
      btn.glow.setVisible(focused);
      btn.container.setScale(focused ? 1.07 : 0.96);
      btn.container.setAlpha(focused ? 1 : 0.8);
      btn.label.setText(focused ? `▶ ${btn.baseLabel}` : btn.baseLabel);
    });
  }

  private executeFullProgressReset(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    resetAllProgress();
    gameAudio.playConfirm();
    this.closeResetConfirmModal();
    this.lbNameFilter = 'all';
    this.selectedIdx = 0;
    this.lbSelectedRow = 0;
    this.lbScrollOffset = 0;
    this.focusSection = 'lb_controls';
    this.buildSceneVisuals();
    this.pushState();
    const toast = this.add
      .text(w / 2, h * 0.22, '✓ Progress Reset to Starter Profile!', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '16px' : '20px',
        color: '#fff8e1',
        backgroundColor: '#2e7d32ee',
        padding: { x: 18, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(90);
    this.tweens.add({
      targets: toast,
      y: toast.y - 18,
      alpha: 0,
      delay: 1300,
      duration: 500,
      onComplete: () => toast.destroy(),
    });
  }

  private showResetConfirmModal(step: 1 | 2): void {
    this.closeResetConfirmModal();
    this.resetModalStep = step;
    this.resetModalBtnIdx = 0;
    this.resetModalBtns = [];

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;

    const modal = this.add.container(0, 0).setDepth(80);
    this.resetModalLayer = modal;

    // Dimmed click-catching backdrop
    const backdrop = this.add
      .rectangle(w / 2, h / 2, w, h, 0x120a18, 0.78)
      .setInteractive();
    modal.add(backdrop);

    const cardW = isPortrait ? Math.min(344, w - 24) : Math.min(480, w - 48);
    const cardH = isCoarse ? (isPortrait ? 236 : 226) : isPortrait ? 256 : 246;
    const cx = w / 2;
    const cy = h / 2;

    const bg = this.add.graphics();
    bg.fillStyle(0xfff7e2, 0.99);
    bg.fillRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 20);
    bg.fillStyle(step === 1 ? 0xb71c1c : 0x7f0000, 1);
    bg.fillRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, 44, { tl: 20, tr: 20, bl: 0, br: 0 });
    bg.lineStyle(4, step === 1 ? 0xffab91 : 0xffd54f, 1);
    bg.strokeRoundedRect(cx - cardW / 2, cy - cardH / 2, cardW, cardH, 20);
    modal.add(bg);

    modal.add(
      this.add
        .text(
          cx,
          cy - cardH / 2 + 22,
          step === 1 ? '⚠️ Reset All Progress? (Step 1 of 2)' : '🛑 Final Confirmation! (Step 2 of 2)',
          {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isPortrait ? '16px' : '18px',
            color: '#fff8e1',
            stroke: '#3e1010',
            strokeThickness: 3,
          },
        )
        .setOrigin(0.5),
    );

    const bodyCopy =
      step === 1
        ? 'This will reset your Leaderboard records, Pet & Trinket Shop purchases, Collectibles, Stickers, and Starry Gems (★).'
        : 'Are you 100% sure?\nEverything will reset to 0 stars and starter profile.\nThis cannot be undone!';

    modal.add(
      this.add
        .text(cx, cy - (isCoarse ? 8 : 16), bodyCopy, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: isPortrait ? '14px' : '15.5px',
          color: '#4e2c18',
          align: 'center',
          wordWrap: { width: cardW - 36 },
        })
        .setOrigin(0.5),
    );

    const btnY = cy + cardH / 2 - (isCoarse ? 36 : 52);
    const btnH = 44;
    const gap = 14;
    const cancelW = Math.floor((cardW - 40 - gap) * 0.47);
    const confirmW = Math.floor((cardW - 40 - gap) * 0.53);
    const cancelX = cx - (confirmW + gap) / 2;
    const confirmX = cx + (cancelW + gap) / 2;

    const makeModalBtn = (
      bx: number,
      bw: number,
      fill: number,
      border: number,
      baseLabel: string,
      textColor: string,
      strokeColor: string | null,
      btnIdx: number,
      onClick: () => void,
    ) => {
      const c = this.add.container(bx, btnY);

      // High-contrast double focus ring (dark brown outer + bright amber-gold inner) so it pops on cream!
      const glow = this.add.graphics();
      glow.lineStyle(7, 0x3e2723, 0.95);
      glow.strokeRoundedRect(-bw / 2 - 5, -btnH / 2 - 5, bw + 10, btnH + 10, 15);
      glow.lineStyle(3.5, 0xffb300, 1);
      glow.strokeRoundedRect(-bw / 2 - 4, -btnH / 2 - 4, bw + 8, btnH + 8, 14);
      glow.setVisible(false);
      c.add(glow);

      const btnBg = this.add.graphics();
      btnBg.fillStyle(fill, 1);
      btnBg.fillRoundedRect(-bw / 2, -btnH / 2, bw, btnH, 12);
      btnBg.lineStyle(2.5, border, 1);
      btnBg.strokeRoundedRect(-bw / 2, -btnH / 2, bw, btnH, 12);
      c.add(btnBg);

      const lbl = this.add
        .text(0, 0, baseLabel, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '15px',
          color: textColor,
          ...(strokeColor ? { stroke: strokeColor, strokeThickness: 2.5 } : {}),
        })
        .setOrigin(0.5);
      if (lbl.width > bw - 14) lbl.setScale((bw - 14) / lbl.width);
      c.add(lbl);

      c.add(
        this.add
          .zone(0, 0, Math.max(bw, 44), Math.max(btnH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerover', () => {
            this.resetModalBtnIdx = btnIdx;
            this.refreshResetModalVisuals();
          })
          .on('pointerdown', onClick),
      );

      modal.add(c);
      this.resetModalBtns.push({ container: c, glow, label: lbl, baseLabel });
    };

    // Cancel / Keep Progress button (index 0)
    makeModalBtn(
      cancelX,
      cancelW,
      0x546e7a,
      0xcfd8dc,
      step === 1 ? 'Cancel' : 'Keep Progress',
      '#ffffff',
      null,
      0,
      () => {
        gameAudio.playMove();
        this.closeResetConfirmModal();
      },
    );

    // Continue (Step 1) or Confirm Reset (Step 2) button (index 1)
    makeModalBtn(
      confirmX,
      confirmW,
      step === 1 ? 0xd84315 : 0xc62828,
      0xffe082,
      step === 1 ? 'Continue →' : 'Yes, Reset All!',
      '#fff8e1',
      '#4a1010',
      1,
      () => {
        if (step === 1) {
          gameAudio.playMove();
          this.showResetConfirmModal(2);
        } else {
          this.executeFullProgressReset();
        }
      },
    );

    if (!isCoarse) {
      modal.add(
        this.add
          .text(cx, cy + cardH / 2 - 14, '← → / TAB Choose  •  SPACE / ENTER Confirm  •  ESC Cancel', {
            fontFamily: '"Varela Round", sans-serif',
            fontSize: isPortrait ? '11px' : '12px',
            color: '#6d4c41',
          })
          .setOrigin(0.5),
      );
    }

    this.refreshResetModalVisuals();
  }

  private pushState(): void {
    const save = getSave();
    syncGameState({
      screen: 'treasure_room',
      gems: save.totalGems,
      selectedChoice: this.selectedIdx,
      endingType: null,
      player: { x: 0, y: 0, state: this.activeTab },
    });
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    const h = this.scale.height;
    const w = this.scale.width;

    for (let i = 0; i < this.sparkles.length; i++) {
      const s = this.sparkles[i];
      s.obj.y -= s.vy * dt;
      s.obj.alpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 0.003 + s.phase));
      if (s.obj.y < -10) {
        s.obj.y = h + 10;
        s.obj.x = Math.random() * w;
      }
    }

    if (this.activeTab === 'collection') {
      this.updateCollectionScrollAnimation(dt);
      const t = time * 0.0035;
      for (let idx = 0; idx < this.collectionSlots.length; idx++) {
        const slot = this.collectionSlots[idx];
        if (slot && slot.unlocked && slot.hydrated && slot.container.visible) {
          const amp = idx === this.selectedIdx ? 3.2 : 1.6;
          slot.icon.y = slot.baseIconY + Math.sin(t + idx * 0.7) * amp;
        }
      }
    } else if (this.activeTab === 'shop') {
      this.updateShopScrollAnimation(dt);
      const t = time * 0.0035;
      for (let idx = 0; idx < this.shopSlots.length; idx++) {
        const slot = this.shopSlots[idx];
        if (slot && slot.container.visible) {
          const amp = idx === this.selectedIdx ? 3.0 : 1.2;
          slot.icon.y = slot.baseIconY + Math.sin(t + idx * 0.8) * amp;
        }
      }
    }
  }
}
