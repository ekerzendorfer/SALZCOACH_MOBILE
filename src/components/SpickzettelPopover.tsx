import React from 'react';
import { BookOpen, X } from 'lucide-react';
import { capitalize, formatChargeSigned, isCation } from '../core/chemistry';
import type { Ion } from '../core/types';
import { ChemFormula } from './ChemFormula';

interface SpickzettelPopoverProps {
  ions: Ion[];
  onClose: () => void;
}

export const SpickzettelPopover: React.FC<SpickzettelPopoverProps> = ({
  ions,
  onClose,
}) => {
  if (ions.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-3 pb-safe"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Spickzettel"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <h3 className="text-base font-bold">Spickzettel</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Spickzettel schließen"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          {ions.map((ion) => {
            const cat = isCation(ion);
            return (
              <div
                key={ion.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3.5"
              >
                <div className="flex items-baseline justify-between gap-2 mb-1.5">
                  <div className="flex items-baseline gap-2.5">
                    <span
                      className={`text-lg font-bold ${
                        cat
                          ? 'text-indigo-700 dark:text-indigo-300'
                          : 'text-teal-700 dark:text-teal-300'
                      }`}
                    >
                      <ChemFormula html={ion.formulaHtml} />
                    </span>
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {capitalize(ion.name)}
                      {cat && ion.stock ? `(${ion.stock})` : ''}
                    </span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {cat ? 'Kation' : 'Anion'} · {formatChargeSigned(ion.charge)}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {ion.hint}
                </p>
              </div>
            );
          })}
        </div>

        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          Hinweis aktiv · Kein Combo-Bonus für diese Aufgabe, Ion wird zur Wiederholung vorgemerkt.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full min-h-[48px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 font-semibold text-sm active:scale-[0.98] transition-transform"
        >
          Verstanden
        </button>
      </div>
    </div>
  );
};
