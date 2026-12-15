import React, { useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Home,
  RotateCcw,
  Share2,
} from 'lucide-react';
import { getGameModeLabel, getRankForPoints } from '../core/storage';
import type { DifficultyLevel, DuelResult, GameMode } from '../core/types';

interface SessionSummaryCardProps {
  gameMode: GameMode;
  level: DifficultyLevel;
  score: number;
  correct: number;
  total: number;
  maxCombo: number;
  timeMs: number;
  totalPoints: number;
  duelResult?: DuelResult | null;
  onReplay: () => void;
  onBackHome: () => void;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const SessionSummaryCard: React.FC<SessionSummaryCardProps> = ({
  gameMode,
  level,
  score,
  correct,
  total,
  maxCombo,
  timeMs,
  totalPoints,
  duelResult,
  onReplay,
  onBackHome,
}) => {
  const [copied, setCopied] = useState(false);
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
  const rank = getRankForPoints(totalPoints);

  const shareText = duelResult
    ? `SALZ-COACH Klassen-Duell\nSpitzname: ${duelResult.nickname || 'Schüler:in'}\nDuell-Code: ${duelResult.duelCode}\nPunkte: ${duelResult.score} | Treffer: ${duelResult.correct}/${duelResult.total} (${duelResult.accuracy}%)\nZeit: ${formatDuration(duelResult.timeMs)} | Prüfcode: ${duelResult.checkCode}`
    : `SALZ-COACH (${getGameModeLabel(gameMode)}, Stufe ${level}): ${score} Punkte · ${accuracy}% Trefferquote · Max-Combo ×${maxCombo}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: duelResult
            ? `SALZ-COACH Duell ${duelResult.duelCode}`
            : 'SALZ-COACH Ergebnis',
          text: shareText,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    await handleCopy();
  };

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
        <div className="text-center space-y-1">
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            {getGameModeLabel(gameMode)} · Stufe {level}
          </p>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {duelResult ? `Duell ${duelResult.duelCode}` : 'Runde abgeschlossen'}
          </h2>
          {duelResult && (
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              {duelResult.nickname || 'Labor-Spieler:in'}
            </p>
          )}
        </div>

        {/* Big Score & Key Metrics */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-4 text-center">
          <p className="text-xs text-slate-500 dark:text-slate-400">Gesamtpunkte</p>
          <p className="text-4xl font-extrabold font-mono tabular-nums text-indigo-700 dark:text-indigo-300 mt-1">
            {score}
          </p>

          <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-center">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Treffer</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {correct}/{total} ({accuracy}%)
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Zeit</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {formatDuration(timeMs)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {duelResult ? 'Prüfcode' : 'Max-Combo'}
              </p>
              <p className="text-sm font-bold font-mono tabular-nums text-teal-700 dark:text-teal-300">
                {duelResult ? duelResult.checkCode : `×${maxCombo}`}
              </p>
            </div>
          </div>
        </div>

        {/* Rank Banner */}
        <div className="flex items-center justify-between gap-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/35 border border-indigo-200/70 dark:border-indigo-900 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <div>
              <p className="text-xs text-slate-600 dark:text-slate-400">Aktueller Rang</p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {rank.title}
              </p>
            </div>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-indigo-700 dark:text-indigo-300">
            {totalPoints} Gesamt-Pkt.
          </span>
        </div>

        {/* Shareable Result Card Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                Kopiert
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Kopieren
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="min-h-[48px] rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <Share2 className="w-4 h-4" />
            Teilen
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[50px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <Home className="w-4 h-4" />
            Übersicht
          </button>

          <button
            type="button"
            onClick={onReplay}
            className="min-h-[50px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <RotateCcw className="w-4 h-4" />
            Nochmal
          </button>
        </div>
      </section>
    </div>
  );
};
