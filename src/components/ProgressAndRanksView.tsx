import React, { useState } from 'react';
import { Award, BookOpen, Flame, Target, Trophy } from 'lucide-react';
import {
  capitalize,
  getAnionsForLevel,
  getCationsForLevel,
  getIonById,
  isCation,
} from '../core/chemistry';
import { getRankForPoints, RANKS } from '../core/storage';
import type {
  DifficultyLevel,
  HighscoreEntry,
  Ion,
  IonStats,
} from '../core/types';
import { ChemFormula } from './ChemFormula';

interface ProgressViewProps {
  level: DifficultyLevel;
  ionStats: Record<string, IonStats>;
  onSelectIonHint: (ions: Ion[]) => void;
  onPracticeWeakIons: (cationIds: string[], anionIds: string[]) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  level,
  ionStats,
  onSelectIonHint,
  onPracticeWeakIons,
}) => {
  const [showLexicon, setShowLexicon] = useState(false);

  const trackedEntries = Object.values(ionStats)
    .map((stat) => {
      const ion = getIonById(stat.id);
      if (!ion || ion.level > level) return null;
      const total = stat.hits + stat.misses;
      const accuracy = total > 0 ? Math.round((stat.hits / total) * 100) : 0;
      return { stat, ion, total, accuracy };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const problemIons = trackedEntries
    .filter((e) => e.stat.misses > 0 || e.stat.needsReview || e.accuracy < 75)
    .sort((a, b) => b.stat.weight - a.stat.weight || a.accuracy - b.accuracy);

  const handleTargetedPractice = () => {
    const weakCats = problemIons
      .filter((e) => isCation(e.ion))
      .slice(0, 5)
      .map((e) => e.ion.id);
    const weakAns = problemIons
      .filter((e) => !isCation(e.ion))
      .slice(0, 5)
      .map((e) => e.ion.id);
    onPracticeWeakIons(weakCats, weakAns);
  };

  const levelCations = getCationsForLevel(level);
  const levelAnions = getAnionsForLevel(level);

  return (
    <div className="space-y-4">
      {/* Problem-Ionen (Spaced Repetition) */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              Meine Problem-Ionen
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ionen mit Fehlern oder genutztem Spickzettel erscheinen im freien Training automatisch häufiger.
            </p>
          </div>
        </div>

        {problemIons.length === 0 ? (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 p-4 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Noch keine Problem-Ionen in Stufe {level}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Löse ein paar Aufgaben – dein persönliches Schwächen-Profil füllt sich automatisch.
            </p>
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {problemIons.slice(0, 8).map(({ stat, ion, accuracy }) => {
                const cat = isCation(ion);
                return (
                  <button
                    key={ion.id}
                    type="button"
                    onClick={() => onSelectIonHint([ion])}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-lg px-1.5 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-14 font-bold text-base shrink-0 ${
                          cat
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : 'text-teal-700 dark:text-teal-300'
                        }`}
                      >
                        <ChemFormula html={ion.formulaHtml} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {capitalize(ion.name)}
                          {cat && ion.stock ? `(${ion.stock})` : ''}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                          {stat.hits} Treffer · {stat.misses} Fehler
                          {stat.needsReview ? ' · Wiederholen' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          accuracy < 50
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {accuracy}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleTargetedPractice}
              className="w-full min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 text-white font-semibold text-sm active:scale-[0.98] transition-transform"
            >
              Problem-Ionen gezielt trainieren
            </button>
          </>
        )}
      </section>

      {/* Ion Reference (Strictly filtered to selected level!) */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <button
          type="button"
          onClick={() => setShowLexicon((v) => !v)}
          className="w-full flex items-center justify-between text-left min-h-[40px]"
        >
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              Ionen-Übersicht (Stufe {level})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {levelCations.length} Kationen · {levelAnions.length} Anionen – antippen für Merkhilfe
            </p>
          </div>
          <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            {showLexicon ? 'Ausblenden' : 'Anzeigen'}
          </span>
        </button>

        {showLexicon && (
          <div className="space-y-3 pt-1">
            <div>
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-1.5">
                Kationen (+)
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {levelCations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectIonHint([c])}
                    className="min-h-[46px] rounded-xl border border-indigo-200/80 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 px-2 py-1.5 text-center"
                  >
                    <div className="text-sm font-bold text-indigo-800 dark:text-indigo-200">
                      <ChemFormula html={c.formulaHtml} />
                    </div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                      {c.name}
                      {c.stock ? `(${c.stock})` : ''}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-teal-700 dark:text-teal-300 mb-1.5">
                Anionen (−)
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {levelAnions.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onSelectIonHint([a])}
                    className="min-h-[46px] rounded-xl border border-teal-200/80 dark:border-teal-900 bg-teal-50/50 dark:bg-teal-950/30 px-2 py-1.5 text-center"
                  >
                    <div className="text-sm font-bold text-teal-800 dark:text-teal-200">
                      <ChemFormula html={a.formulaHtml} />
                    </div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                      {capitalize(a.name)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

interface RanksAndHighscoresViewProps {
  totalPoints: number;
  highscores: HighscoreEntry[];
  initialLevel: DifficultyLevel;
}

export const RanksAndHighscoresView: React.FC<RanksAndHighscoresViewProps> = ({
  totalPoints,
  highscores,
  initialLevel,
}) => {
  const [filterLevel, setFilterLevel] = useState<DifficultyLevel>(initialLevel);
  const [filterMode, setFilterMode] = useState<'sprint' | 'survival'>('sprint');

  const currentRank = getRankForPoints(totalPoints);
  const progressPct = currentRank.nextPoints
    ? Math.min(
        100,
        Math.round(
          ((totalPoints - currentRank.minPoints) /
            (currentRank.nextPoints - currentRank.minPoints)) *
            100,
        ),
      )
    : 100;

  const filteredScores = highscores
    .filter((h) => h.level === filterLevel && h.gameMode === filterMode)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  return (
    <div className="space-y-4">
      {/* 6 Ranks Ladder */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Dein Labor-Rang</p>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {currentRank.title}
              </h2>
            </div>
          </div>
          <span className="font-mono text-sm font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
            {totalPoints} Pkt.
          </span>
        </div>

        <div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {currentRank.nextPoints
              ? `Noch ${currentRank.nextPoints - totalPoints} Punkte bis zum nächsten Rang`
              : 'Höchster Rang erreicht!'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          {RANKS.map((rank) => {
            const reached = totalPoints >= rank.minPoints;
            const isCurrent = rank.index === currentRank.index;
            return (
              <div
                key={rank.title}
                className={`rounded-xl border px-3 py-2 text-xs ${
                  isCurrent
                    ? 'border-indigo-400 dark:border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                    : reached
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40'
                      : 'border-slate-100 dark:border-slate-800/70 opacity-55'
                }`}
              >
                <p className="font-bold text-slate-900 dark:text-white truncate">
                  {rank.index + 1}. {rank.title}
                </p>
                <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  ab {rank.minPoints} Pkt.
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Local Highscore Table separated by Level 1/2/3 & Mode */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            Bestenliste
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setFilterMode('sprint')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
              filterMode === 'sprint'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            90s-Sprint
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('survival')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
              filterMode === 'survival'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            3-Leben-Survival
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {([1, 2, 3] as DifficultyLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setFilterLevel(lvl)}
              className={`min-h-[38px] rounded-xl border text-xs font-semibold transition-colors ${
                filterLevel === lvl
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-950 dark:border-slate-100'
                  : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              Stufe {lvl}
            </button>
          ))}
        </div>

        {filteredScores.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-5">
            Noch kein Rekord für Stufe {filterLevel} ({filterMode === 'sprint' ? '90s-Sprint' : '3-Leben-Survival'}).
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredScores.map((entry, idx) => (
              <div
                key={entry.id}
                className="py-2.5 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-slate-400 w-5 tabular-nums">
                    #{idx + 1}
                  </span>
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                      {entry.score} Punkte
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {entry.solved} gelöst · {entry.accuracy}% ·{' '}
                      <span className="inline-flex items-center gap-0.5">
                        <Flame className="w-3 h-3 text-amber-500" />×{entry.maxCombo}
                      </span>
                    </p>
                  </div>
                </div>
                <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {new Date(entry.date).toLocaleDateString('de-AT')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
