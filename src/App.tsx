import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Flame,
  FlaskConical,
  Heart,
  Moon,
  Play,
  Settings,
  Sun,
  Swords,
  Target,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import {
  IONS_DB,
  getIonById,
  isCation,
} from './core/chemistry';
import { computeResultCheckCode } from './core/prng';
import {
  addTotalPoints,
  getExerciseModeLabel,
  getGameModeLabel,
  getRankForPoints,
  loadDuelResults,
  loadHapticsEnabled,
  loadHighscores,
  loadIonStats,
  loadNickname,
  loadTotalPoints,
  parseTeacherPresetFromUrl,
  recordIonOutcome,
  resetIonStats,
  saveDuelResult,
  saveHapticsEnabled,
  saveHighscore,
} from './core/storage';
import {
  generateDuelTasks,
  generateSingleTask,
} from './core/taskGenerator';
import type {
  DiagnosticResult,
  DifficultyLevel,
  DuelResult,
  ExerciseMode,
  FormulaInputMode,
  GameMode,
  HighscoreEntry,
  Ion,
  IonStats,
  SaltTask,
  TeacherPreset,
} from './core/types';
import { ChemFormula } from './components/ChemFormula';
import { DuelHub } from './components/DuelHub';
import { ErrorHuntExercise } from './components/ErrorHuntExercise';
import { FormulaToNameExercise } from './components/FormulaToNameExercise';
import { NameToFormulaExercise } from './components/NameToFormulaExercise';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallButton';
import {
  ProgressView,
  RanksAndHighscoresView,
} from './components/ProgressAndRanksView';
import { SessionSummaryCard } from './components/SessionSummaryCard';
import { SpickzettelPopover } from './components/SpickzettelPopover';
import { TeacherPresetModal } from './components/TeacherPresetModal';

type BottomTab = 'train' | 'duel' | 'progress' | 'ranks';

interface ActiveSession {
  gameMode: GameMode;
  level: DifficultyLevel;
  exerciseMode: ExerciseMode;
  duelCode?: string;
  duelQueue?: SaltTask[];
  taskIndex: number;
  currentTask: SaltTask;
  score: number;
  combo: number;
  maxCombo: number;
  correct: number;
  answered: number;
  lives: number;
  secondsLeft: number;
  startedAt: number;
  usedHintOnCurrent: boolean;
  finished: boolean;
  duelResult?: DuelResult | null;
}

const LEVEL_SHORT: Record<DifficultyLevel, { title: string; sub: string }> = {
  1: { title: 'Stufe 1', sub: 'SEK 1 Basis' },
  2: { title: 'Stufe 2', sub: 'Stock & Säurereste' },
  3: { title: 'Stufe 3', sub: 'SEK 2 Experte' },
};

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() =>
    loadHapticsEnabled(),
  );

  const [tab, setTab] = useState<BottomTab>('train');
  const [level, setLevel] = useState<DifficultyLevel>(1);
  const [exerciseMode, setExerciseMode] = useState<ExerciseMode>('mixed');
  const [formulaInputMode, setFormulaInputMode] =
    useState<FormulaInputMode>('guided');
  const [activePreset, setActivePreset] = useState<TeacherPreset | null>(null);

  const [ionStats, setIonStats] = useState<Record<string, IonStats>>(() =>
    loadIonStats(),
  );
  const [totalPoints, setTotalPoints] = useState<number>(() =>
    loadTotalPoints(),
  );
  const [highscores, setHighscores] = useState<HighscoreEntry[]>(() =>
    loadHighscores(),
  );
  const [duelResults, setDuelResults] = useState<DuelResult[]>(() =>
    loadDuelResults(),
  );
  const [nickname, setNickname] = useState<string>(() => loadNickname());

  const [session, setSession] = useState<ActiveSession | null>(null);
  const [hintIons, setHintIons] = useState<Ion[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const sessionRef = useRef<ActiveSession | null>(null);
  sessionRef.current = session;

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('salzcoach_theme', next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleHaptics = useCallback(() => {
    setHapticsEnabled((prev) => {
      const next = !prev;
      saveHapticsEnabled(next);
      return next;
    });
  }, []);

  const startStandardSession = useCallback(
    (
      gameMode: Exclude<GameMode, 'duel'>,
      overrideLevel?: DifficultyLevel,
      overrideExercise?: ExerciseMode,
      overridePreset?: TeacherPreset | null,
    ) => {
      const targetLevel = overrideLevel ?? level;
      const targetExercise = overrideExercise ?? exerciseMode;
      const presetToUse =
        overridePreset !== undefined ? overridePreset : activePreset;

      const firstTask = generateSingleTask({
        level: targetLevel,
        exerciseMode: targetExercise,
        taskIndex: 0,
        ionStats: gameMode === 'training' ? ionStats : undefined,
        preset: presetToUse ?? undefined,
      });

      setTab('train');
      setSession({
        gameMode,
        level: targetLevel,
        exerciseMode: targetExercise,
        taskIndex: 0,
        currentTask: firstTask,
        score: 0,
        combo: 0,
        maxCombo: 1,
        correct: 0,
        answered: 0,
        lives: 3,
        secondsLeft: 90,
        startedAt: Date.now(),
        usedHintOnCurrent: false,
        finished: false,
      });
    },
    [level, exerciseMode, activePreset, ionStats],
  );

  const startDuelSession = useCallback((duelCode: string) => {
    const generated = generateDuelTasks(duelCode);
    if (!generated.valid || generated.tasks.length === 0) return;

    setLevel(generated.level);
    setTab('train');
    setSession({
      gameMode: 'duel',
      level: generated.level,
      exerciseMode: 'mixed',
      duelCode: generated.normalizedCode,
      duelQueue: generated.tasks,
      taskIndex: 0,
      currentTask: generated.tasks[0],
      score: 0,
      combo: 0,
      maxCombo: 1,
      correct: 0,
      answered: 0,
      lives: 3,
      secondsLeft: 0,
      startedAt: Date.now(),
      usedHintOnCurrent: false,
      finished: false,
    });
  }, []);

  useEffect(() => {
    const { preset, duelCode } = parseTeacherPresetFromUrl(
      window.location.search,
    );
    if (duelCode) {
      startDuelSession(duelCode);
      return;
    }
    if (preset) {
      setActivePreset(preset);
      setLevel(preset.level);
      setExerciseMode(preset.exerciseMode);
      if (preset.formulaInputMode) {
        setFormulaInputMode(preset.formulaInputMode);
      }
      startStandardSession(
        'training',
        preset.level,
        preset.exerciseMode,
        preset,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finalizeSession = useCallback(
    (s: ActiveSession) => {
      const elapsed = Date.now() - s.startedAt;
      const accuracy =
        s.answered > 0 ? Math.round((s.correct / s.answered) * 100) : 0;

      if (s.gameMode === 'sprint' || s.gameMode === 'survival') {
        const updated = saveHighscore({
          level: s.level,
          gameMode: s.gameMode,
          score: s.score,
          accuracy,
          solved: s.correct,
          maxCombo: s.maxCombo,
        });
        setHighscores(updated);
      }

      let duelEntry: DuelResult | null = null;
      if (s.gameMode === 'duel' && s.duelCode) {
        const player = nickname.trim() || 'Labor-Spieler:in';
        const checkCode = computeResultCheckCode({
          duelCode: s.duelCode,
          score: s.score,
          correct: s.correct,
          timeMs: elapsed,
          nickname: player,
        });
        const updatedDuels = saveDuelResult({
          nickname: player,
          duelCode: s.duelCode,
          level: s.level,
          score: s.score,
          correct: s.correct,
          total: s.duelQueue?.length ?? 15,
          accuracy,
          timeMs: elapsed,
          checkCode,
        });
        setDuelResults(updatedDuels);
        duelEntry = updatedDuels[0];
      }

      setSession({
        ...s,
        finished: true,
        duelResult: duelEntry,
      });
    },
    [nickname],
  );

  useEffect(() => {
    if (!session || session.gameMode !== 'sprint' || session.finished) return;
    const timer = window.setInterval(() => {
      const curr = sessionRef.current;
      if (!curr || curr.finished || curr.gameMode !== 'sprint') return;
      if (curr.secondsLeft <= 1) {
        window.clearInterval(timer);
        finalizeSession({ ...curr, secondsLeft: 0 });
      } else {
        setSession((prev) =>
          prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null,
        );
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [session?.gameMode, session?.finished, session?.startedAt, finalizeSession]);

  const handleOpenHint = useCallback((ions: Ion[]) => {
    setHintIons(ions);
    setSession((prev) => {
      if (!prev || prev.finished) return prev;
      return {
        ...prev,
        usedHintOnCurrent: true,
        combo: 0,
      };
    });
  }, []);

  const handleTaskComplete = useCallback(
    (diag: DiagnosticResult) => {
      setSession((prev) => {
        if (!prev || prev.finished) return prev;
        const salt = prev.currentTask.salt;
        const updatedStats = recordIonOutcome({
          ionIds: [salt.cation.id, salt.anion.id],
          correct: diag.isCorrect,
          usedHint: prev.usedHintOnCurrent,
        });
        setIonStats(updatedStats);

        const nextAnswered = prev.answered + 1;
        const nextCorrect = prev.correct + (diag.isCorrect ? 1 : 0);

        let nextCombo = prev.combo;
        let pointsEarned = 0;

        if (diag.isCorrect) {
          if (prev.usedHintOnCurrent) {
            nextCombo = 0;
            pointsEarned = 10;
          } else {
            nextCombo = prev.combo + 1;
            const multiplier = Math.min(4, 1 + Math.floor((nextCombo - 1) / 3));
            const base =
              prev.level === 1 ? 20 : prev.level === 2 ? 30 : 40;
            const expertBonus =
              prev.currentTask.mode === 'name-to-formula' &&
              formulaInputMode === 'expert'
                ? 10
                : 0;
            pointsEarned = (base + expertBonus) * multiplier;
          }
          setTotalPoints(addTotalPoints(pointsEarned));
        } else {
          nextCombo = 0;
        }

        const multiplierNow = Math.min(
          4,
          1 + Math.floor(Math.max(0, nextCombo - 1) / 3),
        );
        const nextMaxCombo = Math.max(prev.maxCombo, multiplierNow);
        const nextLives =
          prev.gameMode === 'survival' && !diag.isCorrect
            ? Math.max(0, prev.lives - 1)
            : prev.lives;

        return {
          ...prev,
          score: prev.score + pointsEarned,
          combo: nextCombo,
          maxCombo: nextMaxCombo,
          correct: nextCorrect,
          answered: nextAnswered,
          lives: nextLives,
        };
      });
    },
    [formulaInputMode],
  );

  const handleNextTask = useCallback(() => {
    const curr = sessionRef.current;
    if (!curr) return;

    if (curr.gameMode === 'survival' && curr.lives <= 0) {
      finalizeSession(curr);
      return;
    }

    if (curr.gameMode === 'duel' && curr.duelQueue) {
      const nextIdx = curr.taskIndex + 1;
      if (nextIdx >= curr.duelQueue.length) {
        finalizeSession(curr);
        return;
      }
      setSession({
        ...curr,
        taskIndex: nextIdx,
        currentTask: curr.duelQueue[nextIdx],
        usedHintOnCurrent: false,
      });
      return;
    }

    const nextIdx = curr.taskIndex + 1;
    const prevKey = `${curr.currentTask.salt.cation.id}::${curr.currentTask.salt.anion.id}`;
    const nextTask = generateSingleTask({
      level: curr.level,
      exerciseMode: curr.exerciseMode,
      taskIndex: nextIdx,
      ionStats: curr.gameMode === 'training' ? ionStats : undefined,
      excludePairKey: prevKey,
      preset: activePreset ?? undefined,
    });

    setSession({
      ...curr,
      taskIndex: nextIdx,
      currentTask: nextTask,
      usedHintOnCurrent: false,
    });
  }, [activePreset, finalizeSession, ionStats]);

  const handleApplyPreset = (preset: TeacherPreset | null) => {
    setActivePreset(preset);
    if (preset) {
      setLevel(preset.level);
      setExerciseMode(preset.exerciseMode);
      if (preset.formulaInputMode) {
        setFormulaInputMode(preset.formulaInputMode);
      }
      startStandardSession(
        'training',
        preset.level,
        preset.exerciseMode,
        preset,
      );
    }
  };

  const handlePracticeWeakIons = (cationIds: string[], anionIds: string[]) => {
    const customPreset: TeacherPreset = {
      level,
      exerciseMode: 'mixed',
      allowedCationIds: cationIds.length > 0 ? cationIds : undefined,
      allowedAnionIds: anionIds.length > 0 ? anionIds : undefined,
      label: 'Schwächen-Training',
    };
    setActivePreset(customPreset);
    startStandardSession('training', level, 'mixed', customPreset);
  };

  const rank = useMemo(() => getRankForPoints(totalPoints), [totalPoints]);

  const weakIonPreview = useMemo(() => {
    return Object.values(ionStats)
      .map((s) => ({ stat: s, ion: getIonById(s.id) }))
      .filter(
        (x): x is { stat: IonStats; ion: Ion } =>
          Boolean(x.ion) &&
          x.ion!.level <= level &&
          (x.stat.misses > 0 || x.stat.needsReview),
      )
      .sort((a, b) => b.stat.weight - a.stat.weight)
      .slice(0, 4);
  }, [ionStats, level]);

  const isRunningSession = Boolean(session && !session.finished);
  const currentMultiplier = session
    ? Math.min(4, 1 + Math.floor(Math.max(0, session.combo - 1) / 3))
    : 1;

  const progressFraction = (() => {
    if (!session) return 0;
    if (session.gameMode === 'duel') {
      const total = session.duelQueue?.length ?? 15;
      return Math.min(100, Math.round(((session.taskIndex + 1) / total) * 100));
    }
    if (session.gameMode === 'sprint') {
      return Math.round((session.secondsLeft / 90) * 100);
    }
    if (session.gameMode === 'survival') {
      return Math.round((session.lives / 3) * 100);
    }
    return ((session.answered % 10) / 10) * 100;
  })();

  return (
    <div className="h-dvh overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* ZONE 1: Compact Fixed Header (shrink-0) */}
      <header className="shrink-0 pt-safe bg-white/95 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 z-30">
        <div className="max-w-5xl mx-auto px-3.5 sm:px-6 h-11 sm:h-12 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSession(null);
              setTab('train');
            }}
            className="touch-chip select-none flex items-center gap-2 text-left whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <FlaskConical className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              SALZ-COACH
            </span>
          </button>

          {/* Desktop concise text nav */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            {(
              [
                ['train', 'Training'],
                ['duel', 'Klassen-Duell'],
                ['progress', 'Problem-Ionen'],
                ['ranks', 'Ränge & Rekorde'],
              ] as [BottomTab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setSession(null);
                  setTab(key);
                }}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                  tab === key && !isRunningSession
                    ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                    : 'hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-0.5 shrink-0">
            <span className="text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 mr-1 select-none">
              v1.2
            </span>
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Hell-Modus aktivieren' : 'Dark Mode aktivieren'}
              className="touch-chip select-none min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Lehrkraft-Preset und Einstellungen"
              className="touch-chip select-none min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Settings className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* ZONE 2: Dynamic Middle Workspace (flex-1 min-h-0, no outer page scroll) */}
      <main className="flex-1 min-h-0 w-full max-w-5xl mx-auto flex flex-col lg:grid lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:gap-8 lg:px-6 overflow-hidden">
        {/* PRIMARY SMARTPHONE COLUMN */}
        <div className="flex-1 min-h-0 w-full max-w-[440px] mx-auto lg:mx-0 flex flex-col px-3 sm:px-4">
          {isRunningSession && session ? (
            /* ACTIVE EXERCISE: Strict 3-zone no-scroll layout */
            <div className="flex-1 min-h-0 flex flex-col pt-1.5">
              {/* Compact Session HUD + Progress Bar (shrink-0) */}
              <div className="shrink-0 mb-1.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() => setSession(null)}
                      aria-label="Training beenden"
                      className="touch-chip select-none min-w-[32px] min-h-[32px] -ml-1 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {session.duelCode
                        ? `Duell ${session.duelCode}`
                        : `Stufe ${session.level}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {session.gameMode === 'duel'
                        ? `${session.taskIndex + 1}/15`
                        : `${session.correct}/${session.answered}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 font-mono tabular-nums">
                    {session.gameMode === 'sprint' && (
                      <span
                        className={`flex items-center gap-1 font-bold ${
                          session.secondsLeft <= 15
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <Timer className="w-3.5 h-3.5" />
                        {session.secondsLeft}s
                      </span>
                    )}

                    {session.gameMode === 'survival' && (
                      <span
                        className="flex items-center gap-0.5 text-rose-600 dark:text-rose-400"
                        aria-label={`${session.lives} Leben übrig`}
                      >
                        {[0, 1, 2].map((i) => (
                          <Heart
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < session.lives
                                ? 'fill-rose-500 text-rose-500'
                                : 'text-slate-300 dark:text-slate-700'
                            }`}
                          />
                        ))}
                      </span>
                    )}

                    {session.combo >= 2 && (
                      <span className="flex items-center gap-0.5 font-bold text-amber-600 dark:text-amber-400">
                        <Flame className="w-3.5 h-3.5" />×{currentMultiplier}
                      </span>
                    )}

                    <span className="font-bold text-indigo-700 dark:text-indigo-300">
                      {session.score} Pkt.
                    </span>
                  </div>
                </div>

                <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      session.gameMode === 'sprint' && session.secondsLeft <= 15
                        ? 'bg-rose-500'
                        : 'bg-indigo-600 dark:bg-indigo-400'
                    }`}
                    style={{ width: `${Math.max(4, progressFraction)}%` }}
                  />
                </div>
              </div>

              {/* Active Exercise (contains middle flex-1 + pinned bottom footer) */}
              {session.currentTask.mode === 'name-to-formula' && (
                <NameToFormulaExercise
                  task={session.currentTask}
                  level={session.level}
                  inputMode={formulaInputMode}
                  onChangeInputMode={setFormulaInputMode}
                  onOpenHint={handleOpenHint}
                  onComplete={handleTaskComplete}
                  onNext={handleNextTask}
                />
              )}

              {session.currentTask.mode === 'formula-to-name' && (
                <FormulaToNameExercise
                  task={session.currentTask}
                  onOpenHint={handleOpenHint}
                  onComplete={handleTaskComplete}
                  onNext={handleNextTask}
                />
              )}

              {session.currentTask.mode === 'error-hunt' && (
                <ErrorHuntExercise
                  task={session.currentTask}
                  onOpenHint={handleOpenHint}
                  onComplete={handleTaskComplete}
                  onNext={handleNextTask}
                />
              )}
            </div>
          ) : session && session.finished ? (
            /* SESSION SUMMARY */
            <div className="flex-1 min-h-0 overflow-y-auto py-3">
              <SessionSummaryCard
                gameMode={session.gameMode}
                level={session.level}
                score={session.score}
                correct={session.correct}
                total={
                  session.gameMode === 'duel'
                    ? session.duelQueue?.length ?? 15
                    : session.answered
                }
                maxCombo={session.maxCombo}
                timeMs={Date.now() - session.startedAt}
                totalPoints={totalPoints}
                duelResult={session.duelResult}
                onReplay={() => {
                  if (session.gameMode === 'duel' && session.duelCode) {
                    startDuelSession(session.duelCode);
                  } else if (session.gameMode !== 'duel') {
                    startStandardSession(
                      session.gameMode,
                      session.level,
                      session.exerciseMode,
                    );
                  }
                }}
                onBackHome={() => setSession(null)}
              />
            </div>
          ) : tab === 'train' ? (
            /* LAUNCHPAD: Compact no-scroll layout on smartphone */
            <div className="flex-1 min-h-0 overflow-y-auto py-2.5 flex flex-col justify-between gap-2.5">
              <div className="space-y-2.5">
                {activePreset && (
                  <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-indigo-900 dark:text-indigo-200 truncate">
                        {activePreset.label || 'Lehrkraft-Preset aktiv'}
                      </p>
                      <p className="text-indigo-700/80 dark:text-indigo-300/80">
                        Stufe {activePreset.level} · {getExerciseModeLabel(activePreset.exerciseMode)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActivePreset(null)}
                      aria-label="Preset schließen"
                      className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                        Salze trainieren
                      </h1>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {IONS_DB.meta.levels[String(level) as '1' | '2' | '3']}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold tabular-nums text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                      {rank.title}
                    </span>
                  </div>

                  {/* Strict Difficulty Selector */}
                  <div>
                    <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Schwierigkeitsstufe
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([1, 2, 3] as DifficultyLevel[]).map((lvl) => {
                        const active = level === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => {
                              setLevel(lvl);
                              if (lvl === 1) setFormulaInputMode('guided');
                            }}
                            className={`touch-chip select-none min-h-[50px] px-2 py-1.5 rounded-xl border text-center transition-all active:scale-[0.98] ${
                              active
                                ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500 dark:border-indigo-400 shadow-xs'
                                : 'bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div className="text-sm font-bold leading-tight">
                              {LEVEL_SHORT[lvl].title}
                            </div>
                            <div
                              className={`text-[10px] mt-0.5 truncate ${
                                active
                                  ? 'text-indigo-100'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {LEVEL_SHORT[lvl].sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Four Exercise Modes */}
                  <div>
                    <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Übungsmodus
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          {
                            key: 'name-to-formula',
                            title: 'Name → Formel',
                            sub: formulaInputMode === 'guided' ? 'Waage & Chips' : 'Chemie-Tastatur',
                          },
                          {
                            key: 'formula-to-name',
                            title: 'Formel → Name',
                            sub: 'Wort-Baukasten',
                          },
                          {
                            key: 'error-hunt',
                            title: 'Fehlersuche',
                            sub: 'Swipe-Karten',
                          },
                          {
                            key: 'mixed',
                            title: 'Misch-Modus',
                            sub: 'Alle 3 kombiniert',
                          },
                        ] as { key: ExerciseMode; title: string; sub: string }[]
                      ).map((m) => {
                        const active = exerciseMode === m.key;
                        return (
                          <button
                            key={m.key}
                            type="button"
                            onClick={() => setExerciseMode(m.key)}
                            className={`touch-chip select-none min-h-[50px] px-2.5 py-1.5 rounded-xl border text-left transition-all active:scale-[0.98] ${
                              active
                                ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-500 dark:border-teal-400 text-teal-950 dark:text-teal-50'
                                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            <div className="text-sm font-bold leading-tight">
                              {m.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                              {m.sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Guided vs Expert toggle */}
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 px-3 py-1.5">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Formel-Eingabe
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {formulaInputMode === 'guided'
                          ? 'Geführt mit Waage'
                          : 'Experte (Tastatur)'}
                      </p>
                    </div>
                    <div className="flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800 shrink-0">
                      <button
                        type="button"
                        onClick={() => setFormulaInputMode('guided')}
                        className={`touch-chip select-none px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                          formulaInputMode === 'guided'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Geführt
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormulaInputMode('expert')}
                        className={`touch-chip select-none px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                          formulaInputMode === 'expert'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Experte
                      </button>
                    </div>
                  </div>
                </section>
              </div>

              {/* Primary Launchers anchored comfortably in bottom Thumb Zone */}
              <section className="space-y-2 pb-1">
                <button
                  type="button"
                  onClick={() => startStandardSession('training')}
                  className="touch-chip select-none w-full min-h-[52px] rounded-2xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all"
                >
                  <Play className="w-5 h-5" />
                  <span>Freies Training starten</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => startStandardSession('sprint')}
                    className="touch-chip select-none min-h-[52px] px-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-left flex items-center gap-2 active:scale-[0.98] transition-all"
                  >
                    <Timer className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        90s-Sprint
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Combo ×1–×4
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => startStandardSession('survival')}
                    className="touch-chip select-none min-h-[52px] px-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-400 text-left flex items-center gap-2 active:scale-[0.98] transition-all"
                  >
                    <Heart className="w-5 h-5 text-rose-500 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        3-Leben-Survival
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Endlos-Modus
                      </p>
                    </div>
                  </button>
                </div>

                <PWAInstallButton />
              </section>
            </div>
          ) : tab === 'duel' ? (
            <div className="flex-1 min-h-0 overflow-y-auto py-3">
              <DuelHub
                defaultLevel={level}
                nickname={nickname}
                onNicknameChange={setNickname}
                duelResults={duelResults}
                onAddManualDuelResult={(entry) =>
                  setDuelResults(saveDuelResult(entry))
                }
                onStartDuel={startDuelSession}
              />
            </div>
          ) : tab === 'progress' ? (
            <div className="flex-1 min-h-0 overflow-y-auto py-3">
              <ProgressView
                level={level}
                ionStats={ionStats}
                onSelectIonHint={(ions) => setHintIons(ions)}
                onPracticeWeakIons={handlePracticeWeakIons}
              />
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto py-3">
              <RanksAndHighscoresView
                totalPoints={totalPoints}
                highscores={highscores}
                initialLevel={level}
              />
            </div>
          )}
        </div>

        {/* DESKTOP SECONDARY LAB OVERVIEW PANEL */}
        <aside className="hidden lg:flex flex-col gap-4 py-4 overflow-y-auto min-h-0">
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Labor-Status
                </h2>
              </div>
              <span className="text-xs font-mono font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                {totalPoints} Pkt.
              </span>
            </div>

            <p className="text-lg font-extrabold text-slate-900 dark:text-white">
              {rank.title}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {IONS_DB.meta.levels[String(level) as '1' | '2' | '3']} ·{' '}
              {getExerciseModeLabel(exerciseMode)}
            </p>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Aktiver Modus</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {session ? getGameModeLabel(session.gameMode) : 'Startbereit'}
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Eingabe</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {formulaInputMode === 'guided' ? 'Geführt (Waage)' : 'Experte (Tastatur)'}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                Problem-Ionen (Stufe {level})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSession(null);
                  setTab('progress');
                }}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Alle ansehen
              </button>
            </div>

            {weakIonPreview.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Noch keine Schwächen erfasst. Fehlerhafte Ionen und Spickzettel-Aufgaben werden hier automatisch gesammelt.
              </p>
            ) : (
              <div className="space-y-2">
                {weakIonPreview.map(({ ion, stat }) => (
                  <button
                    key={ion.id}
                    type="button"
                    onClick={() => setHintIons([ion])}
                    className="w-full flex items-center justify-between text-xs py-1.5 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <span
                      className={`font-bold ${
                        isCation(ion)
                          ? 'text-indigo-700 dark:text-indigo-300'
                          : 'text-teal-700 dark:text-teal-300'
                      }`}
                    >
                      <ChemFormula html={ion.formulaHtml} /> · {ion.name}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {stat.misses} Fehler
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Touch-Bedienung &amp; Kurztipps
            </h3>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 leading-relaxed">
              <li>
                <strong>Spickzettel:</strong> Ionen-Chip 0,5 s gedrückt halten für Hauptgruppe oder Säure-Hinweis.
              </li>
              <li>
                <strong>Index ändern:</strong> Direkt auf dem Kation-/Anion-Baustein nach oben/unten wischen oder +/- tippen.
              </li>
              <li>
                <strong>Fehlersuche:</strong> Karte nach rechts (Richtig) oder links (Falsch) wischen und Fehlerursache wählen.
              </li>
            </ul>
          </section>
        </aside>
      </main>

      {/* ZONE 3: Fixed Bottom Tab Bar on Mobile (shrink-0 inside h-dvh shell, hidden during exercises) */}
      {!isRunningSession && (
        <nav
          aria-label="Hauptnavigation"
          className="lg:hidden shrink-0 pb-nav-safe bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-800 z-30"
        >
          <div className="max-w-[440px] mx-auto grid grid-cols-4 h-[54px]">
            {(
              [
                { key: 'train', label: 'Üben', icon: FlaskConical },
                { key: 'duel', label: 'Duell', icon: Swords },
                { key: 'progress', label: 'Schwächen', icon: Target },
                { key: 'ranks', label: 'Ränge', icon: Trophy },
              ] as const
            ).map(({ key, label, icon: Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setSession(null);
                    setTab(key);
                  }}
                  className={`touch-chip select-none flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition-colors ${
                    active
                      ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                      : 'text-slate-500 dark:text-slate-400 font-medium'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[11px] leading-none">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Spickzettel Popover */}
      <SpickzettelPopover ions={hintIons} onClose={() => setHintIons([])} />

      {/* Teacher Preset & Settings Modal */}
      <TeacherPresetModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        darkMode={darkMode}
        onToggleDarkMode={toggleDarkMode}
        hapticsEnabled={hapticsEnabled}
        onToggleHaptics={toggleHaptics}
        onResetStats={() => setIonStats(resetIonStats())}
        currentLevel={level}
        currentMode={exerciseMode}
        currentInputMode={formulaInputMode}
        activePreset={activePreset}
        onApplyPreset={handleApplyPreset}
      />

      {/* Offline indicator */}
      <OfflineIndicator />
    </div>
  );
}
