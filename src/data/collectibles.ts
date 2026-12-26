import type { DifficultyId, EndingType, GameMode, GradeLevelId, SkillFloorId, SpeedrunVariant } from '../types';
import type { ThemeSkinId } from './themes';

export type TowerGradeTrophyId =
  | 'tower_g0_squire'
  | 'tower_g1_squire'
  | 'tower_g2_squire'
  | 'tower_g3_squire'
  | 'tower_g4_squire'
  | 'tower_g5_squire'
  | 'tower_g6_squire'
  | 'tower_g7_squire'
  | 'tower_g8_squire'
  | 'tower_g0_knight'
  | 'tower_g1_knight'
  | 'tower_g2_knight'
  | 'tower_g3_knight'
  | 'tower_g4_knight'
  | 'tower_g5_knight'
  | 'tower_g6_knight'
  | 'tower_g7_knight'
  | 'tower_g8_knight'
  | 'tower_g0_champion'
  | 'tower_g1_champion'
  | 'tower_g2_champion'
  | 'tower_g3_champion'
  | 'tower_g4_champion'
  | 'tower_g5_champion'
  | 'tower_g6_champion'
  | 'tower_g7_champion'
  | 'tower_g8_champion';

export type SkillRankTrophyId =
  | 'skill_counting_squire'
  | 'skill_shapes_squire'
  | 'skill_measurement_squire'
  | 'skill_addition_squire'
  | 'skill_subtraction_squire'
  | 'skill_comparison_squire'
  | 'skill_multiplication_squire'
  | 'skill_division_squire'
  | 'skill_fractions_squire'
  | 'skill_factoring_squire'
  | 'skill_ratios_squire'
  | 'skill_negatives_squire'
  | 'skill_pre_algebra_squire'
  | 'skill_coordinates_squire'
  | 'skill_powers_squire'
  | 'skill_counting_knight'
  | 'skill_shapes_knight'
  | 'skill_measurement_knight'
  | 'skill_addition_knight'
  | 'skill_subtraction_knight'
  | 'skill_comparison_knight'
  | 'skill_multiplication_knight'
  | 'skill_division_knight'
  | 'skill_fractions_knight'
  | 'skill_factoring_knight'
  | 'skill_ratios_knight'
  | 'skill_negatives_knight'
  | 'skill_pre_algebra_knight'
  | 'skill_coordinates_knight'
  | 'skill_powers_knight'
  | 'skill_counting_champion'
  | 'skill_shapes_champion'
  | 'skill_measurement_champion'
  | 'skill_addition_champion'
  | 'skill_subtraction_champion'
  | 'skill_comparison_champion'
  | 'skill_multiplication_champion'
  | 'skill_division_champion'
  | 'skill_fractions_champion'
  | 'skill_factoring_champion'
  | 'skill_ratios_champion'
  | 'skill_negatives_champion'
  | 'skill_pre_algebra_champion'
  | 'skill_coordinates_champion'
  | 'skill_powers_champion';

export type CollectibleId =
  | 'tower_champion'
  | 'ending_dragon'
  | 'ending_treasure'
  | 'ending_garden'
  | 'ending_banquet'
  | 'ending_observatory'
  | 'ending_parade'
  | 'speed_bronze'
  | 'speed_silver'
  | 'speed_gold'
  | 'speed_time_bonus'
  | 'speed_bonus_15'
  | 'speed_bonus_25'
  | 'world_ninja'
  | 'world_wizard'
  | 'world_space'
  | 'world_diver'
  | 'world_pirate'
  | TowerGradeTrophyId
  | SkillRankTrophyId;

export type CollectibleShelf =
  | 'tower'
  | 'speedrun'
  | 'worlds'
  | 'tower_squire'
  | 'tower_knight'
  | 'tower_champion_rank'
  | 'skill_squire'
  | 'skill_knight'
  | 'skill_champion_rank';

export interface CollectibleDef {
  id: CollectibleId;
  name: string;
  categoryLabel: string;
  shelf: CollectibleShelf;
  textureKey:
    | 'collectibles_tower'
    | 'collectibles_speed'
    | 'collectibles_speed_bonus'
    | 'collectibles_worlds'
    | 'collectibles_grades'
    | 'collectibles_skill_ranks';
  frame: number;
  hint: string;
  description: string;
}

const GRADE_META: readonly { id: GradeLevelId; short: string; label: string; desc: string }[] = [
  { id: 0, short: 'K', label: 'Kindergarten', desc: 'Counting, Shapes, +/− to 10 & Compare' },
  { id: 1, short: 'G1', label: 'Grade 1', desc: 'Add/Sub to 20, Skip-Count & Shapes' },
  { id: 2, short: 'G2', label: 'Grade 2', desc: '2-Digit Add/Sub, Stacked & Compare' },
  { id: 3, short: 'G3', label: 'Grade 3', desc: 'Times Tables, Division & Intro Fractions' },
  { id: 4, short: 'G4', label: 'Grade 4', desc: 'Multi-Digit Ops, Factoring & Fractions' },
  { id: 5, short: 'G5', label: 'Grade 5', desc: 'Hard ×/÷, Primes, Fractions & Decimals' },
  { id: 6, short: 'G6', label: 'Grade 6', desc: 'Ratios, Percents, PEMDAS, 1-Step Eq & Grid' },
  { id: 7, short: 'G7', label: 'Grade 7', desc: 'Integers, 2-Step Eq, Circles & 4-Quad Grid' },
  { id: 8, short: 'G8', label: 'Grade 8', desc: 'Exponents, Roots, Slope & Pythagoras' },
];

const SKILL_META: readonly { id: SkillFloorId; name: string; short: string }[] = [
  { id: 'counting', name: 'Counting', short: 'Counting' },
  { id: 'shapes', name: 'Shapes', short: 'Shapes' },
  { id: 'measurement', name: 'Measurement', short: 'Measure' },
  { id: 'addition', name: 'Addition', short: 'Addition' },
  { id: 'subtraction', name: 'Subtraction', short: 'Subtraction' },
  { id: 'comparison', name: 'Inequalities', short: 'Compare' },
  { id: 'multiplication', name: 'Multiplication', short: 'Multiply' },
  { id: 'division', name: 'Division', short: 'Division' },
  { id: 'fractions', name: 'Fractions & Decimals', short: 'Fractions' },
  { id: 'factoring', name: 'Factoring', short: 'Factoring' },
  { id: 'ratios', name: 'Ratios & Percents', short: 'Ratios' },
  { id: 'negatives', name: 'Negatives & Integers', short: 'Negatives' },
  { id: 'pre_algebra', name: 'Pre-Algebra', short: 'Algebra' },
  { id: 'coordinates', name: 'Coordinates & Graphs', short: 'Graphs' },
  { id: 'powers', name: 'Powers & Roots', short: 'Powers' },
];

const DIFF_META: readonly {
  id: DifficultyId;
  name: string;
  towerShelf: CollectibleShelf;
  skillShelf: CollectibleShelf;
  cupWord: string;
}[] = [
  {
    id: 'squire',
    name: 'Squire',
    towerShelf: 'tower_squire',
    skillShelf: 'skill_squire',
    cupWord: 'Squire Cup',
  },
  {
    id: 'knight',
    name: 'Knight',
    towerShelf: 'tower_knight',
    skillShelf: 'skill_knight',
    cupWord: 'Knight Trophy',
  },
  {
    id: 'champion',
    name: 'Champion',
    towerShelf: 'tower_champion_rank',
    skillShelf: 'skill_champion_rank',
    cupWord: 'Champion Crown',
  },
];

const TOWER_GRADE_COLLECTIBLES: CollectibleDef[] = DIFF_META.flatMap((diff, dIdx) =>
  GRADE_META.map((grade, gIdx) => ({
    id: `tower_g${grade.id}_${diff.id}` as TowerGradeTrophyId,
    name: `${grade.label} ${diff.cupWord}`,
    categoryLabel: 'Tower Trophy',
    shelf: diff.towerShelf,
    textureKey: 'collectibles_grades' as const,
    frame: dIdx * GRADE_META.length + gIdx,
    hint: `Clear Tower Climb on ${grade.label} · ${diff.name}!`,
    description: `Awarded for conquering all 30 Tower Climb rooms on ${grade.label} (${diff.name}): ${grade.desc}!`,
  })),
);

const SKILL_RANK_COLLECTIBLES: CollectibleDef[] = DIFF_META.flatMap((diff, dIdx) =>
  SKILL_META.map((skill, sIdx) => ({
    id: `skill_${skill.id}_${diff.id}` as SkillRankTrophyId,
    name: `${skill.short} ${diff.cupWord}`,
    categoryLabel: 'Skill Trophy',
    shelf: diff.skillShelf,
    textureKey: 'collectibles_skill_ranks' as const,
    frame: dIdx * SKILL_META.length + sIdx,
    hint: `Clear the ${skill.name} Skill Floor on ${diff.name}!`,
    description: `Awarded for mastering all 20 rooms of ${skill.name} Skill Floor at ${diff.name} rank!`,
  })),
);

export const COLLECTIBLES: CollectibleDef[] = [
  // Keepsakes Shelf 1: Tower Climb Rooftop Keepsakes (4)
  {
    id: 'tower_champion',
    name: 'Tower Champion Trophy',
    categoryLabel: 'Trophy',
    shelf: 'tower',
    textureKey: 'collectibles_tower',
    frame: 0,
    hint: 'Reach the top of the Tower Climb!',
    description: 'Awarded to brave knights who conquer all 30 rooms of the castle tower!',
  },
  {
    id: 'ending_dragon',
    name: 'Sleepy Dragon Plush',
    categoryLabel: 'Keepsake',
    shelf: 'tower',
    textureKey: 'collectibles_tower',
    frame: 1,
    hint: 'Discover the Sleepy Dragon rooftop ending!',
    description: 'A soft, snoozing emerald friend from the cozy castle roof.',
  },
  {
    id: 'ending_treasure',
    name: 'Starlight Treasure Chest',
    categoryLabel: 'Keepsake',
    shelf: 'tower',
    textureKey: 'collectibles_tower',
    frame: 2,
    hint: 'Discover the Hidden Treasure rooftop ending!',
    description: 'Overflowing with shimmering starry gems from the secret vault!',
  },
  {
    id: 'ending_garden',
    name: 'Royal Garden Crown',
    categoryLabel: 'Keepsake',
    shelf: 'tower',
    textureKey: 'collectibles_tower',
    frame: 3,
    hint: 'Discover the Royal Garden rooftop ending!',
    description: 'Woven with sunny rooftop blossoms for a true math hero.',
  },
  {
    id: 'ending_banquet',
    name: 'Starlight Feast Cake',
    categoryLabel: 'Keepsake',
    shelf: 'tower',
    textureKey: 'collectibles_worlds',
    frame: 6,
    hint: 'Discover the Starlight Banquet rooftop ending!',
    description: 'A sparkling tiered royal cake from the twilight rooftop banquet!',
  },
  {
    id: 'ending_observatory',
    name: 'Cloudtop Telescope',
    categoryLabel: 'Keepsake',
    shelf: 'tower',
    textureKey: 'collectibles_worlds',
    frame: 7,
    hint: 'Discover the Cloudtop Observatory rooftop ending!',
    description: 'A gleaming brass storybook telescope for spotting lucky shooting stars!',
  },
  {
    id: 'ending_parade',
    name: 'Royal Parade Ribbon',
    categoryLabel: 'Keepsake',
    shelf: 'tower',
    textureKey: 'collectibles_worlds',
    frame: 8,
    hint: 'Discover the Royal Pet Parade rooftop ending!',
    description: 'A cheerful golden rosette ribbon celebrating the grand rooftop pet parade!',
  },

  // Keepsakes Shelf 2: Speed-Run Medals & Trophy (4)
  {
    id: 'speed_bronze',
    name: 'Bronze Sprint Medal',
    categoryLabel: 'Medal',
    shelf: 'speedrun',
    textureKey: 'collectibles_speed',
    frame: 0,
    hint: 'Finish a Speed-Run challenge!',
    description: 'A gleaming bronze winged medal earned for finishing a Classic 60s Speed-Run challenge!',
  },
  {
    id: 'speed_silver',
    name: 'Silver Sprint Medal',
    categoryLabel: 'Medal',
    shelf: 'speedrun',
    textureKey: 'collectibles_speed',
    frame: 1,
    hint: 'Solve 8 or more puzzles in one Speed-Run!',
    description: 'A gleaming silver winged medal earned for solving 8+ puzzles in a single Classic 60s Speed-Run!',
  },
  {
    id: 'speed_gold',
    name: 'Gold Starry Trophy',
    categoryLabel: 'Trophy',
    shelf: 'speedrun',
    textureKey: 'collectibles_speed',
    frame: 2,
    hint: 'Solve 15 or more puzzles in one Speed-Run!',
    description: 'The legendary gold winged starry trophy earned for solving 15+ puzzles in a single Classic 60s Speed-Run!',
  },
  {
    id: 'speed_time_bonus',
    name: 'Lightning Bolt Sticker',
    categoryLabel: 'Sticker',
    shelf: 'speedrun',
    textureKey: 'collectibles_worlds',
    frame: 5,
    hint: 'Solve at least 1 puzzle and finish a Speed-Run (+3s) Time Bonus challenge!',
    description: 'An electric gold lightning bolt sticker earned for finishing a Speed-Run (+3s) Time Bonus challenge!',
  },
  {
    id: 'speed_bonus_15',
    name: 'Time Bonus 15+ Medal',
    categoryLabel: 'Medal',
    shelf: 'speedrun',
    textureKey: 'collectibles_speed_bonus',
    frame: 0,
    hint: 'Solve 15 or more puzzles in one Speed-Run (+3s) run!',
    description: 'A gleaming silver winged medal with a lightning stopwatch for solving 15+ puzzles in a single Speed-Run +3s run!',
  },
  {
    id: 'speed_bonus_25',
    name: 'Time Bonus 25+ Trophy',
    categoryLabel: 'Trophy',
    shelf: 'speedrun',
    textureKey: 'collectibles_speed_bonus',
    frame: 1,
    hint: 'Solve 25 or more puzzles in one Speed-Run (+3s) run!',
    description: 'The legendary gold winged lightning trophy for solving 25+ puzzles in a single Speed-Run +3s run!',
  },

  // Keepsakes Shelf 3: Theme World Collectibles (5)
  {
    id: 'world_ninja',
    name: 'Jade Shuriken Sticker',
    categoryLabel: 'Sticker',
    shelf: 'worlds',
    textureKey: 'collectibles_worlds',
    frame: 0,
    hint: 'Finish a quest in the Shadow Ninja Dojo theme!',
    description: 'A gleaming jade shinobi star sticker from the lantern-lit Ninja Dojo!',
  },
  {
    id: 'world_wizard',
    name: 'Astral Crystal Gem',
    categoryLabel: 'Gem',
    shelf: 'worlds',
    textureKey: 'collectibles_worlds',
    frame: 1,
    hint: 'Finish a quest in the Starlight Wizard theme!',
    description: 'A luminous violet crystal pulsing with cosmic observatory starlight!',
  },
  {
    id: 'world_space',
    name: 'Cosmic Rocket Trophy',
    categoryLabel: 'Trophy',
    shelf: 'worlds',
    textureKey: 'collectibles_worlds',
    frame: 2,
    hint: 'Finish a quest in the Space Explorer theme!',
    description: 'A miniature starship trophy awarded to brave cosmic math explorers!',
  },
  {
    id: 'world_diver',
    name: 'Coral Pearl Gem',
    categoryLabel: 'Gem',
    shelf: 'worlds',
    textureKey: 'collectibles_worlds',
    frame: 3,
    hint: 'Finish a quest in the Deep-Sea Diver theme!',
    description: 'A shimmering sea-pearl nestled inside a sunny coral reef shell!',
  },
  {
    id: 'world_pirate',
    name: 'Golden Compass Trophy',
    categoryLabel: 'Trophy',
    shelf: 'worlds',
    textureKey: 'collectibles_worlds',
    frame: 4,
    hint: 'Finish a quest in the Pirate Captain theme!',
    description: 'A gleaming brass galleon compass that always points toward treasure!',
  },

  // Tower Climb Grade + Difficulty Trophies (27: K–G8 × Squire/Knight/Champion)
  ...TOWER_GRADE_COLLECTIBLES,

  // Skill Floor Type + Difficulty Trophies (45: 15 Skills × Squire/Knight/Champion)
  ...SKILL_RANK_COLLECTIBLES,
];

export const COLLECTIBLE_BY_ID: Record<CollectibleId, CollectibleDef> = COLLECTIBLES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<CollectibleId, CollectibleDef>,
);

export const VALID_COLLECTIBLE_IDS: CollectibleId[] = COLLECTIBLES.map((c) => c.id);

const ENDING_TO_COLLECTIBLE: Record<EndingType, CollectibleId> = {
  dragon: 'ending_dragon',
  treasure: 'ending_treasure',
  garden: 'ending_garden',
  banquet: 'ending_banquet',
  observatory: 'ending_observatory',
  parade: 'ending_parade',
};

const THEME_TO_COLLECTIBLE: Partial<Record<ThemeSkinId, CollectibleId>> = {
  ninja: 'world_ninja',
  wizard: 'world_wizard',
  space: 'world_space',
  diver: 'world_diver',
  pirate: 'world_pirate',
};

export function evaluateModeCollectibles(params: {
  mode: GameMode;
  skillFloor: SkillFloorId;
  endingType: EndingType | null;
  solvedCount: number;
  reachedTop: boolean;
  activeTheme?: ThemeSkinId;
  speedrunVariant?: SpeedrunVariant;
  gradeLevel?: GradeLevelId;
  difficulty?: DifficultyId;
  enabledGrades?: number[];
}): CollectibleId[] {
  const earned: CollectibleId[] = [];
  const diff: DifficultyId = params.difficulty ?? 'knight';
  const grade: GradeLevelId = params.gradeLevel ?? 1;

  if (params.mode === 'tower' && params.reachedTop) {
    earned.push('tower_champion');
    if (params.endingType) {
      earned.push(ENDING_TO_COLLECTIBLE[params.endingType]);
    }
    const towerTrophy = `tower_g${grade}_${diff}` as CollectibleId;
    if (COLLECTIBLE_BY_ID[towerTrophy]) {
      earned.push(towerTrophy);
    }
  } else if (params.mode === 'skill' && params.reachedTop) {
    const skillTrophy = `skill_${params.skillFloor}_${diff}` as CollectibleId;
    if (COLLECTIBLE_BY_ID[skillTrophy]) {
      earned.push(skillTrophy);
    }
  } else if (params.mode === 'speedrun') {
    earned.push('speed_bronze');
    if (params.solvedCount >= 8) {
      earned.push('speed_silver');
    }
    if (params.solvedCount >= 15) {
      earned.push('speed_gold');
    }
    if (params.speedrunVariant === 'time_bonus') {
      if (params.solvedCount >= 1) {
        earned.push('speed_time_bonus');
      }
      if (params.solvedCount >= 15) {
        earned.push('speed_bonus_15');
      }
      if (params.solvedCount >= 25) {
        earned.push('speed_bonus_25');
      }
    }
  }

  // Award themed world collectible whenever completing a run in one of the alternate worlds!
  if (params.activeTheme && (params.reachedTop || (params.mode === 'speedrun' && params.solvedCount >= 1))) {
    const worldCol = THEME_TO_COLLECTIBLE[params.activeTheme];
    if (worldCol) earned.push(worldCol);
  }

  return earned;
}
