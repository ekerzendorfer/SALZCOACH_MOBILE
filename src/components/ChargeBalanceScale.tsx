import React, { useEffect, useRef } from 'react';
import { CheckCircle2, Scale } from 'lucide-react';
import { formatChargeSigned } from '../core/chemistry';
import { triggerHaptic } from '../core/storage';

interface ChargeBalanceScaleProps {
  positiveCharge: number; // >= 0
  negativeCharge: number; // <= 0
  hasBothIons: boolean;
}

export const ChargeBalanceScale: React.FC<ChargeBalanceScaleProps> = ({
  positiveCharge,
  negativeCharge,
  hasBothIons,
}) => {
  const net = positiveCharge + negativeCharge;
  const isBalanced = hasBothIons && net === 0;
  const prevBalancedRef = useRef(false);

  useEffect(() => {
    if (isBalanced && !prevBalancedRef.current) {
      triggerHaptic('balance');
    }
    prevBalancedRef.current = isBalanced;
  }, [isBalanced]);

  const rawTilt = Math.max(-13, Math.min(13, -net * 3.2));

  return (
    <div
      className={`shrink-0 rounded-2xl border px-3.5 py-2 transition-colors duration-200 ${
        isBalanced
          ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-700'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex items-center justify-between text-xs font-medium mb-1">
        <span className="font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
          Kation {formatChargeSigned(positiveCharge)}
        </span>

        <span
          className={`flex items-center gap-1 font-semibold ${
            isBalanced
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {isBalanced ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Ausgeglichen · Σ = 0</span>
            </>
          ) : (
            <>
              <Scale className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tabular-nums">
                {hasBothIons ? `Bilanz Σ = ${formatChargeSigned(net)}` : 'Ladungswaage'}
              </span>
            </>
          )}
        </span>

        <span className="font-mono tabular-nums text-teal-700 dark:text-teal-300">
          Anion {formatChargeSigned(negativeCharge)}
        </span>
      </div>

      {/* Compact tilting balance beam */}
      <div className="relative h-5 flex flex-col items-center justify-center">
        <div
          className="w-full max-w-[240px] flex items-center justify-between transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ transform: `rotate(${rawTilt}deg)` }}
        >
          <div className="w-6 h-2 rounded-full bg-indigo-500/85 dark:bg-indigo-400" />
          <div
            className={`flex-1 h-1 mx-1 rounded-full transition-colors duration-200 ${
              isBalanced
                ? 'bg-emerald-500 dark:bg-emerald-400'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          />
          <div className="w-6 h-2 rounded-full bg-teal-500/85 dark:bg-teal-400" />
        </div>
        <div
          className={`w-0 h-0 border-l-[5px] border-r-[5px] border-b-[6px] border-l-transparent border-r-transparent -mt-0.5 transition-colors duration-200 ${
            isBalanced
              ? 'border-b-emerald-500 dark:border-b-emerald-400'
              : 'border-b-slate-400 dark:border-b-slate-600'
          }`}
        />
      </div>
    </div>
  );
};
