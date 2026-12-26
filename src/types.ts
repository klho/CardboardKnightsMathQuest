import type { CollectibleId } from './data/collectibles';
import type { CosmeticId, EquippedCosmetics } from './data/cosmetics';
import type { PlacedSticker, StickerId } from './data/stickers';
import type { HeroGender, ThemeSkinId } from './data/themes';

export type GameMode = 'tower' | 'skill' | 'speedrun' | 'practice';
export type SpeedrunVariant = 'classic' | 'time_bonus';
export type GradeLevelId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; // 0 = K, 1..8 = G1..G8
export type DifficultyId = 'squire' | 'knight' | 'champion';

export type SkillFloorId =
  | 'counting'
  | 'shapes'
  | 'measurement'
  | 'addition'
  | 'subtraction'
  | 'comparison'
  | 'multiplication'
  | 'division'
  | 'fractions'
  | 'decimals'
  | 'factoring'
  | 'ratios'
  | 'negatives'
  | 'pre_algebra'
  | 'coordinates'
  | 'powers';

export type EndingType = 'dragon' | 'treasure' | 'garden' | 'banquet' | 'observatory' | 'parade';

export type ScreenState =
  | 'title'
  | 'tower_setup'
  | 'speedrun_setup'
  | 'theme_select'
  | 'skill_select'
  | 'practice_select'
  | 'treasure_room'
  | 'sticker_album'
  | 'playing'
  | 'ending'
  | 'gameover';

export type HintVisual =
  | { type: 'counting'; count: number; icon: 'star' | 'apple' | 'block' }
  | { type: 'addition'; a: number; b: number }
  | { type: 'subtraction'; total: number; takeAway: number }
  | { type: 'comparison'; left: number; right: number; leftExpr?: string; rightExpr?: string }
  | { type: 'multiplication'; groups: number; perGroup: number }
  | { type: 'division'; total: number; groups: number; perGroup: number }
  | {
      type: 'fraction';
      style: 'pie' | 'bar';
      numerator: number;
      denominator: number;
      secondNumerator?: number;
      secondDenominator?: number;
      operator?: '+' | '−' | 'vs' | '=';
      caption?: string;
    }
  | {
      type: 'decimal';
      leftVal: number;
      leftLabel: string;
      rightVal?: number;
      rightLabel?: string;
      operator?: '+' | '−' | 'vs' | '=';
      caption?: string;
    }
  | { type: 'steps'; step1: string; step2: string; accent?: number };

export type StackedOperator = '+' | '−' | '×' | '÷';

export interface StackedWorkRow {
  /** Unique row ID, e.g. 'partial1', 'partial2', 'sub0', 'rem0', 'sub1', 'final_rem' */
  id: string;
  /** Kind of work row for styling and operator placement */
  kind: 'partial' | 'subtract' | 'bringdown' | 'final_rem';
  /** Column indices (0..columns-1) that have input boxes on this row */
  cols: number[];
  /** Expected digit for each column in `cols` (same length as `cols`) */
  expectedDigits: number[];
  /** Optional pre-filled digits by column index (e.g. { 2: '0' } for tens partial product) */
  prefilled?: Record<number, string>;
  /** Optional prefix operator drawn to the left of the row (e.g. '+' or '−') */
  operator?: '+' | '−';
  /** Optional small helper tag drawn to the right (e.g. '×3' or '×10') */
  hintTag?: string;
  /** Whether to draw a horizontal line underneath this row */
  underlineAfter?: boolean;
  /** Column span [startCol, endCol] for the underline */
  underlineCols?: [number, number];
}

export interface StackedMathConfig {
  operator: StackedOperator;
  top: number; // For ÷: dividend
  bottom: number; // For ÷: divisor
  answer: number; // For ÷: quotient
  /** Number of columns (e.g. 2 for 2-digit, 3 for 3-digit). Column 0 is leftmost, colCount-1 is ones. */
  columns: number;
  topDigits: (number | null)[];
  bottomDigits: (number | null)[];
  answerDigits: number[];
  /** Column indices where answer boxes sit (defaults to 0..columns-1; used by long division for 2-digit quotients over 3-digit dividends) */
  answerColumns?: number[];
  /** Column indices (0 = leftmost .. columns-1 = ones) that have a carry/borrow helper box above the top number */
  carryColumns: number[];
  /** Expected carry/borrow value per helper column (omitted keys act as optional scratchpad) */
  expectedCarries: Record<number, number>;
  /** Label shown beside helper boxes (e.g. 'carry' or 'borrow') */
  helperLabel?: string;
  /** Optional intermediate work rows (partial products for 2×2 multiplication; subtract/bring-down steps for long division) */
  workRows?: StackedWorkRow[];
  /** For long division: whether a remainder box is shown */
  hasRemainder?: boolean;
  /** Expected remainder value when hasRemainder is true */
  remainder?: number;
}

export type ShapeKind =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'rectangle'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'star'
  | 'oval'
  | 'rhombus'
  | 'trapezoid';

export interface ShapeDiagramSpec {
  kind: ShapeKind;
  fillColor?: number;
  strokeColor?: number;
  /** Optional side-length labels for perimeter questions (e.g. ['5 cm', '5 cm', '5 cm', '5 cm'] or ['6 in', '4 in']) */
  sideLabels?: string[];
  /** Optional number of dashed symmetry lines to show (0 or omitted = none) */
  showSymmetryLines?: number;
  /** Whether to highlight vertices/corners with small warm dots */
  highlightCorners?: boolean;
  /** Optional short caption drawn beside/below the shape */
  caption?: string;
  /** Optional right-angle marker for right triangles (e.g. Pythagorean theorem) */
  rightAngleCorner?: boolean;
}

export interface CartesianPointSpec {
  x: number;
  y: number;
  label?: string;
  color?: number;
}

export interface CartesianLineSpec {
  /** Slope m and y-intercept b for y = m*x + b */
  m: number;
  b: number;
  color?: number;
}

export interface CartesianGraphSpec {
  quadrants: 'quad1' | 'all4';
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  points?: CartesianPointSpec[];
  line?: CartesianLineSpec;
  targetPoint?: { x: number; y: number };
  showQuadrantLabels?: boolean;
}

export type MeasurementDiagramSpec =
  | {
      kind: 'clock';
      hour: number; // 1..12
      minute: number; // 0..59
      /** Optional short expression shown beside the clock, e.g. '+ 30 min = ?' */
      sideText?: string;
    }
  | {
      kind: 'ruler';
      length: number;
      maxTick: number;
      unit: 'in' | 'cm';
      itemLabel?: string;
      itemColor?: number;
    }
  | {
      kind: 'compare_bars';
      bars: { label: string; value: number; color: number }[];
      unit: string;
    };

export interface MathProblem {
  id: string;
  tier: number; // 1 (Kindergarten) -> 5+ (Upper Primary / Middle School)
  skill: SkillFloorId;
  stageLabel?: string; // e.g. "Wing 1 · Kindergarten" or "Tier 3 · Grade 2"
  promptLabel: string; // e.g. "Count the stars!", "Compare the numbers!", "Solve to open the door!"
  expression: string; // e.g. "3 + 4 = ?", "8  ?  5", "4 × 3 + 5 = ?"
  choices: string[]; // 3 choices for crisp arrow-key selection
  correctIndex: number;
  inputMode?: 'choice' | 'keypad' | 'stacked' | 'plot'; // 'plot' for interactive Cartesian plotting
  correctAnswer?: string; // Exact numeric answer string when inputMode === 'keypad' | 'stacked'
  stacked?: StackedMathConfig;
  hintText: string;
  hintVisual: HintVisual;
  visualCount?: { count: number; emojiColor: number }; // Shown directly on kindergarten counting problems
  visualShape?: ShapeDiagramSpec; // Crisp storybook vector shape shown on the problem board
  visualMeasurement?: MeasurementDiagramSpec; // Crisp storybook clock/ruler/bars shown on the problem board
  visualGraph?: CartesianGraphSpec; // Crisp storybook Cartesian coordinate grid shown on the problem board
}

export type LeaderboardMode = 'tower' | 'skill' | 'speedrun';

export interface LeaderboardEntry {
  id: string;
  knightTitle: string;
  mode: LeaderboardMode;
  skillFloor?: SkillFloorId;
  gemsEarned: number;
  score: number;
  solvedCount: number;
  bestStreak: number;
  dateLabel: string;
  timestamp: number;
}

export interface LeaderboardData {
  schemaVersion: number;
  knightTitle: string;
  entries: LeaderboardEntry[];
  lastRunId: string | null;
}

export interface RecordRunResult {
  entry: LeaderboardEntry;
  rankInMode: number;
  rankOverall: number;
  isNewModeBest: boolean;
  isNewOverallBest: boolean;
}

export interface SaveData {
  schemaVersion: number;
  totalGems: number;
  bestTowerRoom: number;
  bestSpeedrunScore: number;
  totalSolved: number;
  bestStreakEver: number;
  endingsSeen: EndingType[];
  collectibles: CollectibleId[];
  collectibleCounts: Partial<Record<CollectibleId, number>>;
  perfectCollectibles: CollectibleId[];
  unlockedCosmetics: CosmeticId[];
  equippedCosmetics: EquippedCosmetics;
  unlockedStickers: StickerId[];
  placedStickers: PlacedSticker[];
  flawlessRunCompleted: boolean;
  bossVanquisherEarned: boolean;
  activeTheme: ThemeSkinId;
  heroGender: HeroGender;
  muted: boolean;
}

export interface GameHandleState {
  screen: ScreenState;
  mode: GameMode;
  speedrunVariant?: SpeedrunVariant;
  activeTheme?: ThemeSkinId;
  heroGender?: HeroGender;
  skillFloor: SkillFloorId;
  gradeLevel?: GradeLevelId;
  difficulty?: DifficultyId;
  enabledSkills?: SkillFloorId[];
  enabledGrades?: number[];
  score: number;
  gems: number;
  lives: number;
  room: number;
  totalRooms: number;
  tier: number;
  expression?: string;
  streak: number;
  selectedChoice: number;
  inputMode?: 'choice' | 'keypad' | 'stacked' | 'plot';
  typedAnswer?: string;
  stackedFocusedBox?: string;
  wrongAttempts: number;
  gargoyleActive: boolean;
  bossActive?: boolean;
  bossName?: string | null;
  bossHp?: number;
  bossMaxHp?: number;
  bossLineup?: { room10: string; room20: string; room30: string } | null;
  timeRemaining: number;
  endingType: EndingType | null;
  player: { x: number; y: number; state: string };
}

export interface GameHandle {
  state: GameHandleState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  selectMode?: (
    mode: GameMode,
    skill?: SkillFloorId,
    lockedTier?: number | null,
    enabledSkills?: SkillFloorId[],
    speedrunVariant?: SpeedrunVariant,
    enabledGrades?: number[],
    gradeLevel?: GradeLevelId,
    difficulty?: DifficultyId,
  ) => void;
  setTheme?: (theme: ThemeSkinId) => void;
  setHeroGender?: (gender: HeroGender) => void;
  openDevMode?: () => void;
  openTreasureRoom?: (tab?: 'collection' | 'shop' | 'leaderboard') => void;
  openStickerAlbum?: (returnTo?: 'title' | 'treasure') => void;
  setTier?: (tier: number) => void;
  jumpToRoom?: (room: number, bossHitIndex?: number, bossId?: string) => void;
  triggerTierTransition?: (toTier: number) => void;
  triggerStreakCelebration?: (kind?: string, streak?: number) => string | null;
  tapKnight?: () => boolean;
  tapPet?: () => boolean;
  knockDoor?: () => boolean;
  triggerEnding?: (opts?: {
    mode?: GameMode;
    endingType?: EndingType | null;
    skillFloor?: SkillFloorId;
    solvedCount?: number;
    gemsEarned?: number;
    bestStreak?: number;
    accuracyPct?: number;
    difficulty?: DifficultyId;
    minibossesDefeated?: number;
    speedrunVariant?: SpeedrunVariant;
  }) => void;
  getAudioDebug?: () => Record<string, unknown>;
  toggleAudioDebug?: (force?: boolean) => boolean;
  setStackedProblem?: (operator: StackedOperator, variant?: string) => boolean;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
