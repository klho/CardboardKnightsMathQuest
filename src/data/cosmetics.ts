export type CosmeticSlot = 'trinket';
export type ShopShelfId = 'pets' | 'companions' | 'trinkets';

export type TrinketCosmeticId =
  | 'trinket_none'
  | 'trinket_barnaby_owl'
  | 'trinket_clockwork_pup'
  | 'trinket_inky_octopus'
  | 'trinket_astral_cat'
  | 'trinket_star_sprite'
  | 'trinket_bubble_buddy'
  | 'trinket_pocket_phoenix'
  | 'trinket_mini_dragon'
  | 'trinket_clover'
  | 'trinket_horseshoe'
  | 'trinket_lantern'
  | 'trinket_halo_crown';

export type CosmeticId = TrinketCosmeticId;

export interface EquippedCosmetics {
  trinket: TrinketCosmeticId;
}

export interface CosmeticDef {
  id: CosmeticId;
  slot: CosmeticSlot;
  shelf: ShopShelfId;
  name: string;
  shortName: string;
  cost: number;
  starter?: boolean;
  accentColor: number;
  glowColor: number;
  scaleFactor: number;
  reactionColor: number;
  description: string;
}

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
  trinket: 'trinket_none',
};

export const STARTER_COSMETIC_IDS: CosmeticId[] = ['trinket_none'];

/**
 * Legacy armor/cape/shield recolor costs, used once during save migration to refund
 * Starry Gems to players who previously unlocked hero dress-up recolors.
 */
export const LEGACY_RECOLOR_COSTS: Record<string, number> = {
  armor_emerald: 20,
  armor_cobalt: 30,
  armor_dragon: 45,
  armor_starlight: 65,
  cape_royal: 20,
  cape_forest: 30,
  cape_golden: 45,
  cape_nebula: 65,
  shield_starlight: 25,
  shield_sunburst: 35,
  shield_dragon: 50,
  shield_rose: 60,
};

export const COSMETICS: CosmeticDef[] = [
  // Shelf 1: Storybook Pets (indices 0..3)
  {
    id: 'trinket_barnaby_owl',
    slot: 'trinket',
    shelf: 'pets',
    name: 'Barnaby Owl',
    shortName: 'Barnaby',
    cost: 40,
    accentColor: 0xd9822b,
    glowColor: 0xffe0b2,
    scaleFactor: 0.46,
    reactionColor: 0xffd54f,
    description: 'A wise little storybook owl in golden spectacles who hops happily when you solve!',
  },
  {
    id: 'trinket_clockwork_pup',
    slot: 'trinket',
    shelf: 'pets',
    name: 'Clockwork Pup',
    shortName: 'Robo-Pup',
    cost: 90,
    accentColor: 0x26a69a,
    glowColor: 0x80cbc4,
    scaleFactor: 0.46,
    reactionColor: 0x80deea,
    description: 'A cheerful brass-and-teal wind-up puppy whose golden key spins with every streak!',
  },
  {
    id: 'trinket_inky_octopus',
    slot: 'trinket',
    shelf: 'pets',
    name: 'Inky Octopus',
    shortName: 'Inky',
    cost: 140,
    accentColor: 0x9c6ade,
    glowColor: 0xce93d8,
    scaleFactor: 0.45,
    reactionColor: 0xe1bee7,
    description: 'A bouncy lavender baby octopus who waves its tiny tentacles to cheer you on!',
  },
  {
    id: 'trinket_astral_cat',
    slot: 'trinket',
    shelf: 'pets',
    name: 'Astral Cat',
    shortName: 'Astral Cat',
    cost: 250,
    accentColor: 0x5c6bc0,
    glowColor: 0x9fa8da,
    scaleFactor: 0.46,
    reactionColor: 0xfff59d,
    description: 'A starry-eyed floating kitten dusted with shimmering midnight constellations!',
  },

  // Shelf 2: Magical Companions (indices 4..7)
  {
    id: 'trinket_star_sprite',
    slot: 'trinket',
    shelf: 'companions',
    name: 'Star Sprite Buddy',
    shortName: 'Star Sprite',
    cost: 25,
    accentColor: 0xffd54f,
    glowColor: 0xffe082,
    scaleFactor: 0.42,
    reactionColor: 0xfff59d,
    description: 'A cheerful golden star sprite that bobs beside you and twinkles brightly!',
  },
  {
    id: 'trinket_bubble_buddy',
    slot: 'trinket',
    shelf: 'companions',
    name: 'Bubble Buddy',
    shortName: 'Bubbles',
    cost: 110,
    accentColor: 0x4dd0e1,
    glowColor: 0x80deea,
    scaleFactor: 0.42,
    reactionColor: 0xb2ebf2,
    description: 'A playful rainbow soap-bubble pal that floats and wobbles along!',
  },
  {
    id: 'trinket_pocket_phoenix',
    slot: 'trinket',
    shelf: 'companions',
    name: 'Pocket Phoenix',
    shortName: 'Phoenix',
    cost: 300,
    accentColor: 0xff7043,
    glowColor: 0xffab91,
    scaleFactor: 0.48,
    reactionColor: 0xffcc80,
    description: 'A tiny glowing firebird with warm amber feathers that sparkles with joy!',
  },
  {
    id: 'trinket_mini_dragon',
    slot: 'trinket',
    shelf: 'companions',
    name: 'Mini Cardboard Dragon',
    shortName: 'Mini Dragon',
    cost: 400,
    accentColor: 0x66bb6a,
    glowColor: 0xa5d6a7,
    scaleFactor: 0.5,
    reactionColor: 0xc8e6c9,
    description: 'A tiny winged storybook dragon buddy who flutters faithfully beside you!',
  },

  // Shelf 3: Lucky Trinkets & Charms (indices 8..12)
  {
    id: 'trinket_none',
    slot: 'trinket',
    shelf: 'trinkets',
    name: 'No Pet or Trinket',
    shortName: 'None',
    cost: 0,
    starter: true,
    accentColor: 0x8d6e63,
    glowColor: 0xffe082,
    scaleFactor: 0.4,
    reactionColor: 0xffe082,
    description: 'Adventure solo without a floating pet or trinket.',
  },
  {
    id: 'trinket_clover',
    slot: 'trinket',
    shelf: 'trinkets',
    name: 'Lucky Clover Charm',
    shortName: 'Clover',
    cost: 35,
    accentColor: 0x4caf50,
    glowColor: 0x81c784,
    scaleFactor: 0.41,
    reactionColor: 0xa5d6a7,
    description: 'A floating four-leaf clover charm that brings extra math luck!',
  },
  {
    id: 'trinket_horseshoe',
    slot: 'trinket',
    shelf: 'trinkets',
    name: 'Lucky Horseshoe',
    shortName: 'Horseshoe',
    cost: 80,
    accentColor: 0xffb300,
    glowColor: 0xffd54f,
    scaleFactor: 0.42,
    reactionColor: 0xffe082,
    description: 'A gleaming golden horseshoe tied with a red ribbon for lucky guesses!',
  },
  {
    id: 'trinket_lantern',
    slot: 'trinket',
    shelf: 'trinkets',
    name: 'Floating Lantern',
    shortName: 'Lantern',
    cost: 150,
    accentColor: 0xffa726,
    glowColor: 0xffcc80,
    scaleFactor: 0.44,
    reactionColor: 0xffe0b2,
    description: 'A cozy warm paper-and-brass lantern that lights up every tower room!',
  },
  {
    id: 'trinket_halo_crown',
    slot: 'trinket',
    shelf: 'trinkets',
    name: 'Starlight Crown',
    shortName: 'Star Crown',
    cost: 220,
    accentColor: 0xffca28,
    glowColor: 0xfff59d,
    scaleFactor: 0.4,
    reactionColor: 0xfff59d,
    description: 'A glowing golden crown & halo floating right above your hero!',
  },
];

export const COSMETIC_BY_ID: Record<CosmeticId, CosmeticDef> = COSMETICS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CosmeticId, CosmeticDef>,
);

export const VALID_COSMETIC_IDS: CosmeticId[] = COSMETICS.map((c) => c.id);
