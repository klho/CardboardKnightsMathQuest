import Phaser from 'phaser';
import { COLLECTIBLE_BY_ID, type CollectibleId } from '../data/collectibles';
import { STICKER_BY_ID, type StickerId } from '../data/stickers';
import { SKILL_FLOORS, SKILL_ROOMS, TOWER_ROOMS } from '../math/problems';
import { gameAudio } from '../services/audio';
import { getActiveTheme, getSave } from '../services/storage';
import { syncGameState } from '../stateBridge';
import type { EndingType, GameMode, RecordRunResult, SkillFloorId } from '../types';
import { createPackedSprite } from '../utils/animHelper';
import { createStyledKnightSprite, playKnightAnim, queueThemeHeroPacks } from '../utils/knightAppearance';
import {
  MASTERY_SPARKLE_TEX,
  createPerfectGoldFrame,
  ensureMasterySparkleTexture,
  ensureStickerTextures,
  getStickerTextureKey,
} from '../utils/stickerArt';
import {
  ensureKeepsakeWorldsTexture,
  ensureSkillRanksTexture,
  ensureTowerGradesTexture,
  queueKeepsakeArtAssets,
  queueMasteryArtAssets,
  queueTrophyBaseArtAssets,
} from '../utils/themeWorldTextures';

interface EndingSceneData {
  mode: GameMode;
  skillFloor: SkillFloorId;
  endingType: EndingType | null;
  gemsEarned: number;
  score: number;
  solvedCount: number;
  bestStreak: number;
  accuracyPct?: number;
  totalRooms: number;
  awardedCollectibles: CollectibleId[];
  newlyUnlockedCollectibles: CollectibleId[];
  newlyUnlockedMasteryStickers: StickerId[];
  leaderboardResult?: RecordRunResult | null;
}

interface ConfettiPiece {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  vr: number;
  swayPhase: number;
  swayAmp: number;
}

const TOTAL_ROOFTOP_ENDINGS = 6;

const ENDING_COPY: Record<
  EndingType,
  { bg: string; title: string; subtitle: string; story: string }
> = {
  dragon: {
    bg: 'bg_dragon',
    title: 'The Sleepy Rooftop Dragon!',
    subtitle: 'Tower Ending 1 of 6',
    story:
      'Shhh! You reached the top of the tower and befriended the gentle sleepy dragon with your math magic!',
  },
  treasure: {
    bg: 'bg_treasure',
    title: 'The Hidden Starlight Treasure!',
    subtitle: 'Tower Ending 2 of 6',
    story:
      'Hooray! The secret treasure vault opened wide—showering the Cardboard Knight in golden starry gems!',
  },
  garden: {
    bg: 'bg_garden',
    title: 'Royal Garden Celebration!',
    subtitle: 'Tower Ending 3 of 6',
    story:
      'Cheers ring across the sunny rooftop garden! You and the friendly Gargoyle celebrate your math victory!',
  },
  banquet: {
    bg: 'bg_banquet',
    title: 'The Starlight Banquet!',
    subtitle: 'Tower Ending 4 of 6',
    story:
      'Twinkling fairy lights and royal starlight cakes! The whole castle gathers to toast your brilliant math climb!',
  },
  observatory: {
    bg: 'bg_observatory',
    title: 'Cloudtop Observatory!',
    subtitle: 'Tower Ending 5 of 6',
    story:
      'High above the fluffy clouds, you spot golden shooting stars and glowing constellations through the royal telescope!',
  },
  parade: {
    bg: 'bg_parade',
    title: 'The Royal Pet Parade!',
    subtitle: 'Tower Ending 6 of 6',
    story:
      'Hooray! Adorable storybook pets march across the sunny castle roof with balloons and cheers just for you!',
  },
};

interface EndingScrollViewport {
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
}

const CONFETTI_COLORS = [0xffca28, 0xef5350, 0x42a5f5, 0x66bb6a, 0xab47bc, 0xff7043, 0x26c6da];

export class EndingScene extends Phaser.Scene {
  private static readonly SCROLL_TAP_THRESHOLD_PX = 9;
  private dataIn!: EndingSceneData;
  private selectedBtn = 0; // 0 = Play Again, 1 = Leaderboard, 2 = Title Menu
  private uiRoot!: Phaser.GameObjects.Container;
  private btnContainers: Phaser.GameObjects.Container[] = [];
  private confetti: ConfettiPiece[] = [];
  private burstTimer?: Phaser.Time.TimerEvent;
  private shootingStarTimer?: Phaser.Time.TimerEvent;
  private treasureSparkleTimer?: Phaser.Time.TimerEvent;
  private onResizeBound?: () => void;
  private cardScroll?: EndingScrollViewport;
  private activeScrollDrag?: {
    kind: 'card_content' | 'card_thumb';
    pointerId: number;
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
  };
  private suppressClickUntil = 0;

  constructor() {
    super({ key: 'EndingScene' });
  }

  init(data?: Partial<EndingSceneData>): void {
    const mode = data?.mode ?? 'tower';
    const defaultTotal = mode === 'tower' ? TOWER_ROOMS : mode === 'skill' ? SKILL_ROOMS : data?.solvedCount ?? 0;
    this.dataIn = {
      mode,
      skillFloor: data?.skillFloor ?? 'addition',
      endingType: data?.endingType ?? null,
      gemsEarned: data?.gemsEarned ?? 0,
      score: data?.score ?? 0,
      solvedCount: data?.solvedCount ?? 0,
      bestStreak: data?.bestStreak ?? 0,
      accuracyPct: typeof data?.accuracyPct === 'number' && Number.isFinite(data.accuracyPct)
        ? Math.max(0, Math.min(100, Math.round(data.accuracyPct)))
        : 100,
      totalRooms: data?.totalRooms ?? defaultTotal,
      awardedCollectibles: data?.awardedCollectibles ?? [],
      newlyUnlockedCollectibles: data?.newlyUnlockedCollectibles ?? [],
      newlyUnlockedMasteryStickers: data?.newlyUnlockedMasteryStickers ?? [],
      leaderboardResult: data?.leaderboardResult ?? null,
    };
    this.selectedBtn = 0;
    this.cardScroll = undefined;
    this.activeScrollDrag = undefined;
    this.pointerGesture = undefined;
    this.suppressClickUntil = 0;
  }

  preload(): void {
    queueThemeHeroPacks(this, getActiveTheme());
    if (this.dataIn.awardedCollectibles.length > 0) {
      let needsKeepsakeArt = false;
      let needsTrophyBaseArt = false;
      for (const id of this.dataIn.awardedCollectibles) {
        const tex = COLLECTIBLE_BY_ID[id]?.textureKey;
        if (
          tex === 'collectibles_speed' ||
          tex === 'collectibles_speed_bonus' ||
          tex === 'collectibles_worlds'
        ) {
          needsKeepsakeArt = true;
        } else if (tex === 'collectibles_grades' || tex === 'collectibles_skill_ranks') {
          needsTrophyBaseArt = true;
        }
      }
      if (needsKeepsakeArt) {
        queueKeepsakeArtAssets(this);
      }
      if (needsTrophyBaseArt) {
        queueTrophyBaseArtAssets(this);
      }
    }
    if (this.dataIn.newlyUnlockedMasteryStickers.length > 0) {
      queueMasteryArtAssets(this);
    }

    const ending = this.dataIn.endingType;
    const bgKey = ending ? ENDING_COPY[ending].bg : 'bg_garden';
    const bgUrls: Record<string, string> = {
      bg_dragon: 'assets/backgrounds/ending_dragon.png',
      bg_treasure: 'assets/backgrounds/ending_treasure.png',
      bg_garden: 'assets/backgrounds/ending_garden.png',
      bg_banquet: 'assets/backgrounds/ending_banquet.png',
      bg_observatory: 'assets/backgrounds/ending_observatory.png',
      bg_parade: 'assets/backgrounds/ending_parade.png',
    };
    if (!this.textures.exists(bgKey) && bgUrls[bgKey]) {
      this.load.image(bgKey, bgUrls[bgKey]);
    }
    if (ending === 'dragon') {
      if (!this.textures.exists('dragon_static')) {
        this.load.image('dragon_static', 'assets/dragon_idle.png');
      }
      if (!this.anims.exists('dragon_sleep')) {
        if (this.cache.json.exists('dragon_sleep_pack')) {
          this.cache.json.remove('dragon_sleep_pack');
        }
        this.load.pack('dragon_sleep_pack', 'assets/dragon_sleep/pack.json');
      }
    } else if (ending === 'treasure') {
      if (!this.textures.exists('ending_treasure_chest')) {
        this.load.image('ending_treasure_chest', 'assets/sprites/ending_treasure_chest.png');
      }
      if (!this.textures.exists('fx_celeb_chest_open')) {
        this.load.image('fx_celeb_chest_open', 'assets/sprites/celeb_chest_open.png');
      }
    } else if (ending === 'observatory' && !this.textures.exists('ending_observatory_telescope')) {
      this.load.image('ending_observatory_telescope', 'assets/sprites/ending_observatory_telescope.png');
    }
  }

  create(): void {
    this.ensureParticleTextures();
    if (this.dataIn.awardedCollectibles.length > 0) {
      let needsWorlds = false;
      let needsGrades = false;
      let needsSkillRanks = false;
      for (const id of this.dataIn.awardedCollectibles) {
        const tex = COLLECTIBLE_BY_ID[id]?.textureKey;
        if (tex === 'collectibles_worlds') needsWorlds = true;
        else if (tex === 'collectibles_grades') needsGrades = true;
        else if (tex === 'collectibles_skill_ranks') needsSkillRanks = true;
      }
      if (needsWorlds) ensureKeepsakeWorldsTexture(this);
      if (needsGrades) ensureTowerGradesTexture(this);
      if (needsSkillRanks) ensureSkillRanksTexture(this);
    }
    if (this.dataIn.newlyUnlockedMasteryStickers.length > 0) {
      ensureStickerTextures(this, this.dataIn.newlyUnlockedMasteryStickers);
      ensureMasterySparkleTexture(this);
    }
    gameAudio.setBgmTrack('bgm');

    // Play triumphant Tower Victory Fanfare for rooftop endings, or cheerful victory chime for other modes
    if (this.dataIn.endingType) {
      gameAudio.playTowerFanfare();
    } else {
      gameAudio.playVictory();
    }

    // Play sparkling unlock chime shortly after if new collectibles or Mastery Stickers were unlocked!
    if (
      this.dataIn.newlyUnlockedCollectibles.length > 0 ||
      this.dataIn.newlyUnlockedMasteryStickers.length > 0
    ) {
      this.time.delayedCall(620, () => {
        if (this.scene.isActive()) {
          gameAudio.playCollectibleUnlock();
        }
      });
    }

    this.confetti = [];
    this.buildSceneVisuals();
    this.launchCelebrationBursts();
    this.bindInput();
    if (this.input.activePointer?.isDown) {
      this.suppressClickUntil = this.time.now + 260;
    }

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
    this.events.once('shutdown', () => {
      this.clearCardScroll();
      if (this.onResizeBound) {
        this.scale.off('resize', this.onResizeBound);
      }
      if (this.burstTimer) {
        this.burstTimer.remove(false);
        this.burstTimer = undefined;
      }
      if (this.shootingStarTimer) {
        this.shootingStarTimer.remove(false);
        this.shootingStarTimer = undefined;
      }
      if (this.treasureSparkleTimer) {
        this.treasureSparkleTimer.remove(false);
        this.treasureSparkleTimer = undefined;
      }
      this.activeScrollDrag = undefined;
      this.pointerGesture = undefined;
      this.confetti = [];
      this.btnContainers = [];
    });

    syncGameState({
      screen: 'gameover',
      mode: this.dataIn.mode,
      skillFloor: this.dataIn.skillFloor,
      score: this.dataIn.score,
      gems: this.dataIn.gemsEarned,
      lives: 3,
      room: this.dataIn.solvedCount,
      totalRooms: this.dataIn.totalRooms,
      streak: this.dataIn.bestStreak,
      selectedChoice: this.selectedBtn,
      wrongAttempts: 0,
      gargoyleActive: false,
      timeRemaining: 0,
      endingType: this.dataIn.endingType,
      player: { x: 0, y: 0, state: 'victory' },
    });
  }

  private ensureParticleTextures(): void {
    CONFETTI_COLORS.forEach((color, idx) => {
      const confettiKey = `fx_confetti_piece_${idx}`;
      if (!this.textures.exists(confettiKey)) {
        const g = this.make.graphics({ x: 0, y: 0 });
        g.fillStyle(color, 1);
        g.fillRoundedRect(0, 0, 14, 8, 2);
        g.generateTexture(confettiKey, 14, 8);
        g.destroy();
      }

      const sparkleKey = `fx_sparkle_star_${idx}`;
      if (!this.textures.exists(sparkleKey)) {
        const g = this.make.graphics({ x: 0, y: 0 });
        g.fillStyle(color, 1);
        // 4-point storybook sparkle star
        g.beginPath();
        g.moveTo(16, 0);
        g.lineTo(20, 12);
        g.lineTo(32, 16);
        g.lineTo(20, 20);
        g.lineTo(16, 32);
        g.lineTo(12, 20);
        g.lineTo(0, 16);
        g.lineTo(12, 12);
        g.closePath();
        g.fillPath();
        g.generateTexture(sparkleKey, 32, 32);
        g.destroy();
      }
    });
  }

  private launchCelebrationBursts(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const isTowerEnding = Boolean(this.dataIn.endingType);

    // Immediate celebratory fireworks + confetti explosions on arrival!
    this.spawnFireworkRocket(w * 0.22, h * 0.24, isTowerEnding ? 26 : 18);
    this.time.delayedCall(220, () => {
      if (this.scene.isActive()) {
        this.spawnFireworkRocket(w * 0.78, h * 0.22, isTowerEnding ? 26 : 18);
      }
    });
    this.time.delayedCall(480, () => {
      if (this.scene.isActive()) {
        this.spawnFireworkRocket(w * 0.5, h * 0.16, isTowerEnding ? 30 : 22);
      }
    });

    // Periodic celebratory victory fireworks & confetti bursts!
    if (this.burstTimer) {
      this.burstTimer.remove(false);
    }
    this.burstTimer = this.time.addEvent({
      delay: isTowerEnding ? 2100 : 2800,
      loop: true,
      callback: () => {
        if (!this.scene.isActive()) return;
        const bx = Phaser.Math.Between(Math.round(this.scale.width * 0.14), Math.round(this.scale.width * 0.86));
        const by = Phaser.Math.Between(Math.round(this.scale.height * 0.14), Math.round(this.scale.height * 0.42));
        this.spawnFireworkRocket(bx, by, 18);
      },
    });
  }

  private spawnFireworkRocket(targetX: number, targetY: number, count: number): void {
    const h = this.scale.height;
    const colorIdx = Phaser.Math.Between(0, CONFETTI_COLORS.length - 1);
    const rocket = this.add
      .circle(targetX, h * 0.86, 5, CONFETTI_COLORS[colorIdx], 0.95)
      .setDepth(27);
    this.tweens.add({
      targets: rocket,
      y: targetY,
      scale: 1.4,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        rocket.destroy();
        if (this.scene.isActive()) {
          this.spawnStarBurst(targetX, targetY, count);
        }
      },
    });
  }

  private spawnStarBurst(cx: number, cy: number, count: number): void {
    // Bright firework flash ring
    const ring = this.add.circle(cx, cy, 10, 0xfff59d, 0.85).setDepth(27);
    this.tweens.add({
      targets: ring,
      scale: 4.5,
      alpha: 0,
      duration: 360,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const dist = 58 + Math.random() * 125;
      const useGem = i % 5 === 0;
      const useConfetti = i % 3 === 1;
      const colorIdx = i % CONFETTI_COLORS.length;
      const texKey = useGem
        ? 'star_gem'
        : useConfetti
          ? `fx_confetti_piece_${colorIdx}`
          : `fx_sparkle_star_${colorIdx}`;
      const img = this.add
        .image(cx, cy, texKey)
        .setDepth(28)
        .setScale(useGem ? 0.06 : useConfetti ? 0.95 : 0.42 + Math.random() * 0.45);

      this.tweens.add({
        targets: img,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist + (useConfetti ? 58 : 30),
        scale: useGem ? 0.14 : useConfetti ? 0.65 : 0.12,
        angle: (Math.random() - 0.5) * 360,
        alpha: 0,
        duration: 760 + Math.random() * 480,
        ease: 'Cubic.easeOut',
        onComplete: () => img.destroy(),
      });
    }
  }

  private buildSceneVisuals(): void {
    this.tweens.killAll();
    this.clearCardScroll();
    if (this.treasureSparkleTimer) {
      this.treasureSparkleTimer.remove(false);
      this.treasureSparkleTimer = undefined;
    }
    if (this.shootingStarTimer) {
      this.shootingStarTimer.remove(false);
      this.shootingStarTimer = undefined;
    }
    const existingChildren = [...this.children.list];
    for (const child of existingChildren) {
      if (child.scene) {
        child.destroy();
      }
    }
    this.confetti = [];
    this.btnContainers = [];
    this.uiRoot = this.add.container(0, 0).setDepth(20);

    const w = this.scale.width;
    const h = this.scale.height;
    const isPortrait = h > w * 1.05;
    const isCompact = w < 640 || h < 520;
    const ending = this.dataIn.endingType;
    const bgKey = ending ? ENDING_COPY[ending].bg : 'bg_garden';

    // Cover-scaled background
    const bg = this.add.image(w / 2, h / 2, bgKey).setDepth(0);
    const scale = Math.max(w / bg.width, h / bg.height);
    bg.setScale(scale);

    // Subtle warm veil for crisp banner readability
    this.add.rectangle(0, 0, w, h, 0x1c1226, 0.24).setOrigin(0, 0).setDepth(1);

    // Floor characters — match each ending's painted terrace floor height!
    const bgY = (normY: number) =>
      Phaser.Math.Clamp(bg.y + (normY - 0.5) * bg.displayHeight, h * 0.74, h * 0.985);
    const floorY =
      ending === 'dragon'
        ? bgY(0.84)
        : ending === 'parade'
          ? bgY(0.978)
          : h * 0.92;
    const charScale = Phaser.Math.Clamp(h / 720, 0.52, 1.05);
    const knightScale =
      ending === 'dragon' && isPortrait
        ? charScale * 0.82
        : ending === 'parade' && isPortrait
          ? charScale * 0.86
          : charScale;
    const knightX =
      ending === 'dragon' && isPortrait
        ? w * 0.2
        : ending === 'parade' && isPortrait
          ? w * 0.19
          : isPortrait
            ? w * 0.22
            : w * 0.16;

    // Soft contact shadow directly under the hero's boots on the terrace floor
    this.add
      .ellipse(knightX, floorY - 2, 76 * knightScale, 16 * knightScale, 0x2b1b12, 0.3)
      .setOrigin(0.5)
      .setDepth(5);

    const knight = createStyledKnightSprite(this, knightX, floorY, 'knight_idle');
    knight.setScale(knightScale).setDepth(6);
    playKnightAnim(this, knight, 'knight_cheer', false, 1);
    knight.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      if (this.scene.isActive()) {
        playKnightAnim(this, knight, 'knight_idle', true, 1);
      }
    });

    if (ending === 'dragon') {
      const dragonScale = charScale * (isPortrait ? 0.72 : 1.0);
      const dragonX = isPortrait ? w * 0.73 : w * 0.82;
      const dragonY = floorY + 2;

      this.add
        .ellipse(dragonX, floorY - 1, 220 * dragonScale, 28 * dragonScale, 0x2b1b12, 0.26)
        .setOrigin(0.5)
        .setDepth(5);

      const dragon = createPackedSprite(
        this,
        dragonX,
        dragonY,
        'dragon_sleep',
        'dragon_static',
      );
      dragon.setScale(dragonScale).setDepth(6);

      // Gentle floating Zzz text
      const zzz = this.add
        .text(dragon.x - 45 * dragonScale, dragon.y - 140 * dragonScale, 'Zzz...', {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: `${Math.round(28 * Phaser.Math.Clamp(dragonScale, 0.72, 1.05))}px`,
          color: '#fff8e1',
          stroke: '#2e7d32',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(8);
      this.tweens.add({
        targets: zzz,
        y: zzz.y - 22,
        alpha: 0.35,
        duration: 1600,
        yoyo: true,
        repeat: -1,
      });
    } else if (ending === 'garden' || ending === 'banquet' || !ending) {
      const gargoyle = createPackedSprite(
        this,
        isPortrait ? w * 0.76 : w * 0.83,
        floorY,
        'gargoyle_idle',
        'gargoyle_static',
      );
      gargoyle.setScale(charScale * 0.92).setDepth(6);
    } else if (ending === 'parade') {
      // Joyful Royal Pet Parade: 3 storybook pets marching firmly on the stone terrace floor!
      const paradePets = [
        'cosmetic_icon_trinket_barnaby_owl',
        'cosmetic_icon_trinket_clockwork_pup',
        'cosmetic_icon_trinket_mini_dragon',
      ];
      const petScale = (isPortrait ? 0.48 : 0.56) * charScale;
      paradePets.forEach((texKey, idx) => {
        if (!this.textures.exists(texKey)) return;
        const px = isPortrait
          ? w * (0.58 + idx * 0.145)
          : w * (0.73 + idx * 0.088);
        const py = floorY;

        const petShadow = this.add
          .ellipse(px, floorY - 1, 56 * charScale, 12 * charScale, 0x2b1b12, 0.28)
          .setOrigin(0.5)
          .setDepth(5);

        const petImg = this.add
          .image(px, py, texKey)
          .setOrigin(0.5, 0.93)
          .setScale(petScale)
          .setDepth(6 + idx * 0.1);
        this.tweens.add({
          targets: petImg,
          y: py - 14 * charScale,
          angle: idx % 2 === 0 ? 7 : -7,
          duration: 460 + idx * 70,
          delay: idx * 140,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: petShadow,
          scaleX: 0.76,
          scaleY: 0.76,
          alpha: 0.16,
          duration: 460 + idx * 70,
          delay: idx * 140,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      });
    } else if (ending === 'treasure') {
      const chestX = isPortrait ? w * 0.74 : w * 0.82;
      const chestY = floorY + 8;
      const chestScale = charScale * (isPortrait ? 0.34 : 0.44);

      // Soft contact shadow on the stone vault floor
      const shadow = this.add
        .ellipse(chestX, floorY + 2, 210 * chestScale, 36 * chestScale, 0x3a2010, 0.38)
        .setDepth(5);
      shadow.setOrigin(0.5);

      // Warm golden shimmer halo behind the overflowing treasure
      const glow = this.add
        .circle(chestX, chestY - 125 * chestScale, 150 * chestScale, 0xffe082, 0.28)
        .setDepth(5);
      this.tweens.add({
        targets: glow,
        scale: 1.14,
        alpha: 0.42,
        duration: 1300,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      const chestKey = this.textures.exists('ending_treasure_chest')
        ? 'ending_treasure_chest'
        : 'fx_celeb_chest_open';
      const chest = this.add
        .image(chestX, chestY, chestKey)
        .setOrigin(0.5, 0.96)
        .setScale(chestScale)
        .setDepth(6);

      // Gentle celebratory bounce/breathe on the overflowing chest
      this.tweens.add({
        targets: chest,
        scaleX: chestScale * 1.03,
        scaleY: chestScale * 1.04,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      // Rising golden sparkles & starry gems from the open chest
      const spawnChestSparkle = () => {
        if (!this.scene.isActive()) return;
        const sx = chestX + Phaser.Math.Between(-Math.round(70 * chestScale), Math.round(70 * chestScale));
        const sy = chestY - Math.round(130 * chestScale);
        const isStarGem = Math.random() < 0.45;
        const tex = isStarGem ? 'star_gem' : `fx_sparkle_star_${Phaser.Math.Between(0, CONFETTI_COLORS.length - 1)}`;
        const spark = this.add
          .image(sx, sy, tex)
          .setDepth(7)
          .setScale(isStarGem ? 0.055 * charScale : 0.42 * charScale)
          .setAlpha(0.95);
        this.tweens.add({
          targets: spark,
          x: sx + Phaser.Math.Between(-24, 24),
          y: sy - Phaser.Math.Between(48, 92) * charScale,
          scale: isStarGem ? 0.1 * charScale : 0.14 * charScale,
          angle: Phaser.Math.Between(-120, 120),
          alpha: 0,
          duration: 1050,
          ease: 'Cubic.easeOut',
          onComplete: () => spark.destroy(),
        });
      };
      spawnChestSparkle();
      this.treasureSparkleTimer = this.time.addEvent({
        delay: 750,
        loop: true,
        callback: spawnChestSparkle,
      });
    } else if (ending === 'observatory') {
      // Hand-painted storybook brass telescope on a wooden tripod standing on the stone terrace
      if (this.textures.exists('ending_observatory_telescope')) {
        const hasToast = this.dataIn.newlyUnlockedMasteryStickers.length > 0;
        const teleX = isPortrait ? w * 0.77 : isCompact ? w * 0.875 : w * 0.848;
        const teleY = isPortrait ? (hasToast ? h * 0.97 : h * 0.955) : floorY + 18;
        const teleScale = charScale * (isPortrait ? (hasToast ? 0.28 : 0.33) : 0.51);

        // Soft contact shadow on the stone rooftop terrace beneath the wooden tripod
        this.add
          .ellipse(teleX, teleY - 4, 220 * teleScale, 34 * teleScale, 0x261a36, 0.34)
          .setOrigin(0.5)
          .setDepth(5);

        this.add
          .image(teleX, teleY, 'ending_observatory_telescope')
          .setOrigin(0.5, 0.98)
          .setScale(teleScale)
          .setDepth(6);

        // Subtle twinkling starlight glint on the brass telescope's objective lens
        const lensGlint = this.add
          .image(teleX - 150 * teleScale, teleY - 438 * teleScale, 'fx_sparkle_star_0')
          .setDepth(7)
          .setScale(0.36 * charScale)
          .setAlpha(0.85);
        this.tweens.add({
          targets: lensGlint,
          scale: 0.62 * charScale,
          alpha: 0.25,
          angle: 45,
          duration: 1400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      // Animated golden shooting stars streaking across the Cloudtop Observatory sky!
      const spawnShootingStar = () => {
        if (!this.scene.isActive()) return;
        const sx = Phaser.Math.Between(Math.round(w * 0.08), Math.round(w * 0.65));
        const sy = Phaser.Math.Between(Math.round(h * 0.06), Math.round(h * 0.28));
        const star = this.add
          .image(sx, sy, 'star_gem')
          .setScale(0.085)
          .setDepth(3)
          .setAlpha(0.95);
        this.tweens.add({
          targets: star,
          x: sx + Math.round(w * 0.28),
          y: sy + Math.round(h * 0.14),
          angle: 220,
          scale: 0.02,
          alpha: 0,
          duration: 780,
          ease: 'Cubic.easeOut',
          onComplete: () => star.destroy(),
        });
      };
      spawnShootingStar();
      this.shootingStarTimer = this.time.addEvent({
        delay: 1900,
        loop: true,
        callback: spawnShootingStar,
      });
    }

    // Celebratory raining starry gems, sparkles, & colorful confetti!
    const gemCount = ending === 'treasure' ? 14 : ending ? 10 : 7;
    for (let i = 0; i < gemCount; i++) {
      const img = this.add
        .image(Math.random() * w, Math.random() * h * 0.85, 'star_gem')
        .setScale(0.09 + Math.random() * 0.08)
        .setDepth(5)
        .setAlpha(0.88);
      this.confetti.push({
        img,
        vx: (Math.random() - 0.5) * 28,
        vy: 36 + Math.random() * 42,
        vr: (Math.random() - 0.5) * 90,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 14 + Math.random() * 18,
      });
    }

    const ribbonCount = ending ? 36 : 22;
    for (let i = 0; i < ribbonCount; i++) {
      const isSparkle = i % 4 === 0;
      const colorIdx = i % CONFETTI_COLORS.length;
      const img = this.add
        .image(
          Math.random() * w,
          Math.random() * h,
          isSparkle ? `fx_sparkle_star_${colorIdx}` : `fx_confetti_piece_${colorIdx}`,
        )
        .setScale(isSparkle ? 0.35 + Math.random() * 0.35 : 0.75 + Math.random() * 0.65)
        .setDepth(isSparkle ? 25 : 4)
        .setAlpha(0.92);
      this.confetti.push({
        img,
        vx: (Math.random() - 0.5) * 30,
        vy: 48 + Math.random() * 68,
        vr: (Math.random() - 0.5) * 220,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 22 + Math.random() * 28,
      });
    }

    // Victory Parchment Card (safe top margin so record ribbon never clips; scrollable body when content overflows)
    const hasRewards = this.dataIn.awardedCollectibles.length > 0;
    const lbRes = this.dataIn.leaderboardResult;
    const hasRecordBanner = Boolean(lbRes && (lbRes.isNewOverallBest || lbRes.isNewModeBest || lbRes.rankInMode <= 5));
    const isShortLandscape = !isPortrait && h < 500;
    const cardW = isPortrait ? Math.min(358, w - 24) : Math.min(608, w * 0.68);
    const cx = w / 2;

    let titleStr = 'Quest Complete!';
    let subStr = 'Wonderful Math Work!';
    let storyStr = 'You solved every puzzle and collected shimmering starry gems!';

    if (ending) {
      titleStr = ENDING_COPY[ending].title;
      subStr = ENDING_COPY[ending].subtitle;
      storyStr = ENDING_COPY[ending].story;
    } else if (this.dataIn.mode === 'speedrun') {
      titleStr = 'Speed-Run Complete!';
      subStr = `Puzzles Solved: ${this.dataIn.solvedCount}`;
      storyStr = `Time's up! You zoomed through ${this.dataIn.solvedCount} math puzzles!`;
    } else if (this.dataIn.mode === 'skill') {
      const info = SKILL_FLOORS.find((f) => f.id === this.dataIn.skillFloor);
      titleStr = `${info?.name ?? 'Skill Floor'} Mastered!`;
      subStr = `All ${this.dataIn.totalRooms} Rooms Cleared!`;
      storyStr = 'Your math skills are getting stronger with every castle room!';
    }

    // Build scrollable card body content first at local y starting at 0 so we can measure exact contentH
    const bodyContainer = this.add.container(0, 0);
    const contentPadX = isPortrait ? 16 : 20;
    const innerContentW = cardW - contentPadX * 2;
    let curY = isShortLandscape ? 8 : 10;

    const subTxt = this.add
      .text(cx, curY, subStr, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isShortLandscape ? '12.5px' : '13.5px',
        color: '#8d4c1c',
      })
      .setOrigin(0.5, 0);
    bodyContainer.add(subTxt);
    curY += subTxt.height + (isShortLandscape ? 3 : 4);

    const titleTxt = this.add
      .text(cx, curY, titleStr, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '22px' : isShortLandscape ? '25px' : '30px',
        color: '#4a2c18',
        align: 'center',
        wordWrap: { width: innerContentW },
      })
      .setOrigin(0.5, 0);
    bodyContainer.add(titleTxt);
    curY += titleTxt.height + (isShortLandscape ? 5 : 6);

    const storyTxt = this.add
      .text(cx, curY, storyStr, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isPortrait ? '12.5px' : isShortLandscape ? '13px' : '14.5px',
        color: '#5d4037',
        align: 'center',
        wordWrap: { width: innerContentW - 6 },
      })
      .setOrigin(0.5, 0);
    bodyContainer.add(storyTxt);
    curY += storyTxt.height + (isShortLandscape ? 10 : 14);

    // --- END-OF-RUN SUMMARY CARD (3 crisp, kid-friendly stat tiles) ---
    const save = getSave();
    const tileGap = isPortrait ? 8 : 12;
    const summaryW = innerContentW;
    const tileW = Math.floor((summaryW - tileGap * 2) / 3);
    const tileH = isPortrait ? 54 : isShortLandscape ? 50 : 58;
    const summaryY = curY + tileH / 2;
    const accuracyVal = this.dataIn.accuracyPct ?? 100;

    const summaryTiles = [
      {
        value: `🎯 ${accuracyVal}%`,
        label: 'Accuracy',
        bg: 0xe8f5e9,
        border: 0x43a047,
        valueColor: '#1b5e20',
      },
      {
        value: `🔥 ${this.dataIn.bestStreak}x`,
        label: 'Best Streak',
        bg: 0xfff3e0,
        border: 0xef6c00,
        valueColor: '#bf360c',
      },
      {
        value: `★ +${this.dataIn.gemsEarned}`,
        label: 'Starry Gems',
        bg: 0xfffde7,
        border: 0xd49b27,
        valueColor: '#9a5b00',
      },
    ];

    summaryTiles.forEach((tile, idx) => {
      const tx = cx + (idx - 1) * (tileW + tileGap);
      const tg = this.add.graphics();
      tg.fillStyle(tile.bg, 0.98);
      tg.fillRoundedRect(tx - tileW / 2, summaryY - tileH / 2, tileW, tileH, 13);
      tg.lineStyle(2.5, tile.border, 1);
      tg.strokeRoundedRect(tx - tileW / 2, summaryY - tileH / 2, tileW, tileH, 13);
      bodyContainer.add(tg);

      const valTxt = this.add
        .text(tx, summaryY - (isPortrait || isShortLandscape ? 8 : 9), tile.value, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '17px' : isShortLandscape ? '18px' : '21px',
          color: tile.valueColor,
        })
        .setOrigin(0.5);
      if (valTxt.width > tileW - 10) valTxt.setScale((tileW - 10) / valTxt.width);
      bodyContainer.add(valTxt);

      const lblTxt = this.add
        .text(tx, summaryY + (isPortrait || isShortLandscape ? 13 : 15), tile.label, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: isPortrait ? '11px' : '12.5px',
          color: '#5d4037',
        })
        .setOrigin(0.5);
      if (lblTxt.width > tileW - 10) lblTxt.setScale((tileW - 10) / lblTxt.width);
      bodyContainer.add(lblTxt);
    });

    curY += tileH + 8;

    const metaCaption = ending
      ? `Solved: ${this.dataIn.solvedCount}   •   Rooftop Endings: ${save.endingsSeen.length}/${TOTAL_ROOFTOP_ENDINGS}`
      : `Solved: ${this.dataIn.solvedCount}   •   Total Banked: ★ ${save.totalGems}`;
    const metaTxt = this.add
      .text(cx, curY, metaCaption, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isPortrait ? '11.5px' : '13px',
        color: '#795548',
      })
      .setOrigin(0.5, 0);
    if (metaTxt.width > innerContentW) metaTxt.setScale(innerContentW / metaTxt.width);
    bodyContainer.add(metaTxt);
    curY += metaTxt.displayHeight + (hasRewards ? (isShortLandscape ? 10 : 12) : 10);

    // --- COLLECTIBLES REWARD TRAY ---
    if (hasRewards) {
      const trayW = innerContentW;
      const trayH = isPortrait ? 116 : 114;
      const trayY = curY + trayH / 2;

      const trayBg = this.add.graphics();
      trayBg.fillStyle(0xffecb3, 0.85);
      trayBg.fillRoundedRect(cx - trayW / 2, trayY - trayH / 2, trayW, trayH, 16);
      trayBg.lineStyle(3, 0xd49b27, 1);
      trayBg.strokeRoundedRect(cx - trayW / 2, trayY - trayH / 2, trayW, trayH, 16);
      bodyContainer.add(trayBg);

      const trayHeader =
        this.dataIn.newlyUnlockedCollectibles.length > 0
          ? '✨ Collectible Unlocked! Added to Treasure Room! ✨'
          : '🏆 Mode Rewards Earned!';
      const trayHdrTxt = this.add
        .text(cx, trayY - trayH / 2 + 14, trayHeader, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '12.5px' : '14.5px',
          color: '#6d3b14',
        })
        .setOrigin(0.5);
      if (trayHdrTxt.width > trayW - 18) trayHdrTxt.setScale((trayW - 18) / trayHdrTxt.width);
      bodyContainer.add(trayHdrTxt);

      const items = this.dataIn.awardedCollectibles;
      const newSet = new Set(this.dataIn.newlyUnlockedCollectibles);
      const count = items.length;
      const slotW = Math.min(176, (trayW - 20) / count);

      items.forEach((id, idx) => {
        const def = COLLECTIBLE_BY_ID[id];
        if (!def) return;
        const ix = cx + (idx - (count - 1) / 2) * slotW;
        const iy = trayY + 6;
        const isNew = newSet.has(id);

        // Shiny metallic gold border around trophies earned with 100% accuracy!
        const isPerfectRun = accuracyVal >= 100 && this.dataIn.solvedCount > 0;
        if (isPerfectRun) {
          const frameSize = isPortrait ? 52 : 58;
          const goldFrame = createPerfectGoldFrame(this, ix, iy - 7, frameSize, 11, idx);
          bodyContainer.add(goldFrame);
        }

        const isHalfResSheet =
          def.textureKey === 'collectibles_worlds' ||
          def.textureKey === 'collectibles_grades' ||
          def.textureKey === 'collectibles_skill_ranks';
        const iconScale =
          (isPerfectRun ? (isPortrait ? 46 : 52) : isPortrait ? 52 : 60) / (isHalfResSheet ? 128 : 256);
        const icon = this.add
          .image(ix, isPerfectRun ? iy - 1 : iy - 4, def.textureKey, def.frame)
          .setOrigin(0.5, 0.76)
          .setScale(iconScale);
        bodyContainer.add(icon);

        // Cheerful bounce animation on the earned collectible!
        this.tweens.add({
          targets: icon,
          scaleX: iconScale * 1.12,
          scaleY: iconScale * 1.12,
          duration: 620,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
          delay: idx * 140,
        });

        const nameLbl = this.add
          .text(ix, iy + 34, def.name, {
            fontFamily: '"Lilita One", sans-serif',
            fontSize: isPortrait ? '11.5px' : '13px',
            color: '#4a2c18',
            align: 'center',
            wordWrap: { width: slotW - 10 },
          })
          .setOrigin(0.5);
        bodyContainer.add(nameLbl);

        if (isNew) {
          const badge = this.add.container(ix + 34, iy - 22);
          const bgB = this.add.graphics();
          bgB.fillStyle(0xe53935, 1);
          bgB.fillRoundedRect(-22, -11, 44, 22, 8);
          bgB.lineStyle(2, 0xfff59d, 1);
          bgB.strokeRoundedRect(-22, -11, 44, 22, 8);
          badge.add(bgB);
          badge.add(
            this.add
              .text(0, 0, 'NEW!', {
                fontFamily: '"Lilita One", sans-serif',
                fontSize: '12px',
                color: '#ffffff',
              })
              .setOrigin(0.5),
          );
          badge.setAngle(10);
          bodyContainer.add(badge);
          this.tweens.add({
            targets: badge,
            scale: 1.14,
            duration: 420,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      });

      curY += trayH + 10;
    }

    if (this.dataIn.newlyUnlockedMasteryStickers.length > 0 && isShortLandscape) {
      const mIds = this.dataIn.newlyUnlockedMasteryStickers;
      const mNames = mIds.map((id) => STICKER_BY_ID[id]?.name ?? 'Mastery Sticker').join(' & ');
      const mW = innerContentW;
      const mH = 48;
      const mY = curY + mH / 2;
      const mBg = this.add.graphics();
      mBg.fillStyle(0x3a2315, 0.96);
      mBg.fillRoundedRect(cx - mW / 2, mY - mH / 2, mW, mH, 12);
      mBg.lineStyle(2.5, 0xffd54f, 1);
      mBg.strokeRoundedRect(cx - mW / 2, mY - mH / 2, mW, mH, 12);
      bodyContainer.add(mBg);

      const mHeader = this.add
        .text(cx, mY - 9, `👑 New Mastery Sticker${mIds.length > 1 ? 's' : ''} Unlocked!`, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: '13.5px',
          color: '#ffe066',
        })
        .setOrigin(0.5);
      if (mHeader.width > mW - 20) mHeader.setScale((mW - 20) / mHeader.width);
      bodyContainer.add(mHeader);

      const mSub = this.add
        .text(cx, mY + 10, `${mNames} · Check Sticker Album!`, {
          fontFamily: '"Varela Round", sans-serif',
          fontSize: '11.5px',
          color: '#fff8e1',
        })
        .setOrigin(0.5);
      if (mSub.width > mW - 20) mSub.setScale((mW - 20) / mSub.width);
      bodyContainer.add(mSub);

      curY += mH + 8;
    }

    const contentH = Math.ceil(curY + 4);

    // Compute guaranteed non-clipping card frame + pinned footer button bar
    const ribbonH = isPortrait ? 28 : isShortLandscape ? 28 : 32;
    const minTopMargin = hasRecordBanner ? Math.ceil(ribbonH / 2 + 10) : isShortLandscape ? 8 : 16;
    const minBottomMargin = isShortLandscape ? 8 : 16;
    const btnH = isShortLandscape ? 42 : 46;
    const footerH = btnH + (isShortLandscape ? 20 : 24);
    const bodyTopPad = hasRecordBanner ? (isShortLandscape ? 14 : 18) : isShortLandscape ? 6 : 10;
    const maxCardH = Math.max(220, h - minTopMargin - minBottomMargin);
    const idealCardH = bodyTopPad + contentH + footerH;
    const cardH = Math.min(maxCardH, idealCardH);
    const preferredCy = isPortrait
      ? h * 0.44
      : isShortLandscape
        ? minTopMargin + cardH / 2 + Math.max(0, (maxCardH - cardH) * 0.45)
        : h * 0.45;
    const cy = Phaser.Math.Clamp(
      preferredCy,
      minTopMargin + cardH / 2,
      h - minBottomMargin - cardH / 2,
    );
    const topY = cy - cardH / 2;
    const cardBottomY = cy + cardH / 2;
    const bodyTop = topY + bodyTopPad;
    const bodyBottom = cardBottomY - footerH;
    const bodyViewportH = Math.max(80, bodyBottom - bodyTop);
    const maxScrollY = Math.max(0, Math.ceil(contentH - bodyViewportH));

    // Draw parchment card backdrop
    const card = this.add.graphics();
    card.fillStyle(0x3a2214, 0.35);
    card.fillRoundedRect(cx - cardW / 2 + 5, topY + 7, cardW, cardH, 24);
    card.fillStyle(0xfff7e2, 0.96);
    card.fillRoundedRect(cx - cardW / 2, topY, cardW, cardH, 24);
    card.lineStyle(5, 0x6d3b14, 1);
    card.strokeRoundedRect(cx - cardW / 2, topY, cardW, cardH, 24);
    this.uiRoot.add(card);

    // Position scrollable body container inside card and apply clip mask + auto-hiding scrollbar when overflowing
    bodyContainer.setPosition(0, bodyTop);
    this.uiRoot.add(bodyContainer);

    if (maxScrollY > 0) {
      const vpLeft = cx - cardW / 2 + 8;
      const vpWidth = cardW - 16;
      const maskGfx = this.make.graphics({ x: 0, y: 0 });
      maskGfx.fillStyle(0xffffff);
      maskGfx.fillRect(vpLeft, bodyTop, vpWidth, bodyViewportH);
      bodyContainer.setMask(maskGfx.createGeometryMask());

      const scrollbarGfx = this.add.graphics();
      this.uiRoot.add(scrollbarGfx);

      // Subtle parchment divider between scrollable body and pinned action buttons
      const divider = this.add.graphics();
      divider.lineStyle(1.5, 0x8d5524, 0.32);
      divider.lineBetween(cx - cardW / 2 + 18, bodyBottom + 1, cx + cardW / 2 - 18, bodyBottom + 1);
      this.uiRoot.add(divider);

      this.cardScroll = {
        left: vpLeft,
        top: bodyTop,
        width: vpWidth,
        height: bodyViewportH,
        contentH,
        scrollY: 0,
        maxScrollY,
        contentContainer: bodyContainer,
        maskGfx,
        scrollbarGfx,
        trackX: cx + cardW / 2 - 13,
        trackY: bodyTop + 4,
        trackW: 6,
        trackH: Math.max(24, bodyViewportH - 8),
      };
      this.redrawCardScrollbar();
    }

    // Gleaming New Record ribbon perched cleanly on top edge of the parchment card!
    if (hasRecordBanner && lbRes) {
      const isCrown = lbRes.isNewOverallBest || lbRes.isNewModeBest;
      const ribbonCopy = lbRes.isNewOverallBest
        ? '🌟 NEW #1 ALL-TIME RECORD! 🌟'
        : lbRes.isNewModeBest
          ? '🌟 NEW #1 MODE RECORD! 🌟'
          : `🏅 TOP ${lbRes.rankInMode} SINGLE-RUN RECORD!`;
      const ribbonC = this.add.container(cx, topY - 2);
      const rTxt = this.add
        .text(0, 0, ribbonCopy, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '13px' : isShortLandscape ? '14px' : '16px',
          color: '#ffffff',
          stroke: '#4a2c18',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      const rW = Math.min(cardW - 24, rTxt.width + 32);
      const rH = ribbonH;
      const rBg = this.add.graphics();
      rBg.fillStyle(isCrown ? 0xe65100 : 0x7b1fa2, 1);
      rBg.fillRoundedRect(-rW / 2, -rH / 2, rW, rH, 14);
      rBg.lineStyle(3, 0xfff59d, 1);
      rBg.strokeRoundedRect(-rW / 2, -rH / 2, rW, rH, 14);
      ribbonC.add(rBg);
      if (rTxt.width > rW - 16) rTxt.setScale((rW - 16) / rTxt.width);
      ribbonC.add(rTxt);
      ribbonC.add(
        this.add
          .zone(0, 0, Math.max(rW, 44), Math.max(rH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerup', (pointer: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
            if (this.shouldSuppressTap(pointer)) return;
            ev.stopPropagation();
            gameAudio.playConfirm();
            this.scene.start('TreasureRoomScene', { tab: 'leaderboard' });
          }),
      );
      this.uiRoot.add(ribbonC);
      if (isCrown) {
        this.tweens.add({
          targets: ribbonC,
          scale: 1.05,
          duration: 520,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    // Three keyboard-selectable pinned footer buttons: Play Again / Leaderboard / Title Menu
    const btnY = cardBottomY - footerH / 2;
    const gap = isPortrait ? 8 : 14;
    const btnW = isPortrait
      ? Math.floor((cardW - 24 - gap * 2) / 3)
      : Math.min(168, Math.floor((cardW - 36 - gap * 2) / 3));

    const labels = [
      { text: 'Play Again', color: 0x66bb6a, border: 0x2e7d32 },
      { text: isPortrait ? '🏅 Records' : '🏅 Leaderboard', color: 0xffb300, border: 0x6d3b14 },
      { text: 'Title Menu', color: 0x42a5f5, border: 0x1b4f72 },
    ];

    labels.forEach((b, idx) => {
      const bx = cx + (idx - 1) * (btnW + gap);
      const c = this.add.container(bx, btnY);

      const glow = this.add.graphics().setName('glow');
      glow.lineStyle(4, 0xfff59d, 1);
      glow.strokeRoundedRect(-btnW / 2 - 5, -btnH / 2 - 5, btnW + 10, btnH + 10, 16);
      c.add(glow);

      const g = this.add.graphics();
      g.fillStyle(b.color, 1);
      g.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 14);
      g.lineStyle(3, b.border, 1);
      g.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 14);
      c.add(g);

      const lbl = this.add
        .text(0, 0, b.text, {
          fontFamily: '"Lilita One", sans-serif',
          fontSize: isPortrait ? '15px' : isShortLandscape ? '16.5px' : '18px',
          color: '#ffffff',
          stroke: '#3e2723',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      if (lbl.width > btnW - 12) {
        lbl.setScale((btnW - 12) / lbl.width);
      }
      c.add(lbl);

      c.add(
        this.add
          .zone(0, 0, Math.max(btnW, 44), Math.max(btnH, 44))
          .setInteractive({ useHandCursor: true })
          .on('pointerover', () => {
            if (this.activeScrollDrag?.moved) return;
            this.selectedBtn = idx;
            this.refreshButtons();
          })
          .on('pointerup', (pointer: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
            if (this.shouldSuppressTap(pointer)) return;
            ev.stopPropagation();
            this.selectedBtn = idx;
            this.confirmButton();
          }),
      );

      this.btnContainers.push(c);
      this.uiRoot.add(c);
    });

    // --- CELEBRATORY "NEW MASTERY STICKER UNLOCKED!" TOAST / BADGE ---
    if (this.dataIn.newlyUnlockedMasteryStickers.length > 0 && !isShortLandscape) {
      this.buildMasteryUnlockToast(w, h, cx, cardBottomY, isPortrait, isCompact);
    }

    this.refreshButtons();
  }

  private clearCardScroll(): void {
    if (this.cardScroll) {
      this.cardScroll.contentContainer?.clearMask(true);
      this.cardScroll.maskGfx?.destroy();
      this.cardScroll = undefined;
    }
    this.activeScrollDrag = undefined;
    this.pointerGesture = undefined;
  }

  private setCardScrollY(nextY: number): void {
    const vp = this.cardScroll;
    if (!vp) return;
    vp.scrollY = Phaser.Math.Clamp(nextY, 0, vp.maxScrollY);
    vp.contentContainer.y = vp.top - vp.scrollY;
    this.redrawCardScrollbar();
  }

  private redrawCardScrollbar(): void {
    const vp = this.cardScroll;
    if (!vp || !vp.scrollbarGfx || !vp.scrollbarGfx.active) return;
    const g = vp.scrollbarGfx;
    g.clear();
    if (vp.maxScrollY <= 0) return;

    // Subtle track on the right inside edge of the parchment card
    g.fillStyle(0x8d5524, 0.22);
    g.fillRoundedRect(vp.trackX, vp.trackY, vp.trackW, vp.trackH, 3);

    const visibleRatio = Phaser.Math.Clamp(vp.height / Math.max(1, vp.contentH), 0.16, 1);
    const thumbH = Math.max(24, Math.round(vp.trackH * visibleRatio));
    const scrollRatio = vp.maxScrollY > 0 ? vp.scrollY / vp.maxScrollY : 0;
    const thumbY = vp.trackY + Math.round((vp.trackH - thumbH) * scrollRatio);

    g.fillStyle(0x8d4c1c, 0.85);
    g.fillRoundedRect(vp.trackX, thumbY, vp.trackW, thumbH, 3);
    g.lineStyle(1, 0xffd54f, 0.7);
    g.strokeRoundedRect(vp.trackX, thumbY, vp.trackW, thumbH, 3);
  }

  private shouldSuppressTap(pointer: Phaser.Input.Pointer): boolean {
    if (this.time.now < this.suppressClickUntil) return true;
    if (!this.pointerGesture || this.pointerGesture.pointerId !== pointer.id) return true;
    const threshold = EndingScene.SCROLL_TAP_THRESHOLD_PX;
    if (this.activeScrollDrag && this.activeScrollDrag.pointerId === pointer.id) {
      if (this.activeScrollDrag.moved || this.activeScrollDrag.totalTravel > threshold) {
        return true;
      }
    }
    if (this.pointerGesture.totalTravel > threshold) return true;
    if (Math.hypot(pointer.x - pointer.downX, pointer.y - pointer.downY) > threshold) {
      return true;
    }
    return false;
  }

  private buildMasteryUnlockToast(
    w: number,
    h: number,
    cx: number,
    cardBottomY: number,
    isPortrait: boolean,
    isCompact: boolean,
  ): void {
    const ids = this.dataIn.newlyUnlockedMasteryStickers;
    const names = ids
      .map((id) => STICKER_BY_ID[id]?.name ?? 'Mastery Sticker')
      .join(' & ');
    const headerStr =
      ids.length === 1
        ? '👑 New Mastery Sticker Unlocked!'
        : `👑 ${ids.length} New Mastery Stickers Unlocked!`;

    const toastW = isPortrait ? Math.min(352, w - 24) : Math.min(540, w - 40);
    const toastH = isCompact && !isPortrait ? 58 : 74;
    const spaceBelow = h - cardBottomY;
    const toastY =
      spaceBelow >= toastH + 18
        ? Math.min(cardBottomY + 14 + toastH / 2, h - toastH / 2 - 12)
        : Math.max(toastH / 2 + 10, h - toastH / 2 - 10);

    const toast = this.add.container(cx, toastY).setDepth(40).setScale(0.84);

    // Warm golden glow shadow + gilded parchment toast pill
    const bg = this.add.graphics();
    bg.fillStyle(0xffca28, 0.28);
    bg.fillRoundedRect(-toastW / 2 - 5, -toastH / 2 - 5, toastW + 10, toastH + 10, 20);
    bg.fillStyle(0x3a2315, 0.96);
    bg.fillRoundedRect(-toastW / 2, -toastH / 2, toastW, toastH, 16);
    bg.lineStyle(3.5, 0xffd54f, 1);
    bg.strokeRoundedRect(-toastW / 2, -toastH / 2, toastW, toastH, 16);
    toast.add(bg);

    // Show miniature Mastery Sticker icon(s) on the left of the toast
    const shownIds = ids.slice(0, 2);
    const iconBaseX = -toastW / 2 + (shownIds.length > 1 ? 32 : 38);
    shownIds.forEach((sid, idx) => {
      const ix = iconBaseX + idx * 34;
      const halo = this.add.circle(ix, 0, 22, 0xffd54f, 0.3);
      toast.add(halo);
      const icon = this.add.image(ix, 0, getStickerTextureKey(sid)).setScale(toastH < 64 ? 0.36 : 0.44);
      toast.add(icon);
      this.tweens.add({
        targets: icon,
        scale: toastH < 64 ? 0.41 : 0.5,
        duration: 540,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        delay: idx * 140,
      });
    });

    // Twinkling corner sparkles
    const spLeft = this.add.image(-toastW / 2 + 10, -toastH / 2 + 10, MASTERY_SPARKLE_TEX).setScale(0.7);
    const spRight = this.add.image(toastW / 2 - 10, -toastH / 2 + 10, MASTERY_SPARKLE_TEX).setScale(0.7);
    toast.add([spLeft, spRight]);
    this.tweens.add({
      targets: [spLeft, spRight],
      angle: 180,
      scale: 0.95,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const textLeftX = iconBaseX + (shownIds.length - 1) * 34 + 34;
    const actionW = isPortrait ? 78 : 96;
    const maxTextW = toastW / 2 - actionW - 14 - textLeftX;

    const headTxt = this.add
      .text(textLeftX, -12, headerStr, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '14px' : '17px',
        color: '#ffe066',
        stroke: '#241510',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);
    if (headTxt.width > maxTextW) headTxt.setScale(maxTextW / headTxt.width);
    toast.add(headTxt);

    const subTxt = this.add
      .text(textLeftX, 12, names, {
        fontFamily: '"Varela Round", sans-serif',
        fontSize: isPortrait ? '12px' : '14px',
        color: '#fff8e1',
      })
      .setOrigin(0, 0.5);
    if (subTxt.width > maxTextW) subTxt.setScale(maxTextW / subTxt.width);
    toast.add(subTxt);

    // Tappable "Album →" pill on right side of toast
    const pillX = toastW / 2 - actionW / 2 - 10;
    const pillH = 32;
    const pillBg = this.add.graphics();
    pillBg.fillStyle(0xffb300, 1);
    pillBg.fillRoundedRect(pillX - actionW / 2, -pillH / 2, actionW, pillH, 10);
    pillBg.lineStyle(2, 0xfff59d, 1);
    pillBg.strokeRoundedRect(pillX - actionW / 2, -pillH / 2, actionW, pillH, 10);
    toast.add(pillBg);

    const pillTxt = this.add
      .text(pillX, 0, 'Album →', {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: isPortrait ? '12.5px' : '14px',
        color: '#3e2723',
      })
      .setOrigin(0.5);
    toast.add(pillTxt);

    const hit = this.add
      .zone(0, 0, toastW, Math.max(toastH, 44))
      .setInteractive({ useHandCursor: true })
      .on('pointerup', (pointer: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        if (this.shouldSuppressTap(pointer)) return;
        ev.stopPropagation();
        gameAudio.playConfirm();
        this.scene.start('StickerAlbumScene', { returnTo: 'title' });
      });
    toast.add(hit);

    this.uiRoot.add(toast);

    // Crisp pop-in celebratory entrance!
    this.tweens.add({
      targets: toast,
      scale: 1,
      duration: 380,
      ease: 'Back.easeOut',
    });
  }

  private bindInput(): void {
    this.input.keyboard?.on('keydown-LEFT', () => this.moveBtn(-1));
    this.input.keyboard?.on('keydown-UP', () => this.moveBtn(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.moveBtn(1));
    this.input.keyboard?.on('keydown-DOWN', () => this.moveBtn(1));
    this.input.keyboard?.on('keydown-SPACE', () => this.confirmButton());
    this.input.keyboard?.on('keydown-ENTER', () => this.confirmButton());
    this.input.keyboard?.on('keydown-ESC', () => {
      gameAudio.playMove();
      this.scene.start('TitleScene');
    });

    this.input.on(
      'wheel',
      (
        pointer: Phaser.Input.Pointer,
        _gos: Phaser.GameObjects.GameObject[],
        _deltaX: number,
        deltaY: number,
      ) => {
        const vp = this.cardScroll;
        if (!vp || vp.maxScrollY <= 0) return;
        if (
          pointer.x >= vp.left - 10 &&
          pointer.x <= vp.left + vp.width + 20 &&
          pointer.y >= vp.top - 10 &&
          pointer.y <= vp.top + vp.height + 10
        ) {
          this.setCardScrollY(vp.scrollY + deltaY * 0.65);
        }
      },
    );

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.time.now < this.suppressClickUntil) return;
      this.pointerGesture = {
        pointerId: pointer.id,
        downX: pointer.x,
        downY: pointer.y,
        lastX: pointer.x,
        lastY: pointer.y,
        totalTravel: 0,
      };
      const vp = this.cardScroll;
      if (!vp || vp.maxScrollY <= 0) return;
      if (
        pointer.x >= vp.trackX - 10 &&
        pointer.x <= vp.trackX + vp.trackW + 12 &&
        pointer.y >= vp.trackY - 4 &&
        pointer.y <= vp.trackY + vp.trackH + 4
      ) {
        const ratio = Phaser.Math.Clamp((pointer.y - vp.trackY) / Math.max(1, vp.trackH), 0, 1);
        this.setCardScrollY(ratio * vp.maxScrollY);
        this.activeScrollDrag = {
          kind: 'card_thumb',
          pointerId: pointer.id,
          startPointerY: pointer.y,
          lastPointerX: pointer.x,
          lastPointerY: pointer.y,
          totalTravel: EndingScene.SCROLL_TAP_THRESHOLD_PX + 1,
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
          kind: 'card_content',
          pointerId: pointer.id,
          startPointerY: pointer.y,
          lastPointerX: pointer.x,
          lastPointerY: pointer.y,
          totalTravel: 0,
          startScroll: vp.scrollY,
          moved: false,
        };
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
      const vp = this.cardScroll;
      if (!drag || !vp || drag.pointerId !== pointer.id) return;
      const stepDist = Math.hypot(pointer.x - drag.lastPointerX, pointer.y - drag.lastPointerY);
      drag.totalTravel += stepDist;
      drag.lastPointerX = pointer.x;
      drag.lastPointerY = pointer.y;
      const netDy = pointer.y - drag.startPointerY;
      if (
        !drag.moved &&
        (drag.totalTravel > EndingScene.SCROLL_TAP_THRESHOLD_PX ||
          Math.abs(netDy) > EndingScene.SCROLL_TAP_THRESHOLD_PX)
      ) {
        drag.moved = true;
      }
      if (drag.kind === 'card_content' && drag.moved) {
        this.setCardScrollY(drag.startScroll - netDy);
      } else if (drag.kind === 'card_thumb') {
        const trackRatio = netDy / Math.max(1, vp.trackH);
        this.setCardScrollY(drag.startScroll + trackRatio * vp.maxScrollY);
      }
    });

    const finishDrag = (pointer: Phaser.Input.Pointer) => {
      const dragMoved =
        this.activeScrollDrag &&
        this.activeScrollDrag.pointerId === pointer.id &&
        (this.activeScrollDrag.moved ||
          this.activeScrollDrag.totalTravel > EndingScene.SCROLL_TAP_THRESHOLD_PX);
      const gestureMoved =
        this.pointerGesture &&
        this.pointerGesture.pointerId === pointer.id &&
        this.pointerGesture.totalTravel > EndingScene.SCROLL_TAP_THRESHOLD_PX;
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
    this.input.on('pointerup', finishDrag);
    this.input.on('pointerupoutside', finishDrag);
  }

  private moveBtn(delta: number): void {
    gameAudio.playMove();
    const count = this.btnContainers.length || 3;
    this.selectedBtn = (this.selectedBtn + delta + count) % count;
    this.refreshButtons();
  }

  private refreshButtons(): void {
    this.btnContainers.forEach((c, idx) => {
      const sel = idx === this.selectedBtn;
      const glow = c.getByName('glow') as Phaser.GameObjects.Graphics | null;
      if (glow) glow.setVisible(sel);
      c.setScale(sel ? 1.07 : 0.96);
    });
  }

  private confirmButton(): void {
    gameAudio.playConfirm();
    if (this.selectedBtn === 0) {
      this.scene.start('GameScene', {
        mode: this.dataIn.mode,
        skillFloor: this.dataIn.skillFloor,
      });
    } else if (this.selectedBtn === 1) {
      this.scene.start('TreasureRoomScene', { tab: 'leaderboard' });
    } else {
      this.scene.start('TitleScene');
    }
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    const w = this.scale.width;
    const h = this.scale.height;
    for (const c of this.confetti) {
      c.img.x += (c.vx + Math.sin(time * 0.003 + c.swayPhase) * c.swayAmp) * dt;
      c.img.y += c.vy * dt;
      c.img.angle += c.vr * dt;
      if (c.img.y > h + 30) {
        c.img.y = -30;
        c.img.x = Math.random() * w;
      }
    }
  }
}
