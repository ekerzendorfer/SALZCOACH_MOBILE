import React, { useState } from 'react';
import {
  Check,
  Copy,
  Dices,
  Play,
  Share2,
  Swords,
  UserPlus,
} from 'lucide-react';
import {
  computeResultCheckCode,
  generateDuelCode,
  parseDuelCode,
} from '../core/prng';
import { saveNickname } from '../core/storage';
import type { DifficultyLevel, DuelResult } from '../core/types';

interface DuelHubProps {
  defaultLevel: DifficultyLevel;
  nickname: string;
  onNicknameChange: (name: string) => void;
  duelResults: DuelResult[];
  onAddManualDuelResult: (entry: Omit<DuelResult, 'id' | 'date'>) => void;
  onStartDuel: (duelCode: string) => void;
}

export const DuelHub: React.FC<DuelHubProps> = ({
  defaultLevel,
  nickname,
  onNicknameChange,
  duelResults,
  onAddManualDuelResult,
  onStartDuel,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<DifficultyLevel>(defaultLevel);
  const [codeInput, setCodeInput] = useState<string>(() =>
    generateDuelCode(defaultLevel),
  );
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showAddClassmate, setShowAddClassmate] = useState(false);
  const [mateName, setMateName] = useState('');
  const [mateScore, setMateScore] = useState('');
  const [mateCorrect, setMateCorrect] = useState('15');
  const [mateSeconds, setMateSeconds] = useState('90');
  const [mateCheck, setMateCheck] = useState('');

  const parsed = parseDuelCode(codeInput);

  const handleGenerateNew = (lvl: DifficultyLevel) => {
    setSelectedLevel(lvl);
    setCodeInput(generateDuelCode(lvl));
    setErrorMsg(null);
  };

  const handleCopyCode = async () => {
    if (!parsed.valid) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?duel=${parsed.normalized}`;
    const text = `SALZ-COACH Klassen-Duell · Code: ${parsed.normalized} (15 identische Aufgaben)\n${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleShareCode = async () => {
    if (!parsed.valid) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?duel=${parsed.normalized}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `SALZ-COACH Duell ${parsed.normalized}`,
          text: `Tritt gegen mich im SALZ-COACH Klassen-Duell an! Code: ${parsed.normalized}`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyCode();
  };

  const handleLaunch = () => {
    if (!parsed.valid) {
      setErrorMsg('Bitte gib einen gültigen Code ein, z. B. S1-4829 oder S2-1042.');
      return;
    }
    setErrorMsg(null);
    if (nickname.trim()) saveNickname(nickname);
    onStartDuel(parsed.normalized);
  };

  const handleAddMateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed.valid || !mateName.trim()) return;
    const score = Math.max(0, Number(mateScore) || 0);
    const correct = Math.max(0, Math.min(15, Number(mateCorrect) || 0));
    const timeMs = Math.max(1000, (Number(mateSeconds) || 60) * 1000);
    const expectedCheck = computeResultCheckCode({
      duelCode: parsed.normalized,
      score,
      correct,
      timeMs,
      nickname: mateName.trim(),
    });
    onAddManualDuelResult({
      nickname: mateName.trim(),
      duelCode: parsed.normalized,
      level: parsed.level,
      score,
      correct,
      total: 15,
      accuracy: Math.round((correct / 15) * 100),
      timeMs,
      checkCode: mateCheck.trim().toUpperCase() || expectedCheck,
    });
    setMateName('');
    setMateScore('');
    setMateCheck('');
    setShowAddClassmate(false);
  };

  const filteredTable = parsed.valid
    ? duelResults.filter((r) => r.duelCode === parsed.normalized)
    : duelResults;

  const displayResults = (
    filteredTable.length > 0 ? filteredTable : duelResults
  )
    .slice()
    .sort((a, b) => b.score - a.score || a.timeMs - b.timeMs);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Swords className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Klassen-Duell
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              15 identische, gemischte Aufgaben auf jedem Handy – komplett ohne Server.
            </p>
          </div>
        </div>

        {/* Nickname */}
        <div>
          <label
            htmlFor="duel-nickname"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Dein Spitzname (für die Ergebnis-Karte)
          </label>
          <input
            id="duel-nickname"
            type="text"
            maxLength={20}
            value={nickname}
            onChange={(e) => {
              onNicknameChange(e.target.value);
              saveNickname(e.target.value);
            }}
            placeholder="z. B. Lena 4B"
            className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Level selector for quick Seed generation */}
        <div>
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Neuen Duell-Code erzeugen
          </span>
          <div className="grid grid-cols-3 gap-2">
            {([1, 2, 3] as DifficultyLevel[]).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => handleGenerateNew(lvl)}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  selectedLevel === lvl
                    ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Dices className="w-3.5 h-3.5" />
                Stufe {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Code input + copy/share */}
        <div>
          <label
            htmlFor="duel-code"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
          >
            Duell-Code eingeben oder teilen
          </label>
          <div className="flex items-center gap-2">
            <input
              id="duel-code"
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value.toUpperCase());
                setErrorMsg(null);
              }}
              placeholder="S1-4829"
              className="flex-1 min-h-[50px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 font-mono text-lg font-bold tracking-wider text-center text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="button"
              onClick={handleCopyCode}
              disabled={!parsed.valid}
              aria-label="Duell-Code kopieren"
              className="min-h-[50px] min-w-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center disabled:opacity-40"
            >
              {copied ? (
                <Check className="w-5 h-5 text-emerald-600" />
              ) : (
                <Copy className="w-5 h-5" />
              )}
            </button>
            <button
              type="button"
              onClick={handleShareCode}
              disabled={!parsed.valid}
              aria-label="Duell-Code teilen"
              className="min-h-[50px] min-w-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center disabled:opacity-40"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
          {errorMsg && (
            <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium">
              {errorMsg}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleLaunch}
          disabled={!parsed.valid}
          className="w-full min-h-[52px] rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white font-bold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-40"
        >
          <Play className="w-5 h-5" />
          <span>
            Duell {parsed.valid ? parsed.normalized : ''} starten (15 Aufgaben)
          </span>
        </button>
      </section>

      {/* Local Classroom Duel Comparison Table */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Lokale Klassen-Tabelle
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {filteredTable.length > 0 && parsed.valid
                ? `Ergebnisse für ${parsed.normalized}`
                : 'Letzte Duell-Ergebnisse auf diesem Gerät'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddClassmate((v) => !v)}
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Eintragen
          </button>
        </div>

        {showAddClassmate && (
          <form
            onSubmit={handleAddMateSubmit}
            className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5"
          >
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Ergebnis eines Mitschülers für {parsed.normalized} vergleichen
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Spitzname"
                value={mateName}
                onChange={(e) => setMateName(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="number"
                required
                min={0}
                placeholder="Punkte"
                value={mateScore}
                onChange={(e) => setMateScore(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-mono text-slate-900 dark:text-white"
              />
              <input
                type="number"
                min={0}
                max={15}
                placeholder="Richtig (/15)"
                value={mateCorrect}
                onChange={(e) => setMateCorrect(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-mono text-slate-900 dark:text-white"
              />
              <input
                type="number"
                min={1}
                placeholder="Zeit (Sek.)"
                value={mateSeconds}
                onChange={(e) => setMateSeconds(e.target.value)}
                className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={4}
                placeholder="Prüfcode (optional)"
                value={mateCheck}
                onChange={(e) => setMateCheck(e.target.value.toUpperCase())}
                className="flex-1 min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-mono text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold"
              >
                Speichern
              </button>
            </div>
          </form>
        )}

        {displayResults.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
            Noch keine Duell-Runden abgeschlossen. Starte ein Klassen-Duell oben!
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {displayResults.slice(0, 8).map((entry, idx) => (
              <div
                key={entry.id}
                className="py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono font-bold text-slate-400 w-5 tabular-nums">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">
                      {entry.nickname || 'Anonym'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {entry.duelCode} · {entry.accuracy}% ·{' '}
                      {Math.round(entry.timeMs / 1000)}s · #{entry.checkCode}
                    </p>
                  </div>
                </div>
                <span className="font-mono font-bold text-sm text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
                  {entry.score} Pkt.
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
