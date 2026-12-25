import type {
  DifficultyId,
  GradeLevelId,
  HintVisual,
  MathProblem,
  MeasurementDiagramSpec,
  ShapeDiagramSpec,
  SkillFloorId,
  StackedWorkRow,
} from '../types';
import {
  generateCircleGeometryProblem,
  generateCoordinatesProblem,
  generateNegativesProblem,
  generatePowersProblem,
  generatePreAlgebraProblem,
  generateRatiosProblem,
} from './middleSchoolProblems';

export const TOWER_ROOMS = 30;
export const SKILL_ROOMS = 20;

export interface SkillFloorInfo {
  id: SkillFloorId;
  name: string;
  shortName: string;
  subtitle: string;
  color: number;
  badge: string;
}

export const SKILL_FLOORS: SkillFloorInfo[] = [
  {
    id: 'counting',
    name: 'Counting Courtyard',
    shortName: 'Count',
    subtitle: 'Stars, Skip-Counting & Patterns',
    color: 0x4caf50,
    badge: '1·2·3',
  },
  {
    id: 'shapes',
    name: 'Shapes Studio',
    shortName: 'Shapes',
    subtitle: '2D Pictures, Sides, Perimeter & Symmetry',
    color: 0x00acc1,
    badge: '▲ ● ■',
  },
  {
    id: 'measurement',
    name: 'Measurement Mill',
    shortName: 'Measure',
    subtitle: 'Rulers, Clocks, Time & Units',
    color: 0x00897b,
    badge: 'cm · ⏰',
  },
  {
    id: 'addition',
    name: 'Addition Armory',
    shortName: 'Add',
    subtitle: 'Sums, Carrying & Missing #s',
    color: 0xff9800,
    badge: '+ +',
  },
  {
    id: 'subtraction',
    name: 'Subtraction Stairs',
    shortName: 'Sub',
    subtitle: 'Take-Away, Borrowing & Missing #s',
    color: 0x42a5f5,
    badge: '− −',
  },
  {
    id: 'comparison',
    name: 'Inequalities Bridge',
    shortName: 'Compare',
    subtitle: 'Numbers & Expressions (< = >)',
    color: 0xab47bc,
    badge: '< = >',
  },
  {
    id: 'multiplication',
    name: 'Multiplication Hall',
    shortName: 'Times',
    subtitle: 'Tables to 12×12 & Multi-Digit',
    color: 0xef5350,
    badge: '× ×',
  },
  {
    id: 'division',
    name: 'Division Dungeon',
    shortName: 'Divide',
    subtitle: 'Fair Sharing & Division Facts',
    color: 0x26a69a,
    badge: '÷ ÷',
  },
  {
    id: 'fractions',
    name: 'Fraction Forge',
    shortName: 'Fractions',
    subtitle: 'Halves, Fractions & Decimals',
    color: 0xe91e63,
    badge: '½ · 0.5',
  },
  {
    id: 'factoring',
    name: 'Factoring Vault',
    shortName: 'Factors',
    subtitle: 'Factors, Pairs & Primes',
    color: 0x5c6bc0,
    badge: 'a × b',
  },
  {
    id: 'ratios',
    name: 'Ratios & Percents',
    shortName: 'Ratios',
    subtitle: 'Ratios, Unit Rates & Percents',
    color: 0x26c6da,
    badge: 'a:b · %',
  },
  {
    id: 'negatives',
    name: 'Negatives & Integers',
    shortName: 'Negatives',
    subtitle: 'Number Line & Integer Ops',
    color: 0x7e57c2,
    badge: '−3 + 5',
  },
  {
    id: 'pre_algebra',
    name: 'Pre-Algebra',
    shortName: 'Algebra',
    subtitle: 'PEMDAS, Equations & Inequalities',
    color: 0xec407a,
    badge: '2x + 3',
  },
  {
    id: 'coordinates',
    name: 'Coordinates & Graphs',
    shortName: 'Graphs',
    subtitle: 'Cartesian (x, y), Plotting & Slope',
    color: 0x00897b,
    badge: '(x, y)',
  },
  {
    id: 'powers',
    name: 'Powers & Roots',
    shortName: 'Powers',
    subtitle: 'Exponents, Roots & Pythagoras',
    color: 0xff7043,
    badge: 'x² · √',
  },
];

export const TOWER_PROBLEM_TYPES: SkillFloorInfo[] = [
  {
    id: 'counting',
    name: 'Counting',
    shortName: 'Counting',
    subtitle: 'Stars & Patterns',
    color: 0x4caf50,
    badge: '1·2·3',
  },
  {
    id: 'shapes',
    name: 'Shapes',
    shortName: 'Shapes',
    subtitle: '2D Shapes, Perimeter & Symmetry',
    color: 0x00acc1,
    badge: '▲ ● ■',
  },
  {
    id: 'measurement',
    name: 'Measurement',
    shortName: 'Measure',
    subtitle: 'Lengths, Clocks & Units',
    color: 0x00897b,
    badge: 'cm · ⏰',
  },
  {
    id: 'addition',
    name: 'Addition',
    shortName: 'Addition',
    subtitle: 'Sums & Carrying',
    color: 0xff9800,
    badge: '+ +',
  },
  {
    id: 'subtraction',
    name: 'Subtraction',
    shortName: 'Subtract',
    subtitle: 'Take-Away & Borrow',
    color: 0x42a5f5,
    badge: '− −',
  },
  {
    id: 'comparison',
    name: 'Inequalities',
    shortName: 'Compare',
    subtitle: 'Less, Equal, Greater',
    color: 0xab47bc,
    badge: '< = >',
  },
  {
    id: 'multiplication',
    name: 'Multiplication',
    shortName: 'Multiply',
    subtitle: 'Times Tables',
    color: 0xef5350,
    badge: '× ×',
  },
  {
    id: 'division',
    name: 'Division',
    shortName: 'Division',
    subtitle: 'Fair Sharing',
    color: 0x26a69a,
    badge: '÷ ÷',
  },
  {
    id: 'fractions',
    name: 'Fractions & Decimals',
    shortName: 'Fractions',
    subtitle: 'Halves, Fractions & Decimals',
    color: 0xe91e63,
    badge: '½ · 0.5',
  },
  {
    id: 'factoring',
    name: 'Factoring',
    shortName: 'Factoring',
    subtitle: 'Factors & Primes',
    color: 0x5c6bc0,
    badge: 'a × b',
  },
  {
    id: 'ratios',
    name: 'Ratios & Percents',
    shortName: 'Ratios',
    subtitle: 'Ratios, Unit Rates & Percents',
    color: 0x26c6da,
    badge: 'a:b · %',
  },
  {
    id: 'negatives',
    name: 'Negatives & Integers',
    shortName: 'Negatives',
    subtitle: 'Number Line & Integer Ops',
    color: 0x7e57c2,
    badge: '−3 + 5',
  },
  {
    id: 'pre_algebra',
    name: 'Pre-Algebra',
    shortName: 'Algebra',
    subtitle: 'PEMDAS & Equations',
    color: 0xec407a,
    badge: '2x + 3',
  },
  {
    id: 'coordinates',
    name: 'Coordinates & Graphs',
    shortName: 'Graphs',
    subtitle: 'Cartesian (x, y) & Slope',
    color: 0x00897b,
    badge: '(x, y)',
  },
  {
    id: 'powers',
    name: 'Powers & Roots',
    shortName: 'Powers',
    subtitle: 'Exponents, Roots & Pythagoras',
    color: 0xff7043,
    badge: 'x² · √',
  },
];

export interface GradeLevelInfo {
  id: GradeLevelId;
  shortLabel: string;
  label: string;
  floorName: string;
  subtitle: string;
  badge: string;
  color: number;
  baseTier: number; // Maps to visual realm theme 1..5
}

export const GRADE_LEVELS: readonly GradeLevelInfo[] = [
  {
    id: 0,
    shortLabel: 'K',
    label: 'Kindergarten',
    floorName: 'Kindergarten',
    subtitle: 'Counting, Shapes, +/− to 10 & Compare',
    badge: 'K',
    color: 0x4caf50,
    baseTier: 1,
  },
  {
    id: 1,
    shortLabel: 'G1',
    label: 'Grade 1',
    floorName: 'Grade 1',
    subtitle: 'Add/Sub to 20, Skip-Count & Shapes',
    badge: 'G1',
    color: 0x29b6f6,
    baseTier: 2,
  },
  {
    id: 2,
    shortLabel: 'G2',
    label: 'Grade 2',
    floorName: 'Grade 2',
    subtitle: '2-Digit Add/Sub, Stacked & Compare',
    badge: 'G2',
    color: 0xff9800,
    baseTier: 3,
  },
  {
    id: 3,
    shortLabel: 'G3',
    label: 'Grade 3',
    floorName: 'Grade 3',
    subtitle: 'Times Tables, Division & Intro Fractions',
    badge: 'G3',
    color: 0xab47bc,
    baseTier: 4,
  },
  {
    id: 4,
    shortLabel: 'G4',
    label: 'Grade 4',
    floorName: 'Grade 4',
    subtitle: 'Multi-Digit Ops, Factoring & Fractions',
    badge: 'G4',
    color: 0x5c6bc0,
    baseTier: 4,
  },
  {
    id: 5,
    shortLabel: 'G5',
    label: 'Grade 5',
    floorName: 'Grade 5',
    subtitle: 'Hard ×/÷, Primes, Fractions & Decimals',
    badge: 'G5',
    color: 0xef5350,
    baseTier: 5,
  },
  {
    id: 6,
    shortLabel: 'G6',
    label: 'Grade 6',
    floorName: 'Grade 6',
    subtitle: 'Ratios, %, PEMDAS, 1-Step Eq & Grid',
    badge: 'G6',
    color: 0x00897b,
    baseTier: 5,
  },
  {
    id: 7,
    shortLabel: 'G7',
    label: 'Grade 7',
    floorName: 'Grade 7',
    subtitle: 'Integers, 2-Step Eq, Circles & 4-Quad',
    badge: 'G7',
    color: 0x7e57c2,
    baseTier: 5,
  },
  {
    id: 8,
    shortLabel: 'G8',
    label: 'Grade 8',
    floorName: 'Grade 8',
    subtitle: 'Exponents, Roots, Slope & Pythagoras',
    badge: 'G8',
    color: 0xec407a,
    baseTier: 5,
  },
] as const;

export interface DifficultyInfo {
  id: DifficultyId;
  name: string;
  shortLabel: string;
  cutesyLabel: string;
  subtitle: string;
  icon: string;
  color: number;
  gemReward: number;
}

export const DIFFICULTY_LEVELS: readonly DifficultyInfo[] = [
  {
    id: 'squire',
    name: 'Squire',
    shortLabel: '🌱 Squire',
    cutesyLabel: '🌱 Squire · Easy',
    subtitle: 'Gentle warm-up & choice cards',
    icon: '🌱',
    color: 0x4caf50,
    gemReward: 2,
  },
  {
    id: 'knight',
    name: 'Knight',
    shortLabel: '⚔️ Knight',
    cutesyLabel: '⚔️ Knight · Medium',
    subtitle: 'Balanced grade-level quest',
    icon: '⚔️',
    color: 0xff9800,
    gemReward: 3,
  },
  {
    id: 'champion',
    name: 'Champion',
    shortLabel: '👑 Champion',
    cutesyLabel: '👑 Champion · Hard',
    subtitle: 'Heroic puzzles & bonus gems!',
    icon: '👑',
    color: 0xab47bc,
    gemReward: 4,
  },
] as const;

export function getGradeDef(grade: GradeLevelId): GradeLevelInfo {
  return GRADE_LEVELS.find((g) => g.id === grade) ?? GRADE_LEVELS[0];
}

function getDifficultyDef(diff?: DifficultyId): DifficultyInfo {
  return DIFFICULTY_LEVELS.find((d) => d.id === diff) ?? DIFFICULTY_LEVELS[1];
}

export function normalizeEnabledGrades(grades?: number[]): number[] {
  if (!grades || grades.length === 0) return [1, 2, 3, 4, 5, 6, 7, 8];
  const uniq = Array.from(
    new Set(grades.filter((g) => Number.isInteger(g) && g >= 1 && g <= 8)),
  ).sort((a, b) => a - b);
  return uniq.length > 0 ? uniq : [1, 2, 3, 4, 5, 6, 7, 8];
}

function getTowerWingLabelForTier(tier: number): string {
  const labels = [
    'Wing 1 · Kindergarten',
    'Wing 2 · Grade 1',
    'Wing 3 · Grade 2',
    'Wing 4 · Grade 3–4',
    'Wing 5 · Grade 5 Spire',
  ];
  return labels[Math.max(0, Math.min(4, tier - 1))];
}

function getSkillTier(room: number): number {
  return Math.min(5, Math.ceil(room / 4));
}

function getSkillTierLabel(tier: number): string {
  const labels = [
    'Tier 1 · Starter',
    'Tier 2 · Explorer',
    'Tier 3 · Knight',
    'Tier 4 · Champion',
    'Tier 5 · Master',
  ];
  return labels[Math.max(0, Math.min(4, tier - 1))];
}

/**
 * Higher difficulty tiers award more Starry Gems per correct answer!
 */
export function getTierGemReward(tier: number, firstTry: boolean): number {
  const firstTryTable = [2, 3, 5, 7, 10, 12, 14, 16, 18, 20];
  const retryTable = [1, 2, 3, 4, 6, 7, 8, 9, 10, 12];
  const idx = Math.max(0, Math.min(firstTryTable.length - 1, Math.round(tier) - 1));
  return firstTry ? firstTryTable[idx] : retryTable[idx];
}

let problemCounter = 0;

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickOne<T>(arr: readonly T[]): T {
  return arr[randInt(0, arr.length - 1)];
}

function shuffleWithCorrect(correct: string, distractors: string[]): { choices: string[]; correctIndex: number } {
  const unique = Array.from(new Set([correct, ...distractors])).slice(0, 3);
  let safety = 0;
  while (unique.length < 3 && safety < 30) {
    safety++;
    const n = Number(correct);
    const fallback = Number.isFinite(n)
      ? String(Math.max(0, n + (safety % 2 === 0 ? safety : -safety)))
      : '?';
    if (!unique.includes(fallback)) unique.push(fallback);
  }
  // Fisher-Yates shuffle
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  return {
    choices: unique,
    correctIndex: unique.indexOf(correct),
  };
}

function makeNumericDistractors(answer: number, spread: number, minVal = 0): string[] {
  const set = new Set<number>();
  const candidates = [
    answer + 1,
    answer - 1,
    answer + 2,
    answer - 2,
    answer + spread,
    answer - spread,
    answer + 10,
    answer - 10,
  ].filter((v) => v >= minVal && v !== answer);

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  for (const c of candidates) {
    if (set.size >= 2) break;
    set.add(c);
  }
  let guard = 0;
  while (set.size < 2 && guard < 30) {
    guard++;
    const v = Math.max(minVal, answer + randInt(-Math.max(3, spread), Math.max(3, spread)));
    if (v !== answer) set.add(v);
  }
  return Array.from(set).map(String);
}

/**
 * Tier 1: Count 2–7 stars
 * Tier 2: Count 6–12 stars
 * Tier 3: Skip counting by 2s, 5s, 10s (with ? in varied positions)
 * Tier 4: Growing number patterns (+3, +4, +6, +7, +8, +9) (with ? in varied positions)
 * Tier 5: Place value & larger patterns (+12, +15, +25, +30, or backward steps) (with ? in varied positions)
 */
function generateCountingProblem(tier: number): MathProblem {
  if (tier <= 2) {
    const minN = tier === 1 ? 2 : 6;
    const maxN = tier === 1 ? 7 : 12;
    const count = randInt(minN, maxN);
    const { choices, correctIndex } = shuffleWithCorrect(
      String(count),
      makeNumericDistractors(count, 2, 1),
    );
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'counting',
      promptLabel: 'Count the golden stars!',
      expression: 'How many stars?',
      choices,
      correctIndex,
      hintText: `Point and count one by one up to ${count}!`,
      hintVisual: { type: 'counting', count, icon: 'star' },
      visualCount: { count, emojiColor: 0xffd54f },
    };
  }

  if (tier === 3) {
    const step = pickOne([2, 5, 10]);
    const startMult = randInt(1, 5);
    const seq = [0, 1, 2, 3].map((k) => (startMult + k) * step);
    const missingIdx = Math.random() < 0.45 ? pickOne([1, 2]) : 3;
    const ans = seq[missingIdx];
    const expr = seq.map((n, idx) => (idx === missingIdx ? '?' : String(n))).join(', ');
    const prevVal = seq[missingIdx - 1];
    const { choices, correctIndex } = shuffleWithCorrect(
      String(ans),
      [String(ans + step), String(Math.max(1, ans - step)), String(ans + 2), String(ans + 1)],
    );
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'counting',
      promptLabel: `Skip count by ${step}s!`,
      expression: expr,
      choices,
      correctIndex,
      hintText: `Each number jumps forward by +${step}. Add ${step} to ${prevVal}!`,
      hintVisual: {
        type: 'steps',
        step1: `Pattern: +${step} each hop`,
        step2: `${prevVal} + ${step} = ?`,
        accent: 0x4caf50,
      },
    };
  }

  if (tier === 4) {
    const step = pickOne([3, 4, 6, 7, 8, 9]);
    const start = randInt(4, 24);
    const seq = [0, 1, 2, 3].map((k) => start + k * step);
    const missingIdx = Math.random() < 0.45 ? pickOne([1, 2]) : 3;
    const ans = seq[missingIdx];
    const expr = seq.map((n, idx) => (idx === missingIdx ? '?' : String(n))).join(', ');
    const prevVal = seq[missingIdx - 1];
    const { choices, correctIndex } = shuffleWithCorrect(
      String(ans),
      [String(ans + step), String(ans - 1), String(ans + 2), String(ans - 2)],
    );
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'counting',
      promptLabel: 'Find the missing number in the pattern!',
      expression: expr,
      choices,
      correctIndex,
      hintText: `Each jump adds +${step}. Add ${step} to ${prevVal}!`,
      hintVisual: {
        type: 'steps',
        step1: `Step rule: +${step} each hop`,
        step2: `${prevVal} + ${step} = ?`,
        accent: 0x4caf50,
      },
    };
  }

  // Tier 5: Larger forward or backward skip patterns (including 12s, 15s, 25s, 30s)
  const forward = Math.random() < 0.55;
  const step = pickOne([12, 15, 25, 30]);
  const n1 = forward ? randInt(15, 95) : randInt(120, 240);
  const delta = forward ? step : -step;
  const seq = [0, 1, 2, 3].map((k) => n1 + k * delta);
  const missingIdx = Math.random() < 0.45 ? pickOne([1, 2]) : 3;
  const ans = seq[missingIdx];
  const expr = seq.map((n, idx) => (idx === missingIdx ? '?' : String(n))).join(', ');
  const prevVal = seq[missingIdx - 1];
  const sign = forward ? `+${step}` : `−${step}`;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(ans),
    [String(ans + step), String(Math.max(1, ans - step)), String(ans + 5), String(Math.max(1, ans - 5))],
  );
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'counting',
    promptLabel: 'Crack the castle number pattern!',
    expression: expr,
    choices,
    correctIndex,
    hintText: `Each step changes by ${sign}. Apply ${sign} to ${prevVal}!`,
    hintVisual: {
      type: 'steps',
      step1: `Step rule: ${sign}`,
      step2: `${prevVal} ${forward ? '+' : '−'} ${step} = ?`,
      accent: 0x4caf50,
    },
  };
}

/**
 * Tier 1 (K): Single-digit sums <= 10
 * Tier 2 (G1): Sums up to 20 (sometimes missing addend)
 * Tier 3 (G2): 2-digit addition with carrying (up to ~65) or missing addend
 * Tier 4 (G3-4): Larger 2-digit / 3-digit addition (including carrying across 9s/0s) or missing addend
 * Tier 5 (G5): 3-digit carrying across zeros (e.g. 297 + 108) or 3-term addition
 */
function generateAdditionProblem(tier: number, forceMissing = false): MathProblem {
  const missingChance = tier <= 1 ? 0.2 : tier === 2 ? 0.36 : 0.44;
  if (forceMissing || Math.random() < missingChance) {
    return generateMissingAddendProblem(tier);
  }

  let a: number;
  let b: number;
  let promptLabel = 'Add them together!';
  if (tier <= 1) {
    a = randInt(1, 5);
    b = randInt(1, Math.min(5, 10 - a));
  } else if (tier === 2) {
    a = randInt(4, 13);
    b = randInt(2, 20 - a);
  } else if (tier === 3) {
    // Encourage carrying in ones place
    const aTens = randInt(1, 4) * 10;
    const bTens = randInt(1, 3) * 10;
    const aOnes = randInt(4, 9);
    const bOnes = randInt(11 - aOnes, 9);
    a = aTens + aOnes;
    b = bTens + bOnes;
  } else if (tier === 4) {
    if (Math.random() < 0.4) {
      // Tricky carrying across a 9 (e.g. 197 + 48, 96 + 37)
      const base = pickOne([90, 190, 290]);
      a = base + randInt(5, 9);
      b = randInt(16, 68);
      promptLabel = 'Watch the carry!';
    } else {
      a = randInt(48, 145);
      b = randInt(27, 89);
      promptLabel = 'Add the big numbers!';
    }
  } else {
    // Tier 5: 3-digit carrying across 9s/0s or 3-number sum
    if (Math.random() < 0.3) {
      const x = randInt(18, 45);
      const y = randInt(15, 42);
      const z = randInt(12, 35);
      const ans = x + y + z;
      const { choices, correctIndex } = shuffleWithCorrect(
        String(ans),
        makeNumericDistractors(ans, 8, 10),
      );
      return {
        id: `p_${++problemCounter}`,
        tier,
        skill: 'addition',
        promptLabel: 'Add all three numbers!',
        expression: `${x} + ${y} + ${z} = ?`,
        choices,
        correctIndex,
        hintText: `Add the first two numbers (${x} + ${y} = ${x + y}), then add ${z}!`,
        hintVisual: {
          type: 'steps',
          step1: `${x} + ${y} = ${x + y}`,
          step2: `${x + y} + ${z} = ?`,
          accent: 0xff9800,
        },
      };
    }
    if (Math.random() < 0.5) {
      // Carrying across double nines/zeros (e.g. 296 + 108, 398 + 207)
      a = randInt(1, 4) * 100 + 90 + randInt(4, 9);
      b = randInt(1, 2) * 100 + randInt(5, 19);
      promptLabel = 'Tricky carry across zeros!';
    } else {
      a = randInt(135, 389);
      b = randInt(126, 287);
      promptLabel = 'Add the big numbers!';
    }
  }

  const ans = a + b;
  const spread = tier <= 2 ? 3 : tier === 3 ? 6 : 12;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(ans),
    makeNumericDistractors(ans, spread, 1),
  );

  if (tier >= 4) {
    const hundreds = Math.floor(b / 100) * 100;
    const tens = Math.floor((b % 100) / 10) * 10;
    const ones = b % 10;
    const mid = hundreds > 0 ? a + hundreds : a + tens;
    const step1 = hundreds > 0 ? `${a} + ${hundreds} = ${mid}` : `${a} + ${tens} = ${mid}`;
    const rem = hundreds > 0 ? b - hundreds : ones;
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'addition',
      promptLabel,
      expression: `${a} + ${b} = ?`,
      choices,
      correctIndex,
      hintText: `Break ${b} into friendly parts: first add ${hundreds > 0 ? hundreds : tens}, then add ${rem}!`,
      hintVisual: {
        type: 'steps',
        step1,
        step2: `${mid} + ${rem} = ?`,
        accent: 0xff9800,
      },
    };
  }

  const hintText =
    a + b <= 20
      ? `Start at ${a} and count up ${b} more blocks!`
      : `Add the tens, then add the ones: ${a} + ${b}!`;
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'addition',
    promptLabel,
    expression: `${a} + ${b} = ?`,
    choices,
    correctIndex,
    hintText,
    hintVisual: { type: 'addition', a, b },
  };
}

function generateMissingAddendProblem(tier: number): MathProblem {
  let missing: number;
  let known: number;
  if (tier <= 1) {
    missing = randInt(1, 5);
    known = randInt(1, Math.min(5, 10 - missing));
  } else if (tier === 2) {
    missing = randInt(3, 9);
    known = randInt(3, 10);
  } else if (tier === 3) {
    missing = randInt(7, 24);
    known = randInt(8, 28);
  } else if (tier === 4) {
    missing = randInt(16, 58);
    known = randInt(18, 65);
  } else {
    missing = randInt(35, 145);
    known = randInt(42, 165);
  }
  const sum = missing + known;
  const unknownFirst = Math.random() < 0.5;
  const expression = unknownFirst ? `? + ${known} = ${sum}` : `${known} + ? = ${sum}`;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(missing),
    makeNumericDistractors(missing, tier <= 2 ? 3 : tier === 3 ? 6 : 10, 1),
  );
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'addition',
    promptLabel: 'Find the missing number!',
    expression,
    choices,
    correctIndex,
    hintText: `To find the missing part, subtract ${known} from ${sum}!`,
    hintVisual: {
      type: 'steps',
      step1: `Flip addition to subtraction`,
      step2: `${sum} − ${known} = ?`,
      accent: 0xff9800,
    },
  };
}

/**
 * Tricky subtraction borrowing across zeros (e.g. 200 − 67, 304 − 158, 500 − 236).
 */
function generateAcrossZeroSubtractionProblem(tier: number): MathProblem {
  const hundreds = tier <= 4 ? pickOne([200, 300, 400]) : pickOne([300, 400, 500, 600]);
  const ones = Math.random() < 0.55 ? 0 : randInt(1, 5);
  const total = hundreds + ones;
  const takeAway =
    tier <= 4
      ? randInt(36, 98)
      : randInt(124, Math.min(289, total - 45));
  const ans = total - takeAway;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(ans),
    makeNumericDistractors(ans, 10, 1),
  );
  const bigPart = Math.floor(takeAway / 10) * 10;
  const smallPart = takeAway - bigPart;
  const mid = total - bigPart;
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'subtraction',
    promptLabel: 'Watch out — borrow across zero!',
    expression: `${total} − ${takeAway} = ?`,
    choices,
    correctIndex,
    hintText: `Break ${takeAway} into ${bigPart} and ${smallPart}: first do ${total} − ${bigPart} = ${mid}, then subtract ${smallPart}!`,
    hintVisual: {
      type: 'steps',
      step1: `${total} − ${bigPart} = ${mid}`,
      step2: `${mid} − ${smallPart} = ?`,
      accent: 0x42a5f5,
    },
  };
}

/**
 * Tier 1 (K): Within 10 (occasionally missing subtrahend)
 * Tier 2 (G1): Within 20 (or missing number on left/middle)
 * Tier 3 (G2): 2-digit with borrowing (e.g. 43 - 18) or missing number
 * Tier 4 (G3-4): Larger 2-digit / 3-digit borrowing, borrowing across zeros, or missing number
 * Tier 5 (G5): 3-digit borrowing across zeros (e.g. 402 - 178) or missing number
 */
function generateSubtractionProblem(tier: number, forceMissing = false): MathProblem {
  const missingChance = tier <= 1 ? 0.18 : tier === 2 ? 0.36 : 0.42;
  if (forceMissing || Math.random() < missingChance) {
    return generateMissingSubProblem(tier);
  }
  if (tier >= 4 && Math.random() < 0.45) {
    return generateAcrossZeroSubtractionProblem(tier);
  }

  let total: number;
  let takeAway: number;
  if (tier <= 1) {
    total = randInt(3, 9);
    takeAway = randInt(1, total - 1);
  } else if (tier === 2) {
    total = randInt(10, 20);
    takeAway = randInt(3, Math.min(10, total - 2));
  } else if (tier === 3) {
    // Encourage borrowing: total ones < takeAway ones
    const totalTens = randInt(3, 7) * 10;
    const takeTens = randInt(1, totalTens / 10 - 1) * 10;
    const totalOnes = randInt(0, 6);
    const takeOnes = randInt(totalOnes + 1, 9);
    total = totalTens + totalOnes;
    takeAway = takeTens + takeOnes;
  } else if (tier === 4) {
    total = randInt(82, 195);
    takeAway = randInt(26, Math.min(89, total - 15));
  } else {
    total = randInt(240, 560);
    takeAway = randInt(118, total - 45);
  }

  const ans = total - takeAway;
  const spread = tier <= 2 ? 3 : tier === 3 ? 6 : 12;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(ans),
    makeNumericDistractors(ans, spread, 0),
  );

  if (tier >= 4) {
    const hundreds = Math.floor(takeAway / 100) * 100;
    const tens = Math.floor((takeAway % 100) / 10) * 10;
    const firstSub = hundreds > 0 ? hundreds : tens;
    const mid = total - firstSub;
    const rem = takeAway - firstSub;
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'subtraction',
      promptLabel: 'Subtract carefully!',
      expression: `${total} − ${takeAway} = ?`,
      choices,
      correctIndex,
      hintText: `Subtract in two easy steps: first take away ${firstSub}, then take away ${rem}!`,
      hintVisual: {
        type: 'steps',
        step1: `${total} − ${firstSub} = ${mid}`,
        step2: `${mid} − ${rem} = ?`,
        accent: 0x42a5f5,
      },
    };
  }

  const hintText =
    total <= 18
      ? `Start with ${total} blocks and cross out ${takeAway}!`
      : `Count back ${takeAway} from ${total} step by step!`;
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'subtraction',
    promptLabel: 'Take away to solve!',
    expression: `${total} − ${takeAway} = ?`,
    choices,
    correctIndex,
    hintText,
    hintVisual: { type: 'subtraction', total, takeAway },
  };
}

function generateMissingSubProblem(tier: number): MathProblem {
  let ans: number;
  let sub: number;
  if (tier <= 1) {
    sub = randInt(1, 4);
    ans = randInt(1, Math.min(5, 9 - sub));
  } else if (tier === 2) {
    sub = randInt(2, 8);
    ans = randInt(3, 12);
  } else if (tier === 3) {
    ans = randInt(8, 25);
    sub = randInt(5, 19);
  } else if (tier === 4) {
    ans = randInt(22, 68);
    sub = randInt(15, 55);
  } else {
    ans = randInt(45, 160);
    sub = randInt(32, 125);
  }
  const total = ans + sub;
  // On Tier 1, keep it super intuitive: total - ? = ans; on Tier 2+, mix left and middle ?
  const askTotal = tier >= 2 && Math.random() < 0.5;
  const missing = askTotal ? total : sub;
  const expression = askTotal ? `? − ${sub} = ${ans}` : `${total} − ? = ${ans}`;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(missing),
    makeNumericDistractors(missing, tier <= 2 ? 3 : tier === 3 ? 5 : 10, 1),
  );
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'subtraction',
    promptLabel: 'Find the missing number!',
    expression,
    choices,
    correctIndex,
    hintText: askTotal
      ? `Add ${ans} and ${sub} back together to find the starting number!`
      : `Find the difference between ${total} and ${ans}!`,
    hintVisual: {
      type: 'steps',
      step1: askTotal ? `Reverse the take-away` : `Find the gap`,
      step2: askTotal ? `${ans} + ${sub} = ?` : `${total} − ${ans} = ?`,
      accent: 0x42a5f5,
    },
  };
}

/**
 * Tier 1 (K): Compare numbers 1–10
 * Tier 2 (G1): Compare numbers 1–30
 * Tier 3 (G2): Expression on either side (or both sides) e.g. 8 + 5 ? 12, 14 ? 20 − 6, 7 + 6 ? 19 − 6
 * Tier 4 (G3-4): Two expressions on both sides e.g. 6 × 4 ? 30 − 5, 15 − 6 ? 3 × 3
 * Tier 5 (G5): Harder two-sided expressions with multiplication & division e.g. 7 × 8 ? 60 − 6, 48 ÷ 6 ? 2 × 4
 */
function generateComparisonProblem(tier: number): MathProblem {
  const choices = ['<', '=', '>'];

  if (tier <= 2) {
    const maxVal = tier <= 1 ? 10 : 30;
    const roll = Math.random();
    const left = randInt(1, maxVal);
    let right = randInt(1, maxVal);
    if (roll < 0.25) {
      right = left;
    } else if (left === right) {
      right = Math.min(maxVal, left + randInt(1, 5));
    }
    const correctIndex = left < right ? 0 : left === right ? 1 : 2;
    const hintText =
      left < right
        ? `${right} is bigger! The hungry mouth opens toward the bigger number.`
        : left > right
          ? `${left} is bigger! The hungry mouth opens toward the bigger number.`
          : `Both sides are ${left} — they are equal!`;
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'comparison',
      promptLabel: 'Which symbol fits?',
      expression: `${left}  ?  ${right}`,
      choices,
      correctIndex,
      hintText,
      hintVisual: { type: 'comparison', left, right },
    };
  }

  if (tier === 3) {
    // Expression on left, right, or both sides!
    const makeSimpleExpr = (): { val: number; expr: string } => {
      if (Math.random() < 0.55) {
        const a = randInt(5, 16);
        const b = randInt(4, 14);
        return { val: a + b, expr: `${a} + ${b}` };
      }
      const a = randInt(14, 30);
      const b = randInt(4, 12);
      return { val: a - b, expr: `${a} − ${b}` };
    };

    const layout = randInt(0, 2); // 0 = expr on left, 1 = expr on right, 2 = expr on both sides
    let leftVal: number;
    let leftExpr: string;
    let rightVal: number;
    let rightExpr: string;
    let promptLabel: string;
    let hintText: string;

    if (layout === 2) {
      const l = makeSimpleExpr();
      leftVal = l.val;
      leftExpr = l.expr;
      const offset = pickOne([-3, -2, -1, 0, 1, 2, 3]);
      rightVal = Math.max(4, leftVal + offset);
      if (Math.random() < 0.5) {
        const sub = randInt(3, 12);
        rightExpr = `${rightVal + sub} − ${sub}`;
      } else {
        const add = randInt(3, Math.max(4, rightVal - 3));
        rightExpr = `${rightVal - add} + ${add}`;
      }
      promptLabel = 'Solve both sides, then compare!';
      hintText = `${leftExpr} = ${leftVal} and ${rightExpr} = ${rightVal}. Compare ${leftVal} and ${rightVal}!`;
    } else {
      const side = makeSimpleExpr();
      const offset = pickOne([-3, -2, -1, 0, 1, 2, 3]);
      const plainVal = Math.max(1, side.val + offset);
      if (layout === 0) {
        leftVal = side.val;
        leftExpr = side.expr;
        rightVal = plainVal;
        rightExpr = String(plainVal);
      } else {
        leftVal = plainVal;
        leftExpr = String(plainVal);
        rightVal = side.val;
        rightExpr = side.expr;
      }
      promptLabel = 'Solve the expression, then compare!';
      hintText = `First solve ${side.expr} = ${side.val}. Now compare ${leftVal} and ${rightVal}!`;
    }

    const correctIndex = leftVal < rightVal ? 0 : leftVal === rightVal ? 1 : 2;
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'comparison',
      promptLabel,
      expression: `${leftExpr}  ?  ${rightExpr}`,
      choices,
      correctIndex,
      hintText,
      hintVisual: { type: 'comparison', left: leftVal, right: rightVal, leftExpr, rightExpr },
    };
  }

  // Tier 4 & 5: Compare two expressions (randomly ordered so either side can have ×, ÷, +, −)
  let aVal: number;
  let aExpr: string;
  let bVal: number;
  let bExpr: string;

  if (tier === 4) {
    const a = randInt(3, 8);
    const b = randInt(3, 8);
    aVal = a * b;
    aExpr = `${a} × ${b}`;

    const delta = pickOne([-4, -2, -1, 0, 1, 2, 4]);
    bVal = Math.max(4, aVal + delta);
    if (Math.random() < 0.5) {
      const sub = randInt(4, 15);
      bExpr = `${bVal + sub} − ${sub}`;
    } else {
      const add = randInt(5, Math.max(6, bVal - 4));
      bExpr = `${bVal - add} + ${add}`;
    }
  } else {
    // Tier 5: Mix of multiplication, division, addition, subtraction on both sides
    if (Math.random() < 0.4) {
      // Division vs multiplication/subtraction (e.g. 48 ÷ 6 ? 2 × 4 or 72 ÷ 8 ? 15 − 6)
      const div = randInt(4, 12);
      const q = randInt(4, 12);
      aVal = q;
      aExpr = `${div * q} ÷ ${div}`;

      const delta = pickOne([-3, -1, 0, 1, 3]);
      bVal = Math.max(3, aVal + delta);
      const sub = randInt(5, 18);
      bExpr = `${bVal + sub} − ${sub}`;
    } else {
      const a = randInt(5, 12);
      const b = randInt(4, 11);
      aVal = a * b;
      aExpr = `${a} × ${b}`;

      const delta = pickOne([-6, -3, -1, 0, 1, 3, 6]);
      bVal = Math.max(8, aVal + delta);
      if (Math.random() < 0.5) {
        const sub = randInt(6, 24);
        bExpr = `${bVal + sub} − ${sub}`;
      } else {
        const add = randInt(12, Math.max(13, Math.floor(bVal * 0.6)));
        bExpr = `${bVal - add} + ${add}`;
      }
    }
  }

  // Randomly swap left and right so expressions appear naturally on either side
  const swap = Math.random() < 0.5;
  const leftVal = swap ? bVal : aVal;
  const leftExpr = swap ? bExpr : aExpr;
  const rightVal = swap ? aVal : bVal;
  const rightExpr = swap ? aExpr : bExpr;

  const correctIndex = leftVal < rightVal ? 0 : leftVal === rightVal ? 1 : 2;
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'comparison',
    promptLabel: 'Solve both sides, then compare!',
    expression: `${leftExpr}  ?  ${rightExpr}`,
    choices,
    correctIndex,
    hintText: `${leftExpr} = ${leftVal} and ${rightExpr} = ${rightVal}. Compare ${leftVal} and ${rightVal}!`,
    hintVisual: { type: 'comparison', left: leftVal, right: rightVal, leftExpr, rightExpr },
  };
}

/**
 * Factoring & prime puzzles for the highest difficulty tier (Grade 5 / Tier 5):
 * 1. "Which number is a factor of N?"
 * 2. "Pick the factor pair of N!"
 * 3. "Which number is PRIME?"
 */
function generateFactoringProblem(tier = 5, skill: SkillFloorId = 'factoring'): MathProblem {
  const variant = tier <= 2 ? randInt(0, 1) : randInt(0, 2);

  if (variant === 0) {
    // Which number is a factor of N?
    const bank: { n: number; factors: number[]; nonFactors: number[] }[] =
      tier <= 1
        ? [
            { n: 6, factors: [2, 3], nonFactors: [4, 5] },
            { n: 8, factors: [2, 4], nonFactors: [3, 5, 6] },
            { n: 10, factors: [2, 5], nonFactors: [3, 4, 6] },
            { n: 12, factors: [2, 3, 4, 6], nonFactors: [5, 7, 8] },
            { n: 15, factors: [3, 5], nonFactors: [2, 4, 6] },
          ]
        : tier === 2
          ? [
              { n: 12, factors: [3, 4, 6], nonFactors: [5, 7, 8] },
              { n: 16, factors: [2, 4, 8], nonFactors: [3, 5, 6, 7] },
              { n: 18, factors: [2, 3, 6, 9], nonFactors: [4, 5, 7, 8] },
              { n: 20, factors: [2, 4, 5, 10], nonFactors: [3, 6, 7, 8] },
              { n: 24, factors: [3, 4, 6, 8], nonFactors: [5, 7, 9, 10] },
            ]
          : tier === 3
            ? [
                { n: 24, factors: [3, 4, 6, 8, 12], nonFactors: [5, 7, 9, 10] },
                { n: 28, factors: [4, 7, 14], nonFactors: [3, 5, 6, 8, 9] },
                { n: 32, factors: [4, 8, 16], nonFactors: [3, 5, 6, 7, 9] },
                { n: 36, factors: [4, 6, 9, 12], nonFactors: [5, 7, 8, 10] },
                { n: 42, factors: [3, 6, 7, 14], nonFactors: [4, 5, 8, 9] },
              ]
            : [
                { n: 24, factors: [3, 4, 6, 8, 12], nonFactors: [5, 7, 9, 10] },
                { n: 28, factors: [4, 7, 14], nonFactors: [3, 5, 6, 8, 9] },
                { n: 32, factors: [4, 8, 16], nonFactors: [3, 5, 6, 7, 9, 12] },
                { n: 36, factors: [4, 6, 9, 12], nonFactors: [5, 7, 8, 10, 14] },
                { n: 42, factors: [3, 6, 7, 14], nonFactors: [4, 5, 8, 9, 12] },
                { n: 45, factors: [3, 5, 9, 15], nonFactors: [4, 6, 7, 8, 12] },
                { n: 48, factors: [4, 6, 8, 12, 16], nonFactors: [5, 7, 9, 10, 14] },
                { n: 54, factors: [3, 6, 9, 18], nonFactors: [4, 5, 7, 8, 12] },
                { n: 56, factors: [4, 7, 8, 14], nonFactors: [3, 5, 6, 9, 12] },
                { n: 60, factors: [4, 5, 6, 10, 12, 15], nonFactors: [7, 8, 9, 14, 16] },
                { n: 64, factors: [4, 8, 16], nonFactors: [3, 5, 6, 7, 9, 12] },
                { n: 72, factors: [6, 8, 9, 12], nonFactors: [5, 7, 10, 14, 15] },
              ];
    const item = pickOne(bank);
    const correct = pickOne(item.factors);
    const shuffledNon = [...item.nonFactors].sort(() => Math.random() - 0.5);
    const { choices, correctIndex } = shuffleWithCorrect(
      String(correct),
      shuffledNon.slice(0, 2).map(String),
    );
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill,
      promptLabel: 'Find a factor! (Divides evenly)',
      expression: `Factor of ${item.n}?`,
      choices,
      correctIndex,
      hintText: `A factor divides ${item.n} evenly with zero remainder. Test each choice!`,
      hintVisual: {
        type: 'steps',
        step1: `Divide ${item.n} by each choice`,
        step2: `${item.n} ÷ ? = whole #`,
        accent: 0x5c6bc0,
      },
    };
  }

  if (variant === 1) {
    // Pick the factor pair of N!
    const pairs: { n: number; good: string; bad: [string, string] }[] =
      tier <= 1
        ? [
            { n: 6, good: '2 × 3', bad: ['2 × 4', '3 × 3'] },
            { n: 8, good: '2 × 4', bad: ['2 × 3', '3 × 3'] },
            { n: 10, good: '2 × 5', bad: ['3 × 4', '2 × 4'] },
            { n: 12, good: '3 × 4', bad: ['2 × 5', '3 × 5'] },
          ]
        : tier === 2
          ? [
              { n: 12, good: '3 × 4', bad: ['2 × 5', '4 × 4'] },
              { n: 15, good: '3 × 5', bad: ['2 × 7', '4 × 4'] },
              { n: 18, good: '3 × 6', bad: ['4 × 5', '3 × 7'] },
              { n: 20, good: '4 × 5', bad: ['3 × 6', '3 × 7'] },
              { n: 24, good: '4 × 6', bad: ['3 × 7', '5 × 5'] },
            ]
          : tier === 3
            ? [
                { n: 24, good: '4 × 6', bad: ['3 × 7', '5 × 5'] },
                { n: 28, good: '4 × 7', bad: ['3 × 9', '5 × 6'] },
                { n: 32, good: '4 × 8', bad: ['6 × 5', '3 × 11'] },
                { n: 36, good: '4 × 9', bad: ['5 × 7', '6 × 7'] },
                { n: 42, good: '6 × 7', bad: ['4 × 11', '5 × 8'] },
              ]
            : [
                { n: 24, good: '4 × 6', bad: ['3 × 7', '5 × 5'] },
                { n: 28, good: '4 × 7', bad: ['3 × 9', '5 × 6'] },
                { n: 32, good: '4 × 8', bad: ['6 × 5', '3 × 11'] },
                { n: 36, good: '4 × 9', bad: ['5 × 7', '6 × 7'] },
                { n: 42, good: '6 × 7', bad: ['4 × 11', '5 × 8'] },
                { n: 48, good: '6 × 8', bad: ['5 × 9', '7 × 7'] },
                { n: 54, good: '6 × 9', bad: ['7 × 8', '5 × 11'] },
                { n: 56, good: '7 × 8', bad: ['6 × 9', '5 × 12'] },
                { n: 63, good: '7 × 9', bad: ['8 × 8', '6 × 11'] },
                { n: 72, good: '8 × 9', bad: ['7 × 10', '6 × 11'] },
                { n: 84, good: '7 × 12', bad: ['8 × 11', '9 × 9'] },
                { n: 96, good: '8 × 12', bad: ['9 × 11', '7 × 13'] },
              ];
    const item = pickOne(pairs);
    const { choices, correctIndex } = shuffleWithCorrect(item.good, item.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill,
      promptLabel: 'Which pair multiplies to the target?',
      expression: `Factor pair of ${item.n}`,
      choices,
      correctIndex,
      hintText: `Multiply each pair of numbers to see which one equals ${item.n}!`,
      hintVisual: {
        type: 'steps',
        step1: `Multiply each choice`,
        step2: `Which pair = ${item.n}?`,
        accent: 0xab47bc,
      },
    };
  }

  // Variant 2: Which number is PRIME?
  const primes = tier <= 3 ? [5, 7, 11, 13] : [7, 11, 13, 17, 19, 23, 29, 31];
  const composites = tier <= 3 ? [4, 6, 8, 9, 10, 12, 14, 15] : [9, 15, 21, 25, 27, 33, 35, 39, 45, 49];
  const prime = pickOne(primes);
  const compPool = [...composites].sort(() => Math.random() - 0.5).slice(0, 2);
  const { choices, correctIndex } = shuffleWithCorrect(String(prime), compPool.map(String));
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill,
    promptLabel: 'Only divisible by 1 and itself!',
    expression: 'Which is PRIME?',
    choices,
    correctIndex,
    hintText: 'A prime number has only 2 factors (1 and itself). Check if a choice is in the 2×, 3×, 5×, or 7× table!',
    hintVisual: {
      type: 'steps',
      step1: 'Prime = only 1 & itself',
      step2: 'Skip 2×, 3×, 5×, 7× multiples!',
      accent: 0x26a69a,
    },
  };
}

/**
 * Tier 1: Easy 2×, 5×, 10× skip-count multiplication
 * Tier 2: 2× to 6× tables
 * Tier 3: 3× to 9× tables
 * Tier 4: Full times tables up to 12 × 12 (or missing factor)
 * Tier 5: Hard 12 × 12 tables, missing factor, or factoring (PEMDAS moved to G6 Pre-Algebra)
 */
function generateMultiplicationProblem(tier: number, forceTwoStep = false): MathProblem {
  if (forceTwoStep) {
    return generateTwoStepProblem(tier);
  }
  if (tier >= 5) {
    const roll = Math.random();
    if (roll < 0.3) return generateFactoringProblem(tier, 'multiplication');
    if (roll < 0.65) return generateMissingFactorProblem(tier);
  } else {
    const missingChance = tier <= 1 ? 0.22 : tier <= 3 ? 0.38 : 0.42;
    if (Math.random() < missingChance) {
      return generateMissingFactorProblem(tier);
    }
  }

  let a: number;
  let b: number;
  if (tier <= 1) {
    a = pickOne([2, 5, 10]);
    b = randInt(2, 6);
  } else if (tier === 2) {
    a = randInt(2, 6);
    b = randInt(2, 6);
  } else if (tier === 3) {
    a = randInt(3, 9);
    b = randInt(3, 9);
  } else if (tier === 4) {
    a = randInt(4, 12);
    b = randInt(4, 12);
  } else {
    a = randInt(6, 12);
    b = randInt(6, 12);
  }

  const ans = a * b;
  const distractors = [
    String(ans + a),
    String(Math.max(1, ans - a)),
    String(ans + b),
    String(Math.max(1, ans - b)),
    String(ans + 2),
  ].filter((s) => s !== String(ans));
  const { choices, correctIndex } = shuffleWithCorrect(String(ans), distractors);

  const hintText =
    a > 6 && b > 10
      ? `Split ${b} into 10 + ${b - 10}: (${a} × 10) + (${a} × ${b - 10})!`
      : b > 6 && a > 10
        ? `Split ${a} into 10 + ${a - 10}: (10 × ${b}) + (${a - 10} × ${b})!`
        : `Think of ${a} groups with ${b} stars in each group!`;

  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'multiplication',
    promptLabel: tier >= 4 ? 'Master the times tables!' : 'Multiply the groups!',
    expression: `${a} × ${b} = ?`,
    choices,
    correctIndex,
    hintText,
    hintVisual: { type: 'multiplication', groups: a, perGroup: b },
  };
}

function generateMissingFactorProblem(tier: number): MathProblem {
  let known: number;
  let missing: number;
  if (tier <= 1) {
    known = pickOne([2, 5, 10]);
    missing = randInt(2, 6);
  } else if (tier === 2) {
    known = randInt(2, 6);
    missing = randInt(2, 6);
  } else if (tier === 3) {
    known = randInt(3, 9);
    missing = randInt(3, 9);
  } else {
    known = randInt(4, 12);
    missing = randInt(3, 12);
  }
  const product = known * missing;
  const unknownFirst = Math.random() < 0.5;
  const expression = unknownFirst ? `? × ${known} = ${product}` : `${known} × ? = ${product}`;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(missing),
    makeNumericDistractors(missing, 3, 1),
  );
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'multiplication',
    promptLabel: 'Find the missing factor!',
    expression,
    choices,
    correctIndex,
    hintText: `Ask yourself: what times ${known} equals ${product}? Divide ${product} by ${known}!`,
    hintVisual: {
      type: 'steps',
      step1: `Flip × into ÷`,
      step2: `${product} ÷ ${known} = ?`,
      accent: 0xef5350,
    },
  };
}

function generateMissingDivisionProblem(tier: number): MathProblem {
  let divisor: number;
  let quotient: number;
  if (tier <= 1) {
    divisor = pickOne([2, 5, 10]);
    quotient = randInt(2, 6);
  } else if (tier === 2) {
    divisor = randInt(2, 5);
    quotient = randInt(2, 8);
  } else if (tier === 3) {
    divisor = randInt(3, 9);
    quotient = randInt(3, 9);
  } else if (tier === 4) {
    divisor = randInt(4, 12);
    quotient = randInt(3, 10);
  } else {
    divisor = randInt(5, 12);
    quotient = randInt(4, 12);
  }
  const dividend = divisor * quotient;
  // On Tier 1, keep it super intuitive: dividend ÷ ? = quotient; on Tier 2+, mix left & middle ?
  const askDividend = tier >= 2 && Math.random() < 0.5;
  const missing = askDividend ? dividend : divisor;
  const expression = askDividend
    ? `? ÷ ${divisor} = ${quotient}`
    : `${dividend} ÷ ? = ${quotient}`;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(missing),
    makeNumericDistractors(missing, askDividend ? divisor : 3, 2),
  );
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'division',
    promptLabel: 'Find the missing number!',
    expression,
    choices,
    correctIndex,
    hintText: askDividend
      ? `Reverse division into multiplication: ${divisor} × ${quotient} = ?`
      : `Ask: ${dividend} divided by what equals ${quotient}? Try ${dividend} ÷ ${quotient}!`,
    hintVisual: {
      type: 'steps',
      step1: askDividend ? 'Flip ÷ into ×' : 'Swap the divisor',
      step2: askDividend ? `${divisor} × ${quotient} = ?` : `${dividend} ÷ ${quotient} = ?`,
      accent: 0x26a69a,
    },
  };
}

/**
 * Tier 1: Divide by 2, 5, 10 (quotient 2–6)
 * Tier 2: Divide by 2–5 (quotient 2–8)
 * Tier 3: Divide by 3–9 (quotient 3–9)
 * Tier 4: Full division facts up to 144 ÷ 12 (or missing-number division)
 * Tier 5: Hard division facts, missing-number division, or factoring (PEMDAS moved to G6 Pre-Algebra)
 */
function generateDivisionProblem(tier: number): MathProblem {
  if (tier >= 5) {
    const roll = Math.random();
    if (roll < 0.3) return generateFactoringProblem(tier, 'division');
    if (roll < 0.65) return generateMissingDivisionProblem(tier);
  } else {
    const missingChance = tier <= 1 ? 0.18 : tier === 2 ? 0.3 : tier === 3 ? 0.38 : 0.42;
    if (Math.random() < missingChance) {
      return generateMissingDivisionProblem(tier);
    }
  }

  let divisor: number;
  let quotient: number;
  if (tier <= 1) {
    divisor = pickOne([2, 5, 10]);
    quotient = randInt(2, 6);
  } else if (tier === 2) {
    divisor = randInt(2, 5);
    quotient = randInt(2, 8);
  } else if (tier === 3) {
    divisor = randInt(3, 9);
    quotient = randInt(3, 9);
  } else if (tier === 4) {
    divisor = randInt(4, 12);
    quotient = randInt(4, 12);
  } else {
    divisor = randInt(6, 12);
    quotient = randInt(6, 12);
  }

  const total = divisor * quotient;
  const { choices, correctIndex } = shuffleWithCorrect(
    String(quotient),
    makeNumericDistractors(quotient, 3, 1),
  );
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'division',
    promptLabel: 'Share equally to divide!',
    expression: `${total} ÷ ${divisor} = ?`,
    choices,
    correctIndex,
    hintText: `Share ${total} equally into ${divisor} groups — or think: ${divisor} × ? = ${total}!`,
    hintVisual: { type: 'division', total, groups: divisor, perGroup: quotient },
  };
}

/**
 * Two-step order-of-operations problems (Grade 3–5):
 * e.g. 4 × 3 + 5 = ?, 6 × 7 − 15 = ?, 50 − 6 × 7 = ?, (6 + 4) × 5 = ?
 */
function generateTwoStepProblem(tier: number): MathProblem {
  const variant = tier >= 5 ? randInt(0, 4) : randInt(0, 2);

  if (variant === 4) {
    // Parentheses first! e.g. (6 + 4) × 5 = ?
    const x = randInt(3, 9);
    const y = randInt(2, 8);
    const sum = x + y;
    const mult = randInt(3, 9);
    const ans = sum * mult;
    const { choices, correctIndex } = shuffleWithCorrect(
      String(ans),
      makeNumericDistractors(ans, mult, 5),
    );
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'multiplication',
      promptLabel: 'Solve parentheses first!',
      expression: `(${x} + ${y}) × ${mult} = ?`,
      choices,
      correctIndex,
      hintText: `Always solve inside the parentheses first: ${x} + ${y} = ${sum}. Then multiply by ${mult}!`,
      hintVisual: {
        type: 'steps',
        step1: `${x} + ${y} = ${sum}`,
        step2: `${sum} × ${mult} = ?`,
        accent: 0xab47bc,
      },
    };
  }

  const a = tier <= 4 ? randInt(2, 7) : randInt(4, 11);
  const b = tier <= 4 ? randInt(2, 6) : randInt(3, 9);
  const prod = a * b;

  let expression: string;
  let ans: number;
  let step2: string;
  let hintText: string;

  if (variant === 0) {
    const c = tier <= 4 ? randInt(3, 12) : randInt(8, 29);
    ans = prod + c;
    expression = `${a} × ${b} + ${c} = ?`;
    step2 = `${prod} + ${c} = ?`;
    hintText = `Multiply first: ${a} × ${b} = ${prod}. Then add ${c}!`;
  } else if (variant === 1 && prod > 12) {
    const c = randInt(3, Math.min(28, prod - 3));
    ans = prod - c;
    expression = `${a} × ${b} − ${c} = ?`;
    step2 = `${prod} − ${c} = ?`;
    hintText = `Multiply first: ${a} × ${b} = ${prod}. Then subtract ${c}!`;
  } else if (variant === 3) {
    const c = prod + randInt(8, 35);
    ans = c - prod;
    expression = `${c} − ${a} × ${b} = ?`;
    step2 = `${c} − ${prod} = ?`;
    hintText = `Order of operations: multiply ${a} × ${b} = ${prod} first, then subtract from ${c}!`;
  } else {
    const c = tier <= 4 ? randInt(4, 14) : randInt(8, 25);
    ans = c + prod;
    expression = `${c} + ${a} × ${b} = ?`;
    step2 = `${c} + ${prod} = ?`;
    hintText = `Order of operations: multiply ${a} × ${b} = ${prod} first, then add ${c}!`;
  }

  const { choices, correctIndex } = shuffleWithCorrect(
    String(ans),
    makeNumericDistractors(ans, tier <= 4 ? 4 : 7, 1),
  );
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'multiplication',
    promptLabel: 'Two-step challenge! Multiply first!',
    expression,
    choices,
    correctIndex,
    hintText,
    hintVisual: {
      type: 'steps',
      step1: `${a} × ${b} = ${prod}`,
      step2,
      accent: 0xab47bc,
    },
  };
}

/**
 * Enables open-ended numeric keypad entry on Tier 4 & 5 problems whose answer is a single number.
 * Inequalities (< = >) and factoring/prime problems remain multiple-choice.
 */
function applyInputMode(problem: MathProblem): MathProblem {
  if (problem.inputMode === 'stacked' || problem.inputMode === 'plot') {
    return problem;
  }
  if (
    problem.inputMode === 'choice' ||
    problem.skill === 'comparison' ||
    problem.skill === 'factoring' ||
    problem.skill === 'coordinates' ||
    Boolean(problem.visualGraph)
  ) {
    problem.inputMode = 'choice';
    return problem;
  }
  const ans = problem.choices[problem.correctIndex] ?? '';
  const isFactorPrompt =
    problem.expression.startsWith('Factor') || problem.expression.includes('PRIME');
  if (problem.tier >= 4 && !isFactorPrompt && /^\d+$/.test(ans)) {
    problem.inputMode = 'keypad';
    problem.correctAnswer = ans;
  } else {
    problem.inputMode = 'choice';
  }
  return problem;
}

/**
 * Generates a long-form stacked vertical addition problem with guaranteed carrying,
 * complete with carry boxes above the top number and answer digit boxes below.
 */
export function generateStackedAdditionProblem(digits: 2 | 3, tier: number): MathProblem {
  if (digits === 2) {
    // 2-digit + 2-digit with carry from ones -> tens and sum < 100
    const aOnes = randInt(4, 9);
    const bOnes = randInt(10 - aOnes, 9);
    const aTens = randInt(2, 5);
    const bTens = randInt(1, Math.min(4, 8 - aTens));
    const top = aTens * 10 + aOnes;
    const bottom = bTens * 10 + bOnes;
    const answer = top + bottom;
    const ansTens = Math.floor(answer / 10);
    const ansOnes = answer % 10;

    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'addition',
      stageLabel: getTowerWingLabelForTier(tier),
      promptLabel: 'Stack & add! Fill the carry box and answer boxes!',
      expression: `${top} + ${bottom} = ?`,
      choices: [String(answer), String(answer + 10), String(Math.max(10, answer - 10))],
      correctIndex: 0,
      inputMode: 'stacked',
      correctAnswer: String(answer),
      stacked: {
        operator: '+',
        top,
        bottom,
        answer,
        columns: 2,
        topDigits: [aTens, aOnes],
        bottomDigits: [bTens, bOnes],
        answerDigits: [ansTens, ansOnes],
        carryColumns: [0], // Carry box above tens column
        expectedCarries: { 0: 1 },
      },
      hintText: `Start on the right! Ones: ${aOnes} + ${bOnes} = ${aOnes + bOnes} (write ${ansOnes}, carry 1). Tens: 1 + ${aTens} + ${bTens} = ${ansTens}!`,
      hintVisual: {
        type: 'steps',
        step1: `Ones: ${aOnes}+${bOnes}=${aOnes + bOnes} (carry 1)`,
        step2: `Tens: 1+${aTens}+${bTens}=${ansTens}`,
        accent: 0xff9800,
      },
    };
  }

  // 3-digit + 3-digit with double carrying (ones->tens and tens->hundreds) and sum < 1000
  const aOnes = randInt(4, 9);
  const bOnes = randInt(10 - aOnes, 9);
  const aTens = randInt(4, 9);
  const bTens = randInt(Math.max(1, 9 - aTens), 9); // +1 carry guarantees >= 10
  const aHund = randInt(1, 5);
  const bHund = randInt(1, Math.min(4, 8 - aHund)); // +1 carry guarantees <= 9
  const top = aHund * 100 + aTens * 10 + aOnes;
  const bottom = bHund * 100 + bTens * 10 + bOnes;
  const answer = top + bottom;
  const ansHund = Math.floor(answer / 100);
  const ansTens = Math.floor((answer % 100) / 10);
  const ansOnes = answer % 10;

  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'addition',
    stageLabel: getTowerWingLabelForTier(tier),
    promptLabel: 'Final boss math! Fill the carry & answer boxes!',
    expression: `${top} + ${bottom} = ?`,
    choices: [String(answer), String(answer + 10), String(Math.max(100, answer - 10))],
    correctIndex: 0,
    inputMode: 'stacked',
    correctAnswer: String(answer),
    stacked: {
      operator: '+',
      top,
      bottom,
      answer,
      columns: 3,
      topDigits: [aHund, aTens, aOnes],
      bottomDigits: [bHund, bTens, bOnes],
      answerDigits: [ansHund, ansTens, ansOnes],
      carryColumns: [0, 1], // Carry boxes above hundreds (col 0) and tens (col 1)
      expectedCarries: { 0: 1, 1: 1 },
    },
    hintText: `Add right to left! Ones: ${aOnes}+${bOnes}=${aOnes + bOnes} (write ${ansOnes}, carry 1). Tens: 1+${aTens}+${bTens}=${1 + aTens + bTens} (write ${ansTens}, carry 1). Hundreds: 1+${aHund}+${bHund}=${ansHund}!`,
    hintVisual: {
      type: 'steps',
      step1: `Ones ${aOnes}+${bOnes}=${aOnes + bOnes} · Tens 1+${aTens}+${bTens}=${1 + aTens + bTens}`,
      step2: `Hundreds: 1+${aHund}+${bHund}=${ansHund}`,
      accent: 0xd32f2f,
    },
  };
}

/**
 * Generates a long-form stacked vertical subtraction problem with guaranteed borrowing,
 * complete with optional borrow/regrouping helper boxes above the top digits and answer digit boxes below.
 */
export function generateStackedSubtractionProblem(digits: 2 | 3, tier: number): MathProblem {
  if (digits === 2) {
    // 2-digit − 2-digit with borrow from tens -> ones and 2-digit difference (>= 11)
    const aOnes = randInt(0, 7);
    const bOnes = randInt(aOnes + 1, 9);
    const bTens = randInt(1, 5);
    const aTens = randInt(bTens + 2, 9);
    const top = aTens * 10 + aOnes;
    const bottom = bTens * 10 + bOnes;
    const answer = top - bottom;
    const ansTens = Math.floor(answer / 10);
    const ansOnes = answer % 10;
    const newTens = aTens - 1;

    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'subtraction',
      stageLabel: getTowerWingLabelForTier(tier),
      promptLabel: 'Stack & subtract! Regroup if needed and fill the answer!',
      expression: `${top} − ${bottom} = ?`,
      choices: [String(answer), String(answer + 10), String(Math.max(1, answer - 10))],
      correctIndex: 0,
      inputMode: 'stacked',
      correctAnswer: String(answer),
      stacked: {
        operator: '−',
        top,
        bottom,
        answer,
        columns: 2,
        topDigits: [aTens, aOnes],
        bottomDigits: [bTens, bOnes],
        answerDigits: [ansTens, ansOnes],
        carryColumns: [0],
        expectedCarries: { 0: newTens },
        helperLabel: 'borrow',
      },
      hintText: `Start on the right! ${aOnes} < ${bOnes}, so borrow 1 ten: ${aTens} becomes ${newTens} and ${aOnes} becomes ${10 + aOnes}. Ones: ${10 + aOnes} − ${bOnes} = ${ansOnes}. Tens: ${newTens} − ${bTens} = ${ansTens}!`,
      hintVisual: {
        type: 'steps',
        step1: `Borrow: ${aTens}→${newTens} · Ones: ${10 + aOnes}−${bOnes}=${ansOnes}`,
        step2: `Tens: ${newTens}−${bTens}=${ansTens} → ${answer}`,
        accent: 0x42a5f5,
      },
    };
  }

  // 3-digit − 3-digit with clean single regrouping (ones<-tens or tens<-hundreds) and 3-digit difference
  const borrowFromTens = Math.random() < 0.5;
  let aHund: number;
  let aTens: number;
  let aOnes: number;
  let bHund: number;
  let bTens: number;
  let bOnes: number;
  let carryCol: number;
  let expectedBorrow: number;
  let hintText: string;
  let step1: string;
  let step2: string;

  if (borrowFromTens) {
    aOnes = randInt(0, 7);
    bOnes = randInt(aOnes + 1, 9);
    bTens = randInt(1, 6);
    aTens = randInt(bTens + 1, 9);
    bHund = randInt(1, 4);
    aHund = randInt(bHund + 1, 9);
    carryCol = 1;
    expectedBorrow = aTens - 1;
    const ansOnes = 10 + aOnes - bOnes;
    const ansTens = expectedBorrow - bTens;
    const ansHund = aHund - bHund;
    hintText = `Start on the right! Borrow 1 ten: ${aTens} becomes ${expectedBorrow}. Ones: ${10 + aOnes}−${bOnes}=${ansOnes}. Tens: ${expectedBorrow}−${bTens}=${ansTens}. Hundreds: ${aHund}−${bHund}=${ansHund}!`;
    step1 = `Borrow: ${aTens}→${expectedBorrow} · Ones: ${10 + aOnes}−${bOnes}=${ansOnes}`;
    step2 = `Tens: ${expectedBorrow}−${bTens}=${ansTens} · Hundreds: ${aHund}−${bHund}=${ansHund}`;
  } else {
    bOnes = randInt(1, 7);
    aOnes = randInt(bOnes, 9);
    aTens = randInt(0, 7);
    bTens = randInt(aTens + 1, 9);
    bHund = randInt(1, 4);
    aHund = randInt(bHund + 2, 9);
    carryCol = 0;
    expectedBorrow = aHund - 1;
    const ansOnes = aOnes - bOnes;
    const ansTens = 10 + aTens - bTens;
    const ansHund = expectedBorrow - bHund;
    hintText = `Subtract right to left! Ones: ${aOnes}−${bOnes}=${ansOnes}. Tens: ${aTens} < ${bTens}, so borrow 1 hundred (${aHund}→${expectedBorrow}): ${10 + aTens}−${bTens}=${ansTens}. Hundreds: ${expectedBorrow}−${bHund}=${ansHund}!`;
    step1 = `Ones: ${aOnes}−${bOnes}=${ansOnes} · Borrow: ${aHund}→${expectedBorrow}`;
    step2 = `Tens: ${10 + aTens}−${bTens}=${ansTens} · Hundreds: ${expectedBorrow}−${bHund}=${ansHund}`;
  }

  const top = aHund * 100 + aTens * 10 + aOnes;
  const bottom = bHund * 100 + bTens * 10 + bOnes;
  const answer = top - bottom;
  const ansHund = Math.floor(answer / 100);
  const ansTens = Math.floor((answer % 100) / 10);
  const ansOnes = answer % 10;

  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'subtraction',
    stageLabel: getTowerWingLabelForTier(tier),
    promptLabel: 'Big stack subtraction! Regroup & fill the difference!',
    expression: `${top} − ${bottom} = ?`,
    choices: [String(answer), String(answer + 10), String(Math.max(100, answer - 10))],
    correctIndex: 0,
    inputMode: 'stacked',
    correctAnswer: String(answer),
    stacked: {
      operator: '−',
      top,
      bottom,
      answer,
      columns: 3,
      topDigits: [aHund, aTens, aOnes],
      bottomDigits: [bHund, bTens, bOnes],
      answerDigits: [ansHund, ansTens, ansOnes],
      carryColumns: [carryCol],
      expectedCarries: { [carryCol]: expectedBorrow },
      helperLabel: 'borrow',
    },
    hintText,
    hintVisual: {
      type: 'steps',
      step1,
      step2,
      accent: 0x1976d2,
    },
  };
}

/**
 * Generates a long-form stacked vertical multiplication problem:
 * - '2x1': 2-digit × 1-digit (G3–G4)
 * - '2x2': 2-digit × 2-digit with 3-digit product and partial-product work rows (G4–G5)
 */
export function generateStackedMultiplicationProblem(
  variant: '2x1' | '2x2',
  tier: number,
): MathProblem {
  if (variant === '2x1') {
    const bottom = randInt(3, 8);
    const minOnes = Math.max(2, Math.ceil(10 / bottom));
    const aOnes = randInt(minOnes, 9);
    const aTens = randInt(1, 8);
    const top = aTens * 10 + aOnes;
    const answer = top * bottom;
    const onesProd = aOnes * bottom;
    const carry = Math.floor(onesProd / 10);
    const ansOnes = onesProd % 10;
    const tensTotal = aTens * bottom + carry;
    const isThreeDigit = answer >= 100;
    const ansHund = Math.floor(answer / 100);
    const ansTens = Math.floor((answer % 100) / 10);

    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'multiplication',
      stageLabel: getTowerWingLabelForTier(tier),
      promptLabel: 'Stack & multiply! Fill in the product!',
      expression: `${top} × ${bottom} = ?`,
      choices: [String(answer), String(answer + bottom), String(Math.max(10, answer - bottom))],
      correctIndex: 0,
      inputMode: 'stacked',
      correctAnswer: String(answer),
      stacked: isThreeDigit
        ? {
            operator: '×',
            top,
            bottom,
            answer,
            columns: 3,
            topDigits: [null, aTens, aOnes],
            bottomDigits: [null, null, bottom],
            answerDigits: [ansHund, ansTens, ansOnes],
            carryColumns: [],
            expectedCarries: {},
          }
        : {
            operator: '×',
            top,
            bottom,
            answer,
            columns: 2,
            topDigits: [aTens, aOnes],
            bottomDigits: [null, bottom],
            answerDigits: [ansTens, ansOnes],
            carryColumns: [],
            expectedCarries: {},
          },
      hintText: `Multiply right to left! Ones: ${aOnes} × ${bottom} = ${onesProd} (write ${ansOnes}, carry ${carry}). Tens: ${aTens} × ${bottom} + ${carry} = ${tensTotal}. Product: ${answer}!`,
      hintVisual: {
        type: 'steps',
        step1: `Ones: ${aOnes}×${bottom}=${onesProd} (write ${ansOnes}, carry ${carry})`,
        step2: `Tens: ${aTens}×${bottom}+${carry}=${tensTotal} → ${answer}`,
        accent: 0xef5350,
      },
    };
  }

  // '2x2': 2-digit × 2-digit with clean 3-digit product (< 1000) and partial-product work rows
  let top = 24;
  let bottom = 13;
  for (let tries = 0; tries < 40; tries++) {
    const t = randInt(12, 36);
    const b = randInt(12, 26);
    if (t % 10 === 0 || b % 10 === 0) continue;
    const prod = t * b;
    if (prod >= 140 && prod <= 989) {
      top = t;
      bottom = b;
      break;
    }
  }
  const answer = top * bottom;
  const topTens = Math.floor(top / 10);
  const topOnes = top % 10;
  const botTens = Math.floor(bottom / 10);
  const botOnes = bottom % 10;
  const ansHund = Math.floor(answer / 100);
  const ansTens = Math.floor((answer % 100) / 10);
  const ansOnes = answer % 10;
  const partial1 = top * botOnes;
  const partial2 = top * botTens * 10;
  const p1 = numberToColsAndDigits(partial1, 2);
  const p2 = numberToColsAndDigits(partial2, 2);

  const workRows: StackedWorkRow[] = [
    {
      id: 'partial1',
      kind: 'partial',
      cols: p1.cols,
      expectedDigits: p1.digits,
      hintTag: `×${botOnes}`,
    },
    {
      id: 'partial2',
      kind: 'partial',
      cols: p2.cols,
      expectedDigits: p2.digits,
      prefilled: { 2: '0' },
      operator: '+',
      hintTag: `×${botTens * 10}`,
      underlineAfter: true,
      underlineCols: [0, 2],
    },
  ];

  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'multiplication',
    stageLabel: getTowerWingLabelForTier(tier),
    promptLabel: 'Double-digit multiply! Multiply ones, tens, then add!',
    expression: `${top} × ${bottom} = ?`,
    choices: [String(answer), String(answer + 10), String(Math.max(100, answer - 10))],
    correctIndex: 0,
    inputMode: 'stacked',
    correctAnswer: String(answer),
    stacked: {
      operator: '×',
      top,
      bottom,
      answer,
      columns: 3,
      topDigits: [null, topTens, topOnes],
      bottomDigits: [null, botTens, botOnes],
      answerDigits: [ansHund, ansTens, ansOnes],
      carryColumns: [],
      expectedCarries: {},
      workRows,
    },
    hintText: `Split ${bottom} into ${botTens * 10} + ${botOnes}! First ${top} × ${botOnes} = ${partial1}, then ${top} × ${botTens * 10} = ${partial2}. Add them: ${partial1} + ${partial2} = ${answer}!`,
    hintVisual: {
      type: 'steps',
      step1: `${top}×${botOnes}=${partial1}  ·  ${top}×${botTens * 10}=${partial2}`,
      step2: `${partial1} + ${partial2} = ${answer}`,
      accent: 0xc62828,
    },
  };
}

function numberToColsAndDigits(
  value: number,
  rightmostCol: number,
): { cols: number[]; digits: number[] } {
  const digits = String(Math.max(0, Math.round(value)))
    .split('')
    .map(Number);
  const startCol = Math.max(0, rightmostCol - digits.length + 1);
  const cols = digits.map((_, i) => startCol + i);
  return { cols, digits };
}

function buildDivisionWorkRows(
  topDigits: number[],
  divisor: number,
  answerColumns: number[],
  answerDigits: number[],
): StackedWorkRow[] {
  const rows: StackedWorkRow[] = [];
  let working = 0;
  let workingLeftCol = 0;

  for (let s = 0; s < answerColumns.length; s++) {
    const col = answerColumns[s];
    const q = answerDigits[s];
    if (s === 0) {
      working = 0;
      for (let c = 0; c <= col; c++) {
        working = working * 10 + topDigits[c];
      }
      workingLeftCol = 0;
    }

    const sub = q * divisor;
    const subParts = numberToColsAndDigits(sub, col);
    const lineLeft = Math.min(workingLeftCol, subParts.cols[0]);
    rows.push({
      id: `sub${s}`,
      kind: 'subtract',
      cols: subParts.cols,
      expectedDigits: subParts.digits,
      operator: '−',
      underlineAfter: true,
      underlineCols: [lineLeft, col],
    });

    const rem = working - sub;
    if (s < answerColumns.length - 1) {
      const nextCol = answerColumns[s + 1];
      const broughtDigit = topDigits[nextCol];
      const nextWorking = rem * 10 + broughtDigit;
      const remParts = numberToColsAndDigits(nextWorking, nextCol);
      rows.push({
        id: `rem${s}`,
        kind: 'bringdown',
        cols: remParts.cols,
        expectedDigits: remParts.digits,
      });
      working = nextWorking;
      workingLeftCol = remParts.cols[0];
    } else {
      const finalParts = numberToColsAndDigits(rem, col);
      rows.push({
        id: 'final_rem',
        kind: 'final_rem',
        cols: finalParts.cols,
        expectedDigits: finalParts.digits,
      });
    }
  }
  return rows;
}

/**
 * Generates a classic long-division bracket problem with step-by-step work rows:
 * - '2d_exact': 2-digit ÷ 1-digit exact 2-digit quotient (G3–G4)
 * - '3d_exact': 3-digit ÷ 1-digit exact 2-digit or 3-digit quotient (G4–G5)
 * - '2d_rem': 2-digit ÷ 1-digit with remainder R (G4–G5)
 */
export function generateStackedDivisionProblem(
  variant: '2d_exact' | '3d_exact' | '2d_rem',
  tier: number,
): MathProblem {
  if (variant === '2d_exact') {
    const divisor = randInt(2, 7);
    const maxQ = Math.min(48, Math.floor(99 / divisor));
    const quotient = randInt(11, Math.max(12, maxQ));
    const dividend = divisor * quotient;
    const d0 = Math.floor(dividend / 10);
    const d1 = dividend % 10;
    const q0 = Math.floor(quotient / 10);
    const q1 = quotient % 10;
    const rem0 = d0 - q0 * divisor;
    const bringDown = rem0 * 10 + d1;
    const workRows = buildDivisionWorkRows([d0, d1], divisor, [0, 1], [q0, q1]);

    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'division',
      stageLabel: getTowerWingLabelForTier(tier),
      promptLabel: 'Long division! Divide, subtract & bring down!',
      expression: `${dividend} ÷ ${divisor} = ?`,
      choices: [String(quotient), String(quotient + 2), String(Math.max(10, quotient - 1))],
      correctIndex: 0,
      inputMode: 'stacked',
      correctAnswer: String(quotient),
      stacked: {
        operator: '÷',
        top: dividend,
        bottom: divisor,
        answer: quotient,
        columns: 2,
        topDigits: [d0, d1],
        bottomDigits: [divisor],
        answerDigits: [q0, q1],
        answerColumns: [0, 1],
        carryColumns: [],
        expectedCarries: {},
        workRows,
      },
      hintText: `Divide left to right! ${divisor} goes into ${d0} → ${q0} time${q0 === 1 ? '' : 's'} (left over ${rem0}). Bring down ${d1} to make ${bringDown}; ${bringDown} ÷ ${divisor} = ${q1}. Quotient: ${quotient}!`,
      hintVisual: {
        type: 'steps',
        step1: `${d0} ÷ ${divisor} = ${q0} (rem ${rem0}) → bring down ${d1} = ${bringDown}`,
        step2: `${bringDown} ÷ ${divisor} = ${q1}  →  ${quotient}`,
        accent: 0x26a69a,
      },
    };
  }

  if (variant === '2d_rem') {
    const divisor = randInt(3, 7);
    const maxQ = Math.min(28, Math.floor((98 - (divisor - 1)) / divisor));
    const quotient = randInt(11, Math.max(12, maxQ));
    const remainder = randInt(1, divisor - 1);
    const dividend = divisor * quotient + remainder;
    const d0 = Math.floor(dividend / 10);
    const d1 = dividend % 10;
    const q0 = Math.floor(quotient / 10);
    const q1 = quotient % 10;
    const rem0 = d0 - q0 * divisor;
    const bringDown = rem0 * 10 + d1;
    const workRows = buildDivisionWorkRows([d0, d1], divisor, [0, 1], [q0, q1]);

    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'division',
      stageLabel: getTowerWingLabelForTier(tier),
      promptLabel: 'Long division! Show your steps & find the remainder (R)!',
      expression: `${dividend} ÷ ${divisor} = ?`,
      choices: [
        `${quotient} R ${remainder}`,
        `${quotient + 1} R ${remainder}`,
        `${quotient} R ${(remainder % (divisor - 1)) + 1}`,
      ],
      correctIndex: 0,
      inputMode: 'stacked',
      correctAnswer: `${quotient} R ${remainder}`,
      stacked: {
        operator: '÷',
        top: dividend,
        bottom: divisor,
        answer: quotient,
        columns: 2,
        topDigits: [d0, d1],
        bottomDigits: [divisor],
        answerDigits: [q0, q1],
        answerColumns: [0, 1],
        carryColumns: [],
        expectedCarries: {},
        workRows,
        hasRemainder: true,
        remainder,
      },
      hintText: `Divide left to right! ${d0} ÷ ${divisor} = ${q0} (left over ${rem0}). Bring down ${d1} → ${bringDown}. ${divisor} × ${q1} = ${divisor * q1}, leaving remainder ${remainder}!`,
      hintVisual: {
        type: 'steps',
        step1: `${d0}÷${divisor}=${q0} (rem ${rem0}) → ${bringDown}÷${divisor}=${q1}`,
        step2: `Left over: ${bringDown}−${divisor * q1}=${remainder} → ${quotient} R ${remainder}`,
        accent: 0x00897b,
      },
    };
  }

  // '3d_exact': 3-digit dividend ÷ 1-digit divisor (2-digit or 3-digit exact quotient)
  const twoDigitQuotient = Math.random() < 0.55;
  if (twoDigitQuotient) {
    const divisor = randInt(3, 9);
    const minQ = Math.ceil(100 / divisor);
    const maxQ = Math.min(98, Math.floor(499 / divisor));
    const quotient = randInt(minQ, Math.max(minQ, maxQ));
    const dividend = divisor * quotient;
    const d0 = Math.floor(dividend / 100);
    const d1 = Math.floor((dividend % 100) / 10);
    const d2 = dividend % 10;
    const firstTwo = d0 * 10 + d1;
    const q0 = Math.floor(quotient / 10);
    const q1 = quotient % 10;
    const rem0 = firstTwo - q0 * divisor;
    const bringDown = rem0 * 10 + d2;
    const workRows = buildDivisionWorkRows([d0, d1, d2], divisor, [1, 2], [q0, q1]);

    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'division',
      stageLabel: getTowerWingLabelForTier(tier),
      promptLabel: 'Big long division! Divide, subtract & bring down!',
      expression: `${dividend} ÷ ${divisor} = ?`,
      choices: [String(quotient), String(quotient + 3), String(Math.max(10, quotient - 2))],
      correctIndex: 0,
      inputMode: 'stacked',
      correctAnswer: String(quotient),
      stacked: {
        operator: '÷',
        top: dividend,
        bottom: divisor,
        answer: quotient,
        columns: 3,
        topDigits: [d0, d1, d2],
        bottomDigits: [divisor],
        answerDigits: [q0, q1],
        answerColumns: [1, 2],
        carryColumns: [],
        expectedCarries: {},
        workRows,
      },
      hintText: `${divisor} is bigger than ${d0}, so divide ${firstTwo} ÷ ${divisor} = ${q0} (left over ${rem0}). Bring down ${d2} → ${bringDown} ÷ ${divisor} = ${q1}. Quotient: ${quotient}!`,
      hintVisual: {
        type: 'steps',
        step1: `${firstTwo} ÷ ${divisor} = ${q0} (rem ${rem0}) → bring down ${d2} = ${bringDown}`,
        step2: `${bringDown} ÷ ${divisor} = ${q1}  →  ${quotient}`,
        accent: 0x00897b,
      },
    };
  }

  // 3-digit dividend with 3-digit quotient
  const divisor = randInt(2, 6);
  const maxQ = Math.min(299, Math.floor(999 / divisor));
  const quotient = randInt(102, Math.max(105, maxQ));
  const dividend = divisor * quotient;
  const d0 = Math.floor(dividend / 100);
  const d1 = Math.floor((dividend % 100) / 10);
  const d2 = dividend % 10;
  const q0 = Math.floor(quotient / 100);
  const q1 = Math.floor((quotient % 100) / 10);
  const q2 = quotient % 10;
  const rem0 = d0 - q0 * divisor;
  const midVal = rem0 * 10 + d1;
  const rem1 = midVal - q1 * divisor;
  const lastVal = rem1 * 10 + d2;
  const workRows = buildDivisionWorkRows([d0, d1, d2], divisor, [0, 1, 2], [q0, q1, q2]);

  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'division',
    stageLabel: getTowerWingLabelForTier(tier),
    promptLabel: 'Master long division! Divide, subtract & bring down!',
    expression: `${dividend} ÷ ${divisor} = ?`,
    choices: [String(quotient), String(quotient + 10), String(Math.max(100, quotient - 10))],
    correctIndex: 0,
    inputMode: 'stacked',
    correctAnswer: String(quotient),
    stacked: {
      operator: '÷',
      top: dividend,
      bottom: divisor,
      answer: quotient,
      columns: 3,
      topDigits: [d0, d1, d2],
      bottomDigits: [divisor],
      answerDigits: [q0, q1, q2],
      answerColumns: [0, 1, 2],
      carryColumns: [],
      expectedCarries: {},
      workRows,
    },
    hintText: `Divide left to right! ${d0}÷${divisor}=${q0} (rem ${rem0}), ${midVal}÷${divisor}=${q1} (rem ${rem1}), ${lastVal}÷${divisor}=${q2}. Quotient: ${quotient}!`,
    hintVisual: {
      type: 'steps',
      step1: `${d0}÷${divisor}=${q0} (rem ${rem0}) · ${midVal}÷${divisor}=${q1} (rem ${rem1})`,
      step2: `${lastVal} ÷ ${divisor} = ${q2}  →  ${quotient}`,
      accent: 0x00897b,
    },
  };
}

/**
 * US Common Core K–G2 Shapes & Geometry:
 * US Common Core K–G5 Geometry & Shapes:
 * - Tier 1 (K / Squire): Identify basic 2D shapes from pictures (circle, triangle, square, rectangle, star, oval), count sides & corners
 * - Tier 2 (G1 / Squire–Knight): Identify pentagon, hexagon, rhombus (diamond), trapezoid, oval, star from pictures; count sides/corners; halves & quarters
 * - Tier 3 (G2 / Knight): Identify octagon, hexagon, pentagon, quadrilateral from pictures; compare shapes; vertices; thirds
 * - Tier 4 (G3–G4 / Knight–Champion): Visual perimeter of squares/rectangles/triangles/polygons, lines of symmetry, right angles & parallel sides
 * - Tier 5 (G5 / Champion): Multi-shape perimeter & missing side length, symmetry lines of regular polygons, polygon angle/side properties
 */
function generateShapesProblem(tier: number): MathProblem {
  interface ShapeQ {
    prompt: string;
    expr: string;
    correct: string;
    bad: [string, string];
    hint: string;
    step1: string;
    step2: string;
    visualShape?: ShapeDiagramSpec;
  }

  const bankTier1: ShapeQ[] = [
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Circle',
      bad: ['Square', 'Triangle'],
      hint: 'A circle is smooth and round all the way around with 0 corners!',
      step1: 'Smooth & round',
      step2: 'That is a Circle!',
      visualShape: { kind: 'circle', fillColor: 0x4fc3f7 },
    },
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Triangle',
      bad: ['Square', 'Circle'],
      hint: 'Count the sides: 1, 2, 3! Tri means 3 — it is a Triangle!',
      step1: '3 straight sides & 3 corners',
      step2: 'That is a Triangle!',
      visualShape: { kind: 'triangle', fillColor: 0xffb74d, highlightCorners: true },
    },
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Square',
      bad: ['Triangle', 'Oval'],
      hint: 'A square has 4 EQUAL straight sides and 4 square corners!',
      step1: '4 equal straight sides',
      step2: 'That is a Square!',
      visualShape: { kind: 'square', fillColor: 0x81c784, highlightCorners: true },
    },
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Rectangle',
      bad: ['Circle', 'Triangle'],
      hint: 'A rectangle is longer like a door — 2 long sides and 2 short sides!',
      step1: '4 sides: 2 long & 2 short',
      step2: 'That is a Rectangle!',
      visualShape: { kind: 'rectangle', fillColor: 0xba68c8, highlightCorners: true },
    },
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Star',
      bad: ['Circle', 'Square'],
      hint: 'Count the 5 shiny points — just like a starry gem, it is a Star!',
      step1: '5 pointy tips',
      step2: 'That is a Star!',
      visualShape: { kind: 'star', fillColor: 0xffd54f },
    },
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Oval',
      bad: ['Square', 'Triangle'],
      hint: 'An oval is stretched like an egg — smooth and round with 0 corners!',
      step1: 'Stretched round shape',
      step2: 'That is an Oval!',
      visualShape: { kind: 'oval', fillColor: 0xf06292 },
    },
    {
      prompt: 'Count the straight sides!',
      expr: 'How many sides?',
      correct: '3',
      bad: ['4', '5'],
      hint: 'Tri means 3! Trace the 3 straight sides of the triangle.',
      step1: 'Triangle = 3 sides',
      step2: 'Count: 1, 2, 3!',
      visualShape: { kind: 'triangle', fillColor: 0xff8a65, highlightCorners: true },
    },
    {
      prompt: 'Count the corners!',
      expr: 'How many corners?',
      correct: '4',
      bad: ['3', '5'],
      hint: 'Count the little corner dots around the square: 1, 2, 3, 4!',
      step1: 'Square = 4 corners',
      step2: 'Count: 1, 2, 3, 4!',
      visualShape: { kind: 'square', fillColor: 0x4dd0e1, highlightCorners: true },
    },
    {
      prompt: 'Look at the corners!',
      expr: 'How many corners?',
      correct: '0',
      bad: ['1', '4'],
      hint: 'A circle is smooth all the way around — zero pointy corners!',
      step1: 'Circle = smooth & round',
      step2: '0 corners!',
      visualShape: { kind: 'circle', fillColor: 0xaed581 },
    },
  ];

  const bankTier2: ShapeQ[] = [
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Pentagon',
      bad: ['Hexagon', 'Square'],
      hint: 'Count the sides: 1, 2, 3, 4, 5! Penta means 5 — it is a Pentagon!',
      step1: '5 straight sides',
      step2: 'Penta = 5 → Pentagon!',
      visualShape: { kind: 'pentagon', fillColor: 0xffb74d, highlightCorners: true },
    },
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Hexagon',
      bad: ['Pentagon', 'Octagon'],
      hint: 'Count the sides like a honeycomb cell: 6 sides = Hexagon!',
      step1: '6 straight sides',
      step2: 'Hexa = 6 → Hexagon!',
      visualShape: { kind: 'hexagon', fillColor: 0x4dd0e1, highlightCorners: true },
    },
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Diamond',
      bad: ['Triangle', 'Circle'],
      hint: 'A diamond (rhombus) has 4 equal slanted sides like a kite gem!',
      step1: '4 equal slanted sides',
      step2: 'Diamond (Rhombus)!',
      visualShape: { kind: 'rhombus', fillColor: 0xf06292, highlightCorners: true },
    },
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Trapezoid',
      bad: ['Triangle', 'Hexagon'],
      hint: 'A trapezoid has 4 sides with a flat top and a wider flat bottom!',
      step1: '4 sides, 1 parallel pair',
      step2: 'That is a Trapezoid!',
      visualShape: { kind: 'trapezoid', fillColor: 0x9575cd, highlightCorners: true },
    },
    {
      prompt: 'Count the straight sides!',
      expr: 'How many sides?',
      correct: '5',
      bad: ['4', '6'],
      hint: 'A pentagon is shaped like a little house — count 5 sides!',
      step1: 'Penta = 5',
      step2: 'Pentagon has 5 sides!',
      visualShape: { kind: 'pentagon', fillColor: 0x81c784, highlightCorners: true },
    },
    {
      prompt: 'Count the straight sides!',
      expr: 'How many sides?',
      correct: '6',
      bad: ['5', '8'],
      hint: 'Think of a honeycomb cell — a hexagon has 6 sides!',
      step1: 'Hexa = 6',
      step2: 'Hexagon has 6 sides!',
      visualShape: { kind: 'hexagon', fillColor: 0xffd54f, highlightCorners: true },
    },
    {
      prompt: '3D shape detective!',
      expr: 'Flat faces on a cube?',
      correct: '6',
      bad: ['4', '8'],
      hint: 'A cube is like a number die (1 to 6) — it has 6 square faces!',
      step1: 'Like a 6-sided die',
      step2: 'Cube = 6 flat faces!',
    },
    {
      prompt: 'Equal shares!',
      expr: 'Cut a pie in QUARTERS = ? slices',
      correct: '4',
      bad: ['2', '3'],
      hint: 'Quarters (fourths) means splitting 1 whole into 4 equal pieces!',
      step1: 'Quarters = fourths',
      step2: '4 equal slices!',
    },
  ];

  const bankTier3: ShapeQ[] = [
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Octagon',
      bad: ['Hexagon', 'Pentagon'],
      hint: 'Just like an octopus has 8 arms, a stop-sign shape has 8 sides: Octagon!',
      step1: '8 straight sides',
      step2: 'Octo = 8 → Octagon!',
      visualShape: { kind: 'octagon', fillColor: 0xef5350, highlightCorners: true },
    },
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Rhombus',
      bad: ['Pentagon', 'Trapezoid'],
      hint: 'A rhombus (diamond) is a quadrilateral with 4 equal sides!',
      step1: '4 equal slanted sides',
      step2: 'That is a Rhombus!',
      visualShape: { kind: 'rhombus', fillColor: 0x4fc3f7, highlightCorners: true },
    },
    {
      prompt: 'Look at the picture! Name the shape:',
      expr: '',
      correct: 'Hexagon',
      bad: ['Octagon', 'Pentagon'],
      hint: 'Count the corners carefully: 1, 2, 3, 4, 5, 6 — Hexagon!',
      step1: '6 sides & 6 vertices',
      step2: 'Hexa = 6 → Hexagon!',
      visualShape: { kind: 'hexagon', fillColor: 0x66bb6a, highlightCorners: true },
    },
    {
      prompt: 'Polygon detective!',
      expr: 'How many sides?',
      correct: '8',
      bad: ['6', '10'],
      hint: 'Count around the stop-sign octagon: 8 straight sides!',
      step1: 'Octo = 8 (like octopus)',
      step2: 'Octagon = 8 sides!',
      visualShape: { kind: 'octagon', fillColor: 0xffa726, highlightCorners: true },
    },
    {
      prompt: 'Shape families!',
      expr: 'Which is a quadrilateral?',
      correct: 'Rectangle',
      bad: ['Triangle', 'Pentagon'],
      hint: 'Quad means 4! Any 4-sided shape (square, rectangle, trapezoid) is a quadrilateral.',
      step1: 'Quad = 4 sides',
      step2: 'Rectangle has 4 sides!',
      visualShape: { kind: 'rectangle', fillColor: 0xba68c8, highlightCorners: true },
    },
    {
      prompt: 'Compare the shapes!',
      expr: 'Hexagon vs Pentagon: how many more sides?',
      correct: '1',
      bad: ['2', '3'],
      hint: 'A hexagon has 6 sides and a pentagon has 5 sides: 6 − 5 = 1 more side!',
      step1: 'Hexagon = 6, Pentagon = 5',
      step2: '6 − 5 = 1 more side!',
      visualShape: { kind: 'hexagon', fillColor: 0x4dd0e1, highlightCorners: true },
    },
    {
      prompt: 'Count the vertices!',
      expr: 'How many vertices (corners)?',
      correct: '6',
      bad: ['5', '8'],
      hint: 'A vertex is a corner! A hexagon has 6 sides and 6 vertices.',
      step1: 'Sides = vertices',
      step2: 'Hexagon has 6 corners!',
      visualShape: { kind: 'hexagon', fillColor: 0xffd54f, highlightCorners: true },
    },
  ];

  if (tier <= 1) {
    const q = pickOne(bankTier1);
    const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'shapes',
      inputMode: 'choice',
      promptLabel: q.prompt,
      expression: q.expr,
      choices,
      correctIndex,
      hintText: q.hint,
      hintVisual: { type: 'steps', step1: q.step1, step2: q.step2, accent: 0x00acc1 },
      visualShape: q.visualShape,
    };
  }

  if (tier === 2) {
    const q = pickOne(bankTier2);
    const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'shapes',
      inputMode: 'choice',
      promptLabel: q.prompt,
      expression: q.expr,
      choices,
      correctIndex,
      hintText: q.hint,
      hintVisual: { type: 'steps', step1: q.step1, step2: q.step2, accent: 0x00acc1 },
      visualShape: q.visualShape,
    };
  }

  if (tier === 3) {
    const q = pickOne(bankTier3);
    const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'shapes',
      inputMode: 'choice',
      promptLabel: q.prompt,
      expression: q.expr,
      choices,
      correctIndex,
      hintText: q.hint,
      hintVisual: { type: 'steps', step1: q.step1, step2: q.step2, accent: 0x00acc1 },
      visualShape: q.visualShape,
    };
  }

  if (tier === 4) {
    // Tier 4 (G3-G4 / Knight-Champion): Visual perimeter, symmetry lines, & shape properties
    const roll = Math.random();
    if (roll < 0.45) {
      // Dynamic visual perimeter of square, rectangle, or equilateral triangle
      const pickShape = randInt(0, 2);
      const unit = pickOne(['cm', 'in']);
      if (pickShape === 0) {
        const s = randInt(3, 9);
        const p = s * 4;
        const { choices, correctIndex } = shuffleWithCorrect(
          `${p} ${unit}`,
          [`${p + s} ${unit}`, `${Math.max(4, p - s)} ${unit}`],
        );
        return {
          id: `p_${++problemCounter}`,
          tier,
          skill: 'shapes',
          inputMode: 'choice',
          promptLabel: 'Find the perimeter around the square!',
          expression: 'Perimeter = ?',
          choices,
          correctIndex,
          hintText: `Add all 4 equal sides: ${s} + ${s} + ${s} + ${s} = ${p} ${unit}!`,
          hintVisual: { type: 'steps', step1: `4 equal sides of ${s} ${unit}`, step2: `4 × ${s} = ${p} ${unit}`, accent: 0x00acc1 },
          visualShape: {
            kind: 'square',
            fillColor: 0x81c784,
            sideLabels: [`${s} ${unit}`, `${s} ${unit}`, `${s} ${unit}`, `${s} ${unit}`],
          },
        };
      }
      if (pickShape === 1) {
        const wSide = randInt(5, 10);
        const hSide = randInt(2, wSide - 2);
        const p = 2 * (wSide + hSide);
        const { choices, correctIndex } = shuffleWithCorrect(
          `${p} ${unit}`,
          [`${wSide + hSide} ${unit}`, `${p + 4} ${unit}`],
        );
        return {
          id: `p_${++problemCounter}`,
          tier,
          skill: 'shapes',
          inputMode: 'choice',
          promptLabel: 'Find the perimeter of the rectangle!',
          expression: 'Perimeter = ?',
          choices,
          correctIndex,
          hintText: `Add all 4 sides: ${wSide} + ${hSide} + ${wSide} + ${hSide} = ${p} ${unit}!`,
          hintVisual: {
            type: 'steps',
            step1: `${wSide} + ${hSide} = ${wSide + hSide}`,
            step2: `Double it: ${wSide + hSide} × 2 = ${p} ${unit}`,
            accent: 0x00acc1,
          },
          visualShape: {
            kind: 'rectangle',
            fillColor: 0x4fc3f7,
            sideLabels: [`${wSide} ${unit}`, `${hSide} ${unit}`, `${wSide} ${unit}`, `${hSide} ${unit}`],
          },
        };
      }
      const s = randInt(4, 11);
      const p = s * 3;
      const { choices, correctIndex } = shuffleWithCorrect(
        `${p} ${unit}`,
        [`${p + s} ${unit}`, `${s * 2} ${unit}`],
      );
      return {
        id: `p_${++problemCounter}`,
        tier,
        skill: 'shapes',
        inputMode: 'choice',
        promptLabel: 'Find the perimeter of the triangle!',
        expression: 'Perimeter = ?',
        choices,
        correctIndex,
        hintText: `Add all 3 sides: ${s} + ${s} + ${s} = ${p} ${unit}!`,
        hintVisual: { type: 'steps', step1: `3 equal sides of ${s} ${unit}`, step2: `3 × ${s} = ${p} ${unit}`, accent: 0x00acc1 },
        visualShape: {
          kind: 'triangle',
          fillColor: 0xffb74d,
          sideLabels: [`${s} ${unit}`, `${s} ${unit}`, `${s} ${unit}`],
        },
      };
    }

    const bankTier4: ShapeQ[] = [
      {
        prompt: 'Lines of symmetry!',
        expr: 'How many symmetry lines?',
        correct: '4',
        bad: ['2', '6'],
        hint: 'A square folds evenly vertically, horizontally, and across both diagonals = 4 lines!',
        step1: 'Up-down, left-right (2)',
        step2: 'Plus 2 diagonals = 4 lines!',
        visualShape: { kind: 'square', fillColor: 0x81c784, showSymmetryLines: 4 },
      },
      {
        prompt: 'Lines of symmetry!',
        expr: 'How many symmetry lines?',
        correct: '2',
        bad: ['4', '1'],
        hint: 'A non-square rectangle folds evenly down the middle vertically and horizontally = 2 lines!',
        step1: 'Vertical fold + horizontal fold',
        step2: 'Rectangle = 2 symmetry lines!',
        visualShape: { kind: 'rectangle', fillColor: 0xba68c8, showSymmetryLines: 2 },
      },
      {
        prompt: 'Lines of symmetry!',
        expr: 'How many symmetry lines?',
        correct: '3',
        bad: ['1', '6'],
        hint: 'An equal-sided triangle has 1 line of symmetry from each of its 3 corners = 3 lines!',
        step1: '1 fold from each corner',
        step2: 'Equilateral triangle = 3 lines!',
        visualShape: { kind: 'triangle', fillColor: 0xffb74d, showSymmetryLines: 3 },
      },
      {
        prompt: 'Look at the picture! Name the shape:',
        expr: '',
        correct: 'Trapezoid',
        bad: ['Rhombus', 'Hexagon'],
        hint: 'A trapezoid has 4 sides with exactly one pair of parallel sides (top & bottom)!',
        step1: '4 sides, 1 parallel pair',
        step2: 'That is a Trapezoid!',
        visualShape: { kind: 'trapezoid', fillColor: 0x4dd0e1, highlightCorners: true },
      },
      {
        prompt: 'Right-angle detective!',
        expr: 'Right angles (90°) in a rectangle?',
        correct: '4',
        bad: ['2', '3'],
        hint: 'Every corner of a rectangle is a crisp 90° square corner — 4 right angles!',
        step1: 'Every corner is 90°',
        step2: 'Rectangle = 4 right angles!',
        visualShape: { kind: 'rectangle', fillColor: 0xffd54f, highlightCorners: true },
      },
    ];
    const q = pickOne(bankTier4);
    const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'shapes',
      inputMode: 'choice',
      promptLabel: q.prompt,
      expression: q.expr,
      choices,
      correctIndex,
      hintText: q.hint,
      hintVisual: { type: 'steps', step1: q.step1, step2: q.step2, accent: 0x00acc1 },
      visualShape: q.visualShape,
    };
  }

  // Tier 5 (G5 / Champion): Regular polygon perimeter, missing-side perimeter, symmetry of regular polygons, multi-shape properties
  const roll = Math.random();
  if (roll < 0.45) {
    const polyKind = pickOne<'pentagon' | 'hexagon' | 'octagon'>(['pentagon', 'hexagon', 'octagon']);
    const sides = polyKind === 'pentagon' ? 5 : polyKind === 'hexagon' ? 6 : 8;
    const s = randInt(4, 9);
    const p = sides * s;
    const unit = pickOne(['cm', 'm']);
    const { choices, correctIndex } = shuffleWithCorrect(
      `${p} ${unit}`,
      [`${p + s} ${unit}`, `${p - s} ${unit}`],
    );
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'shapes',
      inputMode: 'choice',
      promptLabel: `Regular ${polyKind} perimeter!`,
      expression: `Each side = ${s} ${unit}. Perimeter?`,
      choices,
      correctIndex,
      hintText: `A regular ${polyKind} has ${sides} equal sides: ${sides} × ${s} = ${p} ${unit}!`,
      hintVisual: {
        type: 'steps',
        step1: `${sides} equal sides × ${s} ${unit}`,
        step2: `${sides} × ${s} = ${p} ${unit}`,
        accent: 0x00acc1,
      },
      visualShape: {
        kind: polyKind,
        fillColor: polyKind === 'pentagon' ? 0xffb74d : polyKind === 'hexagon' ? 0x4dd0e1 : 0xef5350,
        caption: `${s} ${unit} each`,
      },
    };
  }

  const bankTier5: ShapeQ[] = [
    {
      prompt: 'Lines of symmetry!',
      expr: 'Symmetry lines on a regular hexagon?',
      correct: '6',
      bad: ['3', '8'],
      hint: 'A regular polygon has as many symmetry lines as sides — a regular hexagon has 6!',
      step1: 'Regular hexagon = 6 sides',
      step2: '6 lines of symmetry!',
      visualShape: { kind: 'hexagon', fillColor: 0x4dd0e1, showSymmetryLines: 6 },
    },
    {
      prompt: 'Lines of symmetry!',
      expr: 'Symmetry lines on a regular pentagon?',
      correct: '5',
      bad: ['4', '10'],
      hint: 'A regular pentagon has 5 equal sides and 5 lines of symmetry!',
      step1: 'Regular pentagon = 5 sides',
      step2: '5 lines of symmetry!',
      visualShape: { kind: 'pentagon', fillColor: 0xffb74d, showSymmetryLines: 5 },
    },
    {
      prompt: 'Find the missing side!',
      expr: 'Perimeter = 24 cm, length = 8 cm. Width?',
      correct: '4 cm',
      bad: ['8 cm', '6 cm'],
      hint: 'Two lengths = 8 + 8 = 16 cm. Remaining 24 − 16 = 8 cm for two widths → 8 ÷ 2 = 4 cm!',
      step1: '24 − (8 + 8) = 8 cm left',
      step2: 'Width = 8 ÷ 2 = 4 cm!',
      visualShape: { kind: 'rectangle', fillColor: 0x81c784, sideLabels: ['8 cm', '?', '8 cm', '?'] },
    },
    {
      prompt: 'Multi-shape property!',
      expr: 'Total sides on 1 hexagon + 1 pentagon?',
      correct: '11',
      bad: ['10', '12'],
      hint: 'A hexagon has 6 sides and a pentagon has 5 sides: 6 + 5 = 11 sides!',
      step1: 'Hexagon (6) + Pentagon (5)',
      step2: '6 + 5 = 11 sides!',
      visualShape: { kind: 'hexagon', fillColor: 0xba68c8, highlightCorners: true },
    },
    {
      prompt: 'Multi-shape property!',
      expr: 'Total corners on 2 octagons?',
      correct: '16',
      bad: ['12', '14'],
      hint: 'Each octagon has 8 corners: 2 × 8 = 16 corners!',
      step1: '1 octagon = 8 corners',
      step2: '2 × 8 = 16 corners!',
      visualShape: { kind: 'octagon', fillColor: 0xef5350, highlightCorners: true },
    },
  ];
  const q = pickOne(bankTier5);
  const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'shapes',
    inputMode: 'choice',
    promptLabel: q.prompt,
    expression: q.expr,
    choices,
    correctIndex,
    hintText: q.hint,
    hintVisual: { type: 'steps', step1: q.step1, step2: q.step2, accent: 0x00acc1 },
    visualShape: q.visualShape,
  };
}

/**
 * US Common Core K–G5 Measurement & Time:
 * - Tier 1 (K / Squire): Compare bar lengths (longest/shortest), read simple ruler lengths (in/cm), weight comparisons
 * - Tier 2 (G1 / Squire–Knight): Tell time on analog clock (hour & half-hour), read rulers up to 12, add lengths
 * - Tier 3 (G2 / Knight): Analog clock to 5-min / quarter-hour, elapsed time, core conversions (1 ft = 12 in, 1 m = 100 cm, 1 hr = 60 min, 1 yd = 3 ft)
 * - Tier 4 (G3–G4 / Knight–Champion): Scaled unit conversions (2 m = ? cm, 3 ft = ? in, 1 kg = 1000 g, 1 L = 1000 mL, 1 lb = 16 oz), elapsed time across the hour with clock
 * - Tier 5 (G5 / Champion): Multi-step conversions (2.5 m = ? cm, 2 hr 15 min = ? min, 36 in = ? ft), elapsed time & mixed-unit comparisons
 */
function generateMeasurementProblem(tier: number): MathProblem {
  const fmtClock = (hr: number, min: number): string => `${hr}:${min < 10 ? '0' : ''}${min}`;

  if (tier <= 1) {
    const roll = Math.random();
    if (roll < 0.42) {
      // Visual wooden ruler reading (2..8 in or cm)
      const len = randInt(2, 8);
      const unit = pickOne<'in' | 'cm'>(['in', 'cm']);
      const itemLabel = pickOne(['Crayon', 'Ribbon', 'Feather', 'Pencil']);
      const itemColor = pickOne([0xef5350, 0x42a5f5, 0xffa726, 0xab47bc]);
      const { choices, correctIndex } = shuffleWithCorrect(
        `${len} ${unit}`,
        [`${len + 1} ${unit}`, `${Math.max(1, len - 1)} ${unit}`],
      );
      return {
        id: `p_${++problemCounter}`,
        tier,
        skill: 'measurement',
        inputMode: 'choice',
        promptLabel: `Read the ruler! How long is the ${itemLabel.toLowerCase()}?`,
        expression: '',
        choices,
        correctIndex,
        hintText: `Line up the left end at 0 and look at the number at the right end: ${len} ${unit}!`,
        hintVisual: { type: 'steps', step1: 'Start at 0 on the ruler', step2: `End lines up with ${len} ${unit}!`, accent: 0x00897b },
        visualMeasurement: { kind: 'ruler', length: len, maxTick: 10, unit, itemLabel, itemColor },
      };
    }
    if (roll < 0.78) {
      // Visual compare bars (longest or shortest)
      const askLongest = Math.random() < 0.5;
      const vals = [randInt(2, 4), randInt(5, 7), randInt(8, 10)];
      // Shuffle labels A, B, C
      const order = [0, 1, 2];
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      const colors = [0xef5350, 0x42a5f5, 0x66bb6a];
      const names = ['Red', 'Blue', 'Green'];
      const unit = pickOne(['in', 'cm']);
      const bars = order.map((vIdx, idx) => ({
        label: names[idx],
        value: vals[vIdx],
        color: colors[idx],
      }));
      const target = askLongest
        ? bars.reduce((a, b) => (b.value > a.value ? b : a))
        : bars.reduce((a, b) => (b.value < a.value ? b : a));
      const others = bars.filter((b) => b.label !== target.label).map((b) => `${b.label} (${b.value} ${unit})`);
      const { choices, correctIndex } = shuffleWithCorrect(`${target.label} (${target.value} ${unit})`, others);
      return {
        id: `p_${++problemCounter}`,
        tier,
        skill: 'measurement',
        inputMode: 'choice',
        promptLabel: askLongest ? 'Which ribbon is LONGEST?' : 'Which ribbon is SHORTEST?',
        expression: '',
        choices,
        correctIndex,
        hintText: `Compare the bars! ${target.label} is ${target.value} ${unit}, which is the ${askLongest ? 'longest' : 'shortest'}!`,
        hintVisual: {
          type: 'steps',
          step1: `Compare ${bars.map((b) => b.value).join(', ')} ${unit}`,
          step2: `${target.label} (${target.value} ${unit}) is ${askLongest ? 'longest' : 'shortest'}!`,
          accent: 0x00897b,
        },
        visualMeasurement: { kind: 'compare_bars', bars, unit },
      };
    }
    const a = randInt(5, 9);
    const b = randInt(2, a - 1);
    const ans = a - b;
    const { choices, correctIndex } = shuffleWithCorrect(`${ans} in`, [`${ans + 1} in`, `${Math.max(1, ans - 1)} in`]);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'measurement',
      inputMode: 'choice',
      promptLabel: 'Compare the ruler lengths!',
      expression: `${a} in vs ${b} in: how much longer?`,
      choices,
      correctIndex,
      hintText: `Subtract the shorter length from the longer one: ${a} − ${b} = ${ans} in!`,
      hintVisual: { type: 'subtraction', total: a, takeAway: b },
    };
  }

  if (tier === 2) {
    const roll = Math.random();
    if (roll < 0.45) {
      // Visual analog clock telling time to the hour or half-hour
      const hr = randInt(1, 12);
      const min = Math.random() < 0.5 ? 0 : 30;
      const correct = fmtClock(hr, min);
      const altHr = (hr % 12) + 1;
      const altMin = min === 0 ? 30 : 0;
      const { choices, correctIndex } = shuffleWithCorrect(correct, [fmtClock(altHr, min), fmtClock(hr, altMin)]);
      return {
        id: `p_${++problemCounter}`,
        tier,
        skill: 'measurement',
        inputMode: 'choice',
        promptLabel: 'Look at the clock! What time is it?',
        expression: '',
        choices,
        correctIndex,
        hintText:
          min === 0
            ? `The short hand points to ${hr} and the long hand points straight up to 12 (:00) → ${correct}!`
            : `The short hand is past ${hr} and the long hand points down to 6 (:30) → ${correct}!`,
        hintVisual: {
          type: 'steps',
          step1: `Short hand = hour (${hr})`,
          step2: min === 0 ? `Long hand at 12 = :00 → ${correct}` : `Long hand at 6 = :30 → ${correct}`,
          accent: 0x00897b,
        },
        visualMeasurement: { kind: 'clock', hour: hr, minute: min },
      };
    }
    if (roll < 0.75) {
      // Visual ruler up to 12 cm/in
      const len = randInt(5, 11);
      const unit = pickOne<'in' | 'cm'>(['in', 'cm']);
      const itemLabel = pickOne(['Key', 'Wand', 'Scroll', 'Brush']);
      const { choices, correctIndex } = shuffleWithCorrect(
        `${len} ${unit}`,
        [`${len + 1} ${unit}`, `${len - 1} ${unit}`],
      );
      return {
        id: `p_${++problemCounter}`,
        tier,
        skill: 'measurement',
        inputMode: 'choice',
        promptLabel: `Measure the ${itemLabel.toLowerCase()}!`,
        expression: '',
        choices,
        correctIndex,
        hintText: `Follow the dotted line from the right tip down to the ruler: ${len} ${unit}!`,
        hintVisual: { type: 'steps', step1: 'Aligned at 0', step2: `Right tip is at ${len} ${unit}!`, accent: 0x00897b },
        visualMeasurement: { kind: 'ruler', length: len, maxTick: 12, unit, itemLabel, itemColor: 0x26a69a },
      };
    }
    const a = randInt(5, 11);
    const b = randInt(3, 8);
    const unit = pickOne(['in', 'cm']);
    const ans = a + b;
    const { choices, correctIndex } = shuffleWithCorrect(
      `${ans} ${unit}`,
      [`${ans + 2} ${unit}`, `${Math.max(1, ans - 2)} ${unit}`],
    );
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'measurement',
      inputMode: 'choice',
      promptLabel: 'Total length together!',
      expression: `${a} ${unit} + ${b} ${unit} = ?`,
      choices,
      correctIndex,
      hintText: `Add the two lengths together: ${a} + ${b} = ${ans} ${unit}!`,
      hintVisual: { type: 'addition', a, b },
    };
  }

  if (tier === 3) {
    const roll = Math.random();
    if (roll < 0.42) {
      // Visual analog clock to quarter-hour / 5-minute marks
      const hr = randInt(1, 12);
      const min = pickOne([15, 20, 25, 40, 45, 50]);
      const correct = fmtClock(hr, min);
      const wrongMin1 = (min + 15) % 60;
      const wrongHr = (hr % 12) + 1;
      const { choices, correctIndex } = shuffleWithCorrect(correct, [fmtClock(hr, wrongMin1), fmtClock(wrongHr, min)]);
      return {
        id: `p_${++problemCounter}`,
        tier,
        skill: 'measurement',
        inputMode: 'choice',
        promptLabel: 'Read the castle clock!',
        expression: '',
        choices,
        correctIndex,
        hintText: `Count by 5s around the clock for the minute hand: ${min} minutes past ${hr} → ${correct}!`,
        hintVisual: {
          type: 'steps',
          step1: `Hour hand past ${hr}`,
          step2: `Minute hand at ${min / 5} × 5 = :${min} → ${correct}`,
          accent: 0x00897b,
        },
        visualMeasurement: { kind: 'clock', hour: hr, minute: min },
      };
    }

    const bankTier3 = [
      {
        prompt: 'US length units!',
        expr: '1 ft = ? in',
        correct: '12 in',
        bad: ['10 in', '6 in'],
        hint: 'A standard 1-foot ruler has 12 inches!',
        step1: '1 standard ruler = 1 foot',
        step2: '1 ft = 12 in!',
      },
      {
        prompt: 'Metric length units!',
        expr: '1 m = ? cm',
        correct: '100 cm',
        bad: ['10 cm', '50 cm'],
        hint: 'Centi means 100! There are 100 centimeters in 1 meter.',
        step1: 'Centi = 100',
        step2: '1 m = 100 cm!',
      },
      {
        prompt: 'Time units!',
        expr: '1 hr = ? min',
        correct: '60 min',
        bad: ['30 min', '100 min'],
        hint: 'There are 60 minutes in 1 full hour around the clock!',
        step1: '1 full trip around clock',
        step2: '1 hr = 60 min!',
      },
      {
        prompt: 'US length units!',
        expr: '1 yd = ? ft',
        correct: '3 ft',
        bad: ['2 ft', '12 ft'],
        hint: 'A yardstick is 3 feet long (36 inches)!',
        step1: '1 yardstick = 3 rulers',
        step2: '1 yd = 3 ft!',
      },
      {
        prompt: 'Clock tower elapsed time!',
        expr: '',
        correct: '2:45',
        bad: ['2:35', '3:00'],
        hint: 'Add 30 minutes to 2:15: 15 + 30 = 45, so 2:45!',
        step1: 'Minutes: 15 + 30 = 45',
        step2: 'Time = 2:45!',
        visualMeasurement: { kind: 'clock', hour: 2, minute: 15, sideText: '+ 30 min = ?' } as MeasurementDiagramSpec,
      },
      {
        prompt: 'Count the coins!',
        expr: '2 quarters + 1 dime = ?',
        correct: '60¢',
        bad: ['50¢', '65¢'],
        hint: '2 quarters = 50¢, plus 1 dime (10¢) = 60¢!',
        step1: '2 quarters = 50¢',
        step2: '50¢ + 10¢ = 60¢!',
      },
    ];
    const q = pickOne(bankTier3);
    const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'measurement',
      inputMode: 'choice',
      promptLabel: q.prompt,
      expression: q.expr,
      choices,
      correctIndex,
      hintText: q.hint,
      hintVisual: { type: 'steps', step1: q.step1, step2: q.step2, accent: 0x00897b },
      visualMeasurement: q.visualMeasurement,
    };
  }

  if (tier === 4) {
    const roll = Math.random();
    if (roll < 0.35) {
      // Visual elapsed time crossing the hour
      const startHr = randInt(1, 9);
      const startMin = pickOne([35, 40, 45, 50]);
      const addMin = pickOne([25, 30, 35]);
      const totalMin = startMin + addMin;
      const endHr = ((startHr - 1 + Math.floor(totalMin / 60)) % 12) + 1;
      const endMin = totalMin % 60;
      const correct = fmtClock(endHr, endMin);
      const wrong1 = fmtClock(endHr, (endMin + 10) % 60);
      const wrong2 = fmtClock(startHr, Math.min(55, endMin + 15));
      const { choices, correctIndex } = shuffleWithCorrect(correct, [wrong1, wrong2]);
      const toHour = 60 - startMin;
      const rem = addMin - toHour;
      return {
        id: `p_${++problemCounter}`,
        tier,
        skill: 'measurement',
        inputMode: 'choice',
        promptLabel: 'Elapsed time challenge!',
        expression: '',
        choices,
        correctIndex,
        hintText: `Jump ${toHour} min from ${fmtClock(startHr, startMin)} to ${endHr}:00, then add ${rem} more min → ${correct}!`,
        hintVisual: {
          type: 'steps',
          step1: `${fmtClock(startHr, startMin)} + ${toHour} min = ${endHr}:00`,
          step2: `${endHr}:00 + ${rem} min = ${correct}`,
          accent: 0x00897b,
        },
        visualMeasurement: { kind: 'clock', hour: startHr, minute: startMin, sideText: `+ ${addMin} min = ?` },
      };
    }

    const bankTier4 = [
      {
        prompt: 'Metric mass conversion!',
        expr: '1 kg = ? g',
        correct: '1,000 g',
        bad: ['100 g', '500 g'],
        hint: 'Kilo means 1,000! So 1 kilogram = 1,000 grams.',
        step1: 'Kilo = 1,000',
        step2: '1 kg = 1,000 g!',
      },
      {
        prompt: 'Metric length conversion!',
        expr: '3 m = ? cm',
        correct: '300 cm',
        bad: ['30 cm', '3,000 cm'],
        hint: 'Each meter is 100 cm: 3 × 100 = 300 cm!',
        step1: '1 m = 100 cm',
        step2: '3 × 100 = 300 cm!',
      },
      {
        prompt: 'US length conversion!',
        expr: '3 ft = ? in',
        correct: '36 in',
        bad: ['24 in', '30 in'],
        hint: 'Each foot is 12 inches: 3 × 12 = 36 inches!',
        step1: '1 ft = 12 in',
        step2: '3 × 12 = 36 in!',
      },
      {
        prompt: 'Time conversion!',
        expr: '2 hr = ? min',
        correct: '120 min',
        bad: ['90 min', '100 min'],
        hint: 'Each hour has 60 minutes: 2 × 60 = 120 minutes!',
        step1: '1 hr = 60 min',
        step2: '2 × 60 = 120 min!',
      },
      {
        prompt: 'Metric capacity conversion!',
        expr: '1 L = ? mL',
        correct: '1,000 mL',
        bad: ['100 mL', '500 mL'],
        hint: 'Milli means 1/1,000, so 1 liter holds 1,000 milliliters!',
        step1: 'Milli = 1,000 parts',
        step2: '1 L = 1,000 mL!',
      },
      {
        prompt: 'US weight conversion!',
        expr: '1 lb = ? oz',
        correct: '16 oz',
        bad: ['12 oz', '20 oz'],
        hint: 'There are 16 ounces in 1 pound!',
        step1: 'Standard US weight',
        step2: '1 lb = 16 oz!',
      },
    ];
    const q = pickOne(bankTier4);
    const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'measurement',
      inputMode: 'choice',
      promptLabel: q.prompt,
      expression: q.expr,
      choices,
      correctIndex,
      hintText: q.hint,
      hintVisual: { type: 'steps', step1: q.step1, step2: q.step2, accent: 0x00897b },
    };
  }

  // Tier 5 (G5 / Champion): Multi-step unit conversions, decimal metric conversions, mixed-unit comparisons, elapsed time
  const bankTier5 = [
    {
      prompt: 'Metric decimal conversion!',
      expr: '2.5 m = ? cm',
      correct: '250 cm',
      bad: ['25 cm', '2,500 cm'],
      hint: 'Multiply meters by 100 to get cm: 2.5 × 100 = 250 cm!',
      step1: '1 m = 100 cm',
      step2: '2.5 × 100 = 250 cm!',
    },
    {
      prompt: 'Metric mass conversion!',
      expr: '3.5 kg = ? g',
      correct: '3,500 g',
      bad: ['350 g', '35,000 g'],
      hint: 'Multiply kilograms by 1,000: 3.5 × 1,000 = 3,500 g!',
      step1: '1 kg = 1,000 g',
      step2: '3.5 × 1,000 = 3,500 g!',
    },
    {
      prompt: 'Time conversion!',
      expr: '2 hr 15 min = ? min',
      correct: '135 min',
      bad: ['125 min', '145 min'],
      hint: '2 hours = 120 min, plus 15 min = 135 minutes!',
      step1: '2 hr = 2 × 60 = 120 min',
      step2: '120 + 15 = 135 min!',
    },
    {
      prompt: 'Reverse US conversion!',
      expr: '48 in = ? ft',
      correct: '4 ft',
      bad: ['3 ft', '6 ft'],
      hint: 'Divide inches by 12 to get feet: 48 ÷ 12 = 4 feet!',
      step1: '12 in = 1 ft',
      step2: '48 ÷ 12 = 4 ft!',
    },
    {
      prompt: 'Metric capacity conversion!',
      expr: '2,500 mL = ? L',
      correct: '2.5 L',
      bad: ['25 L', '0.25 L'],
      hint: 'Divide milliliters by 1,000: 2,500 ÷ 1,000 = 2.5 L!',
      step1: '1,000 mL = 1 L',
      step2: '2,500 ÷ 1,000 = 2.5 L!',
    },
    {
      prompt: 'Compare mixed units!',
      expr: '180 cm  ?  2 m',
      correct: '<',
      bad: ['>', '='],
      hint: 'Convert 2 m to cm first: 2 m = 200 cm, and 180 cm < 200 cm!',
      step1: '2 m = 200 cm',
      step2: '180 cm < 200 cm!',
    },
    {
      prompt: 'Elapsed time challenge!',
      expr: '',
      correct: '4:05',
      bad: ['3:55', '4:15'],
      hint: 'From 3:20, add 40 min to reach 4:00, then add 5 more min → 4:05!',
      step1: '3:20 + 40 min = 4:00',
      step2: '4:00 + 5 min = 4:05!',
      visualMeasurement: { kind: 'clock', hour: 3, minute: 20, sideText: '+ 45 min = ?' } as MeasurementDiagramSpec,
    },
  ];
  const q = pickOne(bankTier5);
  const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'measurement',
    inputMode: 'choice',
    promptLabel: q.prompt,
    expression: q.expr,
    choices,
    correctIndex,
    hintText: q.hint,
    hintVisual: { type: 'steps', step1: q.step1, step2: q.step2, accent: 0x00897b },
    visualMeasurement: q.visualMeasurement,
  };
}

/**
 * US Common Core K–G5 Fractions & Decimals:
 * - Tier 1 (K): Halves vs wholes, basic fraction recognition (1/2, 2 halves = 1 whole)
 * - Tier 2 (G1): Halves & quarters (1/2, 1/4, 3/4, comparing halves & quarters)
 * - Tier 3 (G2): Halves, thirds & fourths — equal shares, simple like-denominator sums/differences
 * - Tier 4 (G3–4): Equivalent fractions, comparing same num/denom, like-denom add/sub, intro tenths decimals (0.5 = 1/2)
 * - Tier 5 (G5): Unlike-denominator add/sub, fraction multiplication, multi-digit decimals add/sub/compare & place value
 */
function generateFractionsProblem(tier: number): MathProblem {
  interface FracQ {
    prompt: string;
    expr: string;
    correct: string;
    bad: [string, string];
    hint: string;
    hintVisual: HintVisual;
    allowKeypad?: boolean;
  }

  // Tier 1 (K): Simple halves & wholes conceptual fractions
  if (tier <= 1) {
    const bankK: FracQ[] = [
      {
        prompt: 'Parts of a pie!',
        expr: '1 of 2 equal slices = ?',
        correct: '1/2',
        bad: ['1/4', '2/1'],
        hint: '1 slice out of 2 equal slices is called one half: 1/2!',
        hintVisual: { type: 'fraction', style: 'pie', numerator: 1, denominator: 2, caption: '1 shaded out of 2 = 1/2' },
      },
      {
        prompt: 'Make 1 whole!',
        expr: 'How many halves make 1 whole?',
        correct: '2',
        bad: ['3', '4'],
        hint: 'Put 2 halves together (1/2 + 1/2) to make 1 whole pie!',
        hintVisual: { type: 'fraction', style: 'pie', numerator: 2, denominator: 2, caption: '2 halves = 1 whole!' },
      },
      {
        prompt: 'Compare half vs whole!',
        expr: '1 whole  ?  1/2',
        correct: '>',
        bad: ['<', '='],
        hint: '1 whole pie (2/2) is bigger than half a pie (1/2)!',
        hintVisual: {
          type: 'fraction',
          style: 'pie',
          numerator: 2,
          denominator: 2,
          secondNumerator: 1,
          secondDenominator: 2,
          operator: 'vs',
          caption: '1 whole vs 1/2',
        },
      },
      {
        prompt: 'Add two halves!',
        expr: '1/2 + 1/2 = ?',
        correct: '1 whole',
        bad: ['1/4', '2 wholes'],
        hint: 'Half a bar plus another half fills the whole bar: 1 whole!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 1,
          denominator: 2,
          secondNumerator: 1,
          secondDenominator: 2,
          operator: '+',
          caption: '1/2 + 1/2 = 2/2 = 1 whole',
        },
      },
      {
        prompt: 'Which is bigger?',
        expr: 'Bigger share: 1 whole or 1/2?',
        correct: '1 whole',
        bad: ['1/2', 'Both same'],
        hint: '1 whole has both halves, while 1/2 is only one half!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 2,
          denominator: 2,
          secondNumerator: 1,
          secondDenominator: 2,
          operator: 'vs',
          caption: 'Whole bar > half bar',
        },
      },
    ];
    const q = pickOne(bankK);
    const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'fractions',
      inputMode: 'choice',
      promptLabel: q.prompt,
      expression: q.expr,
      choices,
      correctIndex,
      hintText: q.hint,
      hintVisual: q.hintVisual,
    };
  }

  // Tier 2 (G1): Halves & quarters recognition & comparison
  if (tier === 2) {
    const bankG1: FracQ[] = [
      {
        prompt: 'Parts of a pie!',
        expr: '1 of 4 equal slices = ?',
        correct: '1/4',
        bad: ['1/2', '4/1'],
        hint: '1 slice out of 4 equal slices is one quarter (one fourth): 1/4!',
        hintVisual: { type: 'fraction', style: 'pie', numerator: 1, denominator: 4, caption: '1 shaded of 4 = 1/4' },
      },
      {
        prompt: 'Parts of a pie!',
        expr: '3 of 4 equal slices = ?',
        correct: '3/4',
        bad: ['1/4', '4/3'],
        hint: '3 shaded slices out of 4 equal slices is 3/4!',
        hintVisual: { type: 'fraction', style: 'pie', numerator: 3, denominator: 4, caption: '3 shaded of 4 = 3/4' },
      },
      {
        prompt: 'Compare halves & quarters!',
        expr: '1/2  ?  1/4',
        correct: '>',
        bad: ['<', '='],
        hint: 'Cutting a pie into 2 slices makes BIGGER pieces than cutting it into 4!',
        hintVisual: {
          type: 'fraction',
          style: 'pie',
          numerator: 1,
          denominator: 2,
          secondNumerator: 1,
          secondDenominator: 4,
          operator: 'vs',
          caption: '1/2 is bigger than 1/4!',
        },
      },
      {
        prompt: 'Make 1 whole!',
        expr: 'How many quarters make 1 whole?',
        correct: '4',
        bad: ['2', '3'],
        hint: 'A whole pie cut into quarters (fourths) has 4 equal slices!',
        hintVisual: { type: 'fraction', style: 'pie', numerator: 4, denominator: 4, caption: '4 quarters = 1 whole!' },
      },
      {
        prompt: 'Equal shares!',
        expr: '2 quarters (2/4) equals?',
        correct: '1/2',
        bad: ['1/4', '3/4'],
        hint: '2 out of 4 slices covers the exact same half of the pie as 1/2!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 2,
          denominator: 4,
          secondNumerator: 1,
          secondDenominator: 2,
          operator: '=',
          caption: '2/4 and 1/2 match!',
        },
      },
      {
        prompt: 'Add quarters!',
        expr: '1/4 + 1/4 = ?',
        correct: '2/4',
        bad: ['2/8', '3/4'],
        hint: '1 quarter plus 1 quarter makes 2 quarters (2/4)!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 1,
          denominator: 4,
          secondNumerator: 1,
          secondDenominator: 4,
          operator: '+',
          caption: '1/4 + 1/4 = 2/4',
        },
      },
    ];
    const q = pickOne(bankG1);
    const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'fractions',
      inputMode: 'choice',
      promptLabel: q.prompt,
      expression: q.expr,
      choices,
      correctIndex,
      hintText: q.hint,
      hintVisual: q.hintVisual,
    };
  }

  // Tier 3 (G2): Halves, thirds, fourths — recognition, comparison & simple like-denom add/sub
  if (tier === 3) {
    const bankG2: FracQ[] = [
      {
        prompt: 'Parts of a bar!',
        expr: '2 of 3 equal parts = ?',
        correct: '2/3',
        bad: ['1/3', '3/2'],
        hint: '2 shaded parts out of 3 equal parts is two thirds: 2/3!',
        hintVisual: { type: 'fraction', style: 'bar', numerator: 2, denominator: 3, caption: '2 shaded of 3 = 2/3' },
      },
      {
        prompt: 'Add thirds!',
        expr: '1/3 + 1/3 = ?',
        correct: '2/3',
        bad: ['2/6', '3/3'],
        hint: 'Keep 3 on the bottom and add the tops: 1 + 1 = 2 → 2/3!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 1,
          denominator: 3,
          secondNumerator: 1,
          secondDenominator: 3,
          operator: '+',
          caption: '1/3 + 1/3 = 2/3',
        },
      },
      {
        prompt: 'Add quarters!',
        expr: '1/4 + 2/4 = ?',
        correct: '3/4',
        bad: ['3/8', '2/4'],
        hint: 'Keep 4 on the bottom and add the tops: 1 + 2 = 3 → 3/4!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 1,
          denominator: 4,
          secondNumerator: 2,
          secondDenominator: 4,
          operator: '+',
          caption: '1/4 + 2/4 = 3/4',
        },
      },
      {
        prompt: 'Subtract quarters!',
        expr: '3/4 − 1/4 = ?',
        correct: '2/4',
        bad: ['1/4', '2/0'],
        hint: 'Start with 3 quarters and take away 1 quarter: 3 − 1 = 2 quarters (2/4)!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 3,
          denominator: 4,
          secondNumerator: 1,
          secondDenominator: 4,
          operator: '−',
          caption: '3/4 − 1/4 = 2/4',
        },
      },
      {
        prompt: 'Compare the fractions!',
        expr: '2/3  ?  1/3',
        correct: '>',
        bad: ['<', '='],
        hint: 'Both bars are cut into thirds — 2 thirds is more than 1 third!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 2,
          denominator: 3,
          secondNumerator: 1,
          secondDenominator: 3,
          operator: 'vs',
          caption: '2/3 > 1/3',
        },
      },
      {
        prompt: 'Equal fractions!',
        expr: '2/4  ?  1/2',
        correct: '=',
        bad: ['<', '>'],
        hint: 'Look at the fraction bars: 2/4 and 1/2 shade the exact same amount!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 2,
          denominator: 4,
          secondNumerator: 1,
          secondDenominator: 2,
          operator: '=',
          caption: '2/4 = 1/2',
        },
      },
      {
        prompt: 'Spot 1 whole!',
        expr: 'Which fraction equals 1 whole?',
        correct: '3/3',
        bad: ['2/3', '1/3'],
        hint: 'When the top and bottom numbers match (3 of 3 parts), you have 1 whole!',
        hintVisual: { type: 'fraction', style: 'pie', numerator: 3, denominator: 3, caption: '3/3 = 1 whole!' },
      },
    ];
    const q = pickOne(bankG2);
    const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'fractions',
      inputMode: 'choice',
      promptLabel: q.prompt,
      expression: q.expr,
      choices,
      correctIndex,
      hintText: q.hint,
      hintVisual: q.hintVisual,
    };
  }

  // Tier 4 (G3–4): Introductory fractions + intro tenths decimals (0.5 = 1/2)
  if (tier === 4) {
    // 35% intro tenths decimals for G4 alignment
    if (Math.random() < 0.35) {
      const bankG4Dec: FracQ[] = [
        {
          prompt: 'Decimal to fraction!',
          expr: '0.5 equals which fraction?',
          correct: '1/2',
          bad: ['1/5', '1/4'],
          hint: '0.5 is 5 tenths (5/10), which is exactly half (1/2)!',
          hintVisual: { type: 'decimal', leftVal: 0.5, leftLabel: '0.5', caption: '5 of 10 tenths = 1/2' },
        },
        {
          prompt: 'Fraction to decimal!',
          expr: '3/10 as a decimal?',
          correct: '0.3',
          bad: ['3.0', '0.03'],
          hint: '3 tenths is written with 3 in the tenths place right after the dot: 0.3!',
          hintVisual: { type: 'decimal', leftVal: 0.3, leftLabel: '0.3', caption: '3 tenths = 0.3' },
        },
        {
          prompt: 'Decimal to fraction!',
          expr: '0.7 as a fraction?',
          correct: '7/10',
          bad: ['7/100', '1/7'],
          hint: '7 in the first spot after the decimal point means 7 tenths: 7/10!',
          hintVisual: { type: 'decimal', leftVal: 0.7, leftLabel: '0.7', caption: '0.7 = 7 tenths = 7/10' },
        },
        {
          prompt: 'Add tenths decimals!',
          expr: '0.4 + 0.3 = ?',
          correct: '0.7',
          bad: ['0.12', '7.0'],
          hint: '4 tenths + 3 tenths = 7 tenths = 0.7!',
          hintVisual: {
            type: 'decimal',
            leftVal: 0.4,
            leftLabel: '0.4',
            rightVal: 0.3,
            rightLabel: '0.3',
            operator: '+',
            caption: '4 tenths + 3 tenths = 0.7',
          },
        },
        {
          prompt: 'Subtract tenths decimals!',
          expr: '0.9 − 0.4 = ?',
          correct: '0.5',
          bad: ['0.6', '5.0'],
          hint: '9 tenths take away 4 tenths leaves 5 tenths = 0.5!',
          hintVisual: {
            type: 'decimal',
            leftVal: 0.9,
            leftLabel: '0.9',
            rightVal: 0.4,
            rightLabel: '0.4',
            operator: '−',
            caption: '9 tenths − 4 tenths = 0.5',
          },
        },
        {
          prompt: 'Compare tenths!',
          expr: '0.6  ?  0.3',
          correct: '>',
          bad: ['<', '='],
          hint: '6 tenths is greater than 3 tenths, so 0.6 > 0.3!',
          hintVisual: {
            type: 'decimal',
            leftVal: 0.6,
            leftLabel: '0.6',
            rightVal: 0.3,
            rightLabel: '0.3',
            operator: 'vs',
            caption: '6 tenths vs 3 tenths',
          },
        },
      ];
      const q = pickOne(bankG4Dec);
      const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
      return {
        id: `p_${++problemCounter}`,
        tier,
        skill: 'fractions',
        inputMode: 'choice',
        promptLabel: q.prompt,
        expression: q.expr,
        choices,
        correctIndex,
        hintText: q.hint,
        hintVisual: q.hintVisual,
      };
    }

    const bankG34: FracQ[] = [
      {
        prompt: 'Add like fractions!',
        expr: '1/4 + 2/4 = ?',
        correct: '3/4',
        bad: ['3/8', '2/4'],
        hint: 'When the bottoms match, keep 4 on the bottom and add the tops: 1 + 2 = 3!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 1,
          denominator: 4,
          secondNumerator: 2,
          secondDenominator: 4,
          operator: '+',
          caption: '1/4 + 2/4 = 3/4',
        },
      },
      {
        prompt: 'Add like fractions!',
        expr: '2/5 + 2/5 = ?',
        correct: '4/5',
        bad: ['4/10', '3/5'],
        hint: 'Same denominator (5)! Add the numerators: 2 + 2 = 4, giving 4/5.',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 2,
          denominator: 5,
          secondNumerator: 2,
          secondDenominator: 5,
          operator: '+',
          caption: '2/5 + 2/5 = 4/5',
        },
      },
      {
        prompt: 'Subtract like fractions!',
        expr: '5/6 − 2/6 = ?',
        correct: '3/6',
        bad: ['3/0', '2/6'],
        hint: 'Keep 6 on the bottom and subtract the tops: 5 − 2 = 3 → 3/6!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 5,
          denominator: 6,
          secondNumerator: 2,
          secondDenominator: 6,
          operator: '−',
          caption: '5/6 − 2/6 = 3/6',
        },
      },
      {
        prompt: 'Subtract like fractions!',
        expr: '7/8 − 3/8 = ?',
        correct: '4/8',
        bad: ['4/0', '3/8'],
        hint: 'Keep 8 on the bottom and subtract the tops: 7 − 3 = 4 → 4/8!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 7,
          denominator: 8,
          secondNumerator: 3,
          secondDenominator: 8,
          operator: '−',
          caption: '7/8 − 3/8 = 4/8',
        },
      },
      {
        prompt: 'Equivalent fractions!',
        expr: '1/2 = ?/4',
        correct: '2/4',
        bad: ['1/4', '3/4'],
        hint: 'Multiply top and bottom by 2: (1×2)/(2×2) = 2/4!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 1,
          denominator: 2,
          secondNumerator: 2,
          secondDenominator: 4,
          operator: '=',
          caption: '1/2 = 2/4 (same length!)',
        },
      },
      {
        prompt: 'Equivalent fractions!',
        expr: '2/3 = ?/6',
        correct: '4/6',
        bad: ['3/6', '2/6'],
        hint: 'Multiply top and bottom by 2: (2×2)/(3×2) = 4/6!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 2,
          denominator: 3,
          secondNumerator: 4,
          secondDenominator: 6,
          operator: '=',
          caption: '2/3 = 4/6 (same length!)',
        },
      },
      {
        prompt: 'Equivalent fractions!',
        expr: '3/4 = ?/8',
        correct: '6/8',
        bad: ['5/8', '4/8'],
        hint: 'Double both top and bottom: (3×2)/(4×2) = 6/8!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 3,
          denominator: 4,
          secondNumerator: 6,
          secondDenominator: 8,
          operator: '=',
          caption: '3/4 = 6/8',
        },
      },
      {
        prompt: 'Compare the fractions!',
        expr: '3/5  ?  4/5',
        correct: '<',
        bad: ['>', '='],
        hint: 'Same denominator (5)! Compare the tops: 3 is less than 4, so 3/5 < 4/5!',
        hintVisual: {
          type: 'fraction',
          style: 'bar',
          numerator: 3,
          denominator: 5,
          secondNumerator: 4,
          secondDenominator: 5,
          operator: 'vs',
          caption: '3/5 vs 4/5',
        },
      },
      {
        prompt: 'Compare the fractions!',
        expr: '1/3  ?  1/6',
        correct: '>',
        bad: ['<', '='],
        hint: 'Same numerator (1)! Fewer slices means BIGGER pieces: 1/3 > 1/6!',
        hintVisual: {
          type: 'fraction',
          style: 'pie',
          numerator: 1,
          denominator: 3,
          secondNumerator: 1,
          secondDenominator: 6,
          operator: 'vs',
          caption: '1/3 vs 1/6',
        },
      },
      {
        prompt: 'Parts of a whole!',
        expr: '3 of 8 equal slices = ?',
        correct: '3/8',
        bad: ['8/3', '3/5'],
        hint: 'Put the chosen parts (3) on top and the total equal slices (8) on bottom: 3/8!',
        hintVisual: { type: 'fraction', style: 'pie', numerator: 3, denominator: 8, caption: '3 of 8 slices = 3/8' },
      },
    ];
    const q = pickOne(bankG34);
    const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'fractions',
      inputMode: 'choice',
      promptLabel: q.prompt,
      expression: q.expr,
      choices,
      correctIndex,
      hintText: q.hint,
      hintVisual: q.hintVisual,
    };
  }

  // Tier 5 (G5): ~45% Grade 5 Decimals + ~55% Grade 5 Fraction Operations
  if (Math.random() < 0.45) {
    const dec = generateDecimalsProblem(5);
    dec.skill = 'fractions';
    return dec;
  }

  const bankG5: FracQ[] = [
    {
      prompt: 'Add unlike fractions!',
      expr: '1/2 + 1/4 = ?',
      correct: '3/4',
      bad: ['2/6', '2/4'],
      hint: 'Rewrite 1/2 as 2/4 first! Then 2/4 + 1/4 = 3/4.',
      hintVisual: {
        type: 'fraction',
        style: 'bar',
        numerator: 2,
        denominator: 4,
        secondNumerator: 1,
        secondDenominator: 4,
        operator: '+',
        caption: '1/2 = 2/4, so 2/4 + 1/4 = 3/4',
      },
    },
    {
      prompt: 'Add unlike fractions!',
      expr: '1/2 + 3/8 = ?',
      correct: '7/8',
      bad: ['4/10', '5/8'],
      hint: 'Rewrite 1/2 as 4/8! Then 4/8 + 3/8 = 7/8.',
      hintVisual: {
        type: 'fraction',
        style: 'bar',
        numerator: 4,
        denominator: 8,
        secondNumerator: 3,
        secondDenominator: 8,
        operator: '+',
        caption: '1/2 = 4/8, so 4/8 + 3/8 = 7/8',
      },
    },
    {
      prompt: 'Subtract unlike fractions!',
      expr: '3/4 − 1/8 = ?',
      correct: '5/8',
      bad: ['2/4', '4/8'],
      hint: 'Rewrite 3/4 as 6/8! Then 6/8 − 1/8 = 5/8.',
      hintVisual: {
        type: 'fraction',
        style: 'bar',
        numerator: 6,
        denominator: 8,
        secondNumerator: 1,
        secondDenominator: 8,
        operator: '−',
        caption: '3/4 = 6/8, so 6/8 − 1/8 = 5/8',
      },
    },
    {
      prompt: 'Add unlike fractions!',
      expr: '2/3 + 1/6 = ?',
      correct: '5/6',
      bad: ['3/9', '4/6'],
      hint: 'Rewrite 2/3 as 4/6! Then 4/6 + 1/6 = 5/6.',
      hintVisual: {
        type: 'fraction',
        style: 'bar',
        numerator: 4,
        denominator: 6,
        secondNumerator: 1,
        secondDenominator: 6,
        operator: '+',
        caption: '2/3 = 4/6, so 4/6 + 1/6 = 5/6',
      },
    },
    {
      prompt: 'Subtract unlike fractions!',
      expr: '5/6 − 1/3 = ?',
      correct: '3/6',
      bad: ['4/3', '2/6'],
      hint: 'Rewrite 1/3 as 2/6! Then 5/6 − 2/6 = 3/6.',
      hintVisual: {
        type: 'fraction',
        style: 'bar',
        numerator: 5,
        denominator: 6,
        secondNumerator: 2,
        secondDenominator: 6,
        operator: '−',
        caption: '1/3 = 2/6, so 5/6 − 2/6 = 3/6',
      },
    },
    {
      prompt: 'Fraction of a whole!',
      expr: '3/4 of 16 = ?',
      correct: '12',
      bad: ['8', '14'],
      hint: 'First find 1/4 of 16 (16 ÷ 4 = 4), then multiply by 3: 4 × 3 = 12!',
      hintVisual: { type: 'fraction', style: 'bar', numerator: 3, denominator: 4, caption: 'Each 1/4 = 4 → 3 × 4 = 12' },
      allowKeypad: true,
    },
    {
      prompt: 'Fraction of a whole!',
      expr: '2/5 of 25 = ?',
      correct: '10',
      bad: ['5', '15'],
      hint: 'First find 1/5 of 25 (25 ÷ 5 = 5), then multiply by 2: 5 × 2 = 10!',
      hintVisual: { type: 'fraction', style: 'bar', numerator: 2, denominator: 5, caption: 'Each 1/5 = 5 → 2 × 5 = 10' },
      allowKeypad: true,
    },
    {
      prompt: 'Multiply fraction × whole!',
      expr: '3 × 2/5 = ?',
      correct: '6/5',
      bad: ['6/15', '5/5'],
      hint: 'Multiply the whole number by the top only: (3 × 2) / 5 = 6/5!',
      hintVisual: { type: 'steps', step1: 'Top: 3 × 2 = 6', step2: 'Keep bottom 5 → 6/5', accent: 0xe91e63 },
    },
    {
      prompt: 'Multiply two fractions!',
      expr: '1/2 × 1/3 = ?',
      correct: '1/6',
      bad: ['2/5', '1/5'],
      hint: 'Multiply tops together (1×1 = 1) and bottoms together (2×3 = 6) → 1/6!',
      hintVisual: { type: 'fraction', style: 'bar', numerator: 1, denominator: 6, caption: '(1×1)/(2×3) = 1/6' },
    },
    {
      prompt: 'Multiply two fractions!',
      expr: '2/3 × 1/2 = ?',
      correct: '2/6',
      bad: ['3/5', '2/5'],
      hint: 'Multiply tops (2×1 = 2) and bottoms (3×2 = 6) → 2/6!',
      hintVisual: { type: 'fraction', style: 'bar', numerator: 2, denominator: 6, caption: '(2×1)/(3×2) = 2/6' },
    },
  ];

  const q = pickOne(bankG5);
  const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'fractions',
    inputMode: q.allowKeypad ? undefined : 'choice',
    promptLabel: q.prompt,
    expression: q.expr,
    choices,
    correctIndex,
    hintText: q.hint,
    hintVisual: q.hintVisual,
  };
}

/**
 * US Common Core Grade 5 Decimals:
 * - Add & subtract decimals to tenths & hundredths
 * - Compare decimals (< = >)
 * - Multiply & divide decimals by powers of 10
 * - Decimal place value & fraction-to-decimal conversion
 */
function generateDecimalsProblem(tier = 5): MathProblem {
  const variant = randInt(0, 3);

  if (variant === 0) {
    // Add decimals to tenths (e.g. 2.4 + 1.5 = 3.9 or 1.8 + 2.6 = 4.4)
    const aTenths = randInt(12, 48);
    const bTenths = randInt(11, 39);
    const sumTenths = aTenths + bTenths;
    const aStr = (aTenths / 10).toFixed(1);
    const bStr = (bTenths / 10).toFixed(1);
    const ansStr = (sumTenths / 10).toFixed(1);
    const d1 = ((sumTenths + 10) / 10).toFixed(1);
    const d2 = ((Math.max(5, sumTenths - 2)) / 10).toFixed(1);
    const { choices, correctIndex } = shuffleWithCorrect(ansStr, [d1, d2]);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'decimals',
      inputMode: 'choice',
      promptLabel: 'Line up the decimal point & add!',
      expression: `${aStr} + ${bStr} = ?`,
      choices,
      correctIndex,
      hintText: `Add the tenths first, then the ones — keep the decimal point lined up!`,
      hintVisual: {
        type: 'decimal',
        leftVal: aTenths / 10,
        leftLabel: aStr,
        rightVal: bTenths / 10,
        rightLabel: bStr,
        operator: '+',
        caption: `${aTenths} + ${bTenths} = ${sumTenths} tenths = ${ansStr}`,
      },
    };
  }

  if (variant === 1) {
    // Subtract decimals to tenths (e.g. 5.6 - 1.8 = 3.8)
    const aTenths = randInt(35, 85);
    const bTenths = randInt(12, aTenths - 8);
    const diffTenths = aTenths - bTenths;
    const aStr = (aTenths / 10).toFixed(1);
    const bStr = (bTenths / 10).toFixed(1);
    const ansStr = (diffTenths / 10).toFixed(1);
    const d1 = ((diffTenths + 10) / 10).toFixed(1);
    const d2 = ((Math.max(1, diffTenths - 2)) / 10).toFixed(1);
    const { choices, correctIndex } = shuffleWithCorrect(ansStr, [d1, d2]);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'decimals',
      inputMode: 'choice',
      promptLabel: 'Line up the decimal point & subtract!',
      expression: `${aStr} − ${bStr} = ?`,
      choices,
      correctIndex,
      hintText: `Think in tenths: ${aTenths} − ${bTenths} = ${diffTenths} tenths = ${ansStr}!`,
      hintVisual: {
        type: 'decimal',
        leftVal: aTenths / 10,
        leftLabel: aStr,
        rightVal: bTenths / 10,
        rightLabel: bStr,
        operator: '−',
        caption: `${aTenths} − ${bTenths} = ${diffTenths} tenths = ${ansStr}`,
      },
    };
  }

  if (variant === 2) {
    // Compare decimals (< = >)
    const pairs: [string, string, number, string][] = [
      ['0.45', '0.5', 0, '0.5 is 0.50, and 45 hundredths < 50 hundredths!'],
      ['0.8', '0.75', 2, '0.8 is 0.80, and 80 hundredths > 75 hundredths!'],
      ['0.40', '0.4', 1, 'Trailing zeros after a decimal do not change the value: 0.40 = 0.4!'],
      ['1.25', '1.5', 0, '1.5 is 1.50, which is greater than 1.25!'],
      ['2.09', '2.9', 0, '2.09 has 0 tenths, while 2.9 has 9 tenths!'],
      ['3.6', '3.06', 2, '3.6 has 6 tenths (3.60), while 3.06 has 0 tenths!'],
    ];
    const [left, right, correctIndex, hint] = pickOne(pairs);
    return {
      id: `p_${++problemCounter}`,
      tier,
      skill: 'decimals',
      inputMode: 'choice',
      promptLabel: 'Compare the decimals!',
      expression: `${left}  ?  ${right}`,
      choices: ['<', '=', '>'],
      correctIndex,
      hintText: hint,
      hintVisual: {
        type: 'decimal',
        leftVal: Number(left),
        leftLabel: left,
        rightVal: Number(right),
        rightLabel: right,
        operator: 'vs',
        caption: 'Line up tenths & hundredths!',
      },
    };
  }

  // Variant 3: Powers of 10 & decimal place value
  const bank = [
    {
      prompt: 'Shift the decimal point!',
      expr: '3.4 × 10 = ?',
      correct: '34',
      bad: ['3.40', '340'],
      hint: 'Multiplying by 10 shifts the decimal point 1 place to the right: 3.4 → 34!',
      step1: '× 10 shifts decimal 1 right',
      step2: '3.4 → 34!',
      allowKeypad: true,
    },
    {
      prompt: 'Shift the decimal point!',
      expr: '0.75 × 100 = ?',
      correct: '75',
      bad: ['7.5', '750'],
      hint: 'Multiplying by 100 shifts the decimal point 2 places to the right: 0.75 → 75!',
      step1: '× 100 shifts decimal 2 right',
      step2: '0.75 → 75!',
      allowKeypad: true,
    },
    {
      prompt: 'Shift the decimal point!',
      expr: '42 ÷ 10 = ?',
      correct: '4.2',
      bad: ['0.42', '420'],
      hint: 'Dividing by 10 shifts the decimal point 1 place to the left: 42 → 4.2!',
      step1: '÷ 10 shifts decimal 1 left',
      step2: '42 → 4.2!',
      allowKeypad: false,
    },
    {
      prompt: 'Fraction to decimal!',
      expr: '25/100 as a decimal?',
      correct: '0.25',
      bad: ['2.5', '0.025'],
      hint: '25 hundredths is written as 0.25!',
      step1: 'Hundredths = 2 decimal places',
      step2: '25/100 = 0.25!',
      allowKeypad: false,
    },
    {
      prompt: 'Decimal place value!',
      expr: 'Tenths digit in 4.72?',
      correct: '7',
      bad: ['2', '4'],
      hint: 'The first digit right of the decimal point is the tenths place (7)!',
      step1: '4 = ones, 7 = tenths',
      step2: '2 = hundredths → answer: 7',
      allowKeypad: false,
    },
  ];
  const q = pickOne(bank);
  const { choices, correctIndex } = shuffleWithCorrect(q.correct, q.bad);
  return {
    id: `p_${++problemCounter}`,
    tier,
    skill: 'decimals',
    inputMode: q.allowKeypad ? undefined : 'choice',
    promptLabel: q.prompt,
    expression: q.expr,
    choices,
    correctIndex,
    hintText: q.hint,
    hintVisual: { type: 'steps', step1: q.step1, step2: q.step2, accent: 0xe91e63 },
  };
}

/**
 * Generates a problem for a chosen Skill Floor (20 rooms) at the player's adaptive tier (1..5).
 */
function generateSkillProblem(skill: SkillFloorId, room: number, adaptiveTier?: number): MathProblem {
  const tier = adaptiveTier !== undefined ? Math.max(1, Math.min(5, adaptiveTier)) : getSkillTier(room);
  let problem: MathProblem;
  switch (skill) {
    case 'counting':
      problem = generateCountingProblem(tier);
      break;
    case 'shapes':
      problem = generateShapesProblem(tier);
      break;
    case 'measurement':
      problem = generateMeasurementProblem(tier);
      break;
    case 'addition':
      problem = generateAdditionProblem(tier);
      break;
    case 'subtraction':
      problem = generateSubtractionProblem(tier);
      break;
    case 'comparison':
      problem = generateComparisonProblem(tier);
      break;
    case 'multiplication':
      problem = generateMultiplicationProblem(tier);
      break;
    case 'division':
      problem = generateDivisionProblem(tier);
      break;
    case 'fractions':
      problem = generateFractionsProblem(tier);
      break;
    case 'decimals':
      problem = generateDecimalsProblem(tier);
      break;
    case 'factoring':
      problem = generateFactoringProblem(tier, 'factoring');
      break;
    case 'ratios':
      problem = generateRatiosProblem(tier);
      break;
    case 'negatives':
      problem = generateNegativesProblem(tier);
      break;
    case 'pre_algebra':
      problem = generatePreAlgebraProblem(tier);
      break;
    case 'coordinates':
      problem = generateCoordinatesProblem(tier);
      break;
    case 'powers':
      problem = generatePowersProblem(tier);
      break;
  }
  problem.tier = tier;
  problem.stageLabel = getSkillTierLabel(tier);
  return applyInputMode(problem);
}

/**
 * Returns the [minEffectiveTier, maxEffectiveTier] complexity bounds (within 1..5)
 * for a given Grade Level (K–G8) and Difficulty Rank so climbing tower tiers
 * never leaks into higher-grade operations or multi-op comparisons.
 */
function getGradeEffectiveTierRange(
  grade: GradeLevelId,
  difficulty: DifficultyId,
): [number, number] {
  switch (grade) {
    case 0: // Kindergarten: Squire & Knight stay strictly Tier 1 (K); Champion may stretch up to Tier 2 (no 2-digit ops or ×/÷ comparisons)
      return difficulty === 'champion' ? [1, 2] : [1, 1];
    case 1: // Grade 1: Squire 1->2, Knight 2, Champion 2->3
      return difficulty === 'squire' ? [1, 2] : difficulty === 'knight' ? [2, 2] : [2, 3];
    case 2: // Grade 2: Squire 2->3, Knight & Champion stay within Tier 3 (never Tier 4 multiplication!)
      return difficulty === 'squire' ? [2, 3] : [3, 3];
    case 3: // Grade 3: Squire 2->3, Knight 3->4, Champion 4
      return difficulty === 'squire' ? [2, 3] : difficulty === 'knight' ? [3, 4] : [4, 4];
    case 4: // Grade 4: Squire 3->4, Knight 4, Champion 4->5
      return difficulty === 'squire' ? [3, 4] : difficulty === 'knight' ? [4, 4] : [4, 5];
    case 5: // Grade 5: Squire 4->5, Knight & Champion 5
      return difficulty === 'squire' ? [4, 5] : [5, 5];
    case 6: // Grade 6: Squire 1->2, Knight 2->3, Champion 3->4 (for middle-school generators)
      return difficulty === 'squire' ? [1, 2] : difficulty === 'knight' ? [2, 3] : [3, 4];
    case 7: // Grade 7: Squire 2->3, Knight 3->4, Champion 4->5
      return difficulty === 'squire' ? [2, 3] : difficulty === 'knight' ? [3, 4] : [4, 5];
    case 8: // Grade 8: Squire 3->4, Knight 4->5, Champion 5
      return difficulty === 'squire' ? [3, 4] : difficulty === 'knight' ? [4, 5] : [5, 5];
  }
}

/**
 * Returns the [minEffectiveTier, maxEffectiveTier] complexity bounds (within 1..5)
 * for Skill Floors by Difficulty Rank so Squire never leaks into Tier 3–5 problems.
 */
function getSkillEffectiveTierRange(difficulty: DifficultyId): [number, number] {
  if (difficulty === 'squire') return [1, 2];
  if (difficulty === 'knight') return [2, 4];
  return [4, 5];
}

/**
 * Generates a curriculum-accurate math problem for a specific Grade Level (K–G8)
 * and cutesy Difficulty Rank (`squire` = Beginner, `knight` = Intermediate, `champion` = Advanced).
 * Used consistently across Tower Climb, Grade Floors, Speed-Run, and Gargoyle's Practice Nook.
 */
export function generateGradeProblem(
  grade: GradeLevelId,
  difficulty: DifficultyId,
  opts?: {
    room?: number;
    enabledSkills?: SkillFloorId[];
    prefixLabel?: string;
    adaptiveTier?: number;
  },
): MathProblem {
  const gradeInfo = getGradeDef(grade);
  const diffInfo = getDifficultyDef(difficulty);
  const room = opts?.room ?? 1;

  // Map (grade, difficulty, adaptiveTier) -> internal problem complexity tier (1..5),
  // strictly clamped to this grade + rank's curriculum ceiling while keeping
  // problem.tier aligned with the player's visual tower tier (1..10+).
  const towerTier =
    opts?.adaptiveTier !== undefined ? Math.max(1, Math.round(opts.adaptiveTier)) : 1;
  const [minEffectiveTier, maxEffectiveTier] = getGradeEffectiveTierRange(grade, difficulty);
  const adaptiveDelta = Math.floor((towerTier - 1) / 2);
  const effectiveTier = Math.max(
    minEffectiveTier,
    Math.min(maxEffectiveTier, minEffectiveTier + adaptiveDelta),
  );

  // Grade-appropriate curriculum topic pools (K -> G8)
  const gradePools: Record<GradeLevelId, SkillFloorId[]> = {
    0: ['counting', 'addition', 'subtraction', 'comparison', 'shapes', 'measurement'],
    1: ['addition', 'subtraction', 'counting', 'comparison', 'shapes', 'measurement'],
    2: ['addition', 'subtraction', 'comparison', 'counting', 'shapes', 'measurement'],
    3: ['multiplication', 'division', 'fractions', 'addition', 'subtraction', 'comparison', 'shapes', 'measurement'],
    4: ['multiplication', 'division', 'factoring', 'fractions', 'addition', 'subtraction', 'shapes', 'measurement'],
    5: ['fractions', 'decimals', 'multiplication', 'division', 'factoring', 'subtraction', 'shapes', 'measurement'],
    6: ['ratios', 'negatives', 'pre_algebra', 'coordinates', 'fractions', 'decimals'],
    7: ['ratios', 'negatives', 'pre_algebra', 'coordinates', 'shapes'],
    8: ['powers', 'coordinates', 'pre_algebra', 'negatives'],
  };

  let pool = [...gradePools[grade]];
  if (opts?.enabledSkills && opts.enabledSkills.length > 0) {
    const allowed = new Set(opts.enabledSkills);
    // Keep any enabled skills that overlap this grade's pool; if none overlap, use the enabled skills directly
    const filtered = pool.filter(
      (s) => allowed.has(s) || (s === 'decimals' && allowed.has('fractions')),
    );
    pool = filtered.length > 0 ? filtered : [...opts.enabledSkills];
  }

  let problem: MathProblem;
  const pick = pool[(room + randInt(0, pool.length - 1)) % pool.length];
  const stackedChance = difficulty === 'champion' ? 0.5 : 0.35;

  // Grade 6–8 dedicated middle-school generators
  if (grade >= 6) {
    if (pick === 'ratios') {
      problem = generateRatiosProblem(effectiveTier, grade);
    } else if (pick === 'negatives') {
      problem = generateNegativesProblem(effectiveTier, grade);
    } else if (pick === 'pre_algebra') {
      problem = generatePreAlgebraProblem(effectiveTier, grade);
    } else if (pick === 'coordinates') {
      problem = generateCoordinatesProblem(effectiveTier, grade);
    } else if (pick === 'powers') {
      problem = generatePowersProblem(effectiveTier, grade);
    } else if (pick === 'shapes' && grade === 7) {
      problem = generateCircleGeometryProblem(effectiveTier);
    } else {
      problem = generateSkillProblem(pick, room, Math.max(4, effectiveTier));
    }
  } else if (pick === 'addition' && grade >= 2 && difficulty !== 'squire' && Math.random() < stackedChance) {
    // For Grade 2–5 Knight & Champion, weave in stacked long-form arithmetic across +, −, ×, ÷
    const digits = grade >= 5 || (grade === 4 && difficulty === 'champion') ? 3 : 2;
    problem = generateStackedAdditionProblem(digits, effectiveTier);
  } else if (pick === 'subtraction' && grade >= 2 && difficulty !== 'squire' && Math.random() < stackedChance) {
    const digits = grade >= 5 || (grade === 4 && difficulty === 'champion') ? 3 : 2;
    problem = generateStackedSubtractionProblem(digits, effectiveTier);
  } else if (pick === 'multiplication' && grade >= 3 && difficulty !== 'squire' && Math.random() < stackedChance) {
    const variant = grade >= 5 || (grade === 4 && difficulty === 'champion') ? '2x2' : '2x1';
    problem = generateStackedMultiplicationProblem(variant, effectiveTier);
  } else if (pick === 'division' && grade >= 3 && difficulty !== 'squire' && Math.random() < stackedChance) {
    const variant =
      grade >= 5
        ? Math.random() < 0.45
          ? '2d_rem'
          : '3d_exact'
        : grade === 4 && difficulty === 'champion'
          ? Math.random() < 0.4
            ? '2d_rem'
            : '3d_exact'
          : grade === 4
            ? Math.random() < 0.5
              ? '3d_exact'
              : '2d_exact'
            : '2d_exact';
    problem = generateStackedDivisionProblem(variant, effectiveTier);
  } else if (pick === 'subtraction' && grade >= 4 && difficulty === 'champion' && Math.random() < 0.4) {
    problem = generateAcrossZeroSubtractionProblem(effectiveTier);
  } else if (pick === 'fractions' && grade === 5 && Math.random() < 0.45) {
    problem = generateDecimalsProblem(effectiveTier);
  } else {
    problem = generateSkillProblem(pick, room, effectiveTier);
  }

  // Decide input mode from the math complexity tier (effectiveTier), not visual towerTier,
  // so climbing tower realms in K–G2 never forces young learners onto open-ended keypad entry.
  problem.tier = effectiveTier;
  const applied = applyInputMode(problem);
  applied.tier = towerTier;

  // Squire (Beginner) always stays friendly 3-button multiple-choice (or interactive grid plotting!)
  if (
    difficulty === 'squire' &&
    applied.inputMode &&
    applied.inputMode !== 'choice' &&
    applied.inputMode !== 'plot'
  ) {
    applied.inputMode = 'choice';
    applied.stacked = undefined;
  }

  applied.stageLabel = opts?.prefixLabel
    ? `${opts.prefixLabel} · ${gradeInfo.label} · ${diffInfo.shortLabel}`
    : `${gradeInfo.label} · ${diffInfo.shortLabel}`;
  return applied;
}

/**
 * Generates a single-skill math problem for Skill Floors structured by
 * Math Type (all 15 Skill Floors) + Difficulty Rank (`squire` | `knight` | `champion`).
 */
export function generateSkillProblemForDifficulty(
  skill: SkillFloorId,
  difficulty: DifficultyId,
  room: number,
  adaptiveTier?: number,
): MathProblem {
  const skillInfo = SKILL_FLOORS.find((s) => s.id === skill) ?? SKILL_FLOORS[0];
  const diffInfo = getDifficultyDef(difficulty);

  // Map (difficulty, room 1..20) -> internal problem complexity tier (1..5),
  // clamped strictly to this rank's tier range while keeping problem.tier aligned with towerTier.
  const [minEffectiveTier, maxEffectiveTier] = getSkillEffectiveTierRange(difficulty);
  const defaultTier =
    difficulty === 'squire'
      ? room <= 10
        ? 1
        : 2
      : difficulty === 'knight'
        ? room <= 6
          ? 2
          : room <= 14
            ? 3
            : 4
        : room <= 10
          ? 4
          : 5;
  const towerTier = adaptiveTier !== undefined ? Math.max(1, Math.round(adaptiveTier)) : defaultTier;
  const effectiveTier =
    adaptiveTier !== undefined
      ? Math.max(
          minEffectiveTier,
          Math.min(maxEffectiveTier, minEffectiveTier + Math.floor((towerTier - 1) / 2)),
        )
      : defaultTier;

  let problem: MathProblem;
  const stackedSkillChance = difficulty === 'champion' ? 0.48 : 0.35;
  if (skill === 'addition' && difficulty !== 'squire' && room >= 6 && Math.random() < stackedSkillChance) {
    const digits = difficulty === 'champion' && room >= 12 ? 3 : 2;
    problem = generateStackedAdditionProblem(digits, effectiveTier);
  } else if (
    skill === 'subtraction' &&
    difficulty !== 'squire' &&
    room >= 6 &&
    Math.random() < stackedSkillChance
  ) {
    const digits = difficulty === 'champion' && room >= 12 ? 3 : 2;
    problem = generateStackedSubtractionProblem(digits, effectiveTier);
  } else if (
    skill === 'multiplication' &&
    difficulty !== 'squire' &&
    room >= 6 &&
    Math.random() < stackedSkillChance
  ) {
    const variant = difficulty === 'champion' && room >= 12 ? '2x2' : '2x1';
    problem = generateStackedMultiplicationProblem(variant, effectiveTier);
  } else if (
    skill === 'division' &&
    difficulty !== 'squire' &&
    room >= 6 &&
    Math.random() < stackedSkillChance
  ) {
    const variant =
      difficulty === 'champion'
        ? room >= 12 && Math.random() < 0.45
          ? '2d_rem'
          : '3d_exact'
        : '2d_exact';
    problem = generateStackedDivisionProblem(variant, effectiveTier);
  } else if (skill === 'subtraction' && difficulty === 'champion' && Math.random() < 0.35) {
    problem = generateAcrossZeroSubtractionProblem(effectiveTier);
  } else if (skill === 'fractions' && difficulty === 'champion' && Math.random() < 0.4) {
    problem = generateDecimalsProblem(effectiveTier);
  } else {
    problem = generateSkillProblem(skill, room, effectiveTier);
  }

  problem.tier = effectiveTier;
  const applied = applyInputMode(problem);
  applied.tier = towerTier;

  // Squire always stays friendly 3-button multiple choice (or interactive grid plotting!)
  if (
    difficulty === 'squire' &&
    applied.inputMode &&
    applied.inputMode !== 'choice' &&
    applied.inputMode !== 'plot'
  ) {
    applied.inputMode = 'choice';
    applied.stacked = undefined;
  }

  applied.stageLabel = `${skillInfo.name} · ${diffInfo.shortLabel}`;
  return applied;
}


