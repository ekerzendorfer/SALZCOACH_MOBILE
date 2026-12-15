import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  X,
} from 'lucide-react';
import { formatFormulaUnicode } from '../core/chemistry';
import { triggerHaptic } from '../core/storage';
import type {
  DiagnosticResult,
  ErrorHuntReason,
  ErrorHuntTask,
  Ion,
} from '../core/types';
import { ChemFormula } from './ChemFormula';

interface ErrorHuntExerciseProps {
  task: ErrorHuntTask;
  onOpenHint: (ions: Ion[]) => void;
  onComplete: (result: DiagnosticResult) => void;
  onNext: () => void;
}

const REASON_OPTIONS: { key: ErrorHuntReason; label: string; sub: string }[] = [
  { key: 'charge-index', label: 'Ladung / Index', sub: 'Bilanz oder nicht gekürzt' },
  { key: 'bracket', label: 'Klammer', sub: 'Vergessen oder überflüssig' },
  { key: 'name-stock', label: 'Name / Stock-Zahl', sub: 'Endung oder Ladungszahl' },
];

export const ErrorHuntExercise: React.FC<ErrorHuntExerciseProps> = ({
  task,
  onOpenHint,
  onComplete,
  onNext,
}) => {
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [awaitingReason, setAwaitingReason] = useState(false);
  const [result, setResult] = useState<DiagnosticResult | null>(null);
  const startXRef = useRef<number | null>(null);

  useEffect(() => {
    setDragX(0);
    setIsDragging(false);
    setAwaitingReason(false);
    setResult(null);
  }, [task.id]);

  const finishEvaluation = (diag: DiagnosticResult) => {
    setResult(diag);
    setAwaitingReason(false);
    setDragX(0);
    triggerHaptic(diag.isCorrect ? 'success' : 'error');
    onComplete(diag);
  };

  const handleChooseValid = () => {
    if (result || awaitingReason) return;
    if (task.isPairValid) {
      finishEvaluation({
        isCorrect: true,
        headline: 'Richtig erkannt!',
        message: task.explanation,
      });
    } else {
      finishEvaluation({
        isCorrect: false,
        errorType:
          task.errorReason === 'bracket'
            ? 'missing-bracket'
            : task.errorReason === 'name-stock'
              ? 'wrong-stock'
              : 'charge-imbalance',
        headline: 'Hier steckte ein Fehler!',
        message: task.explanation,
      });
    }
  };

  const handleChooseInvalid = () => {
    if (result || awaitingReason) return;
    triggerHaptic('tap');
    setDragX(0);
    setAwaitingReason(true);
  };

  const handlePickReason = (chosen: ErrorHuntReason) => {
    if (result) return;
    if (task.isPairValid) {
      finishEvaluation({
        isCorrect: false,
        headline: 'Diese Paarung war eigentlich richtig!',
        message: task.explanation,
      });
      return;
    }

    if (chosen === task.errorReason) {
      finishEvaluation({
        isCorrect: true,
        headline: 'Fehler exakt analysiert!',
        message: task.explanation,
      });
    } else {
      const actualLabel =
        REASON_OPTIONS.find((r) => r.key === task.errorReason)?.label ?? 'Fehler';
      finishEvaluation({
        isCorrect: false,
        headline: `Als falsch erkannt – Grund war „${actualLabel}“`,
        message: task.explanation,
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (result || awaitingReason) return;
    startXRef.current = e.clientX;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || startXRef.current === null) return;
    const dx = e.clientX - startXRef.current;
    setDragX(Math.max(-150, Math.min(150, dx)));
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    startXRef.current = null;
    if (dragX >= 80) {
      handleChooseValid();
    } else if (dragX <= -80) {
      handleChooseInvalid();
    } else {
      setDragX(0);
    }
  };

  const swipeRightStrength = Math.max(0, Math.min(1, dragX / 90));
  const swipeLeftStrength = Math.max(0, Math.min(1, -dragX / 90));

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* MIDDLE ZONE: Swipeable Card with 96px clearance */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col justify-center pb-[96px]">
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            transform: `translateX(${dragX}px) rotate(${dragX * 0.05}deg)`,
            transition: isDragging
              ? 'none'
              : 'transform 200ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className="touch-swipe-slot touch-none select-none relative rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xs cursor-grab active:cursor-grabbing"
        >
          {swipeRightStrength > 0.15 && (
            <div
              style={{ opacity: swipeRightStrength }}
              className="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-lg border-2 border-emerald-500 text-emerald-600 dark:text-emerald-400 font-bold text-xs tracking-wide"
            >
              RICHTIG
            </div>
          )}
          {swipeLeftStrength > 0.15 && (
            <div
              style={{ opacity: swipeLeftStrength }}
              className="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-lg border-2 border-rose-500 text-rose-600 dark:text-rose-400 font-bold text-xs tracking-wide"
            >
              FALSCH
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-4">
            <span>Fehlersuche</span>
            <span>← Falsch · Richtig →</span>
          </div>

          <div className="text-center py-3 space-y-3">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white text-balance">
              {task.shownName}
            </h2>

            <div className="w-12 h-px bg-slate-200 dark:bg-slate-800 mx-auto" />

            <div className="text-4xl font-extrabold tracking-tight text-indigo-700 dark:text-indigo-300">
              <ChemFormula tokens={task.shownFormulaTokens} />
            </div>
          </div>

          <p className="mt-3 text-[11px] text-center text-slate-400 dark:text-slate-500">
            Karte nach links/rechts wischen oder unten tippen
          </p>
        </div>
      </div>

      {/* UNCOMPROMISINGLY FIXED BOTTOM ACTION BAR */}
      <footer className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-action-safe shadow-[0_-4px_16px_rgba(15,23,42,0.06)] dark:shadow-[0_-4px_16px_rgba(0,0,0,0.35)]">
        <div className="max-w-[440px] mx-auto px-3 sm:px-4 pt-2 space-y-2">
          {/* ANTI-RATE-SPERRE */}
          {awaitingReason && !result && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 p-2.5 space-y-1.5">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Welcher Fehler steckt darin? (Anti-Rate-Check)
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {REASON_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handlePickReason(opt.key)}
                    className="touch-chip select-none min-h-[46px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500 flex items-center justify-between text-left active:scale-[0.98] transition-all"
                  >
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {opt.label}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {opt.sub}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ZERO-JUMP DIAGNOSTIC FEEDBACK */}
          {result && (
            <div
              role="status"
              className={`rounded-xl p-2.5 text-sm border max-h-[124px] overflow-y-auto flex items-start gap-2 ${
                result.isCorrect
                  ? 'bg-emerald-50 dark:bg-emerald-950/80 border-emerald-300 dark:border-emerald-700 text-emerald-950 dark:text-emerald-100'
                  : 'bg-rose-50 dark:bg-rose-950/80 border-rose-300 dark:border-rose-700 text-rose-950 dark:text-rose-100'
              }`}
            >
              {result.isCorrect ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="font-bold text-xs leading-snug">
                  {result.headline}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug opacity-95">
                  {result.message}
                </p>
                {!task.isPairValid && (
                  <p className="mt-1 text-[11px] font-bold">
                    Korrekt: {task.salt.germanName} ={' '}
                    {formatFormulaUnicode(task.salt.canonicalFormula)}
                  </p>
                )}
              </div>
            </div>
          )}

          {awaitingReason && !result ? (
            <button
              type="button"
              onClick={() => setAwaitingReason(false)}
              className="touch-chip select-none w-full min-h-[50px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm active:scale-[0.98]"
            >
              Abbrechen &amp; Karte nochmal ansehen
            </button>
          ) : !result ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleChooseInvalid}
                className="touch-chip select-none flex-1 min-h-[50px] rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold text-base flex items-center justify-center gap-2 active:scale-[0.97] transition-transform"
              >
                <X className="w-5 h-5" />
                Falsch
              </button>

              <button
                type="button"
                onClick={() => onOpenHint([task.salt.cation, task.salt.anion])}
                aria-label="Spickzettel öffnen"
                className="touch-chip select-none min-h-[50px] min-w-[50px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center active:scale-[0.97]"
              >
                <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </button>

              <button
                type="button"
                onClick={handleChooseValid}
                className="touch-chip select-none flex-1 min-h-[50px] rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold text-base flex items-center justify-center gap-2 active:scale-[0.97] transition-transform"
              >
                <Check className="w-5 h-5" />
                Richtig
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onNext}
              className="touch-chip select-none w-full min-h-[50px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-bold text-base active:scale-[0.98] transition-transform"
            >
              Nächste Karte
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
