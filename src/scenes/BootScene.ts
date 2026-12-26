import Phaser from 'phaser';
import { gameAudio } from '../services/audio';
import { getActiveTheme, hydrateSave } from '../services/storage';
import { ensureCosmeticIcons, queueThemeHeroPacks } from '../utils/knightAppearance';
import { queueThemeBgAsset } from '../utils/themeWorldTextures';

const ANIM_PACKS = [
  'knight_idle',
  'knight_walk',
  'knight_cheer',
  'knight_oops',
  'gargoyle_idle',
];

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#2e233a');

    // Warm storybook loading bar
    const barW = Math.min(360, width * 0.72);
    const barH = 26;
    const bx = width / 2;
    const by = height / 2 + 24;

    this.add
      .text(bx, by - 44, "Cardboard Knight's Math Quest", {
        fontFamily: '"Lilita One", sans-serif',
        fontSize: `${Math.min(34, Math.max(22, Math.floor(width * 0.045)))}px`,
        color: '#ffe28a',
        stroke: '#4a2c18',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const frame = this.add.graphics();
    frame.fillStyle(0x4a3322, 1);
    frame.fillRoundedRect(bx - barW / 2 - 4, by - barH / 2 - 4, barW + 8, barH + 8, 14);
    frame.lineStyle(3, 0xffd54f, 1);
    frame.strokeRoundedRect(bx - barW / 2 - 4, by - barH / 2 - 4, barW + 8, barH + 8, 14);

    const fill = this.add.graphics();
    this.load.on('progress', (val: number) => {
      fill.clear();
      fill.fillStyle(0xffca28, 1);
      fill.fillRoundedRect(bx - barW / 2, by - barH / 2, Math.max(12, barW * val), barH, 10);
    });

    this.load.maxParallelDownloads = 64;

    // Classic Castle fallback + active saved Theme World backdrop (inactive worlds, doors,
    // trophy/mastery art, and celebration sprites lazy-load on demand per scene)
    const activeTheme = getActiveTheme();
    this.load.image('bg_castle', 'assets/backgrounds/castle_hall.png');
    if (activeTheme !== 'knight') {
      queueThemeBgAsset(this, activeTheme);
    }

    // Core TitleScene chest icon & fallback static sprites
    this.load.spritesheet('collectibles_tower', 'assets/sprites/collectibles_tower_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.image('knight_static', 'assets/knight_idle.png');
    this.load.image('gargoyle_static', 'assets/gargoyle_idle.png');

    // Load core animation packs + the active saved Theme Skin & Hero Gender's packs/static sprite
    for (const anim of ANIM_PACKS) {
      this.load.pack(`${anim}_pack`, `assets/${anim}/pack.json`);
    }
    queueThemeHeroPacks(this, activeTheme);

    // Hand-drawn storybook watercolor sprites for Pet & Trinket companions (128x128)
    this.load.image('cosmetic_icon_trinket_barnaby_owl', 'assets/sprites/trinket_barnaby_owl.png');
    this.load.image('cosmetic_icon_trinket_clockwork_pup', 'assets/sprites/trinket_clockwork_pup.png');
    this.load.image('cosmetic_icon_trinket_inky_octopus', 'assets/sprites/trinket_inky_octopus.png');
    this.load.image('cosmetic_icon_trinket_astral_cat', 'assets/sprites/trinket_astral_cat.png');
    this.load.image('cosmetic_icon_trinket_star_sprite', 'assets/sprites/trinket_star_sprite.png');
    this.load.image('cosmetic_icon_trinket_bubble_buddy', 'assets/sprites/trinket_bubble_buddy.png');
    this.load.image('cosmetic_icon_trinket_pocket_phoenix', 'assets/sprites/trinket_pocket_phoenix.png');
    this.load.image('cosmetic_icon_trinket_mini_dragon', 'assets/sprites/trinket_mini_dragon.png');
    this.load.image('cosmetic_icon_trinket_clover', 'assets/sprites/trinket_clover.png');
    this.load.image('cosmetic_icon_trinket_horseshoe', 'assets/sprites/trinket_horseshoe.png');
    this.load.image('cosmetic_icon_trinket_lantern', 'assets/sprites/trinket_lantern.png');
    this.load.image('cosmetic_icon_trinket_halo_crown', 'assets/sprites/trinket_halo_crown.png');
  }

  private createStarGemTexture(): void {
    if (this.textures.exists('star_gem')) return;
    const size = 256;
    const canvasTex = this.textures.createCanvas('star_gem', size, size);
    if (!canvasTex) return;
    const ctx = canvasTex.getContext();
    const cx = size / 2;
    const cy = size / 2 + 4;
    const outerR = 110;
    const innerR = 49;

    ctx.clearRect(0, 0, size, size);

    // Compute 10 alternating outer/inner vertices starting at top (-90 deg)
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      pts.push({
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
      });
    }

    // Storybook chestnut outer stroke first (rounded joins)
    ctx.save();
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#7a4212';
    ctx.stroke();

    // Base rich golden gradient fill
    const baseGrad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
    baseGrad.addColorStop(0, '#fff7a8');
    baseGrad.addColorStop(0.45, '#ffd43b');
    baseGrad.addColorStop(1, '#e68a00');
    ctx.fillStyle = baseGrad;
    ctx.fill();

    // 10 crisp gem facets radiating from center for a faceted storybook crystal look
    const facetColors = [
      '#fff59d', '#ffca28', // top tip L/R
      '#ffe066', '#f59f00', // right-top tip L/R
      '#ffd43b', '#e67700', // bottom-right tip L/R
      '#ffca28', '#f08c00', // bottom-left tip L/R
      '#fff176', '#ffb300', // left-top tip L/R
    ];
    for (let i = 0; i < 10; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % 10];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.closePath();
      ctx.fillStyle = facetColors[i];
      ctx.fill();
    }

    // Inner raised golden star facet
    const midOuterR = outerR * 0.56;
    const midInnerR = innerR * 0.58;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? midOuterR : midInnerR;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const innerGrad = ctx.createRadialGradient(cx - 12, cy - 18, 4, cx, cy, midOuterR);
    innerGrad.addColorStop(0, '#fffde7');
    innerGrad.addColorStop(0.55, '#ffe066');
    innerGrad.addColorStop(1, '#f59f00');
    ctx.fillStyle = innerGrad;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(180, 95, 16, 0.45)';
    ctx.stroke();

    // Subtle crisp sparkle glints on upper-left facets
    const drawGlint = (gx: number, gy: number, gr: number) => {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.moveTo(gx, gy - gr);
      ctx.quadraticCurveTo(gx, gy, gx + gr, gy);
      ctx.quadraticCurveTo(gx, gy, gx, gy + gr);
      ctx.quadraticCurveTo(gx, gy, gx - gr, gy);
      ctx.quadraticCurveTo(gx, gy, gx, gy - gr);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawGlint(cx - 32, cy - 28, 12);
    drawGlint(cx + 36, cy + 20, 9);
    drawGlint(cx + 4, cy - 66, 7);

    ctx.restore();
    canvasTex.refresh();
  }

  async create(): Promise<void> {
    this.createStarGemTexture();
    ensureCosmeticIcons(this);
    gameAudio.initGestureUnlock();
    void gameAudio.ensureLoaded();

    await Promise.race([
      hydrateSave().then((save) => {
        gameAudio.setMuted(save.muted, true);
      }),
      new Promise<void>((r) => setTimeout(r, 400)),
    ]);

    // Wait briefly for offline @font-face fonts so Lilita One & Varela Round render crisply on first frame
    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([
          document.fonts.ready,
          new Promise<void>((r) => setTimeout(r, 350)),
        ]);
      }
    } catch {
      // ignore
    }

    this.scene.start('TitleScene');
  }
}
