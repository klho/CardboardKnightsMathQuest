import Phaser from 'phaser';
import { gameAudio } from '../services/audio';
import { getActiveTheme, hydrateSave } from '../services/storage';
import { ensureCosmeticIcons, queueThemeHeroPacks } from '../utils/knightAppearance';

const ANIM_PACKS = [
  'knight_idle',
  'knight_walk',
  'knight_cheer',
  'knight_oops',
  'gargoyle_idle',
  'dragon_sleep',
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

    // Backgrounds (Classic Castle + 5 storybook Theme Worlds + Endings + Treasure Room)
    this.load.image('bg_castle', 'assets/backgrounds/castle_hall.png');
    this.load.image('bg_theme_ninja', 'assets/backgrounds/theme_ninja.png');
    this.load.image('bg_theme_wizard', 'assets/backgrounds/theme_wizard.png');
    this.load.image('bg_theme_space', 'assets/backgrounds/theme_space.png');
    this.load.image('bg_theme_diver', 'assets/backgrounds/theme_diver.png');
    this.load.image('bg_theme_pirate', 'assets/backgrounds/theme_pirate.png');
    this.load.image('bg_dragon', 'assets/backgrounds/ending_dragon.png');
    this.load.image('bg_treasure', 'assets/backgrounds/ending_treasure.png');
    this.load.image('bg_garden', 'assets/backgrounds/ending_garden.png');
    this.load.image('bg_banquet', 'assets/backgrounds/ending_banquet.png');
    this.load.image('bg_observatory', 'assets/backgrounds/ending_observatory.png');
    this.load.image('bg_parade', 'assets/backgrounds/ending_parade.png');
    this.load.image('bg_treasure_room', 'assets/backgrounds/treasure_room.png');

    // Props & fallback static sprites (Classic + 5 storybook Theme Doors)
    this.load.spritesheet('door_sheet', 'assets/sprites/door_sheet_2x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('door_theme_ninja', 'assets/sprites/door_theme_ninja_2x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('door_theme_wizard', 'assets/sprites/door_theme_wizard_2x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('door_theme_space', 'assets/sprites/door_theme_space_2x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('door_theme_diver', 'assets/sprites/door_theme_diver_2x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('door_theme_pirate', 'assets/sprites/door_theme_pirate_2x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('collectibles_tower', 'assets/sprites/collectibles_tower_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.spritesheet('collectibles_speed', 'assets/sprites/collectibles_speed_4x1.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
    this.load.image('knight_static', 'assets/knight_idle.png');
    this.load.image('hero_ninja_static', 'assets/hero_ninja_idle.png');
    this.load.image('hero_wizard_static', 'assets/hero_wizard_idle.png');
    this.load.image('hero_space_static', 'assets/hero_space_idle.png');
    this.load.image('hero_diver_static', 'assets/hero_diver_idle.png');
    this.load.image('hero_pirate_static', 'assets/hero_pirate_idle.png');
    this.load.image('hero_girl_knight_static', 'assets/hero_girl_knight_idle.png');
    this.load.image('hero_girl_ninja_static', 'assets/hero_girl_ninja_idle.png');
    this.load.image('hero_girl_wizard_static', 'assets/hero_girl_wizard_idle.png');
    this.load.image('hero_girl_space_static', 'assets/hero_girl_space_idle.png');
    this.load.image('hero_girl_diver_static', 'assets/hero_girl_diver_idle.png');
    this.load.image('hero_girl_pirate_static', 'assets/hero_girl_pirate_idle.png');
    this.load.image('gargoyle_static', 'assets/gargoyle_idle.png');
    this.load.image('dragon_static', 'assets/dragon_idle.png');
    this.load.image('boss_tincan_troll', 'assets/sprites/boss_tincan_troll.png');
    this.load.image('boss_clockwork_owl', 'assets/sprites/boss_clockwork_owl.png');
    this.load.image('boss_clockwork_golem', 'assets/sprites/boss_clockwork_golem.png');
    this.load.image('boss_slime_jester', 'assets/sprites/boss_slime_jester.png');
    this.load.image('boss_frost_yeti', 'assets/sprites/boss_frost_yeti.png');
    this.load.image('boss_cardboard_dragon', 'assets/sprites/boss_cardboard_dragon.png');
    this.load.image('tier_stairway', 'assets/sprites/tier_stairway.png');

    // Load core animation packs + the active saved Theme Skin & Hero Gender's packs (others load on-demand)
    for (const anim of ANIM_PACKS) {
      this.load.pack(`${anim}_pack`, `assets/${anim}/pack.json`);
    }
    queueThemeHeroPacks(this, getActiveTheme());

    // Hand-drawn storybook watercolor sprites for Pet & Trinket Shop (128x128)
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

    // Hand-drawn storybook watercolor sprites for streak celebration animations
    this.load.image('fx_celeb_unicorn', 'assets/sprites/celeb_unicorn.png');
    this.load.image('fx_celeb_dragon', 'assets/sprites/celeb_dragon.png');
    this.load.image('fx_celeb_clown', 'assets/sprites/celeb_clown.png');
    this.load.image('fx_celeb_chest_closed', 'assets/sprites/celeb_chest_closed.png');
    this.load.image('fx_celeb_chest_open', 'assets/sprites/celeb_chest_open.png');
    this.load.image('fx_celeb_coin', 'assets/sprites/celeb_coin.png');
    this.load.image('fx_celeb_gem_ruby', 'assets/sprites/celeb_gem_ruby.png');
    this.load.image('fx_celeb_gem_sapphire', 'assets/sprites/celeb_gem_sapphire.png');
    this.load.image('fx_celeb_gem_emerald', 'assets/sprites/celeb_gem_emerald.png');
    this.load.image('fx_celeb_gem_amethyst', 'assets/sprites/celeb_gem_amethyst.png');

    // Hand-painted storybook watercolor trophy bases, mastery stickers & world/ending keepsakes
    this.load.image('trophy_base_squire', 'assets/sprites/trophy_base_squire.png');
    this.load.image('trophy_base_knight', 'assets/sprites/trophy_base_knight.png');
    this.load.image('trophy_base_champion', 'assets/sprites/trophy_base_champion.png');
    this.load.image('mastery_art_explorer', 'assets/sprites/mastery_explorer.png');
    this.load.image('mastery_art_flawless', 'assets/sprites/mastery_flawless.png');
    this.load.image('mastery_art_boss', 'assets/sprites/mastery_boss.png');
    this.load.image('mastery_art_collector', 'assets/sprites/mastery_collector.png');
    this.load.image('world_art_0', 'assets/sprites/collectible_world_ninja.png');
    this.load.image('world_art_1', 'assets/sprites/collectible_world_wizard.png');
    this.load.image('world_art_2', 'assets/sprites/collectible_world_space.png');
    this.load.image('world_art_3', 'assets/sprites/collectible_world_diver.png');
    this.load.image('world_art_4', 'assets/sprites/collectible_world_pirate.png');
    this.load.image('world_art_5', 'assets/sprites/collectible_speed_bolt.png');
    this.load.image('world_art_6', 'assets/sprites/collectible_ending_banquet.png');
    this.load.image('world_art_7', 'assets/sprites/collectible_ending_observatory.png');
    this.load.image('world_art_8', 'assets/sprites/collectible_ending_parade.png');
    this.load.image('ending_treasure_chest', 'assets/sprites/ending_treasure_chest.png');
    this.load.image('ending_observatory_telescope', 'assets/sprites/ending_observatory_telescope.png');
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
