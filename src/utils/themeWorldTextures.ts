import type Phaser from 'phaser';
import { getThemeSkinDef, type ThemeSkinId } from '../data/themes';

export function getThemeBgKey(scene: Phaser.Scene, themeId: ThemeSkinId): string {
  const key = getThemeSkinDef(themeId).bgTextureKey;
  return scene.textures.exists(key) ? key : 'bg_castle';
}

export function getThemeDoorKey(scene: Phaser.Scene, themeId: ThemeSkinId): string {
  const key = getThemeSkinDef(themeId).doorTextureKey;
  return scene.textures.exists(key) ? key : 'door_sheet';
}

/**
 * Generates packed 512x512 collectible & ranked trophy spritesheets (`collectibles_worlds`,
 * `collectibles_grades`, and `collectibles_skill_ranks`) from the loaded storybook raster art
 * so TreasureRoomScene and EndingScene render them at uniform scale and silhouette.
 */
export function ensureWorldCollectibleTextures(scene: Phaser.Scene): void {
  const fw = 512;
  const fh = 512;
  const ink = '#4a2c18';

  const key = 'collectibles_worlds';
  if (!scene.textures.exists(key)) {
    const count = 9;
    const tex = scene.textures.createCanvas(key, fw * count, fh);
    if (tex) {
      const ctx = tex.getContext();
      ctx.clearRect(0, 0, fw * count, fh);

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
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        // Center artwork vertically around y = 372 (matching collectibles_tower/speed visual center ~380)
        const drawY = Math.min(496 - dh, Math.round(372 - dh / 2));
        ctx.drawImage(img, i * fw + (fw - dw) / 2, drawY, dw, dh);
        ctx.restore();
      }

      tex.refresh();
      for (let i = 0; i < count; i++) {
        tex.add(i, 0, i * fw, 0, fw, fh);
      }
    }
  }

  // Helper to draw a rich hand-painted storybook trophy cup with Squire (bronze/laurel),
  // Knight (silver/star), or Champion (gold/crown) base art and a color-coded enamel crest badge.
  // Scales each rank by its core cup+base height (rim -> pedestal bottom) so the cup body stays
  // visually identical in size across Squire, Knight, and Champion while top ornaments (laurel,
  // star, crown) and handles vary naturally.
  const trophyBaseKeys = ['trophy_base_squire', 'trophy_base_knight', 'trophy_base_champion'] as const;
  const trophyCoreSpecs = [
    // Measured in each 512px-tall source sprite: cup rim Y, pedestal bottom Y, front crest center Y
    { rimSrcY: 146, baseBottomSrcY: 508, crestSrcY: 232 }, // Squire (coreH = 362)
    { rimSrcY: 204, baseBottomSrcY: 508, crestSrcY: 274 }, // Knight (coreH = 304)
    { rimSrcY: 204, baseBottomSrcY: 508, crestSrcY: 278 }, // Champion (coreH = 304)
  ] as const;

  const drawRankedTrophy = (
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    label: string,
    cup: string,
    hi: string,
    dark: string,
    rankIdx: number, // 0 = squire, 1 = knight, 2 = champion
  ) => {
    const baseKey = trophyBaseKeys[rankIdx] ?? trophyBaseKeys[0];
    const baseImg = scene.textures.exists(baseKey)
      ? (scene.textures.get(baseKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined)
      : undefined;
    if (!baseImg) return;

    const srcW = (baseImg as HTMLImageElement).naturalWidth || baseImg.width || 512;
    const srcH = (baseImg as HTMLImageElement).naturalHeight || baseImg.height || 512;
    const spec = trophyCoreSpecs[rankIdx] ?? trophyCoreSpecs[0];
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

    // Soft warm shadow beneath enamel medallion
    ctx.save();
    ctx.shadowColor = 'rgba(42, 22, 8, 0.45)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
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
    ctx.restore();

    // Ornate metallic rim + inner gold highlight ring
    ctx.strokeStyle = ink;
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
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.strokeText(label, centerX, badgeY + 2);
    ctx.fillStyle = '#fffdf5';
    ctx.fillText(label, centerX, badgeY + 2);

    ctx.restore();
  };

  // Generate 27 Tower Climb Grade + Difficulty Trophy sprites (`collectibles_grades`: 9 grades × 3 ranks)
  // Packed in a 6-column × 5-row grid (3072 × 2560) to stay well within 4096×4096 WebGL texture limits.
  const gradeKey = 'collectibles_grades';
  if (!scene.textures.exists(gradeKey)) {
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
    const gTex = scene.textures.createCanvas(gradeKey, fw * gCols, fh * gRows);
    if (gTex) {
      const gCtx = gTex.getContext();
      gCtx.clearRect(0, 0, fw * gCols, fh * gRows);
      for (let r = 0; r < gRanks; r++) {
        gradeSpecs.forEach((spec, gIdx) => {
          const frameIdx = r * gradesPerRank + gIdx;
          const gc = frameIdx % gCols;
          const gr = Math.floor(frameIdx / gCols);
          drawRankedTrophy(gCtx, gc * fw + 256, gr * fh + 346, spec.label, spec.cup, spec.hi, spec.dark, r);
        });
      }
      gTex.refresh();
      for (let frameIdx = 0; frameIdx < gTotalFrames; frameIdx++) {
        const gc = frameIdx % gCols;
        const gr = Math.floor(frameIdx / gCols);
        gTex.add(frameIdx, 0, gc * fw, gr * fh, fw, fh);
      }
    }
  }

  // Generate 45 Skill Floor Type + Difficulty Trophy sprites (`collectibles_skill_ranks`: 15 skills × 3 ranks)
  // Packed in an 8-column × 6-row grid (4096 × 3072) to stay within 4096×4096 WebGL texture limits.
  const skillRankKey = 'collectibles_skill_ranks';
  if (!scene.textures.exists(skillRankKey)) {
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
    const sTex = scene.textures.createCanvas(skillRankKey, fw * packCols, fh * packRows);
    if (sTex) {
      const sCtx = sTex.getContext();
      sCtx.clearRect(0, 0, fw * packCols, fh * packRows);
      for (let r = 0; r < rankCount; r++) {
        skillSpecs.forEach((spec, sIdx) => {
          const frameIdx = r * skillsPerRank + sIdx;
          const gc = frameIdx % packCols;
          const gr = Math.floor(frameIdx / packCols);
          drawRankedTrophy(sCtx, gc * fw + 256, gr * fh + 346, spec.label, spec.cup, spec.hi, spec.dark, r);
        });
      }
      sTex.refresh();
      for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
        const gc = frameIdx % packCols;
        const gr = Math.floor(frameIdx / packCols);
        sTex.add(frameIdx, 0, gc * fw, gr * fh, fw, fh);
      }
    }
  }
}
