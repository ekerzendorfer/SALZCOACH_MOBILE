import React, { useEffect, useState } from 'react';
import { AlertCircle, BookOpen, CheckCircle2 } from 'lucide-react';
import {
  buildGermanSaltNameFromParts,
  buildSaltFormulaTokens,
  diagnoseNameAnswer,
} from '../core/chemistry';
import { triggerHaptic } from '../core/storage';
import type {
  Anion,
  DiagnosticResult,
  FormulaToNameTask,
  Ion,
  StockNumeral,
} from '../core/types';
import { useLongPress } from '../hooks/useLongPress';
import { ChemFormula } from './ChemFormula';

interface FormulaToNameExerciseProps {
  task: FormulaToNameTask;
  onOpenHint: (ions: Ion[]) => void;
  onComplete: (result: DiagnosticResult) => void;
  onNext: () => void;
}

const STOCK_OPTIONS: StockNumeral[] = ['I', 'II', 'III', 'IV'];

interface WordChipProps {
  label: string;
  selected: boolean;
  variant: 'cation' | 'anion';
  disabled: boolean;
  onSelect: () => void;
  onLongPressHint: () => void;
}

const WordChip: React.FC<WordChipProps> = ({
  label,
  selected,
  variant,
  disabled,
  onSelect,
  onLongPressHint,
}) => {
  const pressHandlers = useLongPress({
    onTap: () => {
      if (!disabled) {
        triggerHaptic('tap');
        onSelect();
      }
    },
    onLongPress: onLongPressHint,
  });

  const styles =
    variant === 'cation'
      ? selected
        ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500 dark:border-indigo-400'
        : 'bg-indigo-50/75 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-100 border-indigo-200 dark:border-indigo-800'
      : selected
        ? 'bg-teal-600 text-white border-teal-600 dark:bg-teal-500 dark:border-teal-400'
        : 'bg-teal-50/75 dark:bg-teal-950/40 text-teal-950 dark:text-teal-100 border-teal-200 dark:border-teal-800';

  return (
    <button
      type="button"
      disabled={disabled}
      {...pressHandlers}
      className={`touch-chip select-none min-h-[48px] px-2.5 py-1.5 rounded-xl border text-sm font-semibold transition-all active:scale-[0.97] truncate ${styles} disabled:opacity-60`}
    >
      {label}
    </button>
  );
};

export const FormulaToNameExercise: React.FC<FormulaToNameExerciseProps> = ({
  task,
  onOpenHint,
  onComplete,
  onNext,
}) => {
  const [selectedCationName, setSelectedCationName] = useState<string | null>(null);
  const [needsStockWheel, setNeedsStockWheel] = useState(false);
  const [selectedStock, setSelectedStock] = useState<StockNumeral | null>(null);
  const [selectedAnion, setSelectedAnion] = useState<Anion | null>(null);
  const [result, setResult] = useState<DiagnosticResult | null>(null);

  useEffect(() => {
    setSelectedCationName(null);
    setNeedsStockWheel(false);
    setSelectedStock(null);
    setSelectedAnion(null);
    setResult(null);
  }, [task.id]);

  const previewName = (() => {
    if (!selectedCationName && !selectedAnion) return null;
    const catPart = selectedCationName ?? '…';
    const anPart = selectedAnion ? selectedAnion.name : '…';
    if (needsStockWheel) {
      return `${catPart}(${selectedStock ?? '?'})-${anPart}`;
    }
    return buildGermanSaltNameFromParts(catPart, null, anPart);
  })();

  const handleSelectCation = (option: FormulaToNameTask['cationNameOptions'][number]) => {
    setSelectedCationName(option.name);
    setNeedsStockWheel(option.variableValence);
    if (!option.variableValence) {
      setSelectedStock(null);
    }
  };

  const handleCheck = () => {
    if (result) return;
    const diag = diagnoseNameAnswer(
      task.salt,
      selectedCationName,
      needsStockWheel ? selectedStock : null,
      selectedAnion,
    );
    setResult(diag);
    triggerHaptic(diag.isCorrect ? 'success' : 'error');
    onComplete(diag);
  };

  const canSubmit = Boolean(selectedCationName && selectedAnion);

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* MIDDLE ZONE with 96px bottom clearance */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pb-[96px]">
        {/* Calm Compact Task Card */}
        <section className="shrink-0 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
            <span>Formel → Name</span>
            <span>Wort-Chip-Baukasten</span>
          </div>

          <div className="text-center">
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              <ChemFormula
                tokens={buildSaltFormulaTokens(
                  task.salt.cation,
                  task.salt.cationCount,
                  task.salt.cationNeedsBracket,
                  task.salt.anion,
                  task.salt.anionCount,
                  task.salt.anionNeedsBracket,
                )}
              />
            </div>

            {/* Live German spelling preview */}
            <div className="mt-1.5 min-h-[38px] rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 px-3 py-1 flex items-center justify-center">
              {previewName ? (
                <span className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 break-words">
                  {previewName}
                </span>
              ) : (
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  Kation{task.salt.cation.variableValence ? ', Stock-Zahl' : ''} &amp; Anion wählen
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Thumb Zone Word-Chip Builder */}
        <section className="flex flex-col gap-1.5">
          <div>
            <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
              1. Kation wählen
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {task.cationNameOptions.map((opt) => (
                <WordChip
                  key={opt.name}
                  label={opt.name}
                  variant="cation"
                  selected={selectedCationName === opt.name}
                  disabled={Boolean(result)}
                  onSelect={() => handleSelectCation(opt)}
                  onLongPressHint={() => onOpenHint([opt.representativeIon])}
                />
              ))}
            </div>
          </div>

          {/* Expandable horizontal Stock wheel */}
          {needsStockWheel && (
            <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800 px-2.5 py-1.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-semibold text-indigo-800 dark:text-indigo-200">
                  Stock-Zahl bestimmen
                </span>
                <span className="text-[10px] text-indigo-700/80 dark:text-indigo-300/80">
                  Aus Anionenladung
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {STOCK_OPTIONS.map((numeral) => {
                  const active = selectedStock === numeral;
                  return (
                    <button
                      key={numeral}
                      type="button"
                      disabled={Boolean(result)}
                      onClick={() => {
                        triggerHaptic('tap');
                        setSelectedStock(numeral);
                      }}
                      className={`touch-chip select-none min-h-[42px] rounded-xl font-mono text-sm font-bold border transition-all active:scale-95 ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-400 dark:text-slate-950 dark:border-indigo-400 shadow-xs'
                          : 'bg-white dark:bg-slate-900 text-indigo-900 dark:text-indigo-100 border-indigo-200 dark:border-indigo-800'
                      }`}
                    >
                      ({numeral})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <p className="text-[11px] font-semibold text-teal-700 dark:text-teal-300 mb-1">
              {needsStockWheel ? '3. Anion wählen' : '2. Anion wählen'}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {task.anionOptions.map((an) => (
                <WordChip
                  key={an.id}
                  label={`-${an.name}`}
                  variant="anion"
                  selected={selectedAnion?.id === an.id}
                  disabled={Boolean(result)}
                  onSelect={() => setSelectedAnion(an)}
                  onLongPressHint={() => onOpenHint([an])}
                />
              ))}
            </div>
          </div>

          <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 leading-tight pt-0.5">
            Chip gedrückt halten = Spickzettel
          </p>
        </section>
      </div>

      {/* UNCOMPROMISINGLY FIXED BOTTOM ACTION BAR */}
      <footer className="fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-action-safe shadow-[0_-4px_16px_rgba(15,23,42,0.06)] dark:shadow-[0_-4px_16px_rgba(0,0,0,0.35)]">
        <div className="max-w-[440px] mx-auto px-3 sm:px-4 pt-2 space-y-2">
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
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenHint([task.salt.cation, task.salt.anion])}
              aria-label="Spickzettel öffnen"
              className="touch-chip select-none min-h-[50px] min-w-[50px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 text-xs font-semibold active:scale-[0.98]"
            >
              <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden xs:inline">Hinweis</span>
            </button>

            {!result ? (
              <button
                type="button"
                disabled={!canSubmit}
                onClick={handleCheck}
                className="touch-chip select-none flex-1 min-h-[50px] rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white font-bold text-base active:scale-[0.98] transition-all disabled:opacity-40"
              >
                Prüfen
              </button>
            ) : (
              <button
                type="button"
                onClick={onNext}
                className="touch-chip select-none flex-1 min-h-[50px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-bold text-base active:scale-[0.98]"
              >
                Nächste Aufgabe
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
