export type StickerId =
  | 'sticker_star_sparkle'
  | 'sticker_happy_knight'
  | 'sticker_golden_gem'
  | 'sticker_math_owl'
  | 'sticker_magic_wand'
  | 'sticker_rainbow_ribbon'
  | 'sticker_flame_streak'
  | 'sticker_rocket_boost'
  | 'sticker_shooting_star'
  | 'sticker_crown_champ'
  | 'sticker_sleepy_dragon'
  | 'sticker_friendly_gargoyle'
  | 'sticker_treasure_chest'
  | 'sticker_castle_banner'
  | 'sticker_moon_cat'
  | 'sticker_sunflower_trophy'
  | 'sticker_mastery_explorer'
  | 'sticker_mastery_flawless'
  | 'sticker_mastery_boss'
  | 'sticker_mastery_collector';

export type StickerCategory = 'milestone' | 'streak' | 'achievement' | 'mastery';
export type StickerAnimStyle = 'bounce' | 'wiggle' | 'float' | 'pulse' | 'spin' | 'twinkle';

export interface StickerDef {
  id: StickerId;
  name: string;
  shortName: string;
  category: StickerCategory;
  animStyle: StickerAnimStyle;
  accentColor: number;
  unlockHint: string;
  starter?: boolean;
  isMastery?: boolean;
}

export interface PlacedSticker {
  uid: string;
  stickerId: StickerId;
  pageIndex: number;
  /** Normalized X in [0.06, 0.94] relative to album page area */
  nx: number;
  /** Normalized Y in [0.08, 0.92] relative to album page area */
  ny: number;
  /** Scale multiplier in [0.65, 1.45] */
  scale: number;
  /** Rotation in degrees (-45..45) */
  rotation: number;
}

export interface AlbumPageDef {
  id: string;
  title: string;
  skyTop: number;
  skyBottom: number;
  groundColor: number;
  accentColor: number;
  borderColor: number;
}

export const ALBUM_PAGES: AlbumPageDef[] = [
  {
    id: 'castle_meadow',
    title: 'Sunny Castle Meadow',
    skyTop: 0x87cefa,
    skyBottom: 0xfff3c4,
    groundColor: 0x7cb342,
    accentColor: 0xffd54f,
    borderColor: 0x8d5524,
  },
  {
    id: 'starry_observatory',
    title: 'Starry Night Sky',
    skyTop: 0x1a1446,
    skyBottom: 0x4527a0,
    groundColor: 0x311b92,
    accentColor: 0xfff176,
    borderColor: 0x6a1b9a,
  },
  {
    id: 'treasure_cove',
    title: 'Golden Treasure Cove',
    skyTop: 0x4dd0e1,
    skyBottom: 0xe0f7fa,
    groundColor: 0xf4c56a,
    accentColor: 0xff8a65,
    borderColor: 0x00838f,
  },
];

export const STICKERS: StickerDef[] = [
  // Milestones (correct answers)
  {
    id: 'sticker_star_sparkle',
    name: 'Starry Sparkle',
    shortName: 'Star',
    category: 'milestone',
    animStyle: 'twinkle',
    accentColor: 0xffd54f,
    unlockHint: 'Starter gift! Ready to stick anywhere.',
    starter: true,
  },
  {
    id: 'sticker_happy_knight',
    name: 'Cheerful Knight',
    shortName: 'Knight',
    category: 'milestone',
    animStyle: 'bounce',
    accentColor: 0xd9463e,
    unlockHint: 'Solve 1 math puzzle to unlock!',
  },
  {
    id: 'sticker_golden_gem',
    name: 'Bouncing Star Gem',
    shortName: 'Star Gem',
    category: 'milestone',
    animStyle: 'pulse',
    accentColor: 0x26c6da,
    unlockHint: 'Solve 5 math puzzles in total.',
  },
  {
    id: 'sticker_math_owl',
    name: 'Wise Math Owl',
    shortName: 'Math Owl',
    category: 'milestone',
    animStyle: 'wiggle',
    accentColor: 0x8d6e63,
    unlockHint: 'Solve 15 math puzzles in total.',
  },
  {
    id: 'sticker_magic_wand',
    name: 'Starlight Wand',
    shortName: 'Wand',
    category: 'milestone',
    animStyle: 'twinkle',
    accentColor: 0xab47bc,
    unlockHint: 'Solve 30 math puzzles in total.',
  },
  {
    id: 'sticker_rainbow_ribbon',
    name: 'Rainbow Ribbon',
    shortName: 'Rainbow',
    category: 'milestone',
    animStyle: 'float',
    accentColor: 0xff7043,
    unlockHint: 'Solve 50 math puzzles in total.',
  },

  // Streaks
  {
    id: 'sticker_flame_streak',
    name: 'Blazing Streak',
    shortName: '3x Streak',
    category: 'streak',
    animStyle: 'pulse',
    accentColor: 0xff7043,
    unlockHint: 'Reach a 3-answer streak!',
  },
  {
    id: 'sticker_rocket_boost',
    name: 'Super Rocket',
    shortName: 'Rocket',
    category: 'streak',
    animStyle: 'float',
    accentColor: 0x42a5f5,
    unlockHint: 'Reach a 5-answer streak!',
  },
  {
    id: 'sticker_shooting_star',
    name: 'Comet Swirl',
    shortName: 'Comet',
    category: 'streak',
    animStyle: 'spin',
    accentColor: 0xffca28,
    unlockHint: 'Reach an 8-answer streak!',
  },
  {
    id: 'sticker_crown_champ',
    name: 'Golden Crown',
    shortName: 'Crown',
    category: 'streak',
    animStyle: 'bounce',
    accentColor: 0xffb300,
    unlockHint: 'Reach a 12-answer streak!',
  },

  // Achievements & Collectibles
  {
    id: 'sticker_sleepy_dragon',
    name: 'Sleepy Dragon',
    shortName: 'Dragon',
    category: 'achievement',
    animStyle: 'float',
    accentColor: 0x66bb6a,
    unlockHint: 'Unlock your first collectible or reach a Tower Ending!',
  },
  {
    id: 'sticker_friendly_gargoyle',
    name: 'Cozy Gargoyle',
    shortName: 'Gargoyle',
    category: 'achievement',
    animStyle: 'wiggle',
    accentColor: 0x78909c,
    unlockHint: 'Collect 3 Treasure Room collectibles!',
  },
  {
    id: 'sticker_treasure_chest',
    name: 'Overflowing Chest',
    shortName: 'Chest',
    category: 'achievement',
    animStyle: 'bounce',
    accentColor: 0xf9a825,
    unlockHint: 'Collect 6 Treasure Room collectibles!',
  },
  {
    id: 'sticker_castle_banner',
    name: 'Royal Castle Flag',
    shortName: 'Banner',
    category: 'achievement',
    animStyle: 'wiggle',
    accentColor: 0x5c6bc0,
    unlockHint: 'Collect 10 Treasure Room collectibles!',
  },
  {
    id: 'sticker_moon_cat',
    name: 'Astral Cat',
    shortName: 'Moon Cat',
    category: 'achievement',
    animStyle: 'float',
    accentColor: 0x7e57c2,
    unlockHint: 'Earn 100 Starry Gems total!',
  },
  {
    id: 'sticker_sunflower_trophy',
    name: 'Garden Trophy',
    shortName: 'Trophy',
    category: 'achievement',
    animStyle: 'pulse',
    accentColor: 0x43a047,
    unlockHint: 'Earn 250 Starry Gems total!',
  },

  // Mastery Stickers (special golden animated rewards)
  {
    id: 'sticker_mastery_explorer',
    name: 'Grand Explorer',
    shortName: 'Explorer',
    category: 'mastery',
    animStyle: 'twinkle',
    accentColor: 0xffca28,
    unlockHint: 'Discover all 6 Tower Climb rooftop endings!',
    isMastery: true,
  },
  {
    id: 'sticker_mastery_flawless',
    name: 'Flawless Knight',
    shortName: 'Flawless',
    category: 'mastery',
    animStyle: 'pulse',
    accentColor: 0xffd54f,
    unlockHint: 'Finish any Tower Climb or Skill Floors run with 100% accuracy!',
    isMastery: true,
  },
  {
    id: 'sticker_mastery_boss',
    name: 'Boss Vanquisher',
    shortName: 'Vanquisher',
    category: 'mastery',
    animStyle: 'bounce',
    accentColor: 0xffb300,
    unlockHint: 'Clear a Champion Tower Climb or defeat all 3 minibosses in one run!',
    isMastery: true,
  },
  {
    id: 'sticker_mastery_collector',
    name: 'Master Collector',
    shortName: 'Collector',
    category: 'mastery',
    animStyle: 'float',
    accentColor: 0xffe066,
    unlockHint: 'Adopt 5+ pets/trinkets or earn 20+ Treasure Room collectibles!',
    isMastery: true,
  },
];

export const STICKER_BY_ID: Record<StickerId, StickerDef> = STICKERS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<StickerId, StickerDef>,
);

export const VALID_STICKER_IDS: StickerId[] = STICKERS.map((s) => s.id);
export const STARTER_STICKER_IDS: StickerId[] = STICKERS.filter((s) => s.starter).map((s) => s.id);

export function isMasterySticker(id: StickerId): boolean {
  return Boolean(STICKER_BY_ID[id]?.isMastery);
}

export function evaluateUnlockedStickers(stats: {
  totalSolved: number;
  bestStreakEver: number;
  totalGems: number;
  collectibleCount: number;
  endingsCount: number;
  adoptedCosmeticsCount?: number;
  flawlessRunCompleted?: boolean;
  bossVanquisherEarned?: boolean;
}): StickerId[] {
  const earned: StickerId[] = [...STARTER_STICKER_IDS];
  if (stats.totalSolved >= 1) earned.push('sticker_happy_knight');
  if (stats.totalSolved >= 5) earned.push('sticker_golden_gem');
  if (stats.totalSolved >= 15) earned.push('sticker_math_owl');
  if (stats.totalSolved >= 30) earned.push('sticker_magic_wand');
  if (stats.totalSolved >= 50) earned.push('sticker_rainbow_ribbon');

  if (stats.bestStreakEver >= 3) earned.push('sticker_flame_streak');
  if (stats.bestStreakEver >= 5) earned.push('sticker_rocket_boost');
  if (stats.bestStreakEver >= 8) earned.push('sticker_shooting_star');
  if (stats.bestStreakEver >= 12) earned.push('sticker_crown_champ');

  if (stats.collectibleCount >= 1 || stats.endingsCount >= 1) earned.push('sticker_sleepy_dragon');
  if (stats.collectibleCount >= 3) earned.push('sticker_friendly_gargoyle');
  if (stats.collectibleCount >= 6) earned.push('sticker_treasure_chest');
  if (stats.collectibleCount >= 10) earned.push('sticker_castle_banner');
  if (stats.totalGems >= 100) earned.push('sticker_moon_cat');
  if (stats.totalGems >= 250) earned.push('sticker_sunflower_trophy');

  // Mastery Stickers
  if (stats.endingsCount >= 6) earned.push('sticker_mastery_explorer');
  if (stats.flawlessRunCompleted) earned.push('sticker_mastery_flawless');
  if (stats.bossVanquisherEarned) earned.push('sticker_mastery_boss');
  if ((stats.adoptedCosmeticsCount ?? 0) >= 5 || stats.collectibleCount >= 20) {
    earned.push('sticker_mastery_collector');
  }

  return Array.from(new Set(earned));
}
