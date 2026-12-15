import {
  buildGermanSaltName,
  buildGermanSaltNameFromParts,
  buildSaltComposition,
  buildSaltFormulaTokens,
  capitalize,
  chargeToStockNumeral,
  formatFormulaUnicode,
  getAnionsForLevel,
  getCationsForLevel,
  getFilteredConfusables,
  isCompatiblePair,
  plainFormulaToTokens,
} from './chemistry';
import {
  createMulberry32,
  parseDuelCode,
  shuffleDeterministic,
} from './prng';
import type {
  Anion,
  Cation,
  ConcreteTaskMode,
  DifficultyLevel,
  ErrorHuntReason,
  ErrorHuntTask,
  ExerciseMode,
  FormulaToNameTask,
  IonStats,
  NameToFormulaTask,
  SaltComposition,
  SaltTask,
  StockNumeral,
  TeacherPreset,
} from './types';

function pickWeighted<T>(
  items: T[],
  getWeight: (item: T) => number,
  rng: () => number,
): T {
  const weights = items.map((i) => Math.max(0.1, getWeight(i)));
  const total = weights.reduce((acc, w) => acc + w, 0);
  let r = rng() * total;
  for (let idx = 0; idx < items.length; idx++) {
    r -= weights[idx];
    if (r <= 0) return items[idx];
  }
  return items[items.length - 1];
}

export function getValidPairsForLevel(
  level: DifficultyLevel,
  preset?: Pick<TeacherPreset, 'allowedCationIds' | 'allowedAnionIds'>,
): { cation: Cation; anion: Anion }[] {
  const cations = getCationsForLevel(level, preset?.allowedCationIds);
  const anions = getAnionsForLevel(level, preset?.allowedAnionIds);

  const pairs: { cation: Cation; anion: Anion }[] = [];
  for (const c of cations) {
    for (const a of anions) {
      if (isCompatiblePair(c.id, a.id)) {
        pairs.push({ cation: c, anion: a });
      }
    }
  }

  // Safe fallback if a custom teacher subset accidentally contained only incompatible pairs
  if (pairs.length === 0) {
    const fallbackC = getCationsForLevel(level);
    const fallbackA = getAnionsForLevel(level);
    for (const c of fallbackC) {
      for (const a of fallbackA) {
        if (isCompatiblePair(c.id, a.id)) {
          pairs.push({ cation: c, anion: a });
        }
      }
    }
  }
  return pairs;
}

function pickSaltComposition(params: {
  level: DifficultyLevel;
  rng: () => number;
  ionStats?: Record<string, IonStats>;
  excludePairKey?: string;
  preset?: Pick<TeacherPreset, 'allowedCationIds' | 'allowedAnionIds'>;
}): SaltComposition {
  const { level, rng, ionStats, excludePairKey, preset } = params;
  const allPairs = getValidPairsForLevel(level, preset);
  const filtered =
    excludePairKey && allPairs.length > 1
      ? allPairs.filter((p) => `${p.cation.id}::${p.anion.id}` !== excludePairKey)
      : allPairs;

  const chosen = pickWeighted(
    filtered,
    (pair) => {
      if (!ionStats) return 1;
      const cw = ionStats[pair.cation.id]?.weight ?? 1;
      const aw = ionStats[pair.anion.id]?.weight ?? 1;
      const reviewBoost =
        (ionStats[pair.cation.id]?.needsReview ? 1.5 : 0) +
        (ionStats[pair.anion.id]?.needsReview ? 1.5 : 0);
      return cw + aw + reviewBoost;
    },
    rng,
  );

  return buildSaltComposition(chosen.cation, chosen.anion);
}

/**
 * Extracts chemical element symbols from an ion symbol string (e.g., "CH3COO" -> ["C", "H", "O"]).
 */
function extractElements(symbol: string): string[] {
  const matches = symbol.match(/[A-Z][a-z]?/g);
  return matches ? Array.from(new Set(matches)) : [];
}

function pickDistractors<T extends Cation | Anion>(
  target: T,
  pool: T[],
  maxLevel: DifficultyLevel,
  count: number,
  rng: () => number,
): T[] {
  const confusables = shuffleDeterministic(
    getFilteredConfusables(target, maxLevel),
    rng,
  );
  const picked: T[] = [];
  const usedIds = new Set<string>([target.id]);

  for (const conf of confusables) {
    if (picked.length >= count) break;
    if (!usedIds.has(conf.id)) {
      picked.push(conf);
      usedIds.add(conf.id);
    }
  }

  if (picked.length < count) {
    const rest = shuffleDeterministic(
      pool.filter((item) => !usedIds.has(item.id)),
      rng,
    );
    for (const item of rest) {
      if (picked.length >= count) break;
      picked.push(item);
      usedIds.add(item.id);
    }
  }

  return picked;
}

export function generateNameToFormulaTask(params: {
  salt: SaltComposition;
  level: DifficultyLevel;
  rng: () => number;
  taskIndex: number;
}): NameToFormulaTask {
  const { salt, level, rng, taskIndex } = params;
  const allCations = getCationsForLevel(level);
  const allAnions = getAnionsForLevel(level);

  const catDistractors = pickDistractors(salt.cation, allCations, level, 2, rng);
  const anDistractors = pickDistractors(salt.anion, allAnions, level, 2, rng);

  const chipCations = shuffleDeterministic([salt.cation, ...catDistractors], rng);
  const chipAnions = shuffleDeterministic([salt.anion, ...anDistractors], rng);

  // Build custom Expert keyboard element keys (8-10 elements: all required + plausible distractors)
  const keySet = new Set<string>();
  for (const el of extractElements(salt.cation.symbol)) keySet.add(el);
  for (const el of extractElements(salt.anion.symbol)) keySet.add(el);
  for (const c of catDistractors) {
    for (const el of extractElements(c.symbol)) keySet.add(el);
  }
  for (const a of anDistractors) {
    for (const el of extractElements(a.symbol)) keySet.add(el);
  }

  const commonExtras =
    level === 1
      ? ['Na', 'Ca', 'Mg', 'Al', 'Cl', 'O', 'S', 'N', 'C', 'H', 'P']
      : ['Fe', 'Cu', 'N', 'H', 'O', 'S', 'C', 'Cl', 'P', 'Cr', 'Mn'];

  for (const extra of commonExtras) {
    if (keySet.size >= 10) break;
    keySet.add(extra);
  }

  const expertKeys = Array.from(keySet).slice(0, 10).sort((a, b) => a.localeCompare(b));
  const includeSevenSubscript =
    level === 3 ||
    salt.anion.symbol.includes('7') ||
    anDistractors.some((a) => a.symbol.includes('7'));

  return {
    id: `ntf-${taskIndex}-${salt.cation.id}-${salt.anion.id}`,
    mode: 'name-to-formula',
    salt,
    chipCations,
    chipAnions,
    expertKeys,
    includeSevenSubscript,
  };
}

export function generateFormulaToNameTask(params: {
  salt: SaltComposition;
  level: DifficultyLevel;
  rng: () => number;
  taskIndex: number;
}): FormulaToNameTask {
  const { salt, level, rng, taskIndex } = params;
  const allCations = getCationsForLevel(level);
  const allAnions = getAnionsForLevel(level);

  // Deduplicate cation options by German element name (so "Eisen" appears once!)
  const cationByName = new Map<
    string,
    { name: string; variableValence: boolean; representativeIon: Cation }
  >();
  for (const c of allCations) {
    const existing = cationByName.get(c.name);
    if (!existing) {
      cationByName.set(c.name, {
        name: c.name,
        variableValence: c.variableValence,
        representativeIon: c,
      });
    } else if (c.variableValence) {
      existing.variableValence = true;
    }
  }

  const targetEntry = {
    name: salt.cation.name,
    variableValence: cationByName.get(salt.cation.name)?.variableValence ?? salt.cation.variableValence,
    representativeIon: salt.cation,
  };

  const chosenCatNames = new Set<string>([salt.cation.name]);
  const catOptions = [targetEntry];

  // Prioritize confusable cation names (strictly level <= maxLevel)
  const catConfusables = shuffleDeterministic(
    getFilteredConfusables(salt.cation, level),
    rng,
  );
  for (const conf of catConfusables) {
    if (catOptions.length >= 4) break;
    if (!chosenCatNames.has(conf.name)) {
      const entry = cationByName.get(conf.name);
      if (entry) {
        catOptions.push(entry);
        chosenCatNames.add(conf.name);
      }
    }
  }

  if (catOptions.length < 4) {
    const remainingNames = shuffleDeterministic(
      Array.from(cationByName.values()).filter((e) => !chosenCatNames.has(e.name)),
      rng,
    );
    for (const entry of remainingNames) {
      if (catOptions.length >= 4) break;
      catOptions.push(entry);
      chosenCatNames.add(entry.name);
    }
  }

  const anDistractors = pickDistractors(salt.anion, allAnions, level, 3, rng);
  const anionOptions = shuffleDeterministic([salt.anion, ...anDistractors], rng);

  return {
    id: `ftn-${taskIndex}-${salt.cation.id}-${salt.anion.id}`,
    mode: 'formula-to-name',
    salt,
    cationNameOptions: shuffleDeterministic(catOptions, rng),
    anionOptions,
  };
}

export function generateErrorHuntTask(params: {
  salt: SaltComposition;
  level: DifficultyLevel;
  rng: () => number;
  taskIndex: number;
}): ErrorHuntTask {
  const { salt, level, rng, taskIndex } = params;
  const isPairValid = rng() < 0.5;

  if (isPairValid) {
    return {
      id: `eh-${taskIndex}-${salt.cation.id}-${salt.anion.id}-ok`,
      mode: 'error-hunt',
      salt,
      shownName: salt.germanName,
      shownFormulaTokens: plainFormulaToTokens(salt.canonicalFormula),
      shownFormulaPlain: salt.canonicalFormula,
      isPairValid: true,
      explanation: `Korrekt! ${salt.germanName} besteht aus ${salt.cationCount}× ${formatFormulaUnicode(salt.cation.symbol)} (+${salt.cation.charge * salt.cationCount}) und ${salt.anionCount}× ${formatFormulaUnicode(salt.anion.symbol)} (−${Math.abs(salt.anion.charge) * salt.anionCount}).`,
    };
  }

  // Pick a deliberate, authentic chemical mistake from the 3 categories
  const possibleReasons: ErrorHuntReason[] = ['charge-index', 'name-stock'];
  // Bracket error is super natural whenever either ion is polyatomic, or we can add a superfluous bracket
  possibleReasons.push('bracket');

  const reason = possibleReasons[Math.floor(rng() * possibleReasons.length)];

  if (reason === 'bracket') {
    // Prefer missing bracket on polyatomic ion with count > 1 (classic CaOH₂)
    if (salt.anionNeedsBracket) {
      const tokens = buildSaltFormulaTokens(
        salt.cation,
        salt.cationCount,
        salt.cationNeedsBracket,
        salt.anion,
        salt.anionCount,
        false,
      );
      const plain = `${salt.cationNeedsBracket ? `(${salt.cation.symbol})` : salt.cation.symbol}${salt.cationCount > 1 ? salt.cationCount : ''}${salt.anion.symbol}${salt.anionCount}`;
      return {
        id: `eh-${taskIndex}-${salt.cation.id}-${salt.anion.id}-br`,
        mode: 'error-hunt',
        salt,
        shownName: salt.germanName,
        shownFormulaTokens: tokens,
        shownFormulaPlain: plain,
        isPairValid: false,
        errorReason: 'bracket',
        explanation: `Klammer vergessen! Das mehratomige Ion ${formatFormulaUnicode(salt.anion.symbol)} kommt ${salt.anionCount}-mal vor → richtig: ${formatFormulaUnicode(salt.canonicalFormula)}.`,
      };
    }

    if (salt.cationNeedsBracket) {
      const tokens = buildSaltFormulaTokens(
        salt.cation,
        salt.cationCount,
        false,
        salt.anion,
        salt.anionCount,
        salt.anionNeedsBracket,
      );
      const plain = `${salt.cation.symbol}${salt.cationCount}${salt.anionNeedsBracket ? `(${salt.anion.symbol})` : salt.anion.symbol}${salt.anionCount > 1 ? salt.anionCount : ''}`;
      return {
        id: `eh-${taskIndex}-${salt.cation.id}-${salt.anion.id}-br`,
        mode: 'error-hunt',
        salt,
        shownName: salt.germanName,
        shownFormulaTokens: tokens,
        shownFormulaPlain: plain,
        isPairValid: false,
        errorReason: 'bracket',
        explanation: `Klammer vergessen! Das mehratomige Kation ${formatFormulaUnicode(salt.cation.symbol)} kommt ${salt.cationCount}-mal vor → richtig: ${formatFormulaUnicode(salt.canonicalFormula)}.`,
      };
    }

    // Otherwise add an unnecessary bracket (e.g. Na(NO₃) or (Ca)Cl₂)
    const bracketAnion = salt.anion.polyatomic || !salt.cationNeedsBracket;
    const tokens = buildSaltFormulaTokens(
      salt.cation,
      salt.cationCount,
      bracketAnion ? salt.cationNeedsBracket : true,
      salt.anion,
      salt.anionCount,
      bracketAnion ? true : salt.anionNeedsBracket,
    );
    return {
      id: `eh-${taskIndex}-${salt.cation.id}-${salt.anion.id}-br-extra`,
      mode: 'error-hunt',
      salt,
      shownName: salt.germanName,
      shownFormulaTokens: tokens,
      shownFormulaPlain: salt.canonicalFormula,
      isPairValid: false,
      errorReason: 'bracket',
      explanation: `Überflüssige Klammer! Bei Index 1 oder einatomigen Ionen setzt man keine Klammern → richtig: ${formatFormulaUnicode(salt.canonicalFormula)}.`,
    };
  }

  if (reason === 'name-stock') {
    // 1. If variable valence in level >= 2, corrupt the Stock numeral
    if (salt.cation.variableValence && salt.cation.stock && rng() < 0.55) {
      const altStocks: StockNumeral[] = (['I', 'II', 'III', 'IV'] as StockNumeral[]).filter(
        (s) => s !== salt.cation.stock,
      );
      // Prefer realistic nearby stock number
      const preferred =
        salt.cation.charge === 2
          ? 'III'
          : salt.cation.charge === 3
            ? 'II'
            : salt.cation.charge === 1
              ? 'II'
              : 'II';
      const wrongStock: StockNumeral =
        preferred !== salt.cation.stock ? preferred : altStocks[0];
      const wrongName = buildGermanSaltNameFromParts(
        salt.cation.name,
        wrongStock,
        salt.anion.name,
      );
      return {
        id: `eh-${taskIndex}-${salt.cation.id}-${salt.anion.id}-ns`,
        mode: 'error-hunt',
        salt,
        shownName: wrongName,
        shownFormulaTokens: plainFormulaToTokens(salt.canonicalFormula),
        shownFormulaPlain: salt.canonicalFormula,
        isPairValid: false,
        errorReason: 'name-stock',
        explanation: `Falsche Stock-Zahl! In ${formatFormulaUnicode(salt.canonicalFormula)} trägt ${salt.cation.name} die Ladung +${salt.cation.charge} (${salt.cation.stock}), daher heißt es ${salt.germanName}.`,
      };
    }

    // 2. Otherwise corrupt anion name using a level-filtered confusable (-id/-it/-at)
    const anConfusables = getFilteredConfusables(salt.anion, level);
    const allAnions = getAnionsForLevel(level).filter((a) => a.id !== salt.anion.id);
    const wrongAnion =
      anConfusables.length > 0
        ? anConfusables[Math.floor(rng() * anConfusables.length)]
        : allAnions[Math.floor(rng() * allAnions.length)];

    const wrongName = buildGermanSaltName(salt.cation, wrongAnion);
    return {
      id: `eh-${taskIndex}-${salt.cation.id}-${salt.anion.id}-an`,
      mode: 'error-hunt',
      salt,
      shownName: wrongName,
      shownFormulaTokens: plainFormulaToTokens(salt.canonicalFormula),
      shownFormulaPlain: salt.canonicalFormula,
      isPairValid: false,
      errorReason: 'name-stock',
      explanation: `Falscher Anion-Name! ${formatFormulaUnicode(salt.anion.symbol)} heißt ${capitalize(salt.anion.name)} (nicht ${capitalize(wrongAnion.name)}) → richtig: ${salt.germanName}.`,
    };
  }

  // Default: 'charge-index' (either unreduced ratio or swapped/wrong index)
  if (salt.cationCount === 1 && salt.anionCount === 1 && Math.abs(salt.cation.charge) >= 2 && rng() < 0.5) {
    // Classic unreduced ratio like Ca2O2 or Mg2S2 or Al2(PO4)2
    const mult = 2;
    const tokens = buildSaltFormulaTokens(
      salt.cation,
      mult,
      salt.cation.polyatomic,
      salt.anion,
      mult,
      salt.anion.polyatomic,
    );
    return {
      id: `eh-${taskIndex}-${salt.cation.id}-${salt.anion.id}-unred`,
      mode: 'error-hunt',
      salt,
      shownName: salt.germanName,
      shownFormulaTokens: tokens,
      shownFormulaPlain: `${salt.cation.symbol}2${salt.anion.symbol}2`,
      isPairValid: false,
      errorReason: 'charge-index',
      explanation: `Verhältnis nicht gekürzt! Das Verhältnis 2:2 lässt sich durch 2 kürzen → richtig: ${formatFormulaUnicode(salt.canonicalFormula)}.`,
    };
  }

  // Otherwise mutate cationCount or anionCount so charge balance breaks
  let badCat = salt.cationCount;
  let badAn = salt.anionCount;
  if (badCat !== badAn && rng() < 0.5) {
    // Swap indices (e.g. Na2Cl instead of NaCl, or Fe3(SO4)2 instead of Fe2(SO4)3)
    [badCat, badAn] = [badAn, badCat];
  } else if (badAn === 1) {
    badAn = 2;
  } else {
    badAn = 1;
  }

  const badPos = salt.cation.charge * badCat;
  const badNeg = salt.anion.charge * badAn;
  const tokens = buildSaltFormulaTokens(
    salt.cation,
    badCat,
    salt.cation.polyatomic && badCat > 1,
    salt.anion,
    badAn,
    salt.anion.polyatomic && badAn > 1,
  );

  return {
    id: `eh-${taskIndex}-${salt.cation.id}-${salt.anion.id}-chg`,
    mode: 'error-hunt',
    salt,
    shownName: salt.germanName,
    shownFormulaTokens: tokens,
    shownFormulaPlain: `${salt.cation.symbol}${badCat}${salt.anion.symbol}${badAn}`,
    isPairValid: false,
    errorReason: 'charge-index',
    explanation: `Ladungsausgleich/Index falsch! Aktuell +${badPos} vs. −${Math.abs(badNeg)} (nicht neutral) → richtig: ${formatFormulaUnicode(salt.canonicalFormula)}.`,
  };
}

export function pickConcreteMode(
  exerciseMode: ExerciseMode,
  taskIndex: number,
  rng: () => number,
): ConcreteTaskMode {
  if (exerciseMode !== 'mixed') return exerciseMode;
  const cycle: ConcreteTaskMode[] = [
    'name-to-formula',
    'formula-to-name',
    'error-hunt',
  ];
  // Intelligent rotation with slight variety every 3 tasks
  if (taskIndex % 3 === 0) return cycle[0];
  if (taskIndex % 3 === 1) return cycle[1];
  return rng() < 0.85 ? cycle[2] : cycle[0];
}

export function generateSingleTask(params: {
  level: DifficultyLevel;
  exerciseMode: ExerciseMode;
  taskIndex: number;
  rng?: () => number;
  ionStats?: Record<string, IonStats>;
  excludePairKey?: string;
  preset?: Pick<TeacherPreset, 'allowedCationIds' | 'allowedAnionIds'>;
}): SaltTask {
  const rng = params.rng ?? Math.random;
  const salt = pickSaltComposition({
    level: params.level,
    rng,
    ionStats: params.ionStats,
    excludePairKey: params.excludePairKey,
    preset: params.preset,
  });

  const concreteMode = pickConcreteMode(params.exerciseMode, params.taskIndex, rng);

  if (concreteMode === 'name-to-formula') {
    return generateNameToFormulaTask({
      salt,
      level: params.level,
      rng,
      taskIndex: params.taskIndex,
    });
  }
  if (concreteMode === 'formula-to-name') {
    return generateFormulaToNameTask({
      salt,
      level: params.level,
      rng,
      taskIndex: params.taskIndex,
    });
  }
  return generateErrorHuntTask({
    salt,
    level: params.level,
    rng,
    taskIndex: params.taskIndex,
  });
}

/**
 * Deterministically generates exactly 15 identical mixed tasks from a Duel Code (e.g. "S2-4829").
 */
export function generateDuelTasks(duelCode: string): {
  valid: boolean;
  level: DifficultyLevel;
  normalizedCode: string;
  tasks: SaltTask[];
} {
  const parsed = parseDuelCode(duelCode);
  if (!parsed.valid) {
    return {
      valid: false,
      level: 1,
      normalizedCode: parsed.normalized,
      tasks: [],
    };
  }

  const rng = createMulberry32(parsed.seedNumber);
  const tasks: SaltTask[] = [];
  let lastPairKey = '';
  const modeSchedule: ConcreteTaskMode[] = [
    'name-to-formula',
    'formula-to-name',
    'error-hunt',
    'name-to-formula',
    'formula-to-name',
    'error-hunt',
    'name-to-formula',
    'formula-to-name',
    'error-hunt',
    'name-to-formula',
    'formula-to-name',
    'error-hunt',
    'name-to-formula',
    'formula-to-name',
    'error-hunt',
  ];

  for (let i = 0; i < 15; i++) {
    const salt = pickSaltComposition({
      level: parsed.level,
      rng,
      excludePairKey: lastPairKey,
    });
    lastPairKey = `${salt.cation.id}::${salt.anion.id}`;

    const mode = modeSchedule[i];
    if (mode === 'name-to-formula') {
      tasks.push(
        generateNameToFormulaTask({
          salt,
          level: parsed.level,
          rng,
          taskIndex: i,
        }),
      );
    } else if (mode === 'formula-to-name') {
      tasks.push(
        generateFormulaToNameTask({
          salt,
          level: parsed.level,
          rng,
          taskIndex: i,
        }),
      );
    } else {
      tasks.push(
        generateErrorHuntTask({
          salt,
          level: parsed.level,
          rng,
          taskIndex: i,
        }),
      );
    }
  }

  return {
    valid: true,
    level: parsed.level,
    normalizedCode: parsed.normalized,
    tasks,
  };
}

export { chargeToStockNumeral };
