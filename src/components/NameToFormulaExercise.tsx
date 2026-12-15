import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Delete,
  RotateCcw,
} from 'lucide-react';
import {
  buildSaltFormulaTokens,
  diagnoseExpertFormula,
  diagnoseGuidedFormula,
  formatFormulaUnicode,
} from '../core/chemistry';
import { triggerHaptic } from '../core/storage';
import type {
  Anion,
  Cation,
  DiagnosticResult,
  DifficultyLevel,
  FormulaBuildState,
  FormulaInputMode,
  Ion,
  NameToFormulaTask,
} from '../core/types';
import { useLongPress } from '../hooks/useLongPress';
import { ChargeBalanceScale } from './ChargeBalanceScale';
import { ChemFormula } from './ChemFormula';

interface NameToFormulaExerciseProps {
  task: NameToFormulaTask;
  level: DifficultyLevel;
  inputMode: FormulaInputMode;
  onChangeInputMode: (mode: FormulaInputMode) => void;
  onOpenHint: (ions: Ion[]) => void;
  onComplete: (result: DiagnosticResult) => void;
  onNext: () => void;
  allowToggleInputMode?: boolean;
}

interface IonChipButtonProps {
  ion: Ion;
  variant: 'cation' | 'anion';
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
  onLongPressHint: () => void;
}

const IonChipButton: React.FC<IonChipButtonProps> = ({
  ion,
  variant,
  selected,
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

  const colorClasses =
    variant === 'cation'
      ? selected
        ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500 dark:border-indigo-400 shadow-xs'
        : 'bg-indigo-50/75 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-100 border-indigo-200 dark:border-indigo-800/80 hover:border-indigo-400'
      : selected
        ? 'bg-teal-600 text-white border-teal-600 dark:bg-teal-500 dark:border-teal-400 shadow-xs'
        : 'bg-teal-50/75 dark:bg-teal-950/40 text-teal-950 dark:text-teal-100 border-teal-200 dark:border-teal-800/80 hover:border-teal-400';

  return (
    <button
      type="button"
      disabled={disabled}
      {...pressHandlers}
      className={`touch-chip select-none min-h-[48px] px-2 py-1.5 rounded-xl border text-base font-semibold transition-all active:scale-[0.97] flex items-center justify-center ${colorClasses} disabled:opacity-60`}
    >
      <ChemFormula html={ion.formulaHtml} />
    </button>
  );
};

interface SwipeableIonSlotProps {
  label: string;
  variant: 'cation' | 'anion';
  ion: Cation | Anion | null;
  count: number;
  bracketed: boolean;
  disabled: boolean;
  onChangeCount: (next: number) => void;
  onToggleBracket: () => void;
  onLongPressHint: () => void;
}

const SwipeableIonSlot: React.FC<SwipeableIonSlotProps> = ({
  label,
  variant,
  ion,
  count,
  bracketed,
  disabled,
  onChangeCount,
  onToggleBracket,
  onLongPressHint,
}) => {
  const startYRef = useRef<number | null>(null);
  const startCountRef = useRef<number>(count);
  const longPressTimerRef = useRef<number | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (disabled || !ion) return;
    startYRef.current = e.clientY;
    startCountRef.current = count;
    e.currentTarget.setPointerCapture(e.pointerId);

    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      triggerHaptic('tap');
      onLongPressHint();
      startYRef.current = null;
    }, 520);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (startYRef.current === null || disabled || !ion) return;
    const dy = startYRef.current - e.clientY; // positive = swipe up
    if (Math.abs(dy) > 10 && longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    const steps = Math.trunc(dy / 24);
    const next = Math.max(1, Math.min(4, startCountRef.current + steps));
    if (next !== count) {
      triggerHaptic('tap');
      onChangeCount(next);
    }
  };

  const handlePointerUp = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    startYRef.current = null;
  };

  const borderTint =
    variant === 'cation'
      ? ion
        ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-indigo-950/30'
        : 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50'
      : ion
        ? 'border-teal-300 dark:border-teal-700 bg-teal-50/40 dark:bg-teal-950/30'
        : 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50';

  const textTint =
    variant === 'cation'
      ? 'text-indigo-700 dark:text-indigo-300'
      : 'text-teal-700 dark:text-teal-300';

  return (
    <div className={`rounded-2xl border p-1.5 flex flex-col gap-1 select-none ${borderTint}`}>
      <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400 px-0.5">
        <span>{label}</span>
        {ion && <span className="font-mono tabular-nums">Index {count}</span>}
      </div>

      {/* Vertically swipeable tile with strict touch-action: none */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        className="touch-swipe-slot touch-none select-none min-h-[46px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center px-2 cursor-ns-resize"
        title="Hoch/Runter wischen für Index 1–4"
      >
        {ion ? (
          <div className={`text-xl font-bold ${textTint}`}>
            {bracketed ? '(' : ''}
            <ChemFormula html={ion.baseHtml} />
            {bracketed ? ')' : ''}
            {count > 1 ? <sub>{count}</sub> : null}
          </div>
        ) : (
          <span className="text-xs text-slate-400 dark:text-slate-500">
            Unten antippen
          </span>
        )}
      </div>

      {/* Thumb controls: Index - / ( ) / + */}
      <div className="grid grid-cols-3 gap-1">
        <button
          type="button"
          disabled={disabled || !ion || count <= 1}
          onClick={() => {
            triggerHaptic('tap');
            onChangeCount(Math.max(1, count - 1));
          }}
          aria-label={`${label} Index verringern`}
          className="touch-chip select-none min-h-[42px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 disabled:opacity-40"
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        <button
          type="button"
          disabled={disabled || !ion}
          onClick={() => {
            triggerHaptic('tap');
            onToggleBracket();
          }}
          aria-label={`Klammer für ${label} umschalten`}
          aria-pressed={bracketed}
          className={`touch-chip select-none min-h-[42px] rounded-xl border font-mono text-sm font-bold transition-colors active:scale-95 disabled:opacity-40 ${
            bracketed
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-950 dark:border-slate-100'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          ( )
        </button>

        <button
          type="button"
          disabled={disabled || !ion || count >= 4}
          onClick={() => {
            triggerHaptic('tap');
            onChangeCount(Math.min(4, count + 1));
          }}
          aria-label={`${label} Index erhöhen`}
          className="touch-chip select-none min-h-[42px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 disabled:opacity-40"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

export const NameToFormulaExercise: React.FC<NameToFormulaExerciseProps> = ({
  task,
  level,
  inputMode,
  onChangeInputMode,
  onOpenHint,
  onComplete,
  onNext,
  allowToggleInputMode = true,
}) => {
  const [build, setBuild] = useState<FormulaBuildState>({
    cation: null,
    anion: null,
    cationCount: 1,
    anionCount: 1,
    cationBracketed: false,
    anionBracketed: false,
  });
  const [expertTokens, setExpertTokens] = useState<string[]>([]);
  const [result, setResult] = useState<DiagnosticResult | null>(null);

  useEffect(() => {
    setBuild({
      cation: null,
      anion: null,
      cationCount: 1,
      anionCount: 1,
      cationBracketed: false,
      anionBracketed: false,
    });
    setExpertTokens([]);
    setResult(null);
  }, [task.id]);

  const expertRaw = expertTokens.join('');

  const handleCheck = () => {
    if (result) return;
    const diag =
      inputMode === 'guided'
        ? diagnoseGuidedFormula(task.salt, build, level)
        : diagnoseExpertFormula(task.salt, expertRaw, level);

    if (diag.isCorrect && diag.softWarning) {
      setBuild((prev) => ({
        ...prev,
        cationBracketed: task.salt.cationNeedsBracket,
        anionBracketed: task.salt.anionNeedsBracket,
      }));
    }

    setResult(diag);
    triggerHaptic(diag.isCorrect ? 'success' : 'error');
    onComplete(diag);
  };

  const posCharge = build.cation ? build.cation.charge * build.cationCount : 0;
  const negCharge = build.anion ? build.anion.charge * build.anionCount : 0;

  const canSubmit =
    inputMode === 'guided'
      ? Boolean(build.cation && build.anion)
      : expertRaw.length > 0;

  const subscriptButtons = task.includeSevenSubscript
    ? [
        { label: '₂', val: '2' },
        { label: '₃', val: '3' },
        { label: '₄', val: '4' },
        { label: '₇', val: '7' },
      ]
    : [
        { label: '₂', val: '2' },
        { label: '₃', val: '3' },
        { label: '₄', val: '4' },
      ];

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* MIDDLE ZONE: Flex-1 scrollable container with pb-[96px] clearance */}
      <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-1.5 pb-[96px]">
        {/* Calm Compact Task Card */}
        <section className="shrink-0 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Name → Formel
            </span>

            {allowToggleInputMode && (
              <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  disabled={Boolean(result)}
                  onClick={() => onChangeInputMode('guided')}
                  className={`touch-chip select-none px-2.5 py-0.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                    inputMode === 'guided'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Geführt
                </button>
                <button
                  type="button"
                  disabled={Boolean(result)}
                  onClick={() => onChangeInputMode('expert')}
                  className={`touch-chip select-none px-2.5 py-0.5 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                    inputMode === 'expert'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Experte
                </button>
              </div>
            )}
          </div>

          <div className="text-center">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-snug">
              {task.salt.germanName}
            </h2>

            {/* Live formula preview */}
            <div className="mt-1.5 min-h-[38px] rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 px-3 py-1 flex items-center justify-center">
              {inputMode === 'guided' ? (
                build.cation || build.anion ? (
                  <div className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 flex items-baseline gap-0.5">
                    {build.cation && (
                      <span className="text-indigo-700 dark:text-indigo-300">
                        {build.cationBracketed ? '(' : ''}
                        <ChemFormula html={build.cation.baseHtml} />
                        {build.cationBracketed ? ')' : ''}
                        {build.cationCount > 1 ? <sub>{build.cationCount}</sub> : null}
                      </span>
                    )}
                    {build.anion && (
                      <span className="text-teal-700 dark:text-teal-300">
                        {build.anionBracketed ? '(' : ''}
                        <ChemFormula html={build.anion.baseHtml} />
                        {build.anionBracketed ? ')' : ''}
                        {build.anionCount > 1 ? <sub>{build.anionCount}</sub> : null}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    Kation &amp; Anion unten antippen
                  </span>
                )
              ) : expertRaw ? (
                <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  <ChemFormula plain={expertRaw} />
                </span>
              ) : (
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  Formel über Chemie-Tastatur eingeben
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Ergonomic Thumb Inputs */}
        <section className="flex flex-col gap-1.5">
          {inputMode === 'guided' ? (
            <>
              <ChargeBalanceScale
                positiveCharge={posCharge}
                negativeCharge={negCharge}
                hasBothIons={Boolean(build.cation && build.anion)}
              />

              {/* Construction slots with vertical swipe + buttons */}
              <div className="grid grid-cols-2 gap-1.5">
                <SwipeableIonSlot
                  label="Kation (+)"
                  variant="cation"
                  ion={build.cation}
                  count={build.cationCount}
                  bracketed={build.cationBracketed}
                  disabled={Boolean(result)}
                  onChangeCount={(next) =>
                    setBuild((prev) => ({
                      ...prev,
                      cationCount: next,
                      cationBracketed: next === 1 ? false : prev.cationBracketed,
                    }))
                  }
                  onToggleBracket={() =>
                    setBuild((prev) => ({
                      ...prev,
                      cationBracketed: !prev.cationBracketed,
                    }))
                  }
                  onLongPressHint={() => {
                    if (build.cation) onOpenHint([build.cation]);
                  }}
                />

                <SwipeableIonSlot
                  label="Anion (−)"
                  variant="anion"
                  ion={build.anion}
                  count={build.anionCount}
                  bracketed={build.anionBracketed}
                  disabled={Boolean(result)}
                  onChangeCount={(next) =>
                    setBuild((prev) => ({
                      ...prev,
                      anionCount: next,
                      anionBracketed: next === 1 ? false : prev.anionBracketed,
                    }))
                  }
                  onToggleBracket={() =>
                    setBuild((prev) => ({
                      ...prev,
                      anionBracketed: !prev.anionBracketed,
                    }))
                  }
                  onLongPressHint={() => {
                    if (build.anion) onOpenHint([build.anion]);
                  }}
                />
              </div>

              {/* 6 Ion Chips (3 Cations + 3 Anions) */}
              <div className="space-y-1">
                <div className="grid grid-cols-3 gap-1.5">
                  {task.chipCations.map((cat) => (
                    <IonChipButton
                      key={cat.id}
                      ion={cat}
                      variant="cation"
                      selected={build.cation?.id === cat.id}
                      disabled={Boolean(result)}
                      onSelect={() =>
                        setBuild((prev) => ({
                          ...prev,
                          cation: cat,
                          cationCount: 1,
                          cationBracketed: false,
                        }))
                      }
                      onLongPressHint={() => onOpenHint([cat])}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {task.chipAnions.map((an) => (
                    <IonChipButton
                      key={an.id}
                      ion={an}
                      variant="anion"
                      selected={build.anion?.id === an.id}
                      disabled={Boolean(result)}
                      onSelect={() =>
                        setBuild((prev) => ({
                          ...prev,
                          anion: an,
                          anionCount: 1,
                          anionBracketed: false,
                        }))
                      }
                      onLongPressHint={() => onOpenHint([an])}
                    />
                  ))}
                </div>
                <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 leading-tight pt-0.5">
                  Chip halten = Spickzettel · Baustein hoch/runter wischen = Index
                </p>
              </div>
            </>
          ) : (
            /* EXPERT MODE: Custom Chemistry Keyboard */
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 space-y-1.5">
              <div className="grid grid-cols-5 gap-1.5">
                {task.expertKeys.map((symbol) => (
                  <button
                    key={symbol}
                    type="button"
                    disabled={Boolean(result)}
                    onClick={() => {
                      triggerHaptic('tap');
                      setExpertTokens((prev) => [...prev, symbol]);
                    }}
                    className="touch-chip select-none min-h-[46px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 border border-slate-200 dark:border-slate-700 text-base font-bold text-slate-900 dark:text-slate-100 active:scale-95 transition-transform disabled:opacity-50"
                  >
                    {symbol}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {subscriptButtons.map((sub) => (
                  <button
                    key={sub.val}
                    type="button"
                    disabled={Boolean(result)}
                    onClick={() => {
                      triggerHaptic('tap');
                      setExpertTokens((prev) => [...prev, sub.val]);
                    }}
                    className="touch-chip select-none min-h-[46px] rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-lg font-mono font-bold text-indigo-800 dark:text-indigo-200 active:scale-95 transition-transform disabled:opacity-50"
                  >
                    {sub.label}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={Boolean(result)}
                  onClick={() => {
                    triggerHaptic('tap');
                    setExpertTokens((prev) => [...prev, '(']);
                  }}
                  className="touch-chip select-none min-h-[46px] rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-base font-mono font-bold text-teal-800 dark:text-teal-200 active:scale-95 disabled:opacity-50"
                >
                  (
                </button>
                <button
                  type="button"
                  disabled={Boolean(result)}
                  onClick={() => {
                    triggerHaptic('tap');
                    setExpertTokens((prev) => [...prev, ')']);
                  }}
                  className="touch-chip select-none min-h-[46px] rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-base font-mono font-bold text-teal-800 dark:text-teal-200 active:scale-95 disabled:opacity-50"
                >
                  )
                </button>

                {!task.includeSevenSubscript && (
                  <button
                    type="button"
                    disabled={Boolean(result) || expertTokens.length === 0}
                    onClick={() => {
                      triggerHaptic('tap');
                      setExpertTokens((prev) => prev.slice(0, -1));
                    }}
                    aria-label="Letztes Zeichen löschen"
                    className="touch-chip select-none min-h-[46px] rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center justify-center active:scale-95 disabled:opacity-40"
                  >
                    <Delete className="w-5 h-5" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={Boolean(result) || expertTokens.length === 0}
                  onClick={() => {
                    triggerHaptic('tap');
                    setExpertTokens([]);
                  }}
                  className="touch-chip select-none min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 active:scale-95 disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Leeren
                </button>

                {task.includeSevenSubscript && (
                  <button
                    type="button"
                    disabled={Boolean(result) || expertTokens.length === 0}
                    onClick={() => {
                      triggerHaptic('tap');
                      setExpertTokens((prev) => prev.slice(0, -1));
                    }}
                    aria-label="Letztes Zeichen löschen"
                    className="touch-chip select-none min-h-[42px] px-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-1.5 text-xs font-semibold active:scale-95 disabled:opacity-40"
                  >
                    <Delete className="w-4 h-4" />
                    Löschen
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ZERO-JUMP DIAGNOSTIC FEEDBACK + UNCOMPROMISINGLY FIXED BOTTOM ACTION BAR */}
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
                {!result.isCorrect && (
                  <p className="mt-1 text-[11px] font-bold">
                    Lösung:{' '}
                    <ChemFormula
                      tokens={buildSaltFormulaTokens(
                        task.salt.cation,
                        task.salt.cationCount,
                        task.salt.cationNeedsBracket,
                        task.salt.anion,
                        task.salt.anionCount,
                        task.salt.anionNeedsBracket,
                      )}
                      className="text-xs"
                    />{' '}
                    ({formatFormulaUnicode(task.salt.canonicalFormula)})
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenHint([task.salt.cation, task.salt.anion])}
              aria-label="Spickzettel öffnen"
              className="touch-chip select-none min-h-[50px] min-w-[50px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 text-xs font-semibold active:scale-[0.98] transition-transform"
            >
              <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden xs:inline">Hinweis</span>
            </button>

            {!result ? (
              <button
                type="button"
                disabled={!canSubmit}
                onClick={handleCheck}
                className="touch-chip select-none flex-1 min-h-[50px] rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white font-bold text-base active:scale-[0.98] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Prüfen
              </button>
            ) : (
              <button
                type="button"
                onClick={onNext}
                className="touch-chip select-none flex-1 min-h-[50px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-bold text-base active:scale-[0.98] transition-transform"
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
