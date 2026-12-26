import type Phaser from 'phaser';
import { getThemeSkinDef, type ThemeSkinId } from '../data/themes';

const THEME_BG_URLS: Record<ThemeSkinId, string> = {
  knight: 'assets/backgrounds/castle_hall.png',
  ninja: 'assets/backgrounds/theme_ninja.png',
  wizard: 'assets/backgrounds/theme_wizard.png',
  space: 'assets/backgrounds/theme_space.png',
  diver: 'assets/backgrounds/theme_diver.png',
  pirate: 'assets/backgrounds/theme_pirate.png',
};

const THEME_DOOR_URLS: Record<ThemeSkinId, string> = {
  knight: 'assets/sprites/door_sheet_2x1.png',
  ninja: 'assets/sprites/door_theme_ninja_2x1.png',
  wizard: 'assets/sprites/door_theme_wizard_2x1.png',
  space: 'assets/sprites/door_theme_space_2x1.png',
  diver: 'assets/sprites/door_theme_diver_2x1.png',
  pirate: 'assets/sprites/door_theme_pirate_2x1.png',
};

const TROPHY_BASE_IMAGES: readonly [string, string][] = [
  ['trophy_base_squire', 'assets/sprites/trophy_base_squire.png'],
  ['trophy_base_knight', 'assets/sprites/trophy_base_knight.png'],
  ['trophy_base_champion', 'assets/sprites/trophy_base_champion.png'],
];

const WORLD_KEEPSAKE_ART_IMAGES: readonly [string, string][] = [
  ['world_art_0', 'assets/sprites/collectible_world_ninja.png'],
  ['world_art_1', 'assets/sprites/collectible_world_wizard.png'],
  ['world_art_2', 'assets/sprites/collectible_world_space.png'],
  ['world_art_3', 'assets/sprites/collectible_world_diver.png'],
  ['world_art_4', 'assets/sprites/collectible_world_pirate.png'],
  ['world_art_5', 'assets/sprites/collectible_speed_bolt.png'],
  ['world_art_6', 'assets/sprites/collectible_ending_banquet.png'],
  ['world_art_7', 'assets/sprites/collectible_ending_observatory.png'],
  ['world_art_8', 'assets/sprites/collectible_ending_parade.png'],
];

const MASTERY_ART_IMAGES: readonly [string, string][] = [
  ['mastery_art_explorer', 'assets/sprites/mastery_explorer.png'],
  ['mastery_art_flawless', 'assets/sprites/mastery_flawless.png'],
  ['mastery_art_boss', 'assets/sprites/mastery_boss.png'],
  ['mastery_art_collector', 'assets/sprites/mastery_collector.png'],
];

const CELEBRATION_IMAGES: readonly [string, string][] = [
  ['dragon_static', 'assets/dragon_idle.png'],
  ['fx_celeb_unicorn', 'assets/sprites/celeb_unicorn.png'],
  ['fx_celeb_dragon', 'assets/sprites/celeb_dragon.png'],
  ['fx_celeb_clown', 'assets/sprites/celeb_clown.png'],
  ['fx_celeb_chest_closed', 'assets/sprites/celeb_chest_closed.png'],
  ['fx_celeb_chest_open', 'assets/sprites/celeb_chest_open.png'],
  ['fx_celeb_coin', 'assets/sprites/celeb_coin.png'],
  ['fx_celeb_gem_ruby', 'assets/sprites/celeb_gem_ruby.png'],
  ['fx_celeb_gem_sapphire', 'assets/sprites/celeb_gem_sapphire.png'],
  ['fx_celeb_gem_emerald', 'assets/sprites/celeb_gem_emerald.png'],
  ['fx_celeb_gem_amethyst', 'assets/sprites/celeb_gem_amethyst.png'],
];

export function queueThemeBgAsset(scene: Phaser.Scene, themeId: ThemeSkinId): boolean {
  const key = getThemeSkinDef(themeId).bgTextureKey;
  if (scene.textures.exists(key)) return false;
  scene.load.image(key, THEME_BG_URLS[themeId] ?? THEME_BG_URLS.knight);
  return true;
}

export function queueThemeDoorAsset(scene: Phaser.Scene, themeId: ThemeSkinId): boolean {
  let queued = false;
  if (!scene.textures.exists('door_sheet')) {
    scene.load.spritesheet('door_sheet', THEME_DOOR_URLS.knight, {
      frameWidth: 512,
      frameHeight: 512,
    });
    queued = true;
  }
  const key = getThemeSkinDef(themeId).doorTextureKey;
  if (!scene.textures.exists(key) && key !== 'door_sheet') {
    scene.load.spritesheet(key, THEME_DOOR_URLS[themeId], {
      frameWidth: 512,
      frameHeight: 512,
    });
    queued = true;
  }
  return queued;
}

/**
 * Queues only the raster art needed for the Keepsakes sub-tab
 * (`collectibles_speed`, `collectibles_speed_bonus`, and `world_art_0..8`).
 */
export function queueKeepsakeArtAssets(scene: Phaser.Scene): boolean {
  let queued = false;
  if (!scene.textures.exists('collectibles_speed')) {
    scene.load.spritesheet('collectibles_speed', 'assets/sprites/collectibles_speed_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    queued = true;
  }
  if (!scene.textures.exists('collectibles_speed_bonus')) {
    scene.load.spritesheet(
      'collectibles_speed_bonus',
      'assets/sprites/collectibles_speed_bonus_2x1.png',
      {
        frameWidth: 512,
        frameHeight: 512,
      },
    );
    queued = true;
  }
  for (const [key, url] of WORLD_KEEPSAKE_ART_IMAGES) {
    if (!scene.textures.exists(key)) {
      scene.load.image(key, url);
      queued = true;
    }
  }
  return queued;
}

/**
 * Queues only the 3 ranked trophy base sprites needed for Tower Grades & Skill Trophies.
 */
export function queueTrophyBaseArtAssets(scene: Phaser.Scene): boolean {
  let queued = false;
  for (const [key, url] of TROPHY_BASE_IMAGES) {
    if (!scene.textures.exists(key)) {
      scene.load.image(key, url);
      queued = true;
    }
  }
  return queued;
}

export function areKeepsakeWorldsArtReady(scene: Phaser.Scene): boolean {
  return WORLD_KEEPSAKE_ART_IMAGES.every(([key]) => scene.textures.exists(key));
}

export function areTrophyBaseArtReady(scene: Phaser.Scene): boolean {
  return TROPHY_BASE_IMAGES.every(([key]) => scene.textures.exists(key));
}

export function queueMasteryArtAssets(scene: Phaser.Scene): boolean {
  let queued = false;
  for (const [key, url] of MASTERY_ART_IMAGES) {
    if (!scene.textures.exists(key)) {
      scene.load.image(key, url);
      queued = true;
    }
  }
  return queued;
}

export function queueCelebrationSprites(scene: Phaser.Scene): boolean {
  let queued = false;
  for (const [key, url] of CELEBRATION_IMAGES) {
    if (!scene.textures.exists(key)) {
      scene.load.image(key, url);
      queued = true;
    }
  }
  return queued;
}

export function getThemeBgKey(scene: Phaser.Scene, themeId: ThemeSkinId): string {
  const key = getThemeSkinDef(themeId).bgTextureKey;
  return scene.textures.exists(key) ? key : 'bg_castle';
}

export function getThemeDoorKey(scene: Phaser.Scene, themeId: ThemeSkinId): string {
  const key = getThemeSkinDef(themeId).doorTextureKey;
  return scene.textures.exists(key) ? key : 'door_sheet';
}

const COLLECTIBLE_FW = 256;
const COLLECTIBLE_FH = 256;
const COLLECTIBLE_VIRTUAL_SIZE = 512;
const COLLECTIBLE_DRAW_SCALE = COLLECTIBLE_FW / COLLECTIBLE_VIRTUAL_SIZE;
const COLLECTIBLE_INK = '#4a2c18';

const TROPHY_BASE_KEYS = ['trophy_base_squire', 'trophy_base_knight', 'trophy_base_champion'] as const;
const TROPHY_CORE_SPECS = [
  // Measured in each 512px-tall source sprite: cup rim Y, pedestal bottom Y, front crest center Y
  { rimSrcY: 146, baseBottomSrcY: 508, crestSrcY: 232 }, // Squire (coreH = 362)
  { rimSrcY: 204, baseBottomSrcY: 508, crestSrcY: 274 }, // Knight (coreH = 304)
  { rimSrcY: 204, baseBottomSrcY: 508, crestSrcY: 278 }, // Champion (coreH = 304)
] as const;

function drawRankedTrophyOnCanvas(
  scene: Phaser.Scene,
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  label: string,
  cup: string,
  hi: string,
  dark: string,
  rankIdx: number, // 0 = squire, 1 = knight, 2 = champion
): void {
  const baseKey = TROPHY_BASE_KEYS[rankIdx] ?? TROPHY_BASE_KEYS[0];
  const baseImg = scene.textures.exists(baseKey)
    ? (scene.textures.get(baseKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined)
    : undefined;
  if (!baseImg) return;

  const srcW = (baseImg as HTMLImageElement).naturalWidth || baseImg.width || 512;
  const srcH = (baseImg as HTMLImageElement).naturalHeight || baseImg.height || 512;
  const spec = TROPHY_CORE_SPECS[rankIdx] ?? TROPHY_CORE_SPECS[0];
  const coreSrcH = spec.baseBottomSrcY - spec.rimSrcY;
  const targetCoreH = 236; // Identical rim-to-base core cup height for all 3 ranks
  const sc = (targetCoreH / coreSrcH) * (512 / srcH);
  const dw = srcW * sc;
  const dh = srcH * sc;
  const bottomY = centerY + 146; // Pedestal bottom rests at y = 492 for all 3 ranks
  const topY = bottomY - (spec.baseBottomSrcY / 512) * dh;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(baseImg, centerX - dw / 2, topY, dw, dh);

  // Position rich enamel medallion badge dead-center on the trophy's front crest
  const badgeY = topY + (spec.crestSrcY / 512) * dh;
  const badgeRx = 44;
  const badgeRy = 46;
  const rimColor = rankIdx === 0 ? '#f3c677' : rankIdx === 1 ? '#e8eef5' : '#ffe082';

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Fast soft offset shadow beneath enamel medallion (avoids costly Canvas shadowBlur)
  ctx.fillStyle = 'rgba(42, 22, 8, 0.34)';
  ctx.beginPath();
  ctx.ellipse(centerX, badgeY + 4, badgeRx + 3, badgeRy + 3, 0, 0, Math.PI * 2);
  ctx.fill();

  const enamelGrad = ctx.createRadialGradient(
    centerX - 12,
    badgeY - 14,
    6,
    centerX,
    badgeY,
    badgeRx * 1.15,
  );
  enamelGrad.addColorStop(0, hi);
  enamelGrad.addColorStop(0.45, cup);
  enamelGrad.addColorStop(1, dark);
  ctx.fillStyle = enamelGrad;
  ctx.beginPath();
  ctx.ellipse(centerX, badgeY, badgeRx, badgeRy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ornate metallic rim + inner gold highlight ring
  ctx.strokeStyle = COLLECTIBLE_INK;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(centerX, badgeY, badgeRx, badgeRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(centerX, badgeY, badgeRx - 4, badgeRy - 4, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle glossy watercolor highlight crescent on upper-left of medallion
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.ellipse(centerX - 12, badgeY - 16, badgeRx * 0.45, badgeRy * 0.24, -0.45, 0, Math.PI * 2);
  ctx.fill();

  // Bold embossed storybook emblem text
  const fontSize = label.length >= 4 ? 30 : label.length === 3 ? 34 : 44;
  ctx.font = `900 ${fontSize}px "Lilita One", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = COLLECTIBLE_INK;
  ctx.lineWidth = 8;
  ctx.strokeText(label, centerX, badgeY + 2);
  ctx.fillStyle = '#fffdf5';
  ctx.fillText(label, centerX, badgeY + 2);

  ctx.restore();
}

/**
 * Generates only the 9-frame `collectibles_worlds` keepsake atlas once `world_art_0..8` are loaded.
 */
export function ensureKeepsakeWorldsTexture(scene: Phaser.Scene): boolean {
  const key = 'collectibles_worlds';
  if (scene.textures.exists(key)) return true;
  if (!areKeepsakeWorldsArtReady(scene)) return false;

  const count = 9;
  const cols = 3;
  const rows = Math.ceil(count / cols);
  const tex = scene.textures.createCanvas(key, COLLECTIBLE_FW * cols, COLLECTIBLE_FH * rows);
  if (!tex) return false;

  const ctx = tex.getContext();
  ctx.clearRect(0, 0, COLLECTIBLE_FW * cols, COLLECTIBLE_FH * rows);
  ctx.save();
  ctx.scale(COLLECTIBLE_DRAW_SCALE, COLLECTIBLE_DRAW_SCALE);

  // Composite hand-painted storybook keepsake illustrations for frames 0..8
  for (let i = 0; i < count; i++) {
    const artKey = `world_art_${i}`;
    if (!scene.textures.exists(artKey)) continue;
    const img = scene.textures.get(artKey).getSourceImage() as
      | HTMLImageElement
      | HTMLCanvasElement
      | undefined;
    if (!img) continue;
    const srcW = (img as HTMLImageElement).naturalWidth || img.width || 256;
    const srcH = (img as HTMLImageElement).naturalHeight || img.height || 256;
    const maxW = 286;
    const maxH = 266;
    const sc = Math.min(maxW / srcW, maxH / srcH);
    const dw = srcW * sc;
    const dh = srcH * sc;
    const c = i % cols;
    const r = Math.floor(i / cols);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Center artwork vertically around y = 372 (matching collectibles_tower/speed visual center ~380)
    const drawY = Math.min(496 - dh, Math.round(372 - dh / 2));
    ctx.drawImage(
      img,
      c * COLLECTIBLE_VIRTUAL_SIZE + (COLLECTIBLE_VIRTUAL_SIZE - dw) / 2,
      r * COLLECTIBLE_VIRTUAL_SIZE + drawY,
      dw,
      dh,
    );
    ctx.restore();
  }

  ctx.restore();
  tex.refresh();
  for (let i = 0; i < count; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    tex.add(i, 0, c * COLLECTIBLE_FW, r * COLLECTIBLE_FH, COLLECTIBLE_FW, COLLECTIBLE_FH);
  }
  return true;
}

/**
 * Generates only the 27-frame `collectibles_grades` atlas (K–G8 × 3 ranks) on demand.
 */
export function ensureTowerGradesTexture(scene: Phaser.Scene): boolean {
  const gradeKey = 'collectibles_grades';
  if (scene.textures.exists(gradeKey)) return true;
  if (!areTrophyBaseArtReady(scene)) return false;

  const gradeSpecs = [
    { label: 'K', cup: '#66bb6a', hi: '#c8e6c9', dark: '#1b5e20' },
    { label: 'G1', cup: '#29b6f6', hi: '#b3e5fc', dark: '#01579b' },
    { label: 'G2', cup: '#ffa726', hi: '#ffe0b2', dark: '#bf360c' },
    { label: 'G3', cup: '#ab47bc', hi: '#e1bee7', dark: '#4a148c' },
    { label: 'G4', cup: '#5c6bc0', hi: '#c5cae9', dark: '#1a237e' },
    { label: 'G5', cup: '#ef5350', hi: '#ffcdd2', dark: '#7f0000' },
    { label: 'G6', cup: '#00897b', hi: '#b2dfdb', dark: '#004d40' },
    { label: 'G7', cup: '#7e57c2', hi: '#d1c4e9', dark: '#311b92' },
    { label: 'G8', cup: '#ec407a', hi: '#f8bbd0', dark: '#880e4f' },
  ];
  const gradesPerRank = gradeSpecs.length;
  const gRanks = 3;
  const gTotalFrames = gradesPerRank * gRanks;
  const gCols = 6;
  const gRows = Math.ceil(gTotalFrames / gCols);
  const gTex = scene.textures.createCanvas(gradeKey, COLLECTIBLE_FW * gCols, COLLECTIBLE_FH * gRows);
  if (!gTex) return false;

  const gCtx = gTex.getContext();
  gCtx.clearRect(0, 0, COLLECTIBLE_FW * gCols, COLLECTIBLE_FH * gRows);
  gCtx.save();
  gCtx.scale(COLLECTIBLE_DRAW_SCALE, COLLECTIBLE_DRAW_SCALE);
  for (let r = 0; r < gRanks; r++) {
    gradeSpecs.forEach((spec, gIdx) => {
      const frameIdx = r * gradesPerRank + gIdx;
      const gc = frameIdx % gCols;
      const gr = Math.floor(frameIdx / gCols);
      drawRankedTrophyOnCanvas(
        scene,
        gCtx,
        gc * COLLECTIBLE_VIRTUAL_SIZE + 256,
        gr * COLLECTIBLE_VIRTUAL_SIZE + 346,
        spec.label,
        spec.cup,
        spec.hi,
        spec.dark,
        r,
      );
    });
  }
  gCtx.restore();
  gTex.refresh();
  for (let frameIdx = 0; frameIdx < gTotalFrames; frameIdx++) {
    const gc = frameIdx % gCols;
    const gr = Math.floor(frameIdx / gCols);
    gTex.add(frameIdx, 0, gc * COLLECTIBLE_FW, gr * COLLECTIBLE_FH, COLLECTIBLE_FW, COLLECTIBLE_FH);
  }
  return true;
}

/**
 * Generates only the 45-frame `collectibles_skill_ranks` atlas (15 skills × 3 ranks) on demand.
 */
export function ensureSkillRanksTexture(scene: Phaser.Scene): boolean {
  const skillRankKey = 'collectibles_skill_ranks';
  if (scene.textures.exists(skillRankKey)) return true;
  if (!areTrophyBaseArtReady(scene)) return false;

  const skillSpecs = [
    { label: '123', cup: '#4caf50', hi: '#c8e6c9', dark: '#1b5e20' },
    { label: '▲■', cup: '#00acc1', hi: '#b2ebf2', dark: '#006064' },
    { label: 'cm', cup: '#00897b', hi: '#b2dfdb', dark: '#004d40' },
    { label: '+', cup: '#ff9800', hi: '#ffe0b2', dark: '#bf360c' },
    { label: '−', cup: '#42a5f5', hi: '#bbdefb', dark: '#0d47a1' },
    { label: '<=>', cup: '#ab47bc', hi: '#e1bee7', dark: '#4a148c' },
    { label: '×', cup: '#ef5350', hi: '#ffcdd2', dark: '#7f0000' },
    { label: '÷', cup: '#26a69a', hi: '#b2dfdb', dark: '#004d40' },
    { label: '½', cup: '#e91e63', hi: '#f8bbd0', dark: '#880e4f' },
    { label: 'a×b', cup: '#5c6bc0', hi: '#c5cae9', dark: '#1a237e' },
    { label: 'a:b', cup: '#26c6da', hi: '#b2ebf2', dark: '#006064' },
    { label: '±n', cup: '#7e57c2', hi: '#d1c4e9', dark: '#311b92' },
    { label: '2x', cup: '#ec407a', hi: '#f8bbd0', dark: '#880e4f' },
    { label: '(x,y)', cup: '#00897b', hi: '#b2dfdb', dark: '#004d40' },
    { label: 'x²√', cup: '#ff7043', hi: '#ffccbc', dark: '#bf360c' },
  ];
  const skillsPerRank = skillSpecs.length;
  const rankCount = 3;
  const totalFrames = skillsPerRank * rankCount;
  const packCols = 8;
  const packRows = Math.ceil(totalFrames / packCols);
  const sTex = scene.textures.createCanvas(
    skillRankKey,
    COLLECTIBLE_FW * packCols,
    COLLECTIBLE_FH * packRows,
  );
  if (!sTex) return false;

  const sCtx = sTex.getContext();
  sCtx.clearRect(0, 0, COLLECTIBLE_FW * packCols, COLLECTIBLE_FH * packRows);
  sCtx.save();
  sCtx.scale(COLLECTIBLE_DRAW_SCALE, COLLECTIBLE_DRAW_SCALE);
  for (let r = 0; r < rankCount; r++) {
    skillSpecs.forEach((spec, sIdx) => {
      const frameIdx = r * skillsPerRank + sIdx;
      const gc = frameIdx % packCols;
      const gr = Math.floor(frameIdx / packCols);
      drawRankedTrophyOnCanvas(
        scene,
        sCtx,
        gc * COLLECTIBLE_VIRTUAL_SIZE + 256,
        gr * COLLECTIBLE_VIRTUAL_SIZE + 346,
        spec.label,
        spec.cup,
        spec.hi,
        spec.dark,
        r,
      );
    });
  }
  sCtx.restore();
  sTex.refresh();
  for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
    const gc = frameIdx % packCols;
    const gr = Math.floor(frameIdx / packCols);
    sTex.add(frameIdx, 0, gc * COLLECTIBLE_FW, gr * COLLECTIBLE_FH, COLLECTIBLE_FW, COLLECTIBLE_FH);
  }
  return true;
}
