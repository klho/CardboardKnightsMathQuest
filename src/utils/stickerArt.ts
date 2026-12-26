import Phaser from 'phaser';
import { STICKERS, type StickerId } from '../data/stickers';

export const MASTERY_SPARKLE_TEX = 'mastery_orbit_sparkle';
const PERFECT_SPARKLE_STAR_TEX = 'perfect_gold_sparkle_star';
const PERFECT_SPARKLE_MOTE_TEX = 'perfect_gold_sparkle_mote';

export function getStickerTextureKey(id: StickerId): string {
  return `sticker_tex_${id}`;
}

/**
 * Generates a crisp 24x24 golden 4-point sparkle texture for orbiting Mastery Sticker flair.
 */
export function ensureMasterySparkleTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(MASTERY_SPARKLE_TEX)) return;
  const size = 24;
  const tex = scene.textures.createCanvas(MASTERY_SPARKLE_TEX, size, size);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  drawStarPath(ctx, 12, 12, 10.5, 3.2, 4);
  const grad = ctx.createRadialGradient(12, 12, 1, 12, 12, 11);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#fff59d');
  grad.addColorStop(1, '#ffb300');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#8d4c1c';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
  tex.refresh();
}

/**
 * Generates luminous border-sparkle textures (a radiant 4-point golden star glint and a soft
 * golden mote) for 100%-accuracy trophy slots so they twinkle vividly without muddying at small sizes.
 */
function ensurePerfectSparkleTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(PERFECT_SPARKLE_STAR_TEX)) {
    const size = 32;
    const tex = scene.textures.createCanvas(PERFECT_SPARKLE_STAR_TEX, size, size);
    if (tex) {
      const ctx = tex.getContext();
      ctx.clearRect(0, 0, size, size);
      ctx.save();

      // Soft warm golden bloom behind the 4-point star
      const halo = ctx.createRadialGradient(16, 16, 1, 16, 16, 14);
      halo.addColorStop(0, 'rgba(255, 252, 224, 0.92)');
      halo.addColorStop(0.4, 'rgba(255, 224, 102, 0.55)');
      halo.addColorStop(1, 'rgba(255, 179, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(16, 16, 14, 0, Math.PI * 2);
      ctx.fill();

      // Crisp 4-point golden glint with slender tips
      ctx.shadowColor = 'rgba(255, 213, 79, 0.95)';
      ctx.shadowBlur = 4;
      drawStarPath(ctx, 16, 16, 13.5, 3.0, 4);
      const starGrad = ctx.createRadialGradient(16, 16, 0.5, 16, 16, 13.5);
      starGrad.addColorStop(0, '#ffffff');
      starGrad.addColorStop(0.35, '#fffde7');
      starGrad.addColorStop(0.7, '#ffe066');
      starGrad.addColorStop(1, '#ffb300');
      ctx.fillStyle = starGrad;
      ctx.fill();

      // Tiny bright white core
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(16, 16, 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      tex.refresh();
    }
  }

  if (!scene.textures.exists(PERFECT_SPARKLE_MOTE_TEX)) {
    const size = 20;
    const tex = scene.textures.createCanvas(PERFECT_SPARKLE_MOTE_TEX, size, size);
    if (tex) {
      const ctx = tex.getContext();
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      const moteGrad = ctx.createRadialGradient(10, 10, 0.5, 10, 10, 9);
      moteGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      moteGrad.addColorStop(0.35, 'rgba(255, 245, 157, 0.92)');
      moteGrad.addColorStop(0.7, 'rgba(255, 196, 0, 0.42)');
      moteGrad.addColorStop(1, 'rgba(255, 179, 0, 0)');
      ctx.fillStyle = moteGrad;
      ctx.beginPath();
      ctx.arc(10, 10, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      tex.refresh();
    }
  }
}

/**
 * Generates (and caches) two crisp canvas textures for a 100%-accuracy trophy card:
 *  1) Base metallic gold frame with soft warm outer glow, satin ivory-gold interior, and beveled metallic border.
 *  2) Specular shimmer overlay along the border edges only (transparent center so trophy artwork is never covered).
 */
function ensurePerfectGoldFrameTextures(
  scene: Phaser.Scene,
  size: number,
  radius: number,
): { baseKey: string; shimmerKey: string; pad: number } {
  const s = Math.max(24, Math.round(size));
  const r = Math.max(4, Math.round(radius));
  const pad = 10;
  const full = s + pad * 2;
  const baseKey = `perfect_gold_frame_${s}_${r}`;
  const shimmerKey = `perfect_gold_shimmer_${s}_${r}`;

  if (!scene.textures.exists(baseKey)) {
    const tex = scene.textures.createCanvas(baseKey, full, full);
    if (tex) {
      const ctx = tex.getContext();
      ctx.clearRect(0, 0, full, full);
      ctx.save();

      // 1. Soft warm outer golden glow + satin ivory-gold card interior
      ctx.shadowColor = 'rgba(255, 200, 30, 0.85)';
      ctx.shadowBlur = 11;
      ctx.beginPath();
      ctx.roundRect(pad, pad, s, s, r);
      const fillGrad = ctx.createRadialGradient(
        full * 0.45,
        full * 0.4,
        s * 0.08,
        full * 0.5,
        full * 0.5,
        s * 0.68,
      );
      fillGrad.addColorStop(0, '#fffff6');
      fillGrad.addColorStop(0.68, '#fff7d4');
      fillGrad.addColorStop(1, '#ffe49e');
      ctx.fillStyle = fillGrad;
      ctx.fill();
      ctx.shadowBlur = 0;

      // 2. Crisp outer antique-bronze definition rim
      ctx.beginPath();
      ctx.roundRect(pad - 0.6, pad - 0.6, s + 1.2, s + 1.2, r + 0.6);
      ctx.strokeStyle = '#753d00';
      ctx.lineWidth = 7.0;
      ctx.stroke();

      // 3. Rich multi-stop metallic gold border
      const goldGrad = ctx.createLinearGradient(pad, pad, pad + s, pad + s);
      goldGrad.addColorStop(0.0, '#fff9c4');
      goldGrad.addColorStop(0.2, '#ffd54f');
      goldGrad.addColorStop(0.46, '#d98600');
      goldGrad.addColorStop(0.7, '#fff199');
      goldGrad.addColorStop(0.88, '#e69500');
      goldGrad.addColorStop(1.0, '#b86400');
      ctx.beginPath();
      ctx.roundRect(pad, pad, s, s, r);
      ctx.strokeStyle = goldGrad;
      ctx.lineWidth = 4.8;
      ctx.stroke();

      // 4. Inner champagne highlight bevel
      ctx.beginPath();
      ctx.roundRect(pad + 2.6, pad + 2.6, s - 5.2, s - 5.2, Math.max(2, r - 2));
      ctx.strokeStyle = 'rgba(255, 254, 232, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.restore();
      tex.refresh();
    }
  }

  if (!scene.textures.exists(shimmerKey)) {
    const tex = scene.textures.createCanvas(shimmerKey, full, full);
    if (tex) {
      const ctx = tex.getContext();
      ctx.clearRect(0, 0, full, full);
      ctx.save();

      // Border-only bright metallic sheen (center stays 100% transparent)
      const sheenGrad = ctx.createLinearGradient(pad, pad, pad + s, pad + s);
      sheenGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
      sheenGrad.addColorStop(0.26, 'rgba(255, 245, 157, 0.72)');
      sheenGrad.addColorStop(0.5, 'rgba(255, 213, 79, 0.12)');
      sheenGrad.addColorStop(0.76, 'rgba(255, 248, 196, 0.78)');
      sheenGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.92)');

      ctx.shadowColor = 'rgba(255, 245, 157, 0.9)';
      ctx.shadowBlur = 5;
      ctx.beginPath();
      ctx.roundRect(pad, pad, s, s, r);
      ctx.strokeStyle = sheenGrad;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.restore();
      tex.refresh();
    }
  }

  return { baseKey, shimmerKey, pad };
}

interface SparkleParticleSpec {
  img: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
  minScale: number;
  maxScale: number;
  minAlpha: number;
  maxAlpha: number;
  speed: number;
  phase: number;
  rotAmp: number;
  driftX: number;
  driftY: number;
  sharpPow2: boolean;
}

interface ShimmerEntry {
  container: Phaser.GameObjects.Container;
  img: Phaser.GameObjects.Image;
  phaseOffset: number;
}

interface SparkleGroupEntry {
  container: Phaser.GameObjects.Container;
  specs: SparkleParticleSpec[];
}

interface PerfectFxSceneState {
  sparkles: Set<SparkleGroupEntry>;
  shimmers: Set<ShimmerEntry>;
  onUpdate: (time: number) => void;
  onShutdown: () => void;
}

const perfectFxByScene = new WeakMap<Phaser.Scene, PerfectFxSceneState>();

function isContainerBranchVisible(c: Phaser.GameObjects.Container): boolean {
  if (!c.active || !c.visible) return false;
  let p = c.parentContainer;
  while (p) {
    if (!p.active || !p.visible) return false;
    p = p.parentContainer;
  }
  return true;
}

function applySparkleSpecs(specs: SparkleParticleSpec[], t: number): void {
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    const wave = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
    const pulse = s.sharpPow2 ? wave * wave : wave * Math.sqrt(wave);
    s.img.setScale(s.minScale + (s.maxScale - s.minScale) * pulse);
    s.img.setAlpha(s.minAlpha + (s.maxAlpha - s.minAlpha) * pulse);
    if (s.rotAmp !== 0) {
      s.img.setAngle(Math.sin(t * s.speed * 0.7 + s.phase) * s.rotAmp);
    }
    if (s.driftX !== 0 || s.driftY !== 0) {
      const drift = Math.sin(t * s.speed * 0.85 + s.phase + 0.8);
      s.img.setPosition(s.baseX + s.driftX * drift, s.baseY + s.driftY * drift);
    }
  }
}

function getOrCreatePerfectFxState(scene: Phaser.Scene): PerfectFxSceneState {
  const existing = perfectFxByScene.get(scene);
  if (existing) return existing;

  const sparkles = new Set<SparkleGroupEntry>();
  const shimmers = new Set<ShimmerEntry>();

  const onUpdate = (time: number) => {
    for (const group of sparkles) {
      if (!group.container.scene) {
        sparkles.delete(group);
        continue;
      }
      if (!isContainerBranchVisible(group.container)) continue;
      applySparkleSpecs(group.specs, time);
    }
    // 1350ms half-cycle sine shimmer: pi / 1350 ~= 0.002327 rad/ms
    const shimmerBase = time * 0.0023271;
    for (const sh of shimmers) {
      if (!sh.container.scene || !sh.img.active) {
        shimmers.delete(sh);
        continue;
      }
      if (!isContainerBranchVisible(sh.container)) continue;
      const wave = 0.5 - 0.5 * Math.cos(shimmerBase + sh.phaseOffset);
      sh.img.setAlpha(0.18 + 0.74 * wave);
    }
  };

  const onShutdown = () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate);
    sparkles.clear();
    shimmers.clear();
    perfectFxByScene.delete(scene);
  };

  const state: PerfectFxSceneState = { sparkles, shimmers, onUpdate, onShutdown };
  perfectFxByScene.set(scene, state);
  scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, onShutdown);
  return state;
}

/**
 * Creates an animated ring of cheerful golden 4-point star glints and soft golden motes
 * tucked cleanly along the outer border and corners (away from the top-right ×N badge)
 * so 100%-accuracy trophy slots sparkle distinctively without obscuring the trophy artwork.
 */
export function createPerfectGoldSparkles(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  staggerIdx = 0,
): Phaser.GameObjects.Container {
  ensurePerfectSparkleTextures(scene);
  const container = scene.add.container(x, y);
  const half = size / 2;
  const scaleFactor = Phaser.Math.Clamp(size / 68, 0.62, 1.15);
  const basePhase = (staggerIdx % 7) * 0.95;

  const specs: SparkleParticleSpec[] = [];
  const addSparkle = (
    texKey: string,
    bx: number,
    by: number,
    minScale: number,
    maxScale: number,
    minAlpha: number,
    maxAlpha: number,
    speed: number,
    phaseOffset: number,
    rotAmp: number,
    driftX: number,
    driftY: number,
    sharpPow2: boolean,
  ) => {
    const img = scene.add.image(bx, by, texKey).setScale(minScale * scaleFactor).setAlpha(minAlpha);
    container.add(img);
    specs.push({
      img,
      baseX: bx,
      baseY: by,
      minScale: minScale * scaleFactor,
      maxScale: maxScale * scaleFactor,
      minAlpha,
      maxAlpha,
      speed,
      phase: basePhase + phaseOffset,
      rotAmp,
      driftX,
      driftY,
      sharpPow2,
    });
  };

  // 3 primary 4-point star glints on the outer corners (top-right kept clear for the ×N badge)
  addSparkle(PERFECT_SPARKLE_STAR_TEX, -half + 1, -half + 1, 0.24, 0.72, 0.28, 1.0, 0.0029, 0.0, 26, 0, 0, false);
  addSparkle(PERFECT_SPARKLE_STAR_TEX, half - 1, half - 1, 0.22, 0.68, 0.26, 0.98, 0.0027, 2.1, -26, 0, 0, false);
  addSparkle(PERFECT_SPARKLE_STAR_TEX, -half + 1, half - 1, 0.18, 0.56, 0.2, 0.94, 0.0032, 4.2, 22, 0, 0, false);

  // 3 smaller secondary 4-point star glints twinkling along the border edges
  addSparkle(PERFECT_SPARKLE_STAR_TEX, -half * 0.24, -half - 2, 0.14, 0.46, 0.12, 0.92, 0.0036, 1.2, 18, 0, -0.8, true);
  addSparkle(PERFECT_SPARKLE_STAR_TEX, half + 2, half * 0.28, 0.14, 0.46, 0.12, 0.92, 0.0034, 3.3, -18, 0.8, 0, true);
  addSparkle(PERFECT_SPARKLE_STAR_TEX, -half - 2, -half * 0.08, 0.14, 0.44, 0.12, 0.9, 0.0038, 5.1, 16, -0.8, 0, true);

  // 4 soft golden motes gently pulsing and drifting just outside the metallic rim
  addSparkle(PERFECT_SPARKLE_MOTE_TEX, -half - 3, -half * 0.58, 0.18, 0.46, 0.15, 0.88, 0.0024, 0.6, 0, -1.2, -1.8, false);
  addSparkle(PERFECT_SPARKLE_MOTE_TEX, half + 3, half * 0.62, 0.18, 0.44, 0.15, 0.85, 0.0026, 2.8, 0, 1.2, -1.8, false);
  addSparkle(PERFECT_SPARKLE_MOTE_TEX, half * 0.12, half + 3, 0.16, 0.42, 0.14, 0.84, 0.0028, 4.7, 0, 1.0, 1.2, false);
  addSparkle(PERFECT_SPARKLE_MOTE_TEX, -half * 0.56, half + 3, 0.16, 0.4, 0.14, 0.82, 0.0025, 1.9, 0, -1.0, 1.2, false);

  // Seed initial pose so even frame-0 screenshots show lively staggered sparkles
  applySparkleSpecs(specs, scene.time.now + staggerIdx * 340);

  const fxState = getOrCreatePerfectFxState(scene);
  const entry: SparkleGroupEntry = { container, specs };
  fxState.sparkles.add(entry);
  container.once(Phaser.GameObjects.Events.DESTROY, () => {
    fxState.sparkles.delete(entry);
  });

  return container;
}

/**
 * Creates a shiny metallic gold card frame with a subtle warm glow, pulsing border shimmer,
 * and animated golden sparkles tucked cleanly around the border so the trophy artwork stays unobstructed.
 */
export function createPerfectGoldFrame(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  radius = 13,
  staggerIdx = 0,
  includeSparkles = true,
): Phaser.GameObjects.Container {
  const { baseKey, shimmerKey } = ensurePerfectGoldFrameTextures(scene, size, radius);
  const container = scene.add.container(x, y);

  const baseImg = scene.add.image(0, 0, baseKey);
  container.add(baseImg);

  const shimmerImg = scene.add.image(0, 0, shimmerKey).setAlpha(0.2);
  container.add(shimmerImg);

  const fxState = getOrCreatePerfectFxState(scene);
  const shimmerEntry: ShimmerEntry = {
    container,
    img: shimmerImg,
    phaseOffset: (staggerIdx % 6) * 0.42,
  };
  fxState.shimmers.add(shimmerEntry);
  container.once(Phaser.GameObjects.Events.DESTROY, () => {
    fxState.shimmers.delete(shimmerEntry);
  });

  if (includeSparkles) {
    const sparkles = createPerfectGoldSparkles(scene, 0, 0, size, staggerIdx);
    container.add(sparkles);
  }

  return container;
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points = 5,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawStickerArtwork(ctx: CanvasRenderingContext2D, id: StickerId): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (id) {
    case 'sticker_star_sparkle': {
      drawStarPath(ctx, 64, 64, 42, 20, 5);
      const grad = ctx.createLinearGradient(30, 24, 96, 104);
      grad.addColorStop(0, '#fff59d');
      grad.addColorStop(0.5, '#ffd54f');
      grad.addColorStop(1, '#ff9800');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#6d3b14';
      ctx.lineWidth = 5;
      ctx.stroke();
      // Cute smiling face
      ctx.fillStyle = '#4e270e';
      ctx.beginPath();
      ctx.arc(54, 60, 4, 0, Math.PI * 2);
      ctx.arc(74, 60, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4e270e';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(64, 66, 8, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      // Cheeks
      ctx.fillStyle = 'rgba(255, 112, 67, 0.55)';
      ctx.beginPath();
      ctx.arc(48, 67, 4.5, 0, Math.PI * 2);
      ctx.arc(80, 67, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'sticker_happy_knight': {
      // Cardboard helmet with cute face & red plume
      ctx.fillStyle = '#e53935';
      ctx.strokeStyle = '#5d1919';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(64, 24, 22, 11, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#d49a62';
      ctx.strokeStyle = '#5a3216';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(28, 30, 72, 66, 14);
      ctx.fill();
      ctx.stroke();

      // Tape strip
      ctx.fillStyle = '#f5e1be';
      ctx.fillRect(54, 28, 20, 18);
      ctx.lineWidth = 2.5;
      ctx.strokeRect(54, 28, 20, 18);

      // Face opening
      ctx.fillStyle = '#ffd6b0';
      ctx.strokeStyle = '#5a3216';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(38, 52, 52, 34, 10);
      ctx.fill();
      ctx.stroke();

      // Happy eyes & smile
      ctx.fillStyle = '#3e2723';
      ctx.beginPath();
      ctx.arc(52, 66, 4, 0, Math.PI * 2);
      ctx.arc(76, 66, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(64, 71, 8, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'sticker_golden_gem': {
      ctx.beginPath();
      ctx.moveTo(64, 20);
      ctx.lineTo(100, 50);
      ctx.lineTo(86, 102);
      ctx.lineTo(42, 102);
      ctx.lineTo(28, 50);
      ctx.closePath();
      const grad = ctx.createLinearGradient(28, 20, 100, 102);
      grad.addColorStop(0, '#b2ebf2');
      grad.addColorStop(0.45, '#26c6da');
      grad.addColorStop(1, '#00838f');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#004d40';
      ctx.lineWidth = 5;
      ctx.stroke();
      // Inner facet + sparkle star
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(64, 26);
      ctx.lineTo(82, 50);
      ctx.lineTo(64, 92);
      ctx.lineTo(46, 50);
      ctx.closePath();
      ctx.fill();
      drawStarPath(ctx, 64, 60, 16, 7, 5);
      ctx.fillStyle = '#fff59d';
      ctx.fill();
      ctx.strokeStyle = '#6d3b14';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      break;
    }

    case 'sticker_math_owl': {
      // Round cozy owl body
      ctx.fillStyle = '#8d6e63';
      ctx.strokeStyle = '#3e2723';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(64, 70, 34, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Ear tufts
      ctx.beginPath();
      ctx.moveTo(36, 44);
      ctx.lineTo(30, 24);
      ctx.lineTo(50, 36);
      ctx.moveTo(92, 44);
      ctx.lineTo(98, 24);
      ctx.lineTo(78, 36);
      ctx.fill();
      ctx.stroke();
      // Belly patch
      ctx.fillStyle = '#f5e1be';
      ctx.beginPath();
      ctx.ellipse(64, 82, 20, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      // Big glasses + eyes
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#ffb300';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(51, 56, 12, 0, Math.PI * 2);
      ctx.arc(77, 56, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#263238';
      ctx.beginPath();
      ctx.arc(52, 56, 5, 0, Math.PI * 2);
      ctx.arc(76, 56, 5, 0, Math.PI * 2);
      ctx.fill();
      // Beak
      ctx.fillStyle = '#ff9800';
      ctx.strokeStyle = '#5d2b0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(58, 65);
      ctx.lineTo(70, 65);
      ctx.lineTo(64, 74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sticker_magic_wand': {
      // Wand handle
      ctx.strokeStyle = '#4a148c';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(32, 98);
      ctx.lineTo(76, 54);
      ctx.stroke();
      ctx.strokeStyle = '#ba68c8';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(32, 98);
      ctx.lineTo(76, 54);
      ctx.stroke();
      // Star tip
      drawStarPath(ctx, 82, 46, 26, 12, 5);
      ctx.fillStyle = '#ffe066';
      ctx.fill();
      ctx.strokeStyle = '#6d3b14';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      // Sparkles
      ctx.fillStyle = '#80deea';
      drawStarPath(ctx, 38, 42, 9, 4, 4);
      ctx.fill();
      drawStarPath(ctx, 96, 82, 8, 3.5, 4);
      ctx.fill();
      break;
    }

    case 'sticker_rainbow_ribbon': {
      const colors = ['#ef5350', '#ff9800', '#ffee58', '#66bb6a', '#42a5f5', '#ab47bc'];
      colors.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(64, 84, 42 - i * 5.5, Math.PI, 0);
        ctx.stroke();
      });
      // Fluffy clouds at both ends
      const drawCloud = (cx: number, cy: number) => {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#90a4ae';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(cx - 10, cy, 11, 0, Math.PI * 2);
        ctx.arc(cx + 10, cy, 11, 0, Math.PI * 2);
        ctx.arc(cx, cy - 6, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };
      drawCloud(28, 86);
      drawCloud(100, 86);
      break;
    }

    case 'sticker_flame_streak': {
      ctx.beginPath();
      ctx.moveTo(64, 18);
      ctx.quadraticCurveTo(96, 46, 92, 76);
      ctx.quadraticCurveTo(88, 106, 64, 106);
      ctx.quadraticCurveTo(40, 106, 36, 76);
      ctx.quadraticCurveTo(32, 46, 64, 18);
      ctx.closePath();
      const grad = ctx.createLinearGradient(64, 18, 64, 106);
      grad.addColorStop(0, '#ff5722');
      grad.addColorStop(0.55, '#ff9800');
      grad.addColorStop(1, '#ffd54f');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#6d1b0b';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(64, 48);
      ctx.quadraticCurveTo(80, 68, 76, 86);
      ctx.quadraticCurveTo(72, 98, 64, 98);
      ctx.quadraticCurveTo(56, 98, 52, 86);
      ctx.quadraticCurveTo(48, 68, 64, 48);
      ctx.closePath();
      ctx.fillStyle = '#fff59d';
      ctx.fill();
      break;
    }

    case 'sticker_rocket_boost': {
      ctx.save();
      ctx.translate(64, 64);
      ctx.rotate(-0.45);
      // Exhaust flame
      ctx.fillStyle = '#ff9800';
      ctx.beginPath();
      ctx.moveTo(-10, 32);
      ctx.lineTo(0, 52);
      ctx.lineTo(10, 32);
      ctx.closePath();
      ctx.fill();
      // Fins
      ctx.fillStyle = '#ef5350';
      ctx.strokeStyle = '#3e2723';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-18, 12);
      ctx.lineTo(-32, 34);
      ctx.lineTo(-14, 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(18, 12);
      ctx.lineTo(32, 34);
      ctx.lineTo(14, 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Body
      ctx.fillStyle = '#e3f2fd';
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Nose cone
      ctx.fillStyle = '#ef5350';
      ctx.beginPath();
      ctx.arc(0, -18, 15, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Window
      ctx.fillStyle = '#29b6f6';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'sticker_shooting_star': {
      // Comet tail
      const tailGrad = ctx.createLinearGradient(20, 92, 82, 44);
      tailGrad.addColorStop(0, 'rgba(66, 165, 245, 0.2)');
      tailGrad.addColorStop(0.5, '#4fc3f7');
      tailGrad.addColorStop(1, '#fff176');
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(20, 94);
      ctx.quadraticCurveTo(46, 60, 78, 38);
      ctx.lineTo(90, 56);
      ctx.quadraticCurveTo(56, 78, 20, 94);
      ctx.closePath();
      ctx.fill();

      drawStarPath(ctx, 82, 46, 28, 13, 5);
      ctx.fillStyle = '#ffd54f';
      ctx.fill();
      ctx.strokeStyle = '#6d3b14';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      break;
    }

    case 'sticker_crown_champ': {
      ctx.fillStyle = '#ffca28';
      ctx.strokeStyle = '#6d3b14';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(24, 90);
      ctx.lineTo(20, 44);
      ctx.lineTo(44, 62);
      ctx.lineTo(64, 30);
      ctx.lineTo(84, 62);
      ctx.lineTo(108, 44);
      ctx.lineTo(104, 90);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Jewels
      const jewels = [
        { x: 42, y: 76, col: '#e91e63' },
        { x: 64, y: 74, col: '#29b6f6' },
        { x: 86, y: 76, col: '#66bb6a' },
      ];
      for (const j of jewels) {
        ctx.fillStyle = j.col;
        ctx.beginPath();
        ctx.arc(j.x, j.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      break;
    }

    case 'sticker_sleepy_dragon': {
      // Cute curled green storybook dragon
      ctx.fillStyle = '#66bb6a';
      ctx.strokeStyle = '#1b5e20';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(64, 76, 36, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Wings
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.ellipse(46, 54, 16, 11, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Head
      ctx.fillStyle = '#81c784';
      ctx.beginPath();
      ctx.arc(82, 58, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Closed sleepy eyes + zzz
      ctx.strokeStyle = '#1b5e20';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(86, 56, 6, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = '#ffe082';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('zZ', 88, 36);
      break;
    }

    case 'sticker_friendly_gargoyle': {
      // Cute stone gargoyle with wings & grin
      ctx.fillStyle = '#78909c';
      ctx.strokeStyle = '#37474f';
      ctx.lineWidth = 5;
      // Wings
      ctx.beginPath();
      ctx.ellipse(30, 62, 16, 22, -0.4, 0, Math.PI * 2);
      ctx.ellipse(98, 62, 16, 22, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Body & head
      ctx.fillStyle = '#90a4ae';
      ctx.beginPath();
      ctx.arc(64, 64, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Little horns
      ctx.fillStyle = '#cfd8dc';
      ctx.beginPath();
      ctx.moveTo(44, 40);
      ctx.lineTo(36, 22);
      ctx.lineTo(54, 34);
      ctx.moveTo(84, 40);
      ctx.lineTo(92, 22);
      ctx.lineTo(74, 34);
      ctx.fill();
      ctx.stroke();
      // Friendly eyes & smile
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(54, 58, 6, 0, Math.PI * 2);
      ctx.arc(74, 58, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#263238';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(64, 68, 10, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'sticker_treasure_chest': {
      // Wooden chest overflowing with gold gems
      ctx.fillStyle = '#ffd54f';
      ctx.strokeStyle = '#6d3b14';
      ctx.lineWidth = 4;
      for (const gx of [44, 58, 72, 84]) {
        ctx.beginPath();
        ctx.arc(gx, 52, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#8d5524';
      ctx.strokeStyle = '#3e2723';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(24, 54, 80, 48, 10);
      ctx.fill();
      ctx.stroke();
      // Gold straps & clasp
      ctx.fillStyle = '#ffca28';
      ctx.fillRect(36, 54, 10, 48);
      ctx.fillRect(82, 54, 10, 48);
      ctx.beginPath();
      ctx.roundRect(54, 64, 20, 18, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sticker_castle_banner': {
      // Pole
      ctx.strokeStyle = '#6d4c41';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(34, 20);
      ctx.lineTo(34, 108);
      ctx.stroke();
      // Pennant
      ctx.fillStyle = '#5c6bc0';
      ctx.strokeStyle = '#1a237e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(38, 26);
      ctx.lineTo(104, 46);
      ctx.lineTo(38, 72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawStarPath(ctx, 62, 48, 12, 5.5, 5);
      ctx.fillStyle = '#ffe066';
      ctx.fill();
      break;
    }

    case 'sticker_moon_cat': {
      // Crescent moon
      ctx.fillStyle = '#fff176';
      ctx.strokeStyle = '#6d3b14';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(64, 68, 36, 0.2 * Math.PI, 1.55 * Math.PI);
      ctx.quadraticCurveTo(54, 66, 92, 86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Little purple kitty head perched on moon
      ctx.fillStyle = '#7e57c2';
      ctx.strokeStyle = '#311b92';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(62, 54, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(46, 44);
      ctx.lineTo(44, 28);
      ctx.lineTo(58, 38);
      ctx.moveTo(78, 44);
      ctx.lineTo(80, 28);
      ctx.lineTo(66, 38);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff59d';
      ctx.beginPath();
      ctx.arc(56, 54, 3.5, 0, Math.PI * 2);
      ctx.arc(68, 54, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'sticker_sunflower_trophy': {
      // Golden trophy cup with sunflower bloom
      ctx.fillStyle = '#ffb300';
      ctx.strokeStyle = '#6d3b14';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(42, 88, 44, 14, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(58, 72, 12, 18);
      ctx.strokeRect(58, 72, 12, 18);
      ctx.beginPath();
      ctx.moveTo(36, 34);
      ctx.lineTo(92, 34);
      ctx.quadraticCurveTo(88, 76, 64, 76);
      ctx.quadraticCurveTo(40, 76, 36, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawStarPath(ctx, 64, 52, 14, 6.5, 5);
      ctx.fillStyle = '#fffde7';
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

const MASTERY_RASTER_KEYS: Partial<Record<StickerId, string>> = {
  sticker_mastery_explorer: 'mastery_art_explorer',
  sticker_mastery_flawless: 'mastery_art_flawless',
  sticker_mastery_boss: 'mastery_art_boss',
  sticker_mastery_collector: 'mastery_art_collector',
};

/**
 * Generates crisp 128x128 die-cut vinyl sticker textures with a classic white border & soft shadow.
 * Mastery stickers receive an extra-special gleaming golden foil rim & holographic shimmer!
 */
export function ensureStickerTextures(
  scene: Phaser.Scene,
  onlyIds?: readonly StickerId[],
): void {
  const size = 128;
  let artCanvas: HTMLCanvasElement | null = null;
  let artCtx: CanvasRenderingContext2D | null = null;
  let silCanvas: HTMLCanvasElement | null = null;
  let silCtx: CanvasRenderingContext2D | null = null;
  const filterSet = onlyIds ? new Set(onlyIds) : null;

  for (const def of STICKERS) {
    if (filterSet && !filterSet.has(def.id)) continue;
    const key = getStickerTextureKey(def.id);
    if (scene.textures.exists(key)) continue;

    if (!artCanvas || !artCtx || !silCanvas || !silCtx) {
      artCanvas = document.createElement('canvas');
      artCanvas.width = size;
      artCanvas.height = size;
      artCtx = artCanvas.getContext('2d')!;
      silCanvas = document.createElement('canvas');
      silCanvas.width = size;
      silCanvas.height = size;
      silCtx = silCanvas.getContext('2d')!;
    }

    // 1. Draw sticker artwork onto reusable offscreen canvas (using hand-painted raster art when available)
    artCtx.globalCompositeOperation = 'source-over';
    artCtx.clearRect(0, 0, size, size);
    const rasterKey = MASTERY_RASTER_KEYS[def.id];
    const rasterImg =
      rasterKey && scene.textures.exists(rasterKey)
        ? (scene.textures.get(rasterKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined)
        : undefined;
    if (rasterImg) {
      const srcW = (rasterImg as HTMLImageElement).naturalWidth || rasterImg.width || 256;
      const srcH = (rasterImg as HTMLImageElement).naturalHeight || rasterImg.height || 256;
      const pad = 12;
      const avail = size - pad * 2;
      const scale = Math.min(avail / srcW, avail / srcH);
      const dw = srcW * scale;
      const dh = srcH * scale;
      artCtx.imageSmoothingEnabled = true;
      artCtx.imageSmoothingQuality = 'high';
      artCtx.drawImage(rasterImg, (size - dw) / 2, (size - dh) / 2, dw, dh);
    } else {
      drawStickerArtwork(artCtx, def.id);
    }

    // 2. Create final canvas with crisp white die-cut sticker outline + soft drop shadow
    const tex = scene.textures.createCanvas(key, size, size);
    if (!tex) continue;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, size, size);

    // Mastery Stickers get an outer golden foil halo behind the white vinyl cut
    if (def.isMastery) {
      silCtx.globalCompositeOperation = 'source-over';
      silCtx.clearRect(0, 0, size, size);
      silCtx.drawImage(artCanvas, 0, 0);
      silCtx.globalCompositeOperation = 'source-in';
      const goldGrad = silCtx.createLinearGradient(0, 0, size, size);
      goldGrad.addColorStop(0, '#fff59d');
      goldGrad.addColorStop(0.45, '#ffca28');
      goldGrad.addColorStop(1, '#ff8f00');
      silCtx.fillStyle = goldGrad;
      silCtx.fillRect(0, 0, size, size);

      ctx.save();
      ctx.shadowColor = 'rgba(255, 193, 7, 0.65)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      const goldR = 8;
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16;
        ctx.drawImage(silCanvas, Math.cos(a) * goldR, Math.sin(a) * goldR);
      }
      ctx.restore();
    }

    // White vinyl border by stamping silhouette in 12 directions around artwork
    silCtx.globalCompositeOperation = 'source-over';
    silCtx.clearRect(0, 0, size, size);
    silCtx.drawImage(artCanvas, 0, 0);
    silCtx.globalCompositeOperation = 'source-in';
    silCtx.fillStyle = def.isMastery ? '#fffbe6' : '#fffdf7';
    silCtx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.shadowColor = def.isMastery ? 'rgba(109, 59, 20, 0.4)' : 'rgba(26, 16, 40, 0.35)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    const borderR = 5;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.drawImage(silCanvas, Math.cos(a) * borderR, Math.sin(a) * borderR);
    }
    ctx.restore();

    // Crisp inner art on top
    ctx.drawImage(artCanvas, 0, 0);

    // Subtle glossy vinyl sheen (extra golden rainbow sheen for Mastery Stickers)
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const sheen = ctx.createLinearGradient(0, 0, size, size);
    if (def.isMastery) {
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
      sheen.addColorStop(0.32, 'rgba(255, 245, 157, 0.18)');
      sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.0)');
      sheen.addColorStop(0.78, 'rgba(255, 224, 130, 0.16)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    } else {
      sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0.0)');
      sheen.addColorStop(1, 'rgba(255,255,255,0.0)');
    }
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();

    tex.refresh();
  }
}
