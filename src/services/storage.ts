import { loadState, saveState, registerAutoSave } from '@pillowfort/web-kit/platform';
import { VALID_COLLECTIBLE_IDS, type CollectibleId } from '../data/collectibles';
import {
  COSMETIC_BY_ID,
  DEFAULT_EQUIPPED_COSMETICS,
  LEGACY_RECOLOR_COSTS,
  STARTER_COSMETIC_IDS,
  VALID_COSMETIC_IDS,
  type CosmeticId,
  type CosmeticSlot,
  type EquippedCosmetics,
  type TrinketCosmeticId,
} from '../data/cosmetics';
import {
  ALBUM_PAGES,
  STARTER_STICKER_IDS,
  VALID_STICKER_IDS,
  evaluateUnlockedStickers,
  isMasterySticker,
  type PlacedSticker,
  type StickerId,
} from '../data/stickers';
import { VALID_HERO_GENDERS, VALID_THEME_SKINS, type HeroGender, type ThemeSkinId } from '../data/themes';
import type {
  DifficultyId,
  EndingType,
  GameMode,
  LeaderboardData,
  LeaderboardEntry,
  LeaderboardMode,
  RecordRunResult,
  SaveData,
  SkillFloorId,
} from '../types';

const SAVE_KEY = 'ckmq_profile_v1';
const LEADERBOARD_KEY = 'ckmq_leaderboard_v1';
const STICKER_LS_KEY = 'ckmq_sticker_album_v1';

export const KNIGHT_TITLES = [
  'Star Knight',
  'Sir Cardboard',
  'Brave Box',
  'Math Hero',
  'Gem Seeker',
  'Tower Champ',
  'Dragon Pal',
  'Swift Squire',
] as const;

const VALID_LB_MODES: LeaderboardMode[] = ['tower', 'skill', 'speedrun'];
const VALID_SKILLS: SkillFloorId[] = [
  'counting',
  'shapes',
  'measurement',
  'addition',
  'subtraction',
  'comparison',
  'multiplication',
  'division',
  'fractions',
  'decimals',
  'factoring',
  'ratios',
  'negatives',
  'pre_algebra',
  'coordinates',
  'powers',
];

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  totalGems: 0,
  bestTowerRoom: 0,
  bestSpeedrunScore: 0,
  totalSolved: 0,
  bestStreakEver: 0,
  endingsSeen: [],
  collectibles: [],
  collectibleCounts: {},
  perfectCollectibles: [],
  unlockedCosmetics: [...STARTER_COSMETIC_IDS],
  equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
  unlockedStickers: [...STARTER_STICKER_IDS],
  placedStickers: [],
  flawlessRunCompleted: false,
  bossVanquisherEarned: false,
  activeTheme: 'knight',
  heroGender: 'boy',
  muted: false,
};

const DEFAULT_LEADERBOARD: LeaderboardData = {
  schemaVersion: 1,
  knightTitle: KNIGHT_TITLES[0],
  entries: [],
  lastRunId: null,
};

function cloneDefaultSave(): SaveData {
  return {
    ...DEFAULT_SAVE,
    endingsSeen: [],
    collectibles: [],
    collectibleCounts: {},
    perfectCollectibles: [],
    unlockedCosmetics: [...STARTER_COSMETIC_IDS],
    equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
    unlockedStickers: [...STARTER_STICKER_IDS],
    placedStickers: [],
    flawlessRunCompleted: false,
    bossVanquisherEarned: false,
    activeTheme: 'knight',
    heroGender: 'boy',
  };
}

function cloneDefaultLeaderboard(): LeaderboardData {
  return {
    ...DEFAULT_LEADERBOARD,
    entries: [],
  };
}

let cachedSave: SaveData = cloneDefaultSave();
let cachedLeaderboard: LeaderboardData = cloneDefaultLeaderboard();
let autoSaveUnsub: (() => void) | null = null;

function compareLeaderboardEntries(a: LeaderboardEntry, b: LeaderboardEntry): number {
  if (b.gemsEarned !== a.gemsEarned) return b.gemsEarned - a.gemsEarned;
  if (b.score !== a.score) return b.score - a.score;
  if (b.bestStreak !== a.bestStreak) return b.bestStreak - a.bestStreak;
  if (b.solvedCount !== a.solvedCount) return b.solvedCount - a.solvedCount;
  return b.timestamp - a.timestamp;
}

function formatShortDate(ts: number): string {
  try {
    const d = new Date(ts);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[d.getMonth()]} ${d.getDate()}`;
  } catch {
    return 'Today';
  }
}

function sanitizeLeaderboard(raw: unknown): LeaderboardData {
  if (!raw || typeof raw !== 'object') {
    return cloneDefaultLeaderboard();
  }
  const obj = raw as Partial<LeaderboardData>;
  const rawTitle =
    typeof obj.knightTitle === 'string' &&
    (KNIGHT_TITLES as readonly string[]).includes(obj.knightTitle)
      ? obj.knightTitle
      : KNIGHT_TITLES[0];

  const entries: LeaderboardEntry[] = [];
  if (Array.isArray(obj.entries)) {
    for (const item of obj.entries) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Partial<LeaderboardEntry>;
      if (!VALID_LB_MODES.includes(e.mode as LeaderboardMode)) continue;
      const ts = Number.isFinite(e.timestamp) ? Math.floor(e.timestamp!) : Date.now();
      const title =
        typeof e.knightTitle === 'string' &&
        (KNIGHT_TITLES as readonly string[]).includes(e.knightTitle)
          ? e.knightTitle
          : KNIGHT_TITLES[0];
      const skillFloor =
        e.mode === 'skill' && VALID_SKILLS.includes(e.skillFloor as SkillFloorId)
          ? (e.skillFloor as SkillFloorId)
          : undefined;
      entries.push({
        id: typeof e.id === 'string' && e.id.length > 0 ? e.id : `run_${ts}_${entries.length}`,
        knightTitle: title,
        mode: e.mode as LeaderboardMode,
        skillFloor,
        gemsEarned: Number.isFinite(e.gemsEarned) ? Math.max(0, Math.floor(e.gemsEarned!)) : 0,
        score: Number.isFinite(e.score) ? Math.max(0, Math.floor(e.score!)) : 0,
        solvedCount: Number.isFinite(e.solvedCount) ? Math.max(0, Math.floor(e.solvedCount!)) : 0,
        bestStreak: Number.isFinite(e.bestStreak) ? Math.max(0, Math.floor(e.bestStreak!)) : 0,
        dateLabel: typeof e.dateLabel === 'string' && e.dateLabel.length > 0 ? e.dateLabel : formatShortDate(ts),
        timestamp: ts,
      });
    }
  }
  entries.sort(compareLeaderboardEntries);

  return {
    schemaVersion: 1,
    knightTitle: rawTitle,
    entries: entries.slice(0, 45),
    lastRunId: typeof obj.lastRunId === 'string' ? obj.lastRunId : null,
  };
}

function sanitizeSave(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') {
    return cloneDefaultSave();
  }
  const obj = raw as Partial<SaveData>;
  const validEndings: EndingType[] = ['dragon', 'treasure', 'garden', 'banquet', 'observatory', 'parade'];
  const endings = Array.isArray(obj.endingsSeen)
    ? obj.endingsSeen.filter((e): e is EndingType => validEndings.includes(e as EndingType))
    : [];
  // Migrate legacy Speed-Run +3s milestone IDs (speed_bonus_20 -> 15+, speed_bonus_30 -> 15+ & 25+; drop 10+)
  const migrateLegacySpeedBonusId = (rawId: unknown): CollectibleId[] => {
    if (rawId === 'speed_bonus_30') return ['speed_bonus_15', 'speed_bonus_25'];
    if (rawId === 'speed_bonus_20') return ['speed_bonus_15'];
    if (typeof rawId === 'string' && VALID_COLLECTIBLE_IDS.includes(rawId as CollectibleId)) {
      return [rawId as CollectibleId];
    }
    return [];
  };

  const rawCollectibles: CollectibleId[] = [];
  if (Array.isArray(obj.collectibles)) {
    for (const c of obj.collectibles) {
      rawCollectibles.push(...migrateLegacySpeedBonusId(c));
    }
  }
  const collectibleCounts: Partial<Record<CollectibleId, number>> = {};
  if (obj.collectibleCounts && typeof obj.collectibleCounts === 'object') {
    for (const [k, v] of Object.entries(obj.collectibleCounts)) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 1) continue;
      const count = Math.floor(v);
      for (const mappedId of migrateLegacySpeedBonusId(k)) {
        collectibleCounts[mappedId] = Math.max(collectibleCounts[mappedId] ?? 0, count);
      }
    }
  }
  const collectibleSet = new Set<CollectibleId>(rawCollectibles);
  for (const id of Object.keys(collectibleCounts) as CollectibleId[]) {
    collectibleSet.add(id);
  }
  for (const id of collectibleSet) {
    if (!collectibleCounts[id] || collectibleCounts[id]! < 1) {
      collectibleCounts[id] = 1;
    }
  }
  const collectibles = Array.from(collectibleSet);
  const perfectCollectiblesSet = new Set<CollectibleId>();
  if (Array.isArray(obj.perfectCollectibles)) {
    for (const c of obj.perfectCollectibles) {
      for (const mappedId of migrateLegacySpeedBonusId(c)) {
        if (collectibleSet.has(mappedId)) {
          perfectCollectiblesSet.add(mappedId);
        }
      }
    }
  }
  const perfectCollectibles = Array.from(perfectCollectiblesSet);

  let legacyRefundGems = 0;
  if (Array.isArray(obj.unlockedCosmetics)) {
    const seenLegacy = new Set<string>();
    for (const rawId of obj.unlockedCosmetics) {
      if (typeof rawId === 'string' && rawId in LEGACY_RECOLOR_COSTS && !seenLegacy.has(rawId)) {
        seenLegacy.add(rawId);
        legacyRefundGems += LEGACY_RECOLOR_COSTS[rawId];
      }
    }
  }

  const rawUnlocked = Array.isArray(obj.unlockedCosmetics)
    ? obj.unlockedCosmetics.filter((c): c is CosmeticId =>
        VALID_COSMETIC_IDS.includes(c as CosmeticId),
      )
    : [];
  const unlockedCosmetics = Array.from(new Set([...STARTER_COSMETIC_IDS, ...rawUnlocked]));
  const adoptedCosmeticsCount = unlockedCosmetics.filter(
    (id) => !STARTER_COSMETIC_IDS.includes(id),
  ).length;

  const rawEq = (obj.equippedCosmetics ?? {}) as Partial<EquippedCosmetics>;
  const validSlot = <T extends CosmeticId>(id: unknown, slot: CosmeticSlot, fallback: T): T => {
    if (
      typeof id === 'string' &&
      unlockedCosmetics.includes(id as CosmeticId) &&
      COSMETIC_BY_ID[id as CosmeticId]?.slot === slot
    ) {
      return id as T;
    }
    return fallback;
  };

  const equippedCosmetics: EquippedCosmetics = {
    trinket: validSlot<TrinketCosmeticId>(rawEq.trinket, 'trinket', DEFAULT_EQUIPPED_COSMETICS.trinket),
  };

  const activeTheme: ThemeSkinId =
    typeof obj.activeTheme === 'string' && VALID_THEME_SKINS.includes(obj.activeTheme as ThemeSkinId)
      ? (obj.activeTheme as ThemeSkinId)
      : 'knight';
  const heroGender: HeroGender =
    typeof obj.heroGender === 'string' && VALID_HERO_GENDERS.includes(obj.heroGender as HeroGender)
      ? (obj.heroGender as HeroGender)
      : 'boy';

  const baseGems = Number.isFinite(obj.totalGems) ? Math.max(0, Math.floor(obj.totalGems!)) : 0;
  const totalGems = baseGems + legacyRefundGems;
  const totalSolved = Number.isFinite(obj.totalSolved) ? Math.max(0, Math.floor(obj.totalSolved!)) : 0;
  const bestStreakEver = Number.isFinite(obj.bestStreakEver)
    ? Math.max(0, Math.floor(obj.bestStreakEver!))
    : 0;
  const uniqueEndings = Array.from(new Set(endings));
  const flawlessRunCompleted = Boolean(obj.flawlessRunCompleted);
  const bossVanquisherEarned = Boolean(obj.bossVanquisherEarned);

  const rawStickers = Array.isArray(obj.unlockedStickers)
    ? obj.unlockedStickers.filter((s): s is StickerId => VALID_STICKER_IDS.includes(s as StickerId))
    : [];
  const autoStickers = evaluateUnlockedStickers({
    totalSolved,
    bestStreakEver,
    totalGems,
    collectibleCount: collectibles.length,
    endingsCount: uniqueEndings.length,
    adoptedCosmeticsCount,
    flawlessRunCompleted,
    bossVanquisherEarned,
  });
  const unlockedStickers = Array.from(new Set([...STARTER_STICKER_IDS, ...rawStickers, ...autoStickers]));

  const placedStickers: PlacedSticker[] = [];
  if (Array.isArray(obj.placedStickers)) {
    for (let i = 0; i < obj.placedStickers.length && placedStickers.length < 120; i++) {
      const p = obj.placedStickers[i] as Partial<PlacedSticker> | undefined;
      if (!p || typeof p !== 'object') continue;
      if (!VALID_STICKER_IDS.includes(p.stickerId as StickerId)) continue;
      const pageIdx = Number.isFinite(p.pageIndex)
        ? Math.max(0, Math.min(ALBUM_PAGES.length - 1, Math.floor(p.pageIndex!)))
        : 0;
      const nx = Number.isFinite(p.nx) ? Math.max(0.06, Math.min(0.94, p.nx!)) : 0.5;
      const ny = Number.isFinite(p.ny) ? Math.max(0.08, Math.min(0.92, p.ny!)) : 0.5;
      const scale = Number.isFinite(p.scale) ? Math.max(0.65, Math.min(1.45, p.scale!)) : 1;
      const rotation = Number.isFinite(p.rotation) ? Math.max(-45, Math.min(45, p.rotation!)) : 0;
      placedStickers.push({
        uid: typeof p.uid === 'string' && p.uid.length > 0 ? p.uid : `stk_${i}_${Date.now()}`,
        stickerId: p.stickerId as StickerId,
        pageIndex: pageIdx,
        nx,
        ny,
        scale,
        rotation,
      });
    }
  }

  return {
    schemaVersion: 1,
    totalGems,
    bestTowerRoom: Number.isFinite(obj.bestTowerRoom) ? Math.max(0, Math.floor(obj.bestTowerRoom!)) : 0,
    bestSpeedrunScore: Number.isFinite(obj.bestSpeedrunScore) ? Math.max(0, Math.floor(obj.bestSpeedrunScore!)) : 0,
    totalSolved,
    bestStreakEver,
    endingsSeen: uniqueEndings,
    collectibles,
    collectibleCounts,
    perfectCollectibles,
    unlockedCosmetics,
    equippedCosmetics,
    unlockedStickers,
    placedStickers,
    flawlessRunCompleted,
    bossVanquisherEarned,
    activeTheme,
    heroGender,
    muted: Boolean(obj.muted),
  };
}

function saveStickerMirrorToLocalStorage(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        STICKER_LS_KEY,
        JSON.stringify({
          totalSolved: cachedSave.totalSolved,
          bestStreakEver: cachedSave.bestStreakEver,
          unlockedStickers: cachedSave.unlockedStickers,
          placedStickers: cachedSave.placedStickers,
        }),
      );
    }
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

function mergeLocalStorageStickers(save: SaveData): SaveData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return save;
    const raw = window.localStorage.getItem(STICKER_LS_KEY);
    if (!raw) return save;
    const parsed = JSON.parse(raw) as Partial<{
      totalSolved: number;
      bestStreakEver: number;
      unlockedStickers: StickerId[];
      placedStickers: PlacedSticker[];
    }>;
    const merged: Partial<SaveData> = {
      ...save,
      totalSolved: Math.max(save.totalSolved, Number.isFinite(parsed.totalSolved) ? Math.floor(parsed.totalSolved!) : 0),
      bestStreakEver: Math.max(
        save.bestStreakEver,
        Number.isFinite(parsed.bestStreakEver) ? Math.floor(parsed.bestStreakEver!) : 0,
      ),
      unlockedStickers: Array.from(
        new Set([
          ...save.unlockedStickers,
          ...(Array.isArray(parsed.unlockedStickers) ? parsed.unlockedStickers : []),
        ]),
      ),
      placedStickers:
        save.placedStickers.length > 0
          ? save.placedStickers
          : Array.isArray(parsed.placedStickers)
            ? parsed.placedStickers
            : [],
    };
    return sanitizeSave(merged);
  } catch {
    return save;
  }
}

export async function hydrateSave(): Promise<SaveData> {
  try {
    const [loadedSave, loadedLb] = await Promise.all([
      loadState<SaveData>(SAVE_KEY, DEFAULT_SAVE),
      loadState<LeaderboardData>(LEADERBOARD_KEY, DEFAULT_LEADERBOARD),
    ]);
    cachedSave = mergeLocalStorageStickers(sanitizeSave(loadedSave));
    cachedLeaderboard = sanitizeLeaderboard(loadedLb);
  } catch {
    cachedSave = mergeLocalStorageStickers(cloneDefaultSave());
    cachedLeaderboard = cloneDefaultLeaderboard();
  }

  if (!autoSaveUnsub) {
    autoSaveUnsub = registerAutoSave(
      () => ({
        [SAVE_KEY]: cachedSave,
        [LEADERBOARD_KEY]: cachedLeaderboard,
      }),
      { intervalMs: 15000 },
    );
  }
  return cachedSave;
}

export function getSave(): SaveData {
  return cachedSave;
}

export function getLeaderboard(): LeaderboardData {
  return cachedLeaderboard;
}

export function getKnightTitle(): string {
  return cachedLeaderboard.knightTitle || KNIGHT_TITLES[0];
}

export function cycleKnightTitle(delta = 1): string {
  const curIdx = (KNIGHT_TITLES as readonly string[]).indexOf(cachedLeaderboard.knightTitle);
  const baseIdx = curIdx >= 0 ? curIdx : 0;
  const nextIdx = (baseIdx + delta + KNIGHT_TITLES.length) % KNIGHT_TITLES.length;
  cachedLeaderboard.knightTitle = KNIGHT_TITLES[nextIdx];
  void saveState(LEADERBOARD_KEY, cachedLeaderboard).catch(() => {});
  return cachedLeaderboard.knightTitle;
}

export function getLeaderboardEntries(
  filter: 'all' | LeaderboardMode = 'all',
  limit = 7,
  knightTitleFilter: 'all' | string = 'all',
): LeaderboardEntry[] {
  const list = cachedLeaderboard.entries.filter((e) => {
    if (filter !== 'all' && e.mode !== filter) return false;
    if (knightTitleFilter !== 'all' && e.knightTitle !== knightTitleFilter) return false;
    return true;
  });
  list.sort(compareLeaderboardEntries);
  return list.slice(0, limit);
}

export function recordLeaderboardRun(run: {
  mode: GameMode;
  skillFloor?: SkillFloorId;
  gemsEarned: number;
  score: number;
  solvedCount: number;
  bestStreak: number;
}): RecordRunResult | null {
  if (run.mode === 'practice') return null;
  const solvedCount = Math.max(0, Math.floor(run.solvedCount));
  const gemsEarned = Math.max(0, Math.floor(run.gemsEarned));
  const score = Math.max(0, Math.floor(run.score));
  const bestStreak = Math.max(0, Math.floor(run.bestStreak));
  if (solvedCount <= 0 && gemsEarned <= 0) return null;

  const mode = run.mode as LeaderboardMode;
  const prevOverallBest = cachedLeaderboard.entries[0];
  const prevModeBest = cachedLeaderboard.entries.find((e) => e.mode === mode);

  const now = Date.now();
  const entry: LeaderboardEntry = {
    id: `run_${now}_${Math.floor(Math.random() * 10000)}`,
    knightTitle: getKnightTitle(),
    mode,
    skillFloor: mode === 'skill' ? run.skillFloor : undefined,
    gemsEarned,
    score,
    solvedCount,
    bestStreak,
    dateLabel: formatShortDate(now),
    timestamp: now,
  };

  // Insert and trim to top 15 runs per mode (45 max overall)
  const combined = [...cachedLeaderboard.entries, entry];
  combined.sort(compareLeaderboardEntries);

  const kept: LeaderboardEntry[] = [];
  const counts: Record<LeaderboardMode, number> = { tower: 0, skill: 0, speedrun: 0 };
  for (const item of combined) {
    if (counts[item.mode] < 15) {
      counts[item.mode] += 1;
      kept.push(item);
    }
  }

  cachedLeaderboard.entries = kept;
  cachedLeaderboard.lastRunId = entry.id;
  void saveState(LEADERBOARD_KEY, cachedLeaderboard).catch(() => {});

  const rankOverall = kept.findIndex((e) => e.id === entry.id) + 1;
  const modeEntries = kept.filter((e) => e.mode === mode);
  const rankInMode = modeEntries.findIndex((e) => e.id === entry.id) + 1;

  const isNewModeBest =
    rankInMode === 1 && (!prevModeBest || compareLeaderboardEntries(entry, prevModeBest) < 0);
  const isNewOverallBest =
    rankOverall === 1 && (!prevOverallBest || compareLeaderboardEntries(entry, prevOverallBest) < 0);

  return {
    entry,
    rankInMode,
    rankOverall,
    isNewModeBest,
    isNewOverallBest,
  };
}

export function recordProgress(update: {
  addGems?: number;
  towerRoom?: number;
  speedrunScore?: number;
  ending?: EndingType;
  muted?: boolean;
}): void {
  if (update.addGems && update.addGems > 0) {
    cachedSave.totalGems += Math.floor(update.addGems);
  }
  if (update.towerRoom && update.towerRoom > cachedSave.bestTowerRoom) {
    cachedSave.bestTowerRoom = Math.floor(update.towerRoom);
  }
  if (update.speedrunScore && update.speedrunScore > cachedSave.bestSpeedrunScore) {
    cachedSave.bestSpeedrunScore = Math.floor(update.speedrunScore);
  }
  if (update.ending && !cachedSave.endingsSeen.includes(update.ending)) {
    cachedSave.endingsSeen.push(update.ending);
  }
  if (typeof update.muted === 'boolean') {
    cachedSave.muted = update.muted;
  }
  syncStickerUnlocks(false);
  saveStickerMirrorToLocalStorage();
  void saveState(SAVE_KEY, cachedSave).catch(() => {});
}

export function getCollectibleCount(id: CollectibleId): number {
  const count = cachedSave.collectibleCounts?.[id];
  if (typeof count === 'number' && Number.isFinite(count) && count >= 1) {
    return Math.floor(count);
  }
  return cachedSave.collectibles.includes(id) ? 1 : 0;
}

export function isCollectiblePerfect(id: CollectibleId): boolean {
  return Boolean(cachedSave.perfectCollectibles?.includes(id));
}

export function getAdoptedCosmeticsCount(): number {
  return cachedSave.unlockedCosmetics.filter((id) => !STARTER_COSMETIC_IDS.includes(id)).length;
}

export function unlockCollectibles(
  ids: CollectibleId[],
  isPerfectAccuracy = false,
): CollectibleId[] {
  const newlyUnlocked: CollectibleId[] = [];
  let changed = false;
  if (!cachedSave.collectibleCounts) {
    cachedSave.collectibleCounts = {};
  }
  if (!cachedSave.perfectCollectibles) {
    cachedSave.perfectCollectibles = [];
  }
  for (const id of ids) {
    if (!VALID_COLLECTIBLE_IDS.includes(id)) continue;
    const prev = getCollectibleCount(id);
    cachedSave.collectibleCounts[id] = prev + 1;
    changed = true;
    if (!cachedSave.collectibles.includes(id)) {
      cachedSave.collectibles.push(id);
      newlyUnlocked.push(id);
    }
    if (isPerfectAccuracy && !cachedSave.perfectCollectibles.includes(id)) {
      cachedSave.perfectCollectibles.push(id);
    }
  }
  if (changed) {
    syncStickerUnlocks(false);
    saveStickerMirrorToLocalStorage();
    void saveState(SAVE_KEY, cachedSave).catch(() => {});
  }
  return newlyUnlocked;
}

function syncStickerUnlocks(persist = true): StickerId[] {
  const earned = evaluateUnlockedStickers({
    totalSolved: cachedSave.totalSolved,
    bestStreakEver: cachedSave.bestStreakEver,
    totalGems: cachedSave.totalGems,
    collectibleCount: cachedSave.collectibles.length,
    endingsCount: cachedSave.endingsSeen.length,
    adoptedCosmeticsCount: getAdoptedCosmeticsCount(),
    flawlessRunCompleted: cachedSave.flawlessRunCompleted,
    bossVanquisherEarned: cachedSave.bossVanquisherEarned,
  });
  const newlyUnlocked: StickerId[] = [];
  for (const id of earned) {
    if (!cachedSave.unlockedStickers.includes(id)) {
      cachedSave.unlockedStickers.push(id);
      newlyUnlocked.push(id);
    }
  }
  if (persist && newlyUnlocked.length > 0) {
    saveStickerMirrorToLocalStorage();
    void saveState(SAVE_KEY, cachedSave).catch(() => {});
  }
  return newlyUnlocked;
}

/**
 * Evaluates end-of-run Mastery Sticker conditions and returns any Mastery Stickers
 * newly unlocked compared to `prevUnlockedStickers` (a snapshot taken before end-of-run updates).
 */
export function recordEndOfRunMastery(
  run: {
    mode: GameMode;
    reachedTop: boolean;
    accuracyPct: number;
    solvedCount: number;
    difficulty?: DifficultyId;
    minibossesDefeated?: number;
  },
  prevUnlockedStickers?: ReadonlySet<StickerId>,
): StickerId[] {
  const before = prevUnlockedStickers ?? new Set<StickerId>(cachedSave.unlockedStickers);
  let flagChanged = false;

  if (
    run.reachedTop &&
    (run.mode === 'tower' || run.mode === 'skill') &&
    run.accuracyPct >= 100 &&
    run.solvedCount > 0 &&
    !cachedSave.flawlessRunCompleted
  ) {
    cachedSave.flawlessRunCompleted = true;
    flagChanged = true;
  }

  if (
    run.mode === 'tower' &&
    run.reachedTop &&
    (run.difficulty === 'champion' || (run.minibossesDefeated ?? 0) >= 3) &&
    !cachedSave.bossVanquisherEarned
  ) {
    cachedSave.bossVanquisherEarned = true;
    flagChanged = true;
  }

  const newlySynced = syncStickerUnlocks(false);
  if (flagChanged || newlySynced.length > 0) {
    saveStickerMirrorToLocalStorage();
    void saveState(SAVE_KEY, cachedSave).catch(() => {});
  }

  return cachedSave.unlockedStickers.filter((id) => isMasterySticker(id) && !before.has(id));
}

export function recordCorrectAnswerForStickers(currentStreak: number): StickerId[] {
  cachedSave.totalSolved += 1;
  if (currentStreak > cachedSave.bestStreakEver) {
    cachedSave.bestStreakEver = Math.floor(currentStreak);
  }
  const newlyUnlocked = syncStickerUnlocks(false);
  saveStickerMirrorToLocalStorage();
  void saveState(SAVE_KEY, cachedSave).catch(() => {});
  return newlyUnlocked;
}

export function getUnlockedStickers(): StickerId[] {
  syncStickerUnlocks(false);
  return cachedSave.unlockedStickers;
}

export function getPlacedStickers(pageIndex?: number): PlacedSticker[] {
  if (typeof pageIndex === 'number') {
    return cachedSave.placedStickers.filter((p) => p.pageIndex === pageIndex);
  }
  return cachedSave.placedStickers;
}

export function placeSticker(
  stickerId: StickerId,
  pageIndex: number,
  nx: number,
  ny: number,
  scale = 1,
  rotation = 0,
): PlacedSticker | null {
  if (!VALID_STICKER_IDS.includes(stickerId)) return null;
  if (!cachedSave.unlockedStickers.includes(stickerId)) return null;
  const page = Math.max(0, Math.min(ALBUM_PAGES.length - 1, Math.floor(pageIndex)));
  const entry: PlacedSticker = {
    uid: `stk_${Date.now()}_${Math.floor(Math.random() * 100000)}`,
    stickerId,
    pageIndex: page,
    nx: Math.max(0.06, Math.min(0.94, nx)),
    ny: Math.max(0.08, Math.min(0.92, ny)),
    scale: Math.max(0.65, Math.min(1.45, scale)),
    rotation: Math.max(-45, Math.min(45, rotation)),
  };
  if (cachedSave.placedStickers.length >= 120) {
    cachedSave.placedStickers.shift();
  }
  cachedSave.placedStickers.push(entry);
  saveStickerMirrorToLocalStorage();
  void saveState(SAVE_KEY, cachedSave).catch(() => {});
  return entry;
}

export function updatePlacedSticker(
  uid: string,
  patch: Partial<Pick<PlacedSticker, 'nx' | 'ny' | 'scale' | 'rotation'>>,
): boolean {
  const found = cachedSave.placedStickers.find((p) => p.uid === uid);
  if (!found) return false;
  if (typeof patch.nx === 'number' && Number.isFinite(patch.nx)) {
    found.nx = Math.max(0.06, Math.min(0.94, patch.nx));
  }
  if (typeof patch.ny === 'number' && Number.isFinite(patch.ny)) {
    found.ny = Math.max(0.08, Math.min(0.92, patch.ny));
  }
  if (typeof patch.scale === 'number' && Number.isFinite(patch.scale)) {
    found.scale = Math.max(0.65, Math.min(1.45, patch.scale));
  }
  if (typeof patch.rotation === 'number' && Number.isFinite(patch.rotation)) {
    found.rotation = Math.max(-45, Math.min(45, patch.rotation));
  }
  saveStickerMirrorToLocalStorage();
  void saveState(SAVE_KEY, cachedSave).catch(() => {});
  return true;
}

export function removePlacedSticker(uid: string): boolean {
  const before = cachedSave.placedStickers.length;
  cachedSave.placedStickers = cachedSave.placedStickers.filter((p) => p.uid !== uid);
  if (cachedSave.placedStickers.length === before) return false;
  saveStickerMirrorToLocalStorage();
  void saveState(SAVE_KEY, cachedSave).catch(() => {});
  return true;
}

export function clearStickerPage(pageIndex: number): void {
  cachedSave.placedStickers = cachedSave.placedStickers.filter((p) => p.pageIndex !== pageIndex);
  saveStickerMirrorToLocalStorage();
  void saveState(SAVE_KEY, cachedSave).catch(() => {});
}

export function getActiveTheme(): ThemeSkinId {
  return cachedSave.activeTheme && VALID_THEME_SKINS.includes(cachedSave.activeTheme)
    ? cachedSave.activeTheme
    : 'knight';
}

export function setActiveTheme(theme: ThemeSkinId): ThemeSkinId {
  if (!VALID_THEME_SKINS.includes(theme)) return getActiveTheme();
  cachedSave.activeTheme = theme;
  void saveState(SAVE_KEY, cachedSave).catch(() => {});
  return theme;
}

export function getHeroGender(): HeroGender {
  return cachedSave.heroGender && VALID_HERO_GENDERS.includes(cachedSave.heroGender)
    ? cachedSave.heroGender
    : 'boy';
}

export function setHeroGender(gender: HeroGender): HeroGender {
  if (!VALID_HERO_GENDERS.includes(gender)) return getHeroGender();
  cachedSave.heroGender = gender;
  void saveState(SAVE_KEY, cachedSave).catch(() => {});
  return gender;
}

/**
 * Secret Developer Mode helper: unlocks every trophy/collectible, all 6 endings,
 * all stickers (including Mastery Stickers), and adds Starry Gems for shop previews.
 */
export function unlockAllForDevMode(): { collectibles: number; stickers: number } {
  const allEndings: EndingType[] = ['dragon', 'treasure', 'garden', 'banquet', 'observatory', 'parade'];
  cachedSave.endingsSeen = [...allEndings];
  cachedSave.collectibles = [...VALID_COLLECTIBLE_IDS];
  if (!cachedSave.collectibleCounts) cachedSave.collectibleCounts = {};
  for (const id of VALID_COLLECTIBLE_IDS) {
    cachedSave.collectibleCounts[id] = Math.max(1, cachedSave.collectibleCounts[id] ?? 0);
  }
  cachedSave.perfectCollectibles = [...VALID_COLLECTIBLE_IDS];
  cachedSave.flawlessRunCompleted = true;
  cachedSave.bossVanquisherEarned = true;
  cachedSave.totalSolved = Math.max(cachedSave.totalSolved, 50);
  cachedSave.bestStreakEver = Math.max(cachedSave.bestStreakEver, 12);
  cachedSave.totalGems = Math.max(cachedSave.totalGems, 500);
  cachedSave.unlockedStickers = [...VALID_STICKER_IDS];
  saveStickerMirrorToLocalStorage();
  void saveState(SAVE_KEY, cachedSave).catch(() => {});
  return {
    collectibles: cachedSave.collectibles.length,
    stickers: cachedSave.unlockedStickers.length,
  };
}

export function purchaseCosmetic(id: CosmeticId): boolean {
  const def = COSMETIC_BY_ID[id];
  if (!def) return false;
  if (cachedSave.unlockedCosmetics.includes(id)) return true;
  if (cachedSave.totalGems < def.cost) return false;

  cachedSave.totalGems -= def.cost;
  cachedSave.unlockedCosmetics.push(id);
  syncStickerUnlocks(false);
  saveStickerMirrorToLocalStorage();
  equipCosmetic(def.slot, id);
  return true;
}

export function equipCosmetic(slot: CosmeticSlot, id: CosmeticId): boolean {
  const def = COSMETIC_BY_ID[id];
  if (!def || def.slot !== slot) return false;
  if (!cachedSave.unlockedCosmetics.includes(id)) return false;

  cachedSave.equippedCosmetics.trinket = id as TrinketCosmeticId;
  void saveState(SAVE_KEY, cachedSave).catch(() => {});
  return true;
}

export function pickNextEnding(): EndingType {
  const all: EndingType[] = ['dragon', 'treasure', 'garden', 'banquet', 'observatory', 'parade'];
  const unseen = all.filter((e) => !cachedSave.endingsSeen.includes(e));
  const pool = unseen.length > 0 ? unseen : all;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Clears all leaderboard records, shop purchases & equipped cosmetics, collectibles,
 * stickers, and Starry Gems (stars) back to a fresh starter profile (preserving mute setting).
 */
export function resetAllProgress(): void {
  const keepMuted = cachedSave.muted;
  cachedSave = cloneDefaultSave();
  cachedSave.muted = keepMuted;
  cachedLeaderboard = cloneDefaultLeaderboard();

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STICKER_LS_KEY);
    }
  } catch {
    // Ignore storage errors.
  }

  void saveState(SAVE_KEY, cachedSave).catch(() => {});
  void saveState(LEADERBOARD_KEY, cachedLeaderboard).catch(() => {});
}
