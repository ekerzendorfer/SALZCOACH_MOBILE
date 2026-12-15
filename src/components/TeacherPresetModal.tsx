import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Moon,
  QrCode,
  Sun,
  Trash2,
  Vibrate,
  X,
} from 'lucide-react';
import {
  capitalize,
  getAnionsForLevel,
  getCationsForLevel,
} from '../core/chemistry';
import {
  buildTeacherPresetUrl,
  getExerciseModeLabel,
} from '../core/storage';
import type {
  DifficultyLevel,
  ExerciseMode,
  FormulaInputMode,
  TeacherPreset,
} from '../core/types';
import { ChemFormula } from './ChemFormula';
import { PWAInstallButton } from './PWAInstallButton';

interface TeacherPresetModalProps {
  open: boolean;
  onClose: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  hapticsEnabled: boolean;
  onToggleHaptics: () => void;
  onResetStats: () => void;
  currentLevel: DifficultyLevel;
  currentMode: ExerciseMode;
  currentInputMode: FormulaInputMode;
  activePreset: TeacherPreset | null;
  onApplyPreset: (preset: TeacherPreset | null) => void;
}

export const TeacherPresetModal: React.FC<TeacherPresetModalProps> = ({
  open,
  onClose,
  darkMode,
  onToggleDarkMode,
  hapticsEnabled,
  onToggleHaptics,
  onResetStats,
  currentLevel,
  currentMode,
  currentInputMode,
  activePreset,
  onApplyPreset,
}) => {
  const [presetLevel, setPresetLevel] = useState<DifficultyLevel>(currentLevel);
  const [presetMode, setPresetMode] = useState<ExerciseMode>(currentMode);
  const [presetInput, setPresetInput] = useState<FormulaInputMode>(currentInputMode);
  const [presetLabel, setPresetLabel] = useState(activePreset?.label ?? '');
  const [selectedCats, setSelectedCats] = useState<string[]>(
    activePreset?.allowedCationIds ?? [],
  );
  const [selectedAns, setSelectedAns] = useState<string[]>(
    activePreset?.allowedAnionIds ?? [],
  );
  const [showIonFilter, setShowIonFilter] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPresetLevel(activePreset?.level ?? currentLevel);
    setPresetMode(activePreset?.exerciseMode ?? currentMode);
    setPresetInput(activePreset?.formulaInputMode ?? currentInputMode);
    setPresetLabel(activePreset?.label ?? '');
    setSelectedCats(activePreset?.allowedCationIds ?? []);
    setSelectedAns(activePreset?.allowedAnionIds ?? []);
    setConfirmReset(false);
  }, [open, activePreset, currentLevel, currentMode, currentInputMode]);

  const levelCations = getCationsForLevel(presetLevel);
  const levelAnions = getAnionsForLevel(presetLevel);

  const validSelectedCats = selectedCats.filter((id) =>
    levelCations.some((c) => c.id === id),
  );
  const validSelectedAns = selectedAns.filter((id) =>
    levelAnions.some((a) => a.id === id),
  );

  const builtPreset: TeacherPreset = {
    level: presetLevel,
    exerciseMode: presetMode,
    formulaInputMode: presetInput,
    allowedCationIds: validSelectedCats.length > 0 ? validSelectedCats : undefined,
    allowedAnionIds: validSelectedAns.length > 0 ? validSelectedAns : undefined,
    label: presetLabel.trim() || undefined,
  };

  const shareUrl = open ? buildTeacherPresetUrl(builtPreset) : '';

  useEffect(() => {
    if (!open || !shareUrl) return;
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, shareUrl]);

  if (!open) return null;

  const toggleId = (list: string[], id: string, setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Einstellungen und Lehrkraft-Preset"
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 pb-safe space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Einstellungen &amp; Lehrkraft-Preset
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* App Settings */}
        <section className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Darstellung &amp; Gerät
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="min-h-[48px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between text-sm font-semibold text-slate-800 dark:text-slate-100"
            >
              <span>{darkMode ? 'Dark Mode' : 'Hell-Modus'}</span>
              {darkMode ? (
                <Moon className="w-4 h-4 text-indigo-400" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleHaptics}
              className="min-h-[48px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between text-sm font-semibold text-slate-800 dark:text-slate-100"
            >
              <span>Haptik {hapticsEnabled ? 'An' : 'Aus'}</span>
              <Vibrate
                className={`w-4 h-4 ${
                  hapticsEnabled ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'
                }`}
              />
            </button>
          </div>

          <PWAInstallButton />
        </section>

        <div className="h-px bg-slate-200 dark:bg-slate-800" />

        {/* Teacher Preset Builder + Offline QR */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Lehrkraft-Preset per Link / QR-Code
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Konfiguriert Schüler-Handys direkt beim Scannen (100 % offline im Browser gerendert).
              </p>
            </div>
          </div>

          <input
            type="text"
            maxLength={40}
            value={presetLabel}
            onChange={(e) => setPresetLabel(e.target.value)}
            placeholder="Optionaler Titel, z. B. 4A Chemie-Übung"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
          />

          {/* Level */}
          <div className="grid grid-cols-3 gap-1.5">
            {([1, 2, 3] as DifficultyLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setPresetLevel(lvl)}
                className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                  presetLevel === lvl
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                Stufe {lvl}
              </button>
            ))}
          </div>

          {/* Exercise Mode */}
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                'mixed',
                'name-to-formula',
                'formula-to-name',
                'error-hunt',
              ] as ExerciseMode[]
            ).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPresetMode(mode)}
                className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                  presetMode === mode
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-950'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {getExerciseModeLabel(mode)}
              </button>
            ))}
          </div>

          {/* Input mode */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setPresetInput('guided')}
              className={`min-h-[40px] rounded-xl border text-xs font-semibold ${
                presetInput === 'guided'
                  ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              Geführt (mit Waage)
            </button>
            <button
              type="button"
              onClick={() => setPresetInput('expert')}
              className={`min-h-[40px] rounded-xl border text-xs font-semibold ${
                presetInput === 'expert'
                  ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              Experte (Tastatur)
            </button>
          </div>

          {/* Optional Ion Subset Filter */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
            <button
              type="button"
              onClick={() => setShowIonFilter((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <span>
                Optionale Ionen-Auswahl (
                {validSelectedCats.length + validSelectedAns.length === 0
                  ? 'alle der Stufe'
                  : `${validSelectedCats.length} Kat. / ${validSelectedAns.length} An.`}
                )
              </span>
              <span className="text-indigo-600 dark:text-indigo-400">
                {showIonFilter ? 'Zuklappen' : 'Auswählen'}
              </span>
            </button>

            {showIonFilter && (
              <div className="mt-3 space-y-2.5 max-h-44 overflow-y-auto pr-1">
                <div className="flex flex-wrap gap-1.5">
                  {levelCations.map((c) => {
                    const on = validSelectedCats.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleId(selectedCats, c.id, setSelectedCats)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                          on
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <ChemFormula html={c.formulaHtml} />
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {levelAnions.map((a) => {
                    const on = validSelectedAns.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => toggleId(selectedAns, a.id, setSelectedAns)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                          on
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <ChemFormula html={a.formulaHtml} /> {capitalize(a.name)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* QR Code Preview + Actions */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 flex flex-col items-center gap-3">
            {qrDataUrl ? (
              <div className="bg-white p-2.5 rounded-xl shadow-xs">
                <img
                  src={qrDataUrl}
                  alt="QR-Code für Lehrkraft-Preset"
                  className="w-44 h-44 block"
                />
              </div>
            ) : (
              <div className="w-44 h-44 rounded-xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-xs text-slate-500">
                QR-Code wird erzeugt…
              </div>
            )}

            <div className="w-full grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    Link kopiert
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Link kopieren
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyPreset(builtPreset);
                  onClose();
                }}
                className="min-h-[46px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                Preset anwenden
              </button>
            </div>

            {activePreset && (
              <button
                type="button"
                onClick={() => {
                  onApplyPreset(null);
                  onClose();
                }}
                className="text-xs text-rose-600 dark:text-rose-400 font-semibold py-1"
              >
                Aktives Preset entfernen
              </button>
            )}
          </div>
        </section>

        <div className="h-px bg-slate-200 dark:bg-slate-800" />

        {/* Reset learning stats */}
        <section className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Schwächen-Speicher zurücksetzen
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Löscht nur deine gespeicherten Problem-Ionen.
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[40px] px-3 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Zurücksetzen
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onResetStats();
                setConfirmReset(false);
              }}
              className="min-h-[40px] px-3 rounded-xl bg-rose-600 text-white text-xs font-semibold"
            >
              Wirklich löschen
            </button>
          )}
        </section>
      </div>
    </div>
  );
};
