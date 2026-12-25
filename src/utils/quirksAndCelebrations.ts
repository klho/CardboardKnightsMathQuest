import Phaser from 'phaser';
import { gameAudio } from '../services/audio';
import { playKnightAnim } from './knightAppearance';

export type StreakCelebrationKind =
  | 'star_rain'
  | 'chest_explosion'
  | 'unicorn_rainbow'
  | 'magic_gems'
  | 'friendly_dragon'
  | 'clown_cartwheel';

const STREAK_CELEBRATION_KINDS: readonly StreakCelebrationKind[] = [
  'star_rain',
  'chest_explosion',
  'unicorn_rainbow',
  'magic_gems',
  'friendly_dragon',
  'clown_cartwheel',
];

const SPARKLE_HEX = [
  '#ffd54f',
  '#ff8a65',
  '#4dd0e1',
  '#ce93d8',
  '#81c784',
  '#fff176',
];

const RAINBOW_COLORS = [
  0xff5252, // red
  0xffab40, // orange
  0xffee58, // yellow
  0x69f0ae, // green
  0x40c4ff, // blue
  0xe040fb, // violet
];

const KNIGHT_QUIPS = ['Huzzah!', 'Hi there!', 'Ta-da!', 'Ready!', 'Onward!'];
const DOOR_KNOCK_QUIPS = ['Knock! Knock!', 'Tap, tap!', 'Knock! Knock!', 'Solve to open!'];

let celebrationBag: StreakCelebrationKind[] = [];
let knightQuipIdx = 0;
let knightAnimCycle = 0;
let doorQuipIdx = 0;

function nextCelebrationKind(forceKind?: StreakCelebrationKind): StreakCelebrationKind {
  if (forceKind && STREAK_CELEBRATION_KINDS.includes(forceKind)) {
    return forceKind;
  }
  if (celebrationBag.length === 0) {
    celebrationBag = [...STREAK_CELEBRATION_KINDS];
    // Fisher-Yates shuffle
    for (let i = celebrationBag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [celebrationBag[i], celebrationBag[j]] = [celebrationBag[j], celebrationBag[i]];
    }
  }
  return celebrationBag.pop()!;
}

/**
 * Creates crisp, storybook-styled Canvas 2D particle textures for interactive quirks
 * and streak celebrations (hearts, sparkles, and balloons). Safe to call in every scene
 * `create()` because existing textures are skipped via `textures.exists()`.
 */
export function ensureQuirkAndCelebrationTextures(scene: Phaser.Scene): void {
  ensureHeartTexture(scene);
  ensureSparkleTextures(scene);
  ensureBalloonTextures(scene);
}

function ensureBalloonTextures(scene: Phaser.Scene): void {
  const palette: { key: string; hi: string; mid: string; dark: string }[] = [
    { key: 'fx_celeb_balloon_0', hi: '#ff9e9e', mid: '#ef5350', dark: '#c62828' },
    { key: 'fx_celeb_balloon_1', hi: '#fff59d', mid: '#ffca28', dark: '#ef6c00' },
    { key: 'fx_celeb_balloon_2', hi: '#b3e5fc', mid: '#29b6f6', dark: '#0277bd' },
    { key: 'fx_celeb_balloon_3', hi: '#c8e6c9', mid: '#66bb6a', dark: '#2e7d32' },
    { key: 'fx_celeb_balloon_4', hi: '#f3c6ff', mid: '#ba68c8', dark: '#7b1fa2' },
  ];

  for (const b of palette) {
    if (scene.textures.exists(b.key)) continue;
    const w = 48;
    const h = 72;
    const tex = scene.textures.createCanvas(b.key, w, h);
    if (!tex) continue;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Curly storybook balloon string
    ctx.strokeStyle = '#6d4c3d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(24, 44);
    ctx.quadraticCurveTo(18, 52, 25, 58);
    ctx.quadraticCurveTo(30, 64, 22, 70);
    ctx.stroke();

    // Tiny balloon knot
    ctx.fillStyle = b.dark;
    ctx.strokeStyle = '#4e2f24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(21, 45);
    ctx.lineTo(27, 45);
    ctx.lineTo(24, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glossy teardrop balloon body
    const grad = ctx.createRadialGradient(18, 16, 3, 24, 23, 20);
    grad.addColorStop(0, b.hi);
    grad.addColorStop(0.55, b.mid);
    grad.addColorStop(1, b.dark);
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#4e2f24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(24, 22, 16, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp specular shine
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.beginPath();
    ctx.ellipse(17, 15, 4.2, 6.5, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    tex.refresh();
  }
}

function ensureHeartTexture(scene: Phaser.Scene): void {
  const key = 'fx_quirk_heart';
  if (scene.textures.exists(key)) return;
  const s = 48;
  const tex = scene.textures.createCanvas(key, s, s);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, s, s);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(24, 41);
  ctx.bezierCurveTo(10, 31, 4, 22, 6, 14);
  ctx.bezierCurveTo(8, 7, 17, 6, 24, 14);
  ctx.bezierCurveTo(31, 6, 40, 7, 42, 14);
  ctx.bezierCurveTo(44, 22, 38, 31, 24, 41);
  ctx.closePath();

  const grad = ctx.createLinearGradient(8, 8, 40, 40);
  grad.addColorStop(0, '#ff8a9e');
  grad.addColorStop(0.5, '#ff4d6d');
  grad.addColorStop(1, '#d81b60');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#6d1b34';
  ctx.stroke();

  // Glossy highlight
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.beginPath();
  ctx.ellipse(15, 16, 4.5, 2.8, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  tex.refresh();
}

function ensureSparkleTextures(scene: Phaser.Scene): void {
  SPARKLE_HEX.forEach((hex, idx) => {
    const key = `fx_quirk_sparkle_${idx}`;
    if (scene.textures.exists(key)) return;
    const s = 32;
    const tex = scene.textures.createCanvas(key, s, s);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, s, s);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(16, 2);
    ctx.quadraticCurveTo(16, 16, 30, 16);
    ctx.quadraticCurveTo(16, 16, 16, 30);
    ctx.quadraticCurveTo(16, 16, 2, 16);
    ctx.quadraticCurveTo(16, 16, 16, 2);
    ctx.closePath();
    ctx.fillStyle = hex;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#5a3114';
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(16, 16, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    tex.refresh();
  });
}

interface KnightTapOptions {
  canTrigger: () => boolean;
  getBaseTransform: () => { x: number; y: number; scale: number };
  onCompleteReturnToIdle?: () => boolean;
  fxDepth?: number;
}

/**
 * Plays a cute, bouncy, non-blocking tap animation on the Cardboard Knight
 * (cycling between cheerful hop + heart, spin-flip star flourish, and double-hop salute).
 */
export function playKnightTapQuirk(
  scene: Phaser.Scene,
  knight: Phaser.GameObjects.Sprite,
  fxParent: Phaser.GameObjects.Container | null,
  opts: KnightTapOptions,
): boolean {
  if (!scene.scene.isActive() || !knight.active || !knight.visible) return false;
  if (!opts.canTrigger()) return false;
  if (knight.getData('tapBusy')) return false;

  ensureQuirkAndCelebrationTextures(scene);
  knight.setData('tapBusy', true);
  gameAudio.playKnightTap();
  try {
    navigator.vibrate?.(12);
  } catch {
    // ignore unsupported
  }

  const base = opts.getBaseTransform();
  const variant = knightAnimCycle % 3;
  knightAnimCycle += 1;

  const quip = KNIGHT_QUIPS[knightQuipIdx % KNIGHT_QUIPS.length];
  knightQuipIdx += 1;

  const fxDepth = opts.fxDepth ?? 26;
  const addFx = <T extends Phaser.GameObjects.GameObject>(obj: T): T => {
    if (fxParent && fxParent.active) {
      fxParent.add(obj);
    }
    return obj;
  };

  // Play cheerful animation clip briefly, returning cleanly to idle if still allowed
  playKnightAnim(scene, knight, 'knight_cheer', false, 1.2);
  const restoreKnight = () => {
    if (!knight.active) return;
    const cur = opts.getBaseTransform();
    knight.setPosition(cur.x, cur.y);
    knight.setScale(cur.scale, cur.scale);
    knight.setAngle(0);
    knight.setData('tapBusy', false);
    if (scene.scene.isActive() && (!opts.onCompleteReturnToIdle || opts.onCompleteReturnToIdle())) {
      playKnightAnim(scene, knight, 'knight_idle', true, 1);
    }
  };

  const hopH = Math.round(34 * base.scale);
  if (variant === 0) {
    // Variant 0: Cheerful squash-stretch hop + rosy heart & sparkles
    scene.tweens.add({
      targets: knight,
      scaleX: base.scale * 1.12,
      scaleY: base.scale * 0.88,
      duration: 75,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (!knight.active) return;
        scene.tweens.add({
          targets: knight,
          y: base.y - hopH,
          scaleX: base.scale * 0.94,
          scaleY: base.scale * 1.1,
          angle: -6,
          duration: 180,
          ease: 'Quad.easeOut',
          onComplete: () => {
            if (!knight.active) return;
            scene.tweens.add({
              targets: knight,
              y: base.y,
              scaleX: base.scale * 1.08,
              scaleY: base.scale * 0.92,
              angle: 4,
              duration: 170,
              ease: 'Quad.easeIn',
              onComplete: () => {
                if (!knight.active) return;
                scene.tweens.add({
                  targets: knight,
                  scaleX: base.scale,
                  scaleY: base.scale,
                  angle: 0,
                  duration: 110,
                  ease: 'Back.easeOut',
                  onComplete: restoreKnight,
                });
              },
            });
          },
        });
      },
    });
  } else if (variant === 1) {
    // Variant 1: Playful spin-flip hop!
    scene.tweens.add({
      targets: knight,
      y: base.y - hopH * 1.15,
      duration: 210,
      ease: 'Quad.easeOut',
      yoyo: true,
      onComplete: restoreKnight,
    });
    scene.tweens.add({
      targets: knight,
      scaleX: -base.scale,
      duration: 210,
      ease: 'Sine.easeInOut',
      yoyo: true,
    });
  } else {
    // Variant 2: Bouncy double-hop wiggle salute
    scene.tweens.add({
      targets: knight,
      y: base.y - hopH * 0.72,
      angle: 7,
      duration: 130,
      ease: 'Quad.easeOut',
      yoyo: true,
      repeat: 1,
      onComplete: restoreKnight,
    });
  }

  // Spawn floating heart + twinkling sparkles cleanly above the knight's helmet
  const headX = base.x + 8 * base.scale;
  const headY = base.y - 172 * base.scale;

  const heart = addFx(
    scene.add
      .image(headX + 18 * base.scale, headY, 'fx_quirk_heart')
      .setScale(0.2)
      .setDepth(fxDepth),
  );
  scene.tweens.add({
    targets: heart,
    y: headY - 54 * base.scale,
    x: headX + 30 * base.scale,
    scale: 0.72 * Math.max(0.7, base.scale),
    angle: 14,
    alpha: { from: 1, to: 0 },
    duration: 720,
    ease: 'Cubic.easeOut',
    onComplete: () => heart.destroy(),
  });

  const sparkCount = variant === 1 ? 8 : 6;
  for (let i = 0; i < sparkCount; i++) {
    const ang = (Math.PI * 2 * i) / sparkCount + Math.random() * 0.35;
    const dist = (38 + Math.random() * 34) * Math.max(0.75, base.scale);
    const sp = addFx(
      scene.add
        .image(headX, headY + 14 * base.scale, `fx_quirk_sparkle_${i % SPARKLE_HEX.length}`)
        .setScale(0.55 * Math.max(0.75, base.scale))
        .setDepth(fxDepth),
    );
    scene.tweens.add({
      targets: sp,
      x: headX + Math.cos(ang) * dist,
      y: headY + 14 * base.scale + Math.sin(ang) * dist - 14,
      angle: (Math.random() - 0.5) * 240,
      scale: 0.12,
      alpha: 0,
      duration: 520 + Math.random() * 180,
      ease: 'Cubic.easeOut',
      onComplete: () => sp.destroy(),
    });
  }

  // Tiny cheerful speech quip
  const quipTxt = addFx(
    scene.add
      .text(headX, headY - 18 * base.scale, quip, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: `${Math.round(18 * Math.max(0.85, base.scale))}px`,
        color: '#fff8e1',
        stroke: '#5a3114',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setScale(0.5)
      .setDepth(fxDepth + 1),
  );
  scene.tweens.add({
    targets: quipTxt,
    y: headY - 62 * base.scale,
    scale: 1,
    alpha: { from: 1, to: 0 },
    duration: 760,
    ease: 'Cubic.easeOut',
    onComplete: () => quipTxt.destroy(),
  });

  return true;
}

interface DoorKnockOptions {
  canTrigger: () => boolean;
  getBaseTransform: () => { x: number; y: number; scale: number };
}

/**
 * Plays a playful knock/shake rattle + floating "Knock! Knock!" feedback
 * when the player taps/clicks a closed castle door.
 */
export function playDoorKnockQuirk(
  scene: Phaser.Scene,
  door: Phaser.GameObjects.Sprite,
  fxParent: Phaser.GameObjects.Container | null,
  opts: DoorKnockOptions,
): boolean {
  if (!scene.scene.isActive() || !door.active || !door.visible) return false;
  if (!opts.canTrigger()) return false;
  // Only knock when the door is closed (frame 0)
  if (Number(door.frame.name) !== 0) return false;

  const now = scene.time.now;
  const lastKnock = (door.getData('lastKnockAt') as number | undefined) ?? -9999;
  if (now - lastKnock < 240) return false;
  door.setData('lastKnockAt', now);

  gameAudio.playDoorKnock();
  try {
    navigator.vibrate?.(15);
  } catch {
    // ignore unsupported
  }

  const base = opts.getBaseTransform();
  scene.tweens.killTweensOf(door);
  door.setPosition(base.x, base.y);
  door.setScale(base.scale, base.scale);
  door.setAngle(0);

  // Quick horizontal rattle + slight wobble + subtle knock squash
  scene.tweens.add({
    targets: door,
    x: base.x + 6,
    angle: 2.2,
    duration: 42,
    yoyo: true,
    repeat: 3,
    ease: 'Sine.easeInOut',
    onComplete: () => {
      if (!door.active) return;
      const cur = opts.getBaseTransform();
      door.setPosition(cur.x, cur.y);
      door.setAngle(0);
    },
  });

  scene.tweens.add({
    targets: door,
    scaleX: base.scale * 1.045,
    scaleY: base.scale * 0.965,
    duration: 70,
    yoyo: true,
    repeat: 1,
    ease: 'Quad.easeOut',
    onComplete: () => {
      if (!door.active) return;
      const cur = opts.getBaseTransform();
      door.setScale(cur.scale, cur.scale);
    },
  });

  const addFx = <T extends Phaser.GameObjects.GameObject>(obj: T): T => {
    if (fxParent && fxParent.active) {
      fxParent.add(obj);
    }
    return obj;
  };

  // Comic knock impact lines near the center of the door
  const knockX = base.x - 10 * base.scale;
  const knockY = base.y - door.displayHeight * 0.52;
  const ring = addFx(scene.add.graphics().setPosition(knockX, knockY).setDepth(26));
  ring.lineStyle(3.5, 0xfff59d, 0.95);
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6 + 0.25;
    ring.lineBetween(Math.cos(a) * 10, Math.sin(a) * 10, Math.cos(a) * 22, Math.sin(a) * 22);
  }
  ring.setScale(0.45);
  scene.tweens.add({
    targets: ring,
    scale: 1.35,
    alpha: 0,
    duration: 320,
    ease: 'Quad.easeOut',
    onComplete: () => ring.destroy(),
  });

  // Floating "Knock! Knock!" text
  const quip = DOOR_KNOCK_QUIPS[doorQuipIdx % DOOR_KNOCK_QUIPS.length];
  doorQuipIdx += 1;
  const txt = addFx(
    scene.add
      .text(knockX, knockY - 22, quip, {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: scene.scale.width < 640 ? '17px' : '21px',
        color: '#fff8e1',
        stroke: '#4a2c18',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setScale(0.65)
      .setDepth(27),
  );
  scene.tweens.add({
    targets: txt,
    y: knockY - 68,
    scale: 1.05,
    alpha: { from: 1, to: 0 },
    duration: 820,
    ease: 'Cubic.easeOut',
    onComplete: () => txt.destroy(),
  });

  return true;
}

interface StreakCelebrationOptions {
  knight: Phaser.GameObjects.Sprite;
  floorY: number;
  forceKind?: StreakCelebrationKind;
}

/**
 * Launches one of 6 joyful, non-blocking storybook streak celebrations:
 *  - `star_rain`: Shimmering stars raining down from the sky
 *  - `chest_explosion`: Pop-up treasure chest bursting with coins & gems
 *  - `unicorn_rainbow`: Cute storybook unicorn galloping across pulling a rainbow trail
 *  - `magic_gems`: Sparkling gems magically appearing & floating around the knight
 *  - `friendly_dragon`: Cute friendly dragon soaring across breathing sparkles, stars & heart-fireworks
 *  - `clown_cartwheel`: Funny storybook clown holding colorful balloons cartwheeling across the screen
 */
export function playStreakCelebration(
  scene: Phaser.Scene,
  fxParent: Phaser.GameObjects.Container,
  streak: number,
  opts: StreakCelebrationOptions,
): StreakCelebrationKind {
  ensureQuirkAndCelebrationTextures(scene);
  const kind = nextCelebrationKind(opts.forceKind);

  if (kind === 'star_rain') {
    runStarRainCelebration(scene, fxParent, streak, opts.floorY);
  } else if (kind === 'chest_explosion') {
    runChestExplosionCelebration(scene, fxParent, streak, opts.floorY);
  } else if (kind === 'unicorn_rainbow') {
    runUnicornRainbowCelebration(scene, fxParent, opts.floorY);
  } else if (kind === 'friendly_dragon') {
    runFriendlyDragonCelebration(scene, fxParent, streak, opts.floorY);
  } else if (kind === 'clown_cartwheel') {
    runClownCartwheelCelebration(scene, fxParent, streak, opts.floorY);
  } else {
    runMagicGemsCelebration(scene, fxParent, streak, opts.knight);
  }

  return kind;
}

function runStarRainCelebration(
  scene: Phaser.Scene,
  fxParent: Phaser.GameObjects.Container,
  streak: number,
  floorY: number,
): void {
  const w = scene.scale.width;
  const count = streak >= 10 ? 30 : streak >= 5 ? 26 : 22;

  for (let i = 0; i < count; i++) {
    const startX = Phaser.Math.Between(24, Math.max(40, w - 24));
    const startY = -Phaser.Math.Between(12, 90);
    const useStarGem = i % 2 === 0;
    const key = useStarGem ? 'star_gem' : `fx_quirk_sparkle_${i % SPARKLE_HEX.length}`;
    const baseScale = useStarGem
      ? Phaser.Math.FloatBetween(0.14, 0.23)
      : Phaser.Math.FloatBetween(0.8, 1.3);

    const star = scene.add.image(startX, startY, key).setScale(baseScale).setAlpha(0.96);
    fxParent.add(star);

    const fallDur = Phaser.Math.Between(1150, 1800);
    const delay = i * 28 + Phaser.Math.Between(0, 50);
    const driftX = Phaser.Math.Between(-55, 55);

    scene.tweens.add({
      targets: star,
      y: floorY - Phaser.Math.Between(8, 44),
      x: startX + driftX,
      angle: Phaser.Math.Between(-240, 240),
      duration: fallDur,
      delay,
      ease: 'Sine.easeIn',
      onComplete: () => {
        if (!star.active) return;
        scene.tweens.add({
          targets: star,
          alpha: 0,
          scale: baseScale * 1.4,
          duration: 240,
          ease: 'Quad.easeOut',
          onComplete: () => star.destroy(),
        });
      },
    });
  }
}

function runChestExplosionCelebration(
  scene: Phaser.Scene,
  fxParent: Phaser.GameObjects.Container,
  streak: number,
  floorY: number,
): void {
  const w = scene.scale.width;
  const h = scene.scale.height;
  const isPortrait = h > w * 1.05;
  const chestX = isPortrait ? w * 0.5 : w * 0.48;
  const chestY = floorY + 2;
  const baseChestScale = Phaser.Math.Clamp(h / 720, 0.62, 1.0);
  const chestTexW = scene.textures.get('fx_celeb_chest_closed').getSourceImage()?.width ?? 128;
  const chestScale = baseChestScale * (128 / Math.max(128, chestTexW));

  const chest = scene.add
    .image(chestX, chestY, 'fx_celeb_chest_closed')
    .setOrigin(0.5, 0.94)
    .setScale(0.1);
  fxParent.add(chest);

  // Bouncy pop-up
  scene.tweens.add({
    targets: chest,
    scale: chestScale,
    duration: 260,
    ease: 'Back.easeOut',
    onComplete: () => {
      if (!chest.active || !scene.scene.isActive()) return;
      // Excited jiggle before popping open
      scene.tweens.add({
        targets: chest,
        angle: { from: -6, to: 6 },
        duration: 55,
        yoyo: true,
        repeat: 2,
        onComplete: () => {
          if (!chest.active || !scene.scene.isActive()) return;
          chest.setAngle(0);
          chest.setTexture('fx_celeb_chest_open');
          gameAudio.playGem();

          // Pop scale punch
          scene.tweens.add({
            targets: chest,
            scaleX: chestScale * 1.14,
            scaleY: chestScale * 0.9,
            duration: 95,
            yoyo: true,
            ease: 'Quad.easeOut',
          });

          // Golden burst ring
          const flash = scene.add.circle(chestX, chestY - 56 * baseChestScale, 16, 0xfff59d, 0.85);
          fxParent.add(flash);
          scene.tweens.add({
            targets: flash,
            scale: 4.2,
            alpha: 0,
            duration: 360,
            ease: 'Cubic.easeOut',
            onComplete: () => flash.destroy(),
          });

          // Fountain of coins & sparkling gems!
          const gemKeys = [
            'fx_celeb_coin',
            'fx_celeb_coin',
            'fx_celeb_gem_ruby',
            'fx_celeb_gem_sapphire',
            'fx_celeb_gem_emerald',
            'fx_celeb_gem_amethyst',
            'star_gem',
          ];
          const itemCount = streak >= 10 ? 22 : 18;
          for (let i = 0; i < itemCount; i++) {
            const key = gemKeys[i % gemKeys.length];
            const isStar = key === 'star_gem';
            const isCoin = key === 'fx_celeb_coin';
            const itemScale = (isStar ? 0.14 : isCoin ? 0.3 : 0.32) * Math.max(0.75, baseChestScale);
            const item = scene.add
              .image(chestX, chestY - 52 * baseChestScale, key)
              .setScale(itemScale);
            fxParent.add(item);

            const spreadX = Phaser.Math.Between(-Math.round(w * 0.24), Math.round(w * 0.24));
            const peakY = chestY - Phaser.Math.Between(140, Math.min(280, Math.round(h * 0.42)));
            const landY = floorY - Phaser.Math.Between(6, 20);
            const upDur = Phaser.Math.Between(340, 480);
            const downDur = Phaser.Math.Between(380, 520);
            const delay = i * 24;

            // Horizontal travel
            scene.tweens.add({
              targets: item,
              x: chestX + spreadX,
              angle: Phaser.Math.Between(-360, 360),
              duration: upDur + downDur,
              delay,
              ease: 'Sine.easeOut',
            });

            // Vertical arc up -> down to floor -> fade out
            scene.tweens.add({
              targets: item,
              y: peakY,
              duration: upDur,
              delay,
              ease: 'Quad.easeOut',
              onComplete: () => {
                if (!item.active) return;
                scene.tweens.add({
                  targets: item,
                  y: landY,
                  duration: downDur,
                  ease: 'Bounce.easeOut',
                  onComplete: () => {
                    if (!item.active) return;
                    scene.tweens.add({
                      targets: item,
                      alpha: 0,
                      y: landY - 12,
                      duration: 320,
                      delay: 140,
                      onComplete: () => item.destroy(),
                    });
                  },
                });
              },
            });
          }

          // Shrink chest cheerfully away after the fountain
          scene.time.delayedCall(1200, () => {
            if (!chest.active || !scene.scene.isActive()) return;
            scene.tweens.add({
              targets: chest,
              scale: 0.05,
              alpha: 0,
              y: chestY + 14,
              duration: 280,
              ease: 'Back.easeIn',
              onComplete: () => chest.destroy(),
            });
          });
        },
      });
    },
  });
}

function drawMultiBandTrail(
  g: Phaser.GameObjects.Graphics,
  points: readonly { x: number; y: number }[],
  colors: readonly number[],
  lineWidth: number,
  bandSpacing: number,
  maxAlpha: number,
): void {
  g.clear();
  const n = points.length;
  if (n < 2) return;
  const totalBands = colors.length;
  const buckets = 4;
  for (let b = 0; b < totalBands; b++) {
    const offsetY = (b - (totalBands - 1) / 2) * bandSpacing;
    const color = colors[b];
    for (let k = 0; k < buckets; k++) {
      const startIdx = Math.floor((k * (n - 1)) / buckets);
      const endIdx = Math.floor(((k + 1) * (n - 1)) / buckets);
      if (endIdx <= startIdx) continue;
      const frac = (k + 0.75) / buckets;
      g.lineStyle(lineWidth, color, frac * maxAlpha);
      g.beginPath();
      g.moveTo(points[startIdx].x, points[startIdx].y + offsetY);
      for (let p = startIdx + 1; p <= endIdx; p++) {
        g.lineTo(points[p].x, points[p].y + offsetY);
      }
      g.strokePath();
    }
  }
}

function runUnicornRainbowCelebration(
  scene: Phaser.Scene,
  fxParent: Phaser.GameObjects.Container,
  floorY: number,
): void {
  const w = scene.scale.width;
  const h = scene.scale.height;
  const unicornScale = Phaser.Math.Clamp(h / 740, 0.56, 0.92);
  const uniTexW = scene.textures.get('fx_celeb_unicorn').getSourceImage()?.width ?? 192;
  const uniSpriteScale = unicornScale * (192 / Math.max(192, uniTexW));
  const startX = -110 * unicornScale;
  const endX = w + 130 * unicornScale;
  const laneY = Math.min(floorY - 70 * unicornScale, h * 0.72);

  // Smooth rainbow ribbon graphics drawn behind the unicorn
  const rainbowG = scene.add.graphics();
  fxParent.add(rainbowG);

  const unicorn = scene.add
    .image(startX, laneY, 'fx_celeb_unicorn')
    .setOrigin(0.5, 0.55)
    .setScale(uniSpriteScale);
  fxParent.add(unicorn);

  const trailPoints: { x: number; y: number }[] = [];
  const bandW = Math.max(4, Math.round(6 * unicornScale));
  let sparkleAccum = 0;

  const progressObj = { t: 0 };
  scene.tweens.add({
    targets: progressObj,
    t: 1,
    duration: 2150,
    ease: 'Linear',
    onUpdate: () => {
      if (!unicorn.active || !rainbowG.active) return;
      const t = progressObj.t;
      const ux = startX + (endX - startX) * t;
      const gallopPhase = t * Math.PI * 10;
      const bobY = Math.sin(gallopPhase) * 18 * unicornScale;
      const uy = laneY - Math.abs(bobY);
      unicorn.setPosition(ux, uy);
      unicorn.setAngle(Math.cos(gallopPhase) * 9);

      // Record rainbow tail anchor behind the unicorn
      const tailX = ux - 52 * unicornScale;
      const tailY = uy + 4 * unicornScale;
      trailPoints.push({ x: tailX, y: tailY });
      if (trailPoints.length > 42) {
        trailPoints.shift();
      }

      // Redraw 6 glowing rainbow bands using alpha-bucketed polylines (24 strokes instead of ~252)
      drawMultiBandTrail(rainbowG, trailPoints, RAINBOW_COLORS, bandW + 0.6, bandW, 0.82);

      // Periodically shed twinkling magic sparkles along the rainbow
      sparkleAccum += 1;
      if (sparkleAccum % 4 === 0) {
        const sp = scene.add
          .image(
            tailX + Phaser.Math.Between(-10, 10),
            tailY + Phaser.Math.Between(-24, 24) * unicornScale,
            `fx_quirk_sparkle_${sparkleAccum % SPARKLE_HEX.length}`,
          )
          .setScale(Phaser.Math.FloatBetween(0.45, 0.85) * unicornScale);
        fxParent.add(sp);
        scene.tweens.add({
          targets: sp,
          y: sp.y - Phaser.Math.Between(14, 34),
          alpha: 0,
          scale: 0.1,
          angle: Phaser.Math.Between(-160, 160),
          duration: 540,
          ease: 'Quad.easeOut',
          onComplete: () => sp.destroy(),
        });
      }
    },
    onComplete: () => {
      if (unicorn.active) unicorn.destroy();
      if (!rainbowG.active) return;
      scene.tweens.add({
        targets: rainbowG,
        alpha: 0,
        duration: 420,
        ease: 'Quad.easeOut',
        onComplete: () => rainbowG.destroy(),
      });
    },
  });
}

function runMagicGemsCelebration(
  scene: Phaser.Scene,
  fxParent: Phaser.GameObjects.Container,
  streak: number,
  knight: Phaser.GameObjects.Sprite,
): void {
  const cx = knight.active ? knight.x + 6 : scene.scale.width * 0.22;
  const cy = knight.active ? knight.y - 86 * knight.scaleY : scene.scale.height * 0.72;
  const kScale = knight.active ? Math.max(0.7, knight.scaleY) : 0.85;

  const gemKeys = [
    'fx_celeb_gem_ruby',
    'fx_celeb_gem_sapphire',
    'fx_celeb_gem_emerald',
    'fx_celeb_gem_amethyst',
    'star_gem',
  ];
  const count = streak >= 10 ? 18 : 14;

  for (let i = 0; i < count; i++) {
    const key = gemKeys[i % gemKeys.length];
    const isStar = key === 'star_gem';
    const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.2, 0.2);
    const radius = Phaser.Math.FloatBetween(44, 118) * kScale;
    const gx = cx + Math.cos(angle) * radius;
    const gy = cy + Math.sin(angle) * (radius * 0.62);
    const targetScale = (isStar ? 0.17 : 0.34) * kScale;
    const delay = i * 55;

    const gem = scene.add.image(gx, gy, key).setScale(0.05).setAlpha(0);
    fxParent.add(gem);

    // Pop in with a sparkle ring, then float gracefully upward
    scene.time.delayedCall(delay, () => {
      if (!gem.active || !scene.scene.isActive()) return;
      const ring = scene.add.circle(gx, gy, 10 * kScale, 0xfff59d, 0.75);
      fxParent.add(ring);
      scene.tweens.add({
        targets: ring,
        scale: 2.6,
        alpha: 0,
        duration: 320,
        ease: 'Quad.easeOut',
        onComplete: () => ring.destroy(),
      });

      scene.tweens.add({
        targets: gem,
        scale: targetScale,
        alpha: 1,
        duration: 240,
        ease: 'Back.easeOut',
        onComplete: () => {
          if (!gem.active) return;
          scene.tweens.add({
            targets: gem,
            y: gy - Phaser.Math.Between(90, 175) * kScale,
            x: gx + Phaser.Math.Between(-28, 28),
            angle: Phaser.Math.Between(-45, 45),
            alpha: 0,
            scale: targetScale * 0.72,
            duration: 1100 + Phaser.Math.Between(0, 320),
            ease: 'Sine.easeInOut',
            onComplete: () => gem.destroy(),
          });
        },
      });
    });
  }
}

function runFriendlyDragonCelebration(
  scene: Phaser.Scene,
  fxParent: Phaser.GameObjects.Container,
  streak: number,
  floorY: number,
): void {
  const w = scene.scale.width;
  const h = scene.scale.height;
  const dragonScale = Phaser.Math.Clamp(h / 740, 0.56, 0.94);
  const texKey = scene.textures.exists('fx_celeb_dragon') ? 'fx_celeb_dragon' : 'dragon_static';
  const dragonTexW = scene.textures.get(texKey).getSourceImage()?.width ?? 256;
  const spriteScale = dragonScale * (210 / Math.max(180, dragonTexW));

  const startX = -130 * dragonScale;
  const endX = w + 150 * dragonScale;
  const baseY = Math.min(floorY - 125 * dragonScale, h * 0.44);
  const swoopAmp = Math.min(54 * dragonScale, h * 0.085);

  const trailG = scene.add.graphics();
  fxParent.add(trailG);

  const dragon = scene.add
    .image(startX, baseY, texKey)
    .setOrigin(0.5, 0.52)
    .setScale(spriteScale);
  fxParent.add(dragon);

  const trailPoints: { x: number; y: number }[] = [];
  const breathTriggers = streak >= 10 ? [0.18, 0.38, 0.58, 0.78] : [0.22, 0.48, 0.74];
  let nextBreathIdx = 0;
  let sparkleTick = 0;

  const spawnCelebrationBreath = (mouthX: number, mouthY: number) => {
    if (!scene.scene.isActive() || !fxParent.active) return;

    // Warm golden-peach celebratory glow puff at the dragon's snout
    const puff = scene.add.circle(mouthX, mouthY, 12 * dragonScale, 0xffe082, 0.82);
    fxParent.add(puff);
    scene.tweens.add({
      targets: puff,
      x: mouthX + 36 * dragonScale,
      scale: 2.9,
      alpha: 0,
      duration: 360,
      ease: 'Cubic.easeOut',
      onComplete: () => puff.destroy(),
    });

    // Heart-firework burst + twinkling stars & sparkles sprayed forward!
    const burstCount = streak >= 10 ? 11 : 9;
    for (let i = 0; i < burstCount; i++) {
      const spreadAngle = Phaser.Math.FloatBetween(-0.62, 0.56);
      const speedDist = Phaser.Math.FloatBetween(68, 175) * dragonScale;
      const targetX = mouthX + Math.cos(spreadAngle) * speedDist + 24 * dragonScale;
      const targetY = mouthY + Math.sin(spreadAngle) * speedDist - Phaser.Math.Between(6, 30);

      const pick = i % 3;
      const key =
        pick === 0
          ? 'fx_quirk_heart'
          : pick === 1
            ? 'star_gem'
            : `fx_quirk_sparkle_${i % SPARKLE_HEX.length}`;
      const startScale =
        (pick === 0 ? 0.34 : pick === 1 ? 0.09 : 0.45) * Math.max(0.75, dragonScale);
      const peakScale =
        (pick === 0 ? 0.78 : pick === 1 ? 0.2 : 1.05) * Math.max(0.75, dragonScale);

      const particle = scene.add.image(mouthX, mouthY, key).setScale(startScale).setAlpha(1);
      fxParent.add(particle);

      scene.tweens.add({
        targets: particle,
        x: targetX,
        y: targetY,
        scale: peakScale,
        angle: Phaser.Math.Between(-140, 140),
        duration: Phaser.Math.Between(360, 540),
        delay: i * 18,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (!particle.active) return;
          scene.tweens.add({
            targets: particle,
            y: targetY - Phaser.Math.Between(18, 42) * dragonScale,
            alpha: 0,
            scale: peakScale * 0.4,
            duration: 360,
            ease: 'Quad.easeIn',
            onComplete: () => particle.destroy(),
          });
        },
      });
    }
  };

  const progressObj = { t: 0 };
  scene.tweens.add({
    targets: progressObj,
    t: 1,
    duration: 2350,
    ease: 'Linear',
    onUpdate: () => {
      if (!dragon.active || !trailG.active) return;
      const t = progressObj.t;
      const dx = startX + (endX - startX) * t;
      const swoopPhase = t * Math.PI * 3.4;
      const dy = baseY + Math.sin(swoopPhase) * swoopAmp;
      const wingFlap = 1 + Math.sin(t * Math.PI * 16) * 0.055;

      dragon.setPosition(dx, dy);
      dragon.setScale(spriteScale, spriteScale * wingFlap);
      dragon.setAngle(Math.cos(swoopPhase) * 11);

      // Soft golden-mint stardust ribbon behind the soaring dragon
      const tailX = dx - 56 * dragonScale;
      const tailY = dy + 14 * dragonScale;
      trailPoints.push({ x: tailX, y: tailY });
      if (trailPoints.length > 34) {
        trailPoints.shift();
      }

      const bandW = Math.max(3, Math.round(5 * dragonScale));
      drawMultiBandTrail(trailG, trailPoints, [0x81c784, 0xffe082, 0xff8a9e], bandW, bandW, 0.65);

      // Trigger celebratory sparkle/star/heart-firework breath bursts across the room
      if (nextBreathIdx < breathTriggers.length && t >= breathTriggers[nextBreathIdx]) {
        nextBreathIdx += 1;
        const mouthX = dx + 68 * dragonScale;
        const mouthY = dy - 16 * dragonScale;
        spawnCelebrationBreath(mouthX, mouthY);
      }

      // Gentle fairy-dust sparkles shedding from wingtips
      sparkleTick += 1;
      if (sparkleTick % 4 === 0) {
        const sp = scene.add
          .image(
            tailX + Phaser.Math.Between(-12, 12),
            tailY + Phaser.Math.Between(-22, 22) * dragonScale,
            `fx_quirk_sparkle_${sparkleTick % SPARKLE_HEX.length}`,
          )
          .setScale(Phaser.Math.FloatBetween(0.45, 0.85) * dragonScale);
        fxParent.add(sp);
        scene.tweens.add({
          targets: sp,
          y: sp.y - Phaser.Math.Between(14, 34),
          alpha: 0,
          scale: 0.1,
          angle: Phaser.Math.Between(-160, 160),
          duration: 520,
          ease: 'Quad.easeOut',
          onComplete: () => sp.destroy(),
        });
      }
    },
    onComplete: () => {
      if (dragon.active) dragon.destroy();
      if (!trailG.active) return;
      scene.tweens.add({
        targets: trailG,
        alpha: 0,
        duration: 420,
        ease: 'Quad.easeOut',
        onComplete: () => trailG.destroy(),
      });
    },
  });
}

function runClownCartwheelCelebration(
  scene: Phaser.Scene,
  fxParent: Phaser.GameObjects.Container,
  streak: number,
  floorY: number,
): void {
  const w = scene.scale.width;
  const h = scene.scale.height;
  const isPortrait = h > w * 1.05;
  const clownScale = Phaser.Math.Clamp(isPortrait ? w / 440 : h / 720, 0.56, 0.96);
  const texKey = scene.textures.exists('fx_celeb_clown') ? 'fx_celeb_clown' : 'fx_celeb_unicorn';
  const clownTexW = scene.textures.get(texKey).getSourceImage()?.width ?? 256;
  const spriteScale = clownScale * (210 / Math.max(192, clownTexW));

  const startX = -120 * clownScale;
  const endX = w + 140 * clownScale;
  const groundY = Math.min(floorY - 56 * clownScale, h * 0.78);
  const hopAmp = Math.min(54 * clownScale, h * 0.09);
  const flips = isPortrait ? 2.5 : 4;

  // Soft circus ground shadow tracking beneath the cartwheeling clown
  const shadow = scene.add
    .ellipse(startX, Math.min(floorY + 2, h - 14), 108 * clownScale, 20 * clownScale, 0x3b2218, 0.28)
    .setOrigin(0.5);
  fxParent.add(shadow);

  // Festive colorful streamer ribbon trailing behind the cartwheel
  const ribbonG = scene.add.graphics();
  fxParent.add(ribbonG);

  const clown = scene.add
    .image(startX, groundY, texKey)
    .setOrigin(0.47, 0.56)
    .setScale(spriteScale);
  fxParent.add(clown);

  const trailPoints: { x: number; y: number }[] = [];
  const balloonTriggers = streak >= 10
    ? [0.14, 0.28, 0.42, 0.56, 0.70, 0.84]
    : [0.16, 0.34, 0.52, 0.70, 0.86];
  let nextBalloonIdx = 0;
  let sparkleTick = 0;

  const spawnFloatingBalloon = (bx: number, by: number, idx: number) => {
    if (!scene.scene.isActive() || !fxParent.active) return;
    const bKey = `fx_celeb_balloon_${idx % 5}`;
    const bScale = Phaser.Math.FloatBetween(0.72, 1.02) * clownScale;
    const balloon = scene.add
      .image(bx, by, bKey)
      .setScale(0.15)
      .setAlpha(0.98)
      .setAngle(Phaser.Math.Between(-14, 14));
    fxParent.add(balloon);

    // Pop in then float merrily upward with a gentle sway
    scene.tweens.add({
      targets: balloon,
      scale: bScale,
      duration: 200,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!balloon.active) return;
        scene.tweens.add({
          targets: balloon,
          y: by - Phaser.Math.Between(140, Math.min(260, Math.round(h * 0.44))),
          x: bx + Phaser.Math.Between(-42, 42),
          angle: Phaser.Math.Between(-20, 20),
          alpha: 0,
          duration: Phaser.Math.Between(1150, 1550),
          ease: 'Sine.easeOut',
          onComplete: () => balloon.destroy(),
        });
      },
    });
  };

  const progressObj = { t: 0 };
  scene.tweens.add({
    targets: progressObj,
    t: 1,
    duration: 2250,
    ease: 'Linear',
    onUpdate: () => {
      if (!clown.active || !ribbonG.active) return;
      const t = progressObj.t;
      const cx = startX + (endX - startX) * t;
      const bouncePhase = t * Math.PI * flips * 2;
      const arc = Math.abs(Math.sin(bouncePhase));
      const cy = groundY - arc * hopAmp;

      // Playful squash-and-stretch on each hand/foot plant!
      const contactBoost = Math.max(0, 0.18 - arc) * 0.65;
      clown.setPosition(cx, cy);
      clown.setScale(spriteScale * (1 + contactBoost), spriteScale * (1 - contactBoost * 0.8));
      clown.setAngle(t * 360 * flips);

      if (shadow.active) {
        shadow.setPosition(cx, Math.min(floorY + 2, h - 14));
        const shadowScale = 1 - arc * 0.35;
        shadow.setScale(shadowScale, shadowScale);
        shadow.setAlpha(0.28 * shadowScale);
      }

      // Cheerful circus streamer trail
      trailPoints.push({ x: cx - 22 * clownScale, y: cy + 8 * clownScale });
      if (trailPoints.length > 30) {
        trailPoints.shift();
      }
      const bandW = Math.max(3, Math.round(4.5 * clownScale));
      drawMultiBandTrail(ribbonG, trailPoints, [0xef5350, 0xffca28, 0x29b6f6], bandW, bandW + 2, 0.65);

      // Release floating colorful balloons along the cartwheel path!
      if (nextBalloonIdx < balloonTriggers.length && t >= balloonTriggers[nextBalloonIdx]) {
        const bIdx = nextBalloonIdx;
        nextBalloonIdx += 1;
        spawnFloatingBalloon(cx, cy - 20 * clownScale, bIdx);
        if (streak >= 10) {
          spawnFloatingBalloon(cx - 18 * clownScale, cy - 6 * clownScale, bIdx + 2);
        }
      }

      // Twinkling celebratory sparkles & mini stars
      sparkleTick += 1;
      if (sparkleTick % 4 === 0) {
        const sp = scene.add
          .image(
            cx + Phaser.Math.Between(-24, 24) * clownScale,
            cy + Phaser.Math.Between(-24, 24) * clownScale,
            `fx_quirk_sparkle_${sparkleTick % SPARKLE_HEX.length}`,
          )
          .setScale(Phaser.Math.FloatBetween(0.5, 0.9) * clownScale);
        fxParent.add(sp);
        scene.tweens.add({
          targets: sp,
          y: sp.y - Phaser.Math.Between(18, 44) * clownScale,
          x: sp.x + Phaser.Math.Between(-18, 18),
          alpha: 0,
          scale: 0.12,
          angle: Phaser.Math.Between(-180, 180),
          duration: 540,
          ease: 'Quad.easeOut',
          onComplete: () => sp.destroy(),
        });
      }
    },
    onComplete: () => {
      if (clown.active) clown.destroy();
      if (shadow.active) shadow.destroy();
      if (!ribbonG.active) return;
      scene.tweens.add({
        targets: ribbonG,
        alpha: 0,
        duration: 400,
        ease: 'Quad.easeOut',
        onComplete: () => ribbonG.destroy(),
      });
    },
  });
}

