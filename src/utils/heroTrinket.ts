import Phaser from 'phaser';
import { COSMETIC_BY_ID, type TrinketCosmeticId } from '../data/cosmetics';
import { gameAudio } from '../services/audio';
import { getSave } from '../services/storage';

function getTrinketTextureKey(id: TrinketCosmeticId): string {
  return `cosmetic_icon_${id}`;
}

type PetReactionKind = 'solve' | 'streak' | 'equip' | 'tap';

const PET_QUIPS: Record<TrinketCosmeticId, readonly string[]> = {
  trinket_none: ['Hi!'],
  trinket_barnaby_owl: ['Hoo-hoo!', 'Wise choice!', 'Owl cheer!'],
  trinket_clockwork_pup: ['Arf! Whirr!', 'Tick-tock!', 'Good pup!'],
  trinket_inky_octopus: ['Bloop-bloop!', 'High eight!', 'Squishy!'],
  trinket_astral_cat: ['Purr-star!', 'Meow-gic!', 'Starry purr!'],
  trinket_star_sprite: ['Twinkle!', 'Shine on!', 'Starry hi!'],
  trinket_bubble_buddy: ['Pop-pop!', 'Floaty fun!', 'Bubbly!'],
  trinket_pocket_phoenix: ['Chirp-spark!', 'Toasty!', 'Flare up!'],
  trinket_mini_dragon: ['Rawr-puff!', 'Tiny roar!', 'Wing flap!'],
  trinket_clover: ['Lucky day!', 'Four leaves!', 'Good luck!'],
  trinket_horseshoe: ['Clink-spark!', 'Lucky charm!', 'Giddy-up!'],
  trinket_lantern: ['Cozy glow!', 'Bright idea!', 'Warm light!'],
  trinket_halo_crown: ['Royal shine!', 'Star power!', 'Sparkle!'],
};

let petQuipCounter = 0;

/**
 * Ensures the "None" icon texture exists (and a tiny heart particle texture for pet reactions).
 * All 12 Pet & Trinket hand-drawn watercolor sprites are loaded in BootScene.
 */
export function ensureTrinketTextures(scene: Phaser.Scene): void {
  const noneKey = getTrinketTextureKey('trinket_none');
  if (!scene.textures.exists(noneKey)) {
    const size = 128;
    const canvasTex = scene.textures.createCanvas(noneKey, size, size);
    if (canvasTex) {
      const ctx = canvasTex.getContext();
      ctx.clearRect(0, 0, size, size);
      drawNoneIcon(ctx);
      canvasTex.refresh();
    }
  }

  if (!scene.textures.exists('pet_react_heart')) {
    const size = 48;
    const canvasTex = scene.textures.createCanvas('pet_react_heart', size, size);
    if (canvasTex) {
      const ctx = canvasTex.getContext();
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.fillStyle = '#ff6b8b';
      ctx.strokeStyle = '#6d1b30';
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(24, 39);
      ctx.bezierCurveTo(10, 29, 6, 18, 13, 12);
      ctx.bezierCurveTo(18, 8, 23, 11, 24, 16);
      ctx.bezierCurveTo(25, 11, 30, 8, 35, 12);
      ctx.bezierCurveTo(42, 18, 38, 29, 24, 39);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Little shine dot
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(16, 17, 3.2, 2, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      canvasTex.refresh();
    }
  }
}

function drawNoneIcon(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.strokeStyle = '#8d6e63';
  ctx.lineWidth = 5;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(64, 64, 38, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(42, 42);
  ctx.lineTo(86, 86);
  ctx.stroke();
  ctx.restore();
}

const FOLLOWER_DATA_KEY = '__heroTrinketFollower';

/**
 * Floating/orbiting pet companion or glowing trinket that automatically follows any hero sprite
 * across TitleScene, GameScene, EndingScene, and TreasureRoomScene, with idle bobbing,
 * joyful solve/streak reactions, and interactive Pet Quirks when tapped!
 */
class HeroTrinketFollower {
  private scene: Phaser.Scene;
  private hero: Phaser.GameObjects.Sprite;
  private trinketId: TrinketCosmeticId;
  private glow: Phaser.GameObjects.Arc;
  private icon: Phaser.GameObjects.Image;
  private curX = 0;
  private curY = 0;
  private initialized = false;
  private destroyed = false;
  private phase = Math.random() * Math.PI * 2;
  private reactTimeMs = 0;
  private reactDurationMs = 0;
  private reactKind: PetReactionKind = 'solve';
  private tapSpinDir = 1;
  private lastTapAt = -9999;
  private onPostUpdateBound: (time: number, delta: number) => void;
  private onDestroyBound: () => void;
  private readonly worldMatrix = new Phaser.GameObjects.Components.TransformMatrix();
  private readonly targetBuf = {
    x: 0,
    y: 0,
    scale: 1,
    depth: 0,
    visible: false,
    alpha: 1,
    heroScale: 1,
  };

  constructor(
    scene: Phaser.Scene,
    hero: Phaser.GameObjects.Sprite,
    trinketId: TrinketCosmeticId,
  ) {
    this.scene = scene;
    this.hero = hero;
    this.trinketId = trinketId;

    ensureTrinketTextures(scene);

    this.glow = scene.add.circle(hero.x, hero.y, 24, 0xffe082, 0.28);
    this.icon = scene.add.image(hero.x, hero.y, getTrinketTextureKey(trinketId));
    this.icon.setInteractive({ useHandCursor: true }).on(
      'pointerdown',
      (
        _pointer: Phaser.Input.Pointer,
        _lx: number,
        _ly: number,
        event?: Phaser.Types.Input.EventData,
      ) => {
        event?.stopPropagation?.();
        this.triggerTapQuirk();
      },
    );

    this.applyTrinketStyle();
    this.syncImmediate();

    this.onPostUpdateBound = (time: number, delta: number) => this.update(time, delta);
    this.onDestroyBound = () => this.destroy();

    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.onPostUpdateBound);
    hero.once(Phaser.GameObjects.Events.DESTROY, this.onDestroyBound);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onDestroyBound);
  }

  public setTrinket(nextId: TrinketCosmeticId): void {
    if (this.destroyed) return;
    if (this.trinketId === nextId) return;
    this.trinketId = nextId;
    ensureTrinketTextures(this.scene);
    this.applyTrinketStyle();
    this.initialized = false;
    this.syncImmediate();
  }

  /**
   * Interactive Pet Quirk: bouncy spin-hop, cheerful sound effect, sparkles/hearts,
   * and a short pet-specific speech bubble when the player taps or clicks the pet!
   */
  public triggerTapQuirk(): boolean {
    if (this.destroyed || this.trinketId === 'trinket_none' || !this.icon.visible) return false;
    const now = this.scene.time?.now ?? performance.now();
    if (now - this.lastTapAt < 380) return false;
    this.lastTapAt = now;
    this.tapSpinDir = -this.tapSpinDir;

    gameAudio.playPetTap();
    try {
      navigator.vibrate?.(10);
    } catch {
      // ignore unsupported
    }

    this.triggerReaction('tap');
    this.spawnPetSpeechBubble();
    return true;
  }

  private spawnPetSpeechBubble(): void {
    const quips = PET_QUIPS[this.trinketId] ?? PET_QUIPS.trinket_none;
    const text = quips[petQuipCounter % quips.length];
    petQuipCounter += 1;

    const def = COSMETIC_BY_ID[this.trinketId];
    const borderCol = def?.accentColor ?? 0x6d3b14;
    const ox = Phaser.Math.Clamp(this.icon.x, 70, this.scene.scale.width - 70);
    const oy = Math.max(46, this.icon.y - 34);
    const depth = Math.max(32, this.icon.depth + 3);

    const bubble = this.scene.add.container(ox, oy).setDepth(depth).setScale(0.45);
    const lbl = this.scene.add
      .text(0, 0, text, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: '15px',
        color: '#4a2c18',
      })
      .setOrigin(0.5);

    const padX = 12;
    const padY = 6;
    const bw = Math.max(54, lbl.width + padX * 2);
    const bh = lbl.height + padY * 2;

    const bg = this.scene.add.graphics();
    bg.fillStyle(0x3a2214, 0.25);
    bg.fillRoundedRect(-bw / 2 + 2, -bh / 2 + 3, bw, bh, 12);
    bg.fillStyle(0xfff9e6, 0.98);
    bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
    bg.lineStyle(2.5, borderCol, 1);
    bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
    // Tiny speech pointer triangle at bottom
    bg.fillStyle(0xfff9e6, 0.98);
    bg.fillTriangle(-5, bh / 2 - 1, 5, bh / 2 - 1, 0, bh / 2 + 7);
    bg.lineStyle(2, borderCol, 1);
    bg.lineBetween(-5, bh / 2, 0, bh / 2 + 7);
    bg.lineBetween(5, bh / 2, 0, bh / 2 + 7);

    bubble.add([bg, lbl]);

    this.scene.tweens.add({
      targets: bubble,
      scale: 1,
      y: oy - 18,
      duration: 200,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!bubble.active) return;
        this.scene.tweens.add({
          targets: bubble,
          y: oy - 44,
          alpha: 0,
          delay: 520,
          duration: 340,
          ease: 'Cubic.easeIn',
          onComplete: () => bubble.destroy(),
        });
      },
    });
  }

  /**
   * Triggers a cute happy hop, wiggle, and sparkle/heart burst on the pet/trinket!
   */
  public triggerReaction(kind: PetReactionKind = 'solve'): void {
    if (this.destroyed || this.trinketId === 'trinket_none' || !this.icon.visible) return;
    this.reactKind = kind;
    this.reactTimeMs = 0;
    this.reactDurationMs = kind === 'streak' ? 860 : kind === 'tap' ? 680 : 580;

    const def = COSMETIC_BY_ID[this.trinketId];
    const baseDepth = this.icon.depth + 0.4;
    const ox = this.icon.x;
    const oy = this.icon.y;

    // Cute floating heart (for pets & companions) or golden sparkles (for trinkets)
    const isPet = def?.shelf === 'pets' || def?.shelf === 'companions';
    const heartCount =
      kind === 'streak' ? (isPet ? 3 : 2) : kind === 'tap' ? (isPet ? 2 : 1) : isPet ? 1 : 0;
    for (let i = 0; i < heartCount; i++) {
      const delay = i * 95;
      const hx = ox + (i - (heartCount - 1) / 2) * 16;
      const hy = oy - 14;
      const heart = this.scene.add
        .image(hx, hy, 'pet_react_heart')
        .setScale(0.28)
        .setDepth(baseDepth + 0.1)
        .setAlpha(0);
      this.scene.tweens.add({
        targets: heart,
        y: hy - (kind === 'streak' ? 42 : 32),
        x: hx + (Math.random() - 0.5) * 20,
        scale: kind === 'streak' ? 0.52 : 0.46,
        alpha: { from: 1, to: 0 },
        angle: (Math.random() - 0.5) * 28,
        delay,
        duration: 640,
        ease: 'Cubic.easeOut',
        onComplete: () => heart.destroy(),
      });
    }

    // Sparkling stars around the pet/trinket
    const sparkCount = kind === 'streak' ? 7 : kind === 'tap' ? 6 : 4;
    const sparkTint = def?.reactionColor ?? 0xffe082;
    for (let i = 0; i < sparkCount; i++) {
      const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.4;
      const dist = (kind === 'streak' ? 32 : kind === 'tap' ? 28 : 22) + Math.random() * 18;
      const star = this.scene.add
        .image(ox, oy, 'star_gem')
        .setScale(0.055)
        .setTint(sparkTint)
        .setDepth(baseDepth);
      this.scene.tweens.add({
        targets: star,
        x: ox + Math.cos(angle) * dist,
        y: oy + Math.sin(angle) * dist - 8,
        scale: kind === 'streak' ? 0.095 : 0.08,
        alpha: 0,
        angle: (Math.random() - 0.5) * 220,
        duration: 460 + Math.random() * 180,
        ease: 'Cubic.easeOut',
        onComplete: () => star.destroy(),
      });
    }
  }

  private applyTrinketStyle(): void {
    const active = this.trinketId !== 'trinket_none';
    this.icon.setVisible(active);
    this.glow.setVisible(active);
    if (this.icon.input) {
      this.icon.input.enabled = active;
    }
    if (!active) return;

    const texKey = getTrinketTextureKey(this.trinketId);
    if (this.scene.textures.exists(texKey)) {
      this.icon.setTexture(texKey);
    }

    const def = COSMETIC_BY_ID[this.trinketId];
    const glowColor = def?.glowColor ?? 0xffe082;
    this.glow.setFillStyle(glowColor, this.trinketId === 'trinket_halo_crown' ? 0.32 : 0.24);
  }

  private computeTarget(time: number): typeof this.targetBuf {
    const mat = this.hero.getWorldTransformMatrix(this.worldMatrix);
    const worldX = mat.tx;
    const worldY = mat.ty;
    const scaleX = Math.hypot(mat.a, mat.b) || 1;
    const scaleY = Math.hypot(mat.c, mat.d) || 1;
    const heroScale = (scaleX + scaleY) * 0.5;

    const parent = this.hero.parentContainer;
    const baseDepth = parent ? parent.depth + 1 : this.hero.depth + 0.5;
    const isVis =
      this.hero.active &&
      this.hero.visible &&
      (!parent || parent.visible) &&
      this.trinketId !== 'trinket_none';
    const alpha = this.hero.alpha * (parent ? parent.alpha : 1);

    const def = COSMETIC_BY_ID[this.trinketId];
    const baseScale = def?.scaleFactor ?? 0.42;

    // Hero sprite frame height is ~256px (with character ~170px tall above feet origin)
    const charH = 172 * heroScale;
    const t = time * 0.0032 + this.phase;
    const out = this.targetBuf;

    if (this.trinketId === 'trinket_halo_crown') {
      // Hovering glowing crown right above the hero's head!
      out.x = worldX + Math.sin(t * 0.9) * 2.5 * heroScale;
      out.y = worldY - charH * 1.07 + Math.sin(t * 1.6) * 3.5 * heroScale;
    } else {
      // Floating pet/companion orbiting playfully near hero's upper-back / shoulder
      out.x = worldX - 60 * heroScale + Math.cos(t * 0.85) * 8 * heroScale;
      out.y = worldY - charH * 0.78 + Math.sin(t * 1.35) * 9 * heroScale;
    }
    out.scale = baseScale * heroScale;
    out.depth = baseDepth;
    out.visible = isVis;
    out.alpha = alpha;
    out.heroScale = heroScale;
    return out;
  }

  private syncImmediate(): void {
    if (this.destroyed || !this.hero?.active) return;
    if (this.trinketId === 'trinket_none') {
      this.icon.setVisible(false);
      this.glow.setVisible(false);
      return;
    }
    const target = this.computeTarget(this.scene.time?.now ?? 0);
    this.curX = target.x;
    this.curY = target.y;
    this.initialized = true;
    this.applyTransform(target, this.scene.time?.now ?? 0);
  }

  private applyTransform(target: typeof this.targetBuf, time: number): void {
    this.icon.setVisible(target.visible);
    this.glow.setVisible(target.visible);
    if (!target.visible) return;

    const t = time * 0.0032 + this.phase;
    let scaleXMult = 1 + Math.sin(t * 1.8) * 0.045;
    let scaleYMult = 1 - Math.sin(t * 1.8) * 0.035;
    let hopY = 0;
    let extraAngle = 0;

    // Joyful hop + squash-stretch + wiggle (or 360° spin-hop on tap!) during reactions
    if (this.reactDurationMs > 0 && this.reactTimeMs < this.reactDurationMs) {
      const p = this.reactTimeMs / this.reactDurationMs;
      if (this.reactKind === 'tap') {
        const hopWave = Math.sin(p * Math.PI);
        hopY = -hopWave * 28 * target.heroScale;
        const bouncePop = 1 + hopWave * 0.24;
        scaleXMult *= bouncePop;
        scaleYMult *= bouncePop;
        // Smooth ease-out 360° joyful spin!
        const eased = 1 - Math.pow(1 - p, 2.2);
        extraAngle = eased * 360 * this.tapSpinDir;
      } else {
        const hops = this.reactKind === 'streak' ? 2 : 1;
        const hopWave = Math.abs(Math.sin(p * Math.PI * hops));
        const amp = this.reactKind === 'streak' ? 26 : 18;
        hopY = -hopWave * amp * target.heroScale;
        const bouncePop = 1 + hopWave * 0.18;
        scaleXMult *= bouncePop;
        scaleYMult *= bouncePop;
        extraAngle = Math.sin(p * Math.PI * hops * 2) * (this.reactKind === 'streak' ? 18 : 13);
      }
    }

    const baseAngle =
      this.trinketId === 'trinket_halo_crown'
        ? Math.sin(t * 1.2) * 5
        : Math.sin(t * 1.4) * 8;

    this.icon.setPosition(this.curX, this.curY + hopY);
    this.icon.setScale(target.scale * scaleXMult, target.scale * scaleYMult);
    this.icon.setDepth(target.depth + 0.1);
    this.icon.setAlpha(target.alpha);
    this.icon.setAngle(baseAngle + extraAngle);

    this.glow.setPosition(this.curX, this.curY + hopY);
    const glowBoost = this.reactDurationMs > 0 && this.reactTimeMs < this.reactDurationMs ? 1.28 : 1;
    this.glow.setScale(target.scale * 2.1 * glowBoost * (1 + Math.sin(t * 2.1) * 0.14));
    this.glow.setDepth(target.depth);
    this.glow.setAlpha(target.alpha * 0.85);
  }

  private update(time: number, delta: number): void {
    if (this.destroyed || !this.hero?.active) {
      this.destroy();
      return;
    }
    if (this.trinketId === 'trinket_none') {
      return;
    }
    if (this.reactDurationMs > 0 && this.reactTimeMs < this.reactDurationMs) {
      this.reactTimeMs += delta;
      if (this.reactTimeMs >= this.reactDurationMs) {
        this.reactDurationMs = 0;
        this.reactTimeMs = 0;
      }
    }

    const target = this.computeTarget(time);
    if (!this.initialized) {
      this.curX = target.x;
      this.curY = target.y;
      this.initialized = true;
    } else {
      const dist = Math.hypot(target.x - this.curX, target.y - this.curY);
      if (dist > 180 || this.trinketId === 'trinket_halo_crown') {
        const factor = this.trinketId === 'trinket_halo_crown' ? 0.45 : 1;
        this.curX += (target.x - this.curX) * factor;
        this.curY += (target.y - this.curY) * factor;
      } else {
        const lerp = 1 - Math.exp(-(delta / 1000) * 9.5);
        this.curX += (target.x - this.curX) * lerp;
        this.curY += (target.y - this.curY) * lerp;
      }
    }
    this.applyTransform(target, time);
  }

  public destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene?.events?.off(Phaser.Scenes.Events.POST_UPDATE, this.onPostUpdateBound);
    this.scene?.events?.off(Phaser.Scenes.Events.SHUTDOWN, this.onDestroyBound);
    this.hero?.off(Phaser.GameObjects.Events.DESTROY, this.onDestroyBound);
    if (this.icon?.active) this.icon.destroy();
    if (this.glow?.active) this.glow.destroy();
  }
}

export function attachOrSyncHeroTrinket(
  scene: Phaser.Scene,
  hero: Phaser.GameObjects.Sprite,
  overrideTrinket?: TrinketCosmeticId,
): HeroTrinketFollower {
  const trinketId = overrideTrinket ?? getSave().equippedCosmetics.trinket ?? 'trinket_none';
  const existing = hero.getData(FOLLOWER_DATA_KEY) as HeroTrinketFollower | undefined;
  if (existing) {
    existing.setTrinket(trinketId);
    return existing;
  }
  const follower = new HeroTrinketFollower(scene, hero, trinketId);
  hero.setData(FOLLOWER_DATA_KEY, follower);
  return follower;
}

export function triggerHeroPetReaction(
  hero: Phaser.GameObjects.Sprite | undefined,
  kind: PetReactionKind = 'solve',
): void {
  if (!hero?.active) return;
  const follower = hero.getData(FOLLOWER_DATA_KEY) as HeroTrinketFollower | undefined;
  follower?.triggerReaction(kind);
}

export function triggerHeroPetTap(hero: Phaser.GameObjects.Sprite | undefined): boolean {
  if (!hero?.active) return false;
  const follower = hero.getData(FOLLOWER_DATA_KEY) as HeroTrinketFollower | undefined;
  return follower?.triggerTapQuirk() ?? false;
}
