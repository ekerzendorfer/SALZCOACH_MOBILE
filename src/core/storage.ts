import type {
  DifficultyLevel,
  DuelResult,
  ExerciseMode,
  FormulaInputMode,
  GameMode,
  HighscoreEntry,
  IonStats,
  RankInfo,
  TeacherPreset,
} from './types';

const KEYS = {
  ION_STATS: 'salzcoach_ion_stats_v1',
  HIGHSCORES: 'salzcoach_highscores_v1',
  DUELS: 'salzcoach_duel_results_v1',
  TOTAL_POINTS: 'salzcoach_total_points_v1',
  NICKNAME: 'salzcoach_nickname_v1',
  THEME: 'salzcoach_theme',
  HAPTICS: 'salzcoach_haptics_v1',
} as const;

export const RANKS: RankInfo[] = [
  { index: 0, title: 'Laborlehrling', minPoints: 0, nextPoints: 300 },
  { index: 1, title: 'Reagenzglas-Profi', minPoints: 300, nextPoints: 900 },
  { index: 2, title: 'Titrier-Ass', minPoints: 900, nextPoints: 2000 },
  { index: 3, title: 'Formel-Meister', minPoints: 2000, nextPoints: 4000 },
  { index: 4, title: 'Synthese-Experte', minPoints: 4000, nextPoints: 7500 },
  { index: 5, title: 'Alchemist', minPoints: 7500, nextPoints: null },
];

export function getRankForPoints(points: number): RankInfo {
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (points >= rank.minPoints) current = rank;
  }
  return current;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadIonStats(): Record<string, IonStats> {
  return safeReadJson<Record<string, IonStats>>(KEYS.ION_STATS, {});
}

export function recordIonOutcome(params: {
  ionIds: string[];
  correct: boolean;
  usedHint: boolean;
}): Record<string, IonStats> {
  const stats = loadIonStats();
  const now = Date.now();

  for (const id of params.ionIds) {
    const prev: IonStats = stats[id] ?? {
      id,
      hits: 0,
      misses: 0,
      weight: 1.0,
      needsReview: false,
      lastSeen: 0,
    };

    const hits = prev.hits + (params.correct && !params.usedHint ? 1 : 0);
    const misses = prev.misses + (!params.correct ? 1 : 0);

    let nextWeight = prev.weight;
    let needsReview = prev.needsReview;

    if (!params.correct) {
      nextWeight = Math.min(6.0, prev.weight + 1.4);
      needsReview = true;
    } else if (params.usedHint) {
      // Used Spickzettel -> mark for review & increase weight slightly
      nextWeight = Math.min(5.0, Math.max(prev.weight, 2.2));
      needsReview = true;
    } else {
      nextWeight = Math.max(0.6, prev.weight * 0.78);
      if (hits >= misses + 2) {
        needsReview = false;
      }
    }

    stats[id] = {
      id,
      hits,
      misses,
      weight: Number(nextWeight.toFixed(2)),
      needsReview,
      lastSeen: now,
    };
  }

  safeWriteJson(KEYS.ION_STATS, stats);
  return stats;
}

export function resetIonStats(): Record<string, IonStats> {
  safeWriteJson(KEYS.ION_STATS, {});
  return {};
}

export function loadTotalPoints(): number {
  const val = safeReadJson<number>(KEYS.TOTAL_POINTS, 0);
  return typeof val === 'number' && Number.isFinite(val) ? val : 0;
}

export function addTotalPoints(delta: number): number {
  const next = Math.max(0, loadTotalPoints() + delta);
  safeWriteJson(KEYS.TOTAL_POINTS, next);
  return next;
}

export function loadHighscores(): HighscoreEntry[] {
  return safeReadJson<HighscoreEntry[]>(KEYS.HIGHSCORES, []);
}

export function saveHighscore(
  entry: Omit<HighscoreEntry, 'id' | 'date'>,
): HighscoreEntry[] {
  const all = loadHighscores();
  const next: HighscoreEntry = {
    ...entry,
    id: `hs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: Date.now(),
  };
  const updated = [...all, next]
    .sort((a, b) => b.score - a.score)
    .slice(0, 60);
  safeWriteJson(KEYS.HIGHSCORES, updated);
  return updated;
}

export function loadDuelResults(): DuelResult[] {
  return safeReadJson<DuelResult[]>(KEYS.DUELS, []);
}

export function saveDuelResult(
  result: Omit<DuelResult, 'id' | 'date'>,
): DuelResult[] {
  const all = loadDuelResults();
  const next: DuelResult = {
    ...result,
    id: `duel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    date: Date.now(),
  };
  const updated = [next, ...all].slice(0, 40);
  safeWriteJson(KEYS.DUELS, updated);
  return updated;
}

export function loadNickname(): string {
  try {
    return localStorage.getItem(KEYS.NICKNAME) ?? '';
  } catch {
    return '';
  }
}

export function saveNickname(name: string): void {
  try {
    localStorage.setItem(KEYS.NICKNAME, name.trim().slice(0, 20));
  } catch {
    // ignore
  }
}

export function loadHapticsEnabled(): boolean {
  try {
    const val = localStorage.getItem(KEYS.HAPTICS);
    return val !== 'false';
  } catch {
    return true;
  }
}

export function saveHapticsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(KEYS.HAPTICS, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export function triggerHaptic(pattern: 'tap' | 'balance' | 'success' | 'error'): void {
  if (!loadHapticsEnabled()) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    switch (pattern) {
      case 'tap':
        navigator.vibrate(12);
        break;
      case 'balance':
        navigator.vibrate([16, 28, 20]);
        break;
      case 'success':
        navigator.vibrate([20, 35, 30]);
        break;
      case 'error':
        navigator.vibrate([45, 35, 45]);
        break;
    }
  } catch {
    // Fallback silently on unsupported browsers
  }
}

/**
 * Encodes a Teacher Preset into URL query parameters for QR/Link sharing.
 */
export function buildTeacherPresetUrl(preset: TeacherPreset): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('lvl', String(preset.level));
  url.searchParams.set('mode', preset.exerciseMode);
  if (preset.formulaInputMode) {
    url.searchParams.set('input', preset.formulaInputMode);
  }
  if (preset.allowedCationIds && preset.allowedCationIds.length > 0) {
    url.searchParams.set('cat', preset.allowedCationIds.join(','));
  }
  if (preset.allowedAnionIds && preset.allowedAnionIds.length > 0) {
    url.searchParams.set('an', preset.allowedAnionIds.join(','));
  }
  if (preset.label && preset.label.trim()) {
    url.searchParams.set('preset', preset.label.trim().slice(0, 40));
  }
  return url.toString();
}

export function parseTeacherPresetFromUrl(search: string): {
  preset: TeacherPreset | null;
  duelCode: string | null;
} {
  const params = new URLSearchParams(search);
  const duelCode = params.get('duel');
  const lvlRaw = params.get('lvl');
  const modeRaw = params.get('mode');
  if (!lvlRaw && !modeRaw && !params.get('cat') && !params.get('an')) {
    return { preset: null, duelCode };
  }

  const lvlNum = Number(lvlRaw);
  const level: DifficultyLevel =
    lvlNum === 1 || lvlNum === 2 || lvlNum === 3 ? lvlNum : 1;

  const validModes: ExerciseMode[] = [
    'name-to-formula',
    'formula-to-name',
    'error-hunt',
    'mixed',
  ];
  const exerciseMode: ExerciseMode = validModes.includes(modeRaw as ExerciseMode)
    ? (modeRaw as ExerciseMode)
    : 'mixed';

  const inputRaw = params.get('input');
  const formulaInputMode: FormulaInputMode | undefined =
    inputRaw === 'guided' || inputRaw === 'expert' ? inputRaw : undefined;

  const catRaw = params.get('cat');
  const anRaw = params.get('an');

  return {
    preset: {
      level,
      exerciseMode,
      formulaInputMode,
      allowedCationIds: catRaw ? catRaw.split(',').filter(Boolean) : undefined,
      allowedAnionIds: anRaw ? anRaw.split(',').filter(Boolean) : undefined,
      label: params.get('preset') ?? 'Lehrkraft-Preset',
    },
    duelCode,
  };
}

export function getGameModeLabel(mode: GameMode): string {
  switch (mode) {
    case 'training':
      return 'Freies Training';
    case 'sprint':
      return '90s-Sprint';
    case 'survival':
      return '3-Leben-Survival';
    case 'duel':
      return 'Klassen-Duell';
  }
}

export function getExerciseModeLabel(mode: ExerciseMode): string {
  switch (mode) {
    case 'name-to-formula':
      return 'Name → Formel';
    case 'formula-to-name':
      return 'Formel → Name';
    case 'error-hunt':
      return 'Fehlersuche';
    case 'mixed':
      return 'Misch-Modus';
  }
}
